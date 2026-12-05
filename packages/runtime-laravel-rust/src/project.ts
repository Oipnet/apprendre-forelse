/**
 * Un projet Laravel Rust, ou Rust sans framework : ses fichiers, la dernière compilation, et ce qui sert l'aperçu.
 *
 * Contrairement à Goravel (framework compilé, code de l'apprenant interprété), Rust n'a pas d'interpréteur : tout
 * le projet est compilé en composant WebAssembly par un compilateur (le serveur dans le navigateur, Cargo en local
 * sous Node). Modifier un fichier Rust rend donc la compilation périmée : la requête suivante recompile (quelques
 * secondes, le reste du projet étant en cache), puis démarre une instance neuve. Dans le playground
 * (compileOnDemand), on ne recompile que sur demande (bouton « Compiler ») : l'aperçu garde la dernière compilation.
 * La base SQLite de l'aperçu vit en mémoire dans l'instance : elle repart de zéro à chaque recompilation, migrations
 * rejouées.
 *
 * Un projet Rust sans framework (environnement rust-1) n'a pas de serveur : son aperçu est la sortie du programme
 * src/main.rs, relancé à chaque affichage, comme un `cargo run`. Ses tests sont des #[test] ordinaires.
 *
 * Partagé par le worker du playground et par le lanceur de content:check (bin/tests.ts) : même code, même verdict.
 */
import { gradeOwnTests, type CompileProgress, type CompileResult, type Grading, type HttpRequest, type HttpResponse, type TestCaseResult, type TestRunResult } from '@forelse/runtime-contract';
import { hote, type Shim } from './hote.ts';
import { catalogue, type Messages } from './i18n/index.ts';

/**
 * Le binaire qui regroupe tous les fichiers de tests/ (voir regrouper_tests dans rust/compiler.sh) : chaque fichier y
 * est un module, et ses tests s'appellent « fichier::test ».
 */
export const TESTS_REGROUPES = '_ensemble';

/** Les fichiers que le compilateur reçoit : le code Rust du projet (src/, database/, tests/). */
export const SOURCES = /^(src|database|tests)\/[A-Za-z0-9_./-]+\.rs$/;

/** Ce que l'explorateur ne montre pas. */
const HIDDEN = /^(target\/|\.git\/)/;

export type Quoi = 'app' | 'tests';

/**
 * Ce que le compilateur assemble : une application Laravel Rust (Cargo.toml de rust/projet/) ou une bibliothèque Rust
 * avec son programme (rust/projet-rust/). C'est l'identifiant du framework déclaré par l'environnement.
 */
export type Genre = 'laravel-rust' | 'rust';

export function genreDe(framework: string | undefined): Genre {
	return framework === 'rust' ? 'rust' : 'laravel-rust';
}

/** Une compilation réussie : où trouver les composants transpilés par jco. */
export interface Compilation {
	ok: true;
	/** Le module JS de l'aperçu (app/app.js), en URL. */
	app?: string;
	/** Un module JS par fichier de tests/ (« coureurs » → tests/coureurs/coureurs.js), en URL. */
	tests?: Record<string, string>;
}

export interface EchecDeCompilation {
	ok: false;
	/** Les messages du compilateur Rust, tels quels (rendu complet de rustc). */
	erreurs: string;
}

/**
 * Où en est une compilation chez le serveur : sa place dans la file (0 : un compilateur l'a prise), puis l'étape
 * (cargo, ou la conversion par jco) et les dernières lignes que le compilateur a écrites.
 */
export interface Suivi {
	position?: number;
	etape?: 'compilation' | 'conversion';
	journal?: string;
}

/** Celui qui compile : le serveur (worker du navigateur) ou Cargo en local (bin/tests.ts). */
export interface Compilateur {
	compiler(fichiers: Record<string, string>, quoi: Quoi, onSuivi?: (suivi: Suivi) => void): Promise<Compilation | EchecDeCompilation>;
}

/** De quoi charger un module JS transpilé et ses modules WebAssembly (fetch dans le navigateur, fichiers sous Node). */
export interface Chargeur {
	importer(url: string): Promise<{ instantiate: Instanciateur }>;
	module(url: string): Promise<WebAssembly.Module>;
}

type Instanciateur = (getCoreModule: (path: string) => Promise<WebAssembly.Module>, imports: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface Reponse {
	status: number;
	headers: Array<[string, string]>;
	body: Uint8Array;
}

interface Application {
	handle(method: string, uri: string, headers: Array<[string, string]>, body: Uint8Array): Reponse;
}

export interface ProjectOptions {
	/** Préfixe d'URL de l'aperçu (/preview/abc) : retiré avant le routeur, remis devant les redirections. */
	basePath?: string;
	/** Journaux de l'application (println!, tracing), pour le débogage. */
	onOutput?: (text: string) => void;
	/** Chaque étape d'une compilation (la popin du playground). */
	onCompile?: (progress: CompileProgress) => void;
	/**
	 * Ne recompiler l'aperçu que sur demande (compile()) : une modification ne le rend pas périmé. Les tests compilent
	 * toujours le code tel qu'il est.
	 */
	compileOnDemand?: boolean;
	/** La langue de la page (« en » sous /en) : celle des messages du runtime. */
	locale?: string;
	/** Laravel Rust (par défaut) ou Rust sans framework : décide de ce que montre l'aperçu. */
	genre?: Genre;
}

/** Un projet Rust sans framework : son programme, à relancer pour chaque affichage de l'aperçu. */
interface Programme {
	programme: string;
}

export class LaravelRustProject {
	private readonly files = new Map<string, string>();
	/** La dernière compilation de l'aperçu. */
	private compilation: Promise<Compilation | EchecDeCompilation> | null = null;
	/** L'instance qui sert l'aperçu, démarrée sur cette compilation (une neuve après un panic). */
	private app: Promise<Application | Programme | EchecDeCompilation> | null = null;
	/** Le début de la compilation en cours, par cible : le temps écoulé de chaque étape signalée. */
	private readonly debuts: Record<Quoi, number> = { app: 0, tests: 0 };
	private readonly basePath: string;
	private readonly m: Messages;

	private readonly compilateur: Compilateur;
	private readonly chargeur: Chargeur;
	private readonly shim: Shim;
	private readonly options: ProjectOptions;

	constructor(compilateur: Compilateur, chargeur: Chargeur, shim: Shim, files: Record<string, string | Uint8Array>, options: ProjectOptions = {}) {
		this.compilateur = compilateur;
		this.chargeur = chargeur;
		this.shim = shim;
		this.options = options;
		this.basePath = (options.basePath ?? '').replace(/\/+$/, '');
		this.m = catalogue(options.locale);
		const decoder = new TextDecoder();
		for (const [path, content] of Object.entries(files)) this.files.set(path, typeof content === 'string' ? content : decoder.decode(content));
	}

	writeFile(path: string, content: string): void {
		if (this.files.get(path) === content) return;
		this.files.set(path, content);
		if (SOURCES.test(path)) this.perimer();
	}

	readFile(path: string): string | null {
		return this.files.get(path) ?? null;
	}

	deleteFile(path: string): void {
		if (this.files.delete(path) && SOURCES.test(path)) this.perimer();
	}

	/** Compile l'aperçu tel qu'il est maintenant, puis démarre une instance neuve dessus. */
	async compile(): Promise<CompileResult> {
		const started = performance.now();
		this.compilation = null;
		this.app = null;
		const app = await this.demarrer();
		const durationMs = Math.round(performance.now() - started);
		return app.ok ? { ok: true, durationMs } : { ok: false, errors: app.erreurs, durationMs };
	}

	listFiles(): string[] {
		return [...this.files.keys()].filter((path) => !HIDDEN.test(path)).sort();
	}

	/** Le code Rust du projet, tel que le compilateur le reçoit. */
	sources(files: Map<string, string> = this.files): Record<string, string> {
		return Object.fromEntries([...files].filter(([path]) => SOURCES.test(path)));
	}

	async request(request: HttpRequest): Promise<HttpResponse> {
		const started = performance.now();
		const app = await this.demarrer();
		if (!app.ok) return this.pageErreur(app.erreurs, started);
		if ('programme' in app) return this.pageProgramme(app.programme, started);
		let url = request.url;
		if (this.basePath && (url === this.basePath || url.startsWith(`${this.basePath}/`) || url.startsWith(`${this.basePath}?`))) {
			url = url.slice(this.basePath.length) || '/';
			if (url.startsWith('?')) url = `/${url}`;
		}
		let reponse: Reponse;
		try {
			reponse = app.instance.handle(request.method, url, Object.entries(request.headers), request.body ?? new Uint8Array());
		} catch (error) {
			// Un panic Rust arrête l'instance (trap WebAssembly) : la suivante repartira d'une instance neuve, sur la même
			// compilation.
			this.app = null;
			return this.pageErreur(`${this.m.compilation.panic}\n\n${this.dernieresLignes()}\n${error instanceof Error ? error.message : String(error)}`, started, 500);
		}
		const headers: Record<string, string[]> = {};
		for (const [nom, valeur] of reponse.headers) {
			// Laravel Rust envoie X-Frame-Options: SAMEORIGIN sur chaque réponse ; l'aperçu est une iframe de l'origine du
			// bac à sable dans la page du site, le navigateur refuserait de l'afficher. Les tests, eux, le voient toujours.
			if (nom.toLowerCase() === 'x-frame-options') continue;
			// Une redirection vers /x quitterait l'aperçu : on la ramène sous son préfixe.
			const v = nom.toLowerCase() === 'location' && valeur.startsWith('/') && !valeur.startsWith('//') && this.basePath && !valeur.startsWith(`${this.basePath}/`) ? this.basePath + valeur : valeur;
			(headers[nom] ??= []).push(v);
		}
		return { status: reponse.status, headers, body: reponse.body, durationMs: performance.now() - started };
	}

	/** Les tests de tests/, compilés à part (cargo test), chacun sur une base neuve (refresh_database). */
	async runTests(grading?: Grading): Promise<TestRunResult> {
		const started = performance.now();
		const result = await this.testRun(this.files);
		if (grading?.ownTests.length) {
			const outcome = await gradeOwnTests(grading, result.cases, async (mutant) => {
				const files = new Map(this.files);
				for (const change of mutant.changes) files.set(change.file, (files.get(change.file) ?? '').split(change.search).join(change.replace));
				const mutated = await this.testRun(files);
				const own = mutated.cases.filter((c) => c.file && grading.ownTests.includes(c.file));
				return { cases: own, broken: mutated.cases.length === 0 && mutated.exitCode !== 0 };
			}, { noOwnTest: this.m.tests.noOwnTest, skipped: this.m.tests.skipped });
			result.cases.push(...outcome.cases);
			if (outcome.report.length) result.output += `\n\n${outcome.report.join('\n')}`;
		}
		result.durationMs = performance.now() - started;
		return result;
	}

	private journal: string[] = [];

	/** Une modification du code Rust : l'aperçu est à recompiler, sauf en compilation à la demande. */
	private perimer(): void {
		if (this.options.compileOnDemand) return;
		this.compilation = null;
		this.app = null;
	}

	/** Fait compiler, en signalant chaque étape : la file, le compilateur, puis l'échec s'il y en a un. */
	private async compiler(fichiers: Record<string, string>, quoi: Quoi): Promise<Compilation | EchecDeCompilation> {
		this.debuts[quoi] = performance.now();
		this.signaler(quoi, { phase: 'queued' });
		try {
			const compilation = await this.compilateur.compiler(fichiers, quoi, (suivi) => this.signaler(quoi, suivi.position
				? { phase: 'queued', position: suivi.position }
				: { phase: suivi.etape === 'conversion' ? 'converting' : 'compiling', log: suivi.journal }));
			if (!compilation.ok) this.signaler(quoi, { phase: 'failed', errors: compilation.erreurs });
			return compilation;
		} catch (error) {
			this.signaler(quoi, { phase: 'failed', errors: error instanceof Error ? error.message : String(error) });
			throw error;
		}
	}

	private signaler(quoi: Quoi, progress: Omit<CompileProgress, 'target' | 'elapsedMs'>): void {
		this.options.onCompile?.({ target: quoi, elapsedMs: Math.round(performance.now() - this.debuts[quoi]), ...progress });
	}

	/** Compile si besoin, puis démarre une instance de l'aperçu (sa base est neuve). */
	private demarrer(): Promise<{ ok: true; instance: Application } | { ok: true; programme: string } | EchecDeCompilation> {
		this.app ??= (async () => {
			this.compilation ??= this.compiler(this.sources(), 'app');
			const compilation = await this.compilation;
			if (!compilation.ok) return compilation;
			if (this.options.genre === 'rust') {
				this.signaler('app', { phase: 'done' });
				return { programme: compilation.app! };
			}
			this.signaler('app', { phase: 'loading' });
			this.journal = [];
			const instance = await this.instancier(compilation.app!, ['app'], (ligne) => {
				this.journal.push(ligne);
				if (this.journal.length > 200) this.journal.shift();
				this.options.onOutput?.(`${ligne}\n`);
			});
			this.signaler('app', { phase: 'done' });
			return instance as unknown as Application;
		})().catch((error: unknown) => {
			this.signaler('app', { phase: 'failed', errors: error instanceof Error ? error.message : String(error) });
			this.app = null;
			this.compilation = null;
			throw error;
		});
		return this.app.then((app) => {
			if ('ok' in app && app.ok === false) return app;
			if ('programme' in app) return { ok: true as const, programme: app.programme };
			return { ok: true as const, instance: app as Application };
		});
	}

	/** L'aperçu d'un projet Rust sans framework : le programme lancé dans une instance neuve, et ce qu'il a écrit. */
	private async pageProgramme(url: string, started: number): Promise<HttpResponse> {
		const lignes: string[] = [];
		const code = await this.lancer(url, ['app'], lignes);
		this.journal = lignes.slice(-200);
		for (const ligne of lignes) this.options.onOutput?.(`${ligne}\n`);
		const echappe = (texte: string) => texte.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
		const sortie = lignes.join('\n');
		const fin = code === 0 ? '' : `<p class="erreur">${echappe(this.m.programme.exit(code))}</p>`;
		const html = `<!doctype html><html lang="${this.options.locale ?? 'fr'}"><meta charset="utf-8"><title>${this.m.programme.title}</title>`
			+ '<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#0f172a;color:#e2e8f0}'
			+ 'header{padding:.6rem 1rem;color:#94a3b8;font:13px ui-monospace,monospace;border-bottom:1px solid #1e293b}'
			+ 'pre{margin:0;padding:1rem;font:14px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;word-break:break-word}'
			+ '.vide{color:#64748b;font-style:italic}.erreur{margin:0;padding:.6rem 1rem;color:#fca5a5;border-top:1px solid #1e293b}</style>'
			+ `<header>$ cargo run</header>${sortie ? `<pre>${echappe(sortie)}</pre>` : `<pre class="vide">${this.m.programme.empty}</pre>`}${fin}</html>`;
		return { status: 200, headers: { 'content-type': ['text/html; charset=utf-8'] }, body: new TextEncoder().encode(html), durationMs: performance.now() - started };
	}

	private async instancier(url: string, args: string[], onOutput: (ligne: string) => void, environment: Record<string, string> = {}): Promise<Record<string, unknown>> {
		const { instantiate } = await this.chargeur.importer(url);
		const base = new URL('.', url).href;
		return instantiate((path) => this.chargeur.module(new URL(path, base).href), hote(this.shim, { arguments: args, environment, onOutput }));
	}

	private async testRun(files: Map<string, string>): Promise<TestRunResult> {
		const compilation = await this.compiler(this.sources(files), 'tests');
		if (!compilation.ok) {
			return { exitCode: 1, cases: [], output: `${this.m.tests.compileFailed}\n\n${compilation.erreurs.trim()}\nFAIL`, durationMs: 0 };
		}
		const cases: TestCaseResult[] = [];
		const sorties: string[] = [];
		// Le premier lancement télécharge et compile le module des tests (≈ 5 Mo) : l'étape « chargement ».
		this.signaler('tests', { phase: 'loading' });
		let charge = false;
		for (const [binaire, url] of Object.entries(compilation.tests ?? {})) {
			// Rust arrête le programme au premier panic sur wasm (panic=abort) : libtest ne peut pas rattraper un test
			// en échec et passer au suivant. On liste donc les tests, puis chacun tourne dans sa propre instance.
			const liste: string[] = [];
			await this.executer(url, [binaire, '--list', '--format=terse'], liste);
			if (!charge) {
				charge = true;
				this.signaler('tests', { phase: 'done' });
			}
			const noms = liste.flatMap((l) => (/^(.+): test$/.exec(l)?.[1] ? [/^(.+): test$/.exec(l)![1]] : []));
			const regroupes = binaire === TESTS_REGROUPES;
			for (const test of noms) {
				// Les tests regroupés s'appellent « fichier::test » : on les rend à leur fichier de tests/.
				const [nom, affiche] = regroupes && test.includes('::') ? [test.slice(0, test.indexOf('::')), test.slice(test.indexOf('::') + 2)] : [binaire, test];
				const lignes: string[] = [];
				await this.executer(url, [binaire, test, '--exact', '--nocapture', '--test-threads=1', '-Z', 'unstable-options', '--format=json', '--report-time'], lignes);
				const lus = lireTests(lignes, `tests/${nom}.rs`, this.m, (n) => (n === test ? affiche : n));
				if (!lus.cases.some((c) => c.name === affiche)) {
					// Arrêté par un panic avant d'écrire son verdict : ce qu'il a écrit (le panic) est le message.
					const message = lignes.filter((l) => !l.startsWith('{')).join('\n').trim() || this.m.tests.notFinished;
					lus.cases.push({ className: `tests/${nom}`, name: affiche, file: `tests/${nom}.rs`, status: 'failed', message, summary: resumer(message), timeMs: 0 });
					lus.sortie = `✘ ${affiche}\n${indenter(message)}`;
				}
				cases.push(...lus.cases);
				sorties.push(lus.sortie);
			}
		}
		if (!charge) this.signaler('tests', { phase: 'done' });
		const failed = cases.filter((c) => c.status === 'failed' || c.status === 'error').length;
		const passed = cases.filter((c) => c.status === 'passed').length;
		const output = `${sorties.join('\n').trim()}\n${failed || cases.length === 0 ? 'FAIL' : 'PASS'}  ${this.m.tests.summary(passed, failed)}`;
		return { exitCode: failed || cases.length === 0 ? 1 : 0, cases, output: output.trim(), durationMs: 0 };
	}

	/** Lance un programme (un fichier de tests) jusqu'au bout : faux s'il s'est arrêté sur un panic. */
	private async executer(url: string, args: string[], lignes: string[]): Promise<boolean> {
		return (await this.lancer(url, args, lignes, { RUSTC_BOOTSTRAP: '1' })) !== null;
	}

	/**
	 * Lance un programme WASI (export `run`) jusqu'au bout. Son code de sortie : 0, celui d'un `exit` (libtest sort
	 * avec 101 quand un test échoue, un panic de `main` aussi), ou null s'il s'est arrêté net (panic=abort, trap).
	 */
	private async lancer(url: string, args: string[], lignes: string[], environment: Record<string, string> = {}): Promise<number | null> {
		const instance = await this.instancier(url, args, (ligne) => lignes.push(ligne), environment);
		try {
			(instance.run as { run(): void }).run();
			return 0;
		} catch (error) {
			if (typeof error === 'object' && error !== null && 'exitError' in error) {
				const code = (error as { code?: unknown }).code;
				return typeof code === 'number' ? code : 1;
			}
			return null;
		}
	}

	private dernieresLignes(): string {
		return this.journal.slice(-20).join('\n');
	}

	/** Une page d'erreur à la place de l'application : ce que le compilateur (ou le panic) a dit. */
	private pageErreur(texte: string, started: number, status = 500): HttpResponse {
		const echappe = texte.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
		const html = `<!doctype html><meta charset="utf-8"><title>${this.m.compilation.failedTitle}</title>`
			+ '<style>body{font:15px/1.5 system-ui,sans-serif;margin:2rem;color:#1f2937}pre{background:#111827;color:#f9fafb;padding:1rem;border-radius:6px;overflow:auto;white-space:pre-wrap}</style>'
			+ `<h1>${this.m.compilation.failedTitle}</h1><p>${this.m.compilation.failedIntro}</p><pre>${echappe}</pre>`;
		return { status, headers: { 'content-type': ['text/html; charset=utf-8'] }, body: new TextEncoder().encode(html), durationMs: performance.now() - started };
	}
}

/**
 * Les cas d'un programme de test, d'après la sortie JSON de libtest (`--format=json`) : une ligne par
 * événement, `{"type":"test","event":"failed","name":…,"stdout":…}`. Le message d'un échec est la sortie du test,
 * où Rust écrit le panic (« thread '…' panicked at tests/x.rs:12:5: » puis le message de l'assertion). `renommer` donne
 * le nom affiché d'un test (sans le module de son fichier quand les tests sont regroupés).
 */
export function lireTests(lignes: string[], fichier: string, m: Messages = catalogue('fr'), renommer = (nom: string) => nom): { cases: TestCaseResult[]; sortie: string } {
	const cases: TestCaseResult[] = [];
	const sortie: string[] = [];
	for (const ligne of lignes) {
		if (!ligne.startsWith('{')) {
			if (ligne.trim()) sortie.push(ligne);
			continue;
		}
		let evenement: { type?: string; event?: string; name?: string; stdout?: string; exec_time?: number };
		try {
			evenement = JSON.parse(ligne);
		} catch {
			sortie.push(ligne);
			continue;
		}
		if (evenement.type !== 'test' || !evenement.name || evenement.event === 'started') continue;
		const status = evenement.event === 'ok' ? 'passed' : evenement.event === 'ignored' ? 'skipped' : evenement.event === 'timeout' ? 'error' : 'failed';
		const message = status === 'passed' ? undefined : (evenement.stdout?.trim() || m.tests.notFinished);
		const nom = renommer(evenement.name);
		sortie.push(`${status === 'passed' ? '✔' : status === 'skipped' ? '○' : '✘'} ${nom}${message && status !== 'skipped' ? `\n${indenter(message)}` : ''}`);
		cases.push({
			className: fichier.replace(/\.rs$/, ''),
			name: nom,
			file: fichier,
			status,
			message,
			summary: message && status !== 'skipped' ? resumer(message) : undefined,
			timeMs: Math.round((evenement.exec_time ?? 0) * 1000),
		});
	}
	return { cases, sortie: sortie.join('\n') };
}

function indenter(texte: string): string {
	return texte.split('\n').map((l) => `    ${l}`).join('\n');
}

/**
 * Ce qu'on montre sous un objectif manqué : le message de l'assertion, sans l'en-tête du panic ni la trace.
 * Rust écrit « thread 'nom' (12) panicked at tests/x.rs:8:42: » puis le message, puis « note: run with
 * `RUST_BACKTRACE=1`… ».
 */
export function resumer(message: string): string {
	const lignes = message.split('\n');
	const debut = lignes.findIndex((l) => /panicked at /.test(l));
	const utiles = (debut >= 0 ? lignes.slice(debut + 1) : lignes).filter((l) => !/^note: run with `RUST_BACKTRACE/.test(l) && !/^stack backtrace:/.test(l));
	const texte = utiles.join('\n').trim();
	return texte.length > 400 ? `${texte.slice(0, 400)}…` : texte;
}

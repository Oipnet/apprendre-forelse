import type { BootProgress, CommandResult, CompileProgress, CompileResult, DatabaseSnapshot, EnvironmentSpec, Grading, HttpRequest, Runtime, RuntimeRestart } from './runtime.ts';
import { m } from './i18n/index.ts';
import { PING, type WorkerArgs, type WorkerCall, type WorkerMessage, type WorkerMethod, type WorkerResult } from './protocol.ts';

/**
 * Crée un worker module à partir d'une URL obtenue par `import url from './x.ts?worker&url'`.
 *
 * En dev, le script est servi par Vite (autre origine que la page de la plateforme), et un Worker
 * doit être de même origine : on passe par un worker `blob:` qui importe le module.
 * En production, tout est servi par la plateforme, sur une seule origine.
 */
export function createModuleWorker(url: string, name?: string): Worker {
	const absolute = new URL(url, import.meta.url);
	if (absolute.origin === location.origin) return new Worker(absolute, { type: 'module', name });
	const shim = new Blob([`import ${JSON.stringify(absolute.href)};`], { type: 'text/javascript' });
	const shimUrl = URL.createObjectURL(shim);
	const worker = new Worker(shimUrl, { type: 'module', name });
	// Le navigateur a résolu l'URL à la construction : la garder retiendrait le blob à chaque worker créé.
	URL.revokeObjectURL(shimUrl);
	return worker;
}

export interface WorkerRuntimeOptions {
	/** Nom donné à l'apprenant quand le runtime ne répond plus (« Le simulateur Nuxt ») : il commence la phrase. */
	label?: string;
	/** Silence au-delà duquel un worker qui a un appel en cours est tenu pour bloqué. */
	silenceMs?: number;
	/** Intervalle du battement de cœur. */
	pingMs?: number;
	/**
	 * Silence au-delà duquel un démarrage (le premier, ou la reprise après un redémarrage) est tenu pour raté. Un
	 * téléchargement qui avance donne signe de vie à chaque progression : seul un démarrage figé est interrompu.
	 */
	bootSilenceMs?: number;
	/** Fabrique du worker ; par défaut createModuleWorker (remplacée dans les tests). */
	spawn?: () => Worker;
	/** Le worker sert-il la console du projet (runCommand) ? Par défaut, oui. */
	commands?: boolean;
	/** Le worker sait-il lire les bases du projet (inspectDatabase) ? Par défaut, non. */
	database?: boolean;
	/** Le runtime compile-t-il sur demande (compile, onCompileProgress) ? Par défaut, non. */
	compile?: boolean;
	/** Le worker accepte-t-il des secrets (setSecrets : la clé d'API de l'apprenant) ? Par défaut, non. */
	secrets?: boolean;
}

/**
 * Côté page : délègue chaque appel à un worker (le runtime d'un framework) par postMessage.
 *
 * Il surveille aussi le worker. Une boucle infinie dans le code de l'apprenant (un `while (true)` dans
 * une route) bloque le fil du worker tout entier, et `max_execution_time` n'y peut rien sous wasm (vérifié :
 * même un minuteur JS ne s'y déclenche plus). Sans surveillance, écritures, tests et commandes
 * attendraient sans fin. Tant qu'un appel est en cours, on envoie donc un PING chaque seconde : un worker
 * occupé mais vivant répond entre deux tâches, un worker bloqué se tait. Après `silenceMs` de silence,
 * on l'arrête, les appels en cours échouent avec un message qui le dit, et un worker neuf redémarre avec
 * les fichiers du projet. Les appels faits pendant ce temps attendent le nouveau worker.
 *
 * Un délai par appel ne suffirait pas : une écriture envoyée pendant une longue notation par mutants
 * attend son tour sans que rien ne soit bloqué.
 */
export class WorkerRuntime implements Runtime {
	private worker: Worker;
	private readonly pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
	private nextId = 1;
	private onProgress?: (p: BootProgress) => void;
	private readonly label: string;
	private readonly silenceMs: number;
	private readonly pingMs: number;
	private readonly bootSilenceMs: number;
	/** Le worker courant a démarré : une exception qu'il lève ensuite n'est plus un échec de chargement. */
	private started = false;
	/** Le worker courant n'a pas pu se charger : les appels suivants échouent tout de suite, avec cette erreur. */
	private loadError: Error | null = null;
	private readonly spawn: () => Worker;
	/** L'environnement démarré : de quoi relancer un worker neuf. Absent tant que le premier boot n'a pas réussi. */
	private env?: EnvironmentSpec;
	/** Ce que la page a écrit (ou supprimé : null) depuis le démarrage, dans l'ordre : rejoué au redémarrage. */
	private readonly files = new Map<string, string | null>();
	/** Les derniers secrets donnés : rejoués au redémarrage, comme les fichiers. */
	private secrets: Record<string, string> = {};
	/** Le redémarrage en cours : les nouveaux appels l'attendent. */
	private restarting: Promise<void> | null = null;
	private readonly restartListeners = new Set<(event: RuntimeRestart) => void>();
	private readonly compileListeners = new Set<(progress: CompileProgress) => void>();
	/** Dernier signe de vie du worker (ou début de l'attente, si rien n'était en cours). */
	private lastSign = 0;
	private heartbeat?: ReturnType<typeof setInterval>;

	constructor(workerUrl: string, private readonly workerName: string, options: WorkerRuntimeOptions = {}) {
		this.label = options.label ?? workerName;
		this.silenceMs = options.silenceMs ?? 10_000;
		this.pingMs = options.pingMs ?? 1_000;
		this.bootSilenceMs = options.bootSilenceMs ?? 90_000;
		this.spawn = options.spawn ?? (() => createModuleWorker(workerUrl, workerName));
		// Sans console, la méthode n'existe pas : la page le voit, au lieu d'essuyer un échec par commande.
		if (options.commands === false) this.runCommand = undefined;
		if (!options.database) this.inspectDatabase = undefined;
		if (!options.secrets) this.setSecrets = undefined;
		if (!options.compile) {
			this.compile = undefined;
			this.onCompileProgress = undefined;
		}
		this.worker = this.start();
	}

	private start(): Worker {
		const worker = this.spawn();
		this.started = false;
		this.loadError = null;
		worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
			if (worker !== this.worker) return;
			this.lastSign = performance.now();
			const message = event.data;
			if (message.type === 'pong') return;
			if (message.type === 'progress') {
				this.onProgress?.(message.progress);
				return;
			}
			if (message.type === 'compile') {
				for (const listener of this.compileListeners) listener(message.progress);
				return;
			}
			const call = this.pending.get(message.id);
			this.pending.delete(message.id);
			if (message.type === 'result') call?.resolve(message.result);
			else call?.reject(new Error(message.error));
		});
		// « error » signale aussi une exception non rattrapée dans le worker (un setTimeout qui lève, dans une route
		// de l'apprenant) : le worker vit toujours, et ses réponses suivantes arriveront. Seul un échec avant la fin du
		// démarrage (import cassé, chargement impossible) fait échouer les appels ; ensuite, un vrai blocage est
		// l'affaire du battement de cœur.
		worker.addEventListener('error', (event) => {
			if (worker !== this.worker) return;
			const error = new Error(m.worker.error(this.workerName, event.message || m.worker.loadFailed));
			console.error(error, event);
			if (this.started) return;
			this.loadError = error;
			this.rejectAll(error);
		});
		return worker;
	}

	private rejectAll(error: Error) {
		for (const call of this.pending.values()) call.reject(error);
		this.pending.clear();
	}

	/** Envoie l'appel au worker courant, sans attendre un redémarrage (réservé à celui-ci). */
	private send<M extends WorkerMethod>(method: M, args: WorkerArgs[M]): Promise<WorkerResult[M]> {
		const id = this.nextId++;
		return new Promise<WorkerResult[M]>((resolve, reject) => {
			if (this.loadError) return reject(this.loadError);
			// Rien n'était en cours : le silence se compte à partir de maintenant, pas du dernier message.
			if (this.pending.size === 0) this.lastSign = performance.now();
			this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
			const call: WorkerCall<M> = { id, method, args };
			this.worker.postMessage(call);
		});
	}

	private async call<M extends WorkerMethod>(method: M, ...args: WorkerArgs[M]): Promise<WorkerResult[M]> {
		await this.restarting;
		return this.send(method, args);
	}

	/**
	 * Surveille un démarrage : sans signe de vie du worker (progression, réponse) pendant bootSilenceMs, les appels en
	 * cours échouent. Un démarrage figé (instanciation Wasm qui n'aboutit jamais) ne laisse plus l'écran tourner sans
	 * fin. Rend de quoi arrêter la surveillance.
	 */
	private guardBoot(): () => void {
		this.lastSign = performance.now();
		const timer = setInterval(() => {
			if (performance.now() - this.lastSign <= this.bootSilenceMs) return;
			clearInterval(timer);
			const seconds = Math.round(this.bootSilenceMs / 1000);
			this.rejectAll(new Error(m.worker.bootStalled(this.label, seconds)));
		}, this.pingMs);

		return () => clearInterval(timer);
	}

	/** Surveille le worker une fois démarré : le premier boot (téléchargement, décompression) n'est pas concerné. */
	private watch() {
		clearInterval(this.heartbeat);
		this.heartbeat = setInterval(() => {
			if (this.pending.size === 0 || this.restarting) return;
			if (performance.now() - this.lastSign > this.silenceMs) this.restart();
			else this.worker.postMessage(PING);
		}, this.pingMs);
	}

	private emit(event: RuntimeRestart) {
		for (const listener of this.restartListeners) listener(event);
	}

	private restart() {
		clearInterval(this.heartbeat);
		const seconds = Math.round(this.silenceMs / 1000);
		const reason = m.worker.frozen(this.label, seconds);
		this.worker.terminate();
		this.rejectAll(new Error(reason));
		this.worker = this.start();
		this.emit({ phase: 'restarting', reason });
		this.restarting = (async () => {
			const stopGuard = this.guardBoot();
			try {
				await this.send('boot', [this.env!]);
				this.started = true;
				const written: Record<string, string> = {};
				for (const [path, content] of this.files) {
					if (content !== null) written[path] = content;
					// Un fichier créé puis supprimé n'existe pas dans le projet neuf : rien à retirer.
					else await this.send('deleteFile', [path]).catch(() => {});
				}
				await this.send('writeFiles', [written]);
				if (this.setSecrets && Object.keys(this.secrets).length) await this.send('setSecrets', [this.secrets]);
			} catch (error) {
				const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
				this.emit({ phase: 'failed', error: message });
				throw new Error(m.worker.restartFailed(this.label, message));
			} finally {
				stopGuard();
			}
			this.restarting = null;
			this.watch();
			this.emit({ phase: 'restarted' });
		})();
		// Personne n'attend encore ce redémarrage : son échec éventuel est signalé par l'événement « failed ».
		this.restarting.catch(() => {});
	}

	/** Retient une écriture, pour la rejouer dans un worker neuf. L'ordre suit la dernière modification. */
	private remember(path: string, content: string | null) {
		this.files.delete(path);
		this.files.set(path, content);
	}

	onRestart(listener: (event: RuntimeRestart) => void) {
		this.restartListeners.add(listener);
	}

	async boot(env: EnvironmentSpec, onProgress?: (p: BootProgress) => void) {
		this.onProgress = onProgress;
		const stopGuard = this.guardBoot();
		try {
			await this.call('boot', env);
		} finally {
			stopGuard();
		}
		this.started = true;
		// Un redémarrage se fait en silence : la barre de progression n'est plus affichée.
		this.onProgress = undefined;
		this.env = env;
		this.watch();
	}

	writeFile(path: string, content: string) {
		this.remember(path, content);
		return this.call('writeFile', path, content);
	}

	writeFiles(files: Record<string, string>) {
		for (const [path, content] of Object.entries(files)) this.remember(path, content);
		return this.call('writeFiles', files);
	}

	readFile(path: string) {
		return this.call('readFile', path);
	}

	listFiles() {
		return this.call('listFiles');
	}

	deleteFile(path: string) {
		this.remember(path, null);
		return this.call('deleteFile', path);
	}

	request(request: HttpRequest) {
		return this.call('request', request);
	}

	runTests(grading?: Grading) {
		return this.call('runTests', grading);
	}

	runCommand?: (args: string[]) => Promise<CommandResult> = async (args) => {
		const result = await this.call('runCommand', args);
		// Les fichiers qu'une commande a générés (une migration…) doivent survivre à un redémarrage.
		for (const [path, content] of Object.entries(result.fichiers ?? {})) this.remember(path, content);
		for (const path of result.supprimes ?? []) this.remember(path, null);
		return result;
	};

	compile?: () => Promise<CompileResult> = () => this.call('compile');

	onCompileProgress?: (listener: (progress: CompileProgress) => void) => void = (listener) => {
		this.compileListeners.add(listener);
	};

	inspectDatabase?: () => Promise<DatabaseSnapshot[]> = () => this.call('inspectDatabase');

	setSecrets?: (secrets: Record<string, string>) => Promise<void> = (secrets) => {
		this.secrets = { ...secrets };
		return this.call('setSecrets', secrets);
	};
}

/**
 * Le service « compilateur » (deploy/compose.yaml) : prend les demandes que la plateforme dépose dans
 * COMPILATIONS_DIR (voir platform/src/Compilation/CompilationStore.php), les compile une à une avec rust/compiler.sh
 * et dépose le résultat à côté. Il tourne sans réseau, sans base et sans secrets : le code compilé est celui des
 * apprenants. Plusieurs compilateurs peuvent partager le dossier : un renommage attribue chaque demande à un seul.
 *
 *     node bin/compilateur.ts                  le service
 *     node bin/compilateur.ts --prechauffer D [G]  compile le projet D (genre G : laravel-rust, par défaut, ou
 *                                              rust) une fois, app et tests, pour remplir le cache de Cargo de
 *                                              l'image, puis s'arrête
 *
 * Une demande dit son genre (`projet`) : laravel-rust (rust/projet/) ou rust, sans framework (rust/projet-rust/).
 *
 * Pendant la compilation, en-cours/<empreinte>.progres.json dit où elle en est (cargo ou jco) et ce que le compilateur
 * a écrit (journal.txt de rust/compiler.sh) : la plateforme le sert à l'adresse de suivi et le relais le publie sur
 * Mercure, pour la popin de compilation du playground.
 *
 * Variables : COMPILATIONS_DIR (/compilations), COMPILATEUR_ID (nom de la machine), COMPILATION_DELAI (secondes,
 * 180), LARAVEL_RUST_PROJET et RUST_PROJET (les projets Cargo de travail, inscriptibles ; voir rust/compiler.sh).
 */
import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, lstatSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const RUST = fileURLToPath(new URL('../rust/', import.meta.url));
const SCRIPT = join(RUST, 'compiler.sh');
const DOSSIER = process.env.COMPILATIONS_DIR || '/compilations';
const ID = (process.env.COMPILATEUR_ID || hostname()).replace(/[^A-Za-z0-9_.-]/g, '-');
const DELAI_S = Number(process.env.COMPILATION_DELAI || 180);
/** Le projet Cargo modèle (dans l'image) et sa copie de travail inscriptible, pour chaque genre. */
const PROJETS = {
	'laravel-rust': { modele: join(RUST, 'projet'), travail: process.env.LARAVEL_RUST_PROJET },
	rust: { modele: join(RUST, 'projet-rust'), travail: process.env.RUST_PROJET },
} as const;
/** Le même motif que la plateforme (SourceGuard::CHEMIN) : vérifié de nouveau ici, au cas où. */
const SOURCES = /^(src|database|tests)\/[A-Za-z0-9_./-]+\.rs$/;

type Quoi = 'app' | 'tests';
type Genre = keyof typeof PROJETS;
/** Où en est une compilation : l'étape, et les dernières lignes du journal. */
type Progres = { etape: 'compilation' | 'conversion'; journal: string };
type Etat = { etat: 'pret'; app?: string; tests?: Record<string, string>; duree: number } | { etat: 'erreur'; erreurs: string; provisoire?: boolean; duree: number };

const journal = (texte: string) => process.stdout.write(`${new Date().toISOString()} [${ID}] ${texte}\n`);

/** La version du compilateur : ce qui change le résultat d'une compilation (crates, correctifs, composant, jco). */
function version(): string {
	const empreinte = createHash('sha256');
	const parcourir = (dossier: string) => {
		for (const nom of readdirSync(dossier).sort()) {
			if (['target', 'correctifs', 'src', 'database', 'tests', '.sysroot'].includes(nom) && Object.values(PROJETS).some((p) => p.modele === dossier)) continue;
			const chemin = join(dossier, nom);
			if (statSync(chemin).isDirectory()) parcourir(chemin);
			else empreinte.update(chemin.slice(RUST.length)).update(readFileSync(chemin));
		}
	};
	for (const projet of Object.values(PROJETS)) parcourir(projet.modele);
	parcourir(join(RUST, 'correctifs'));
	empreinte.update(readFileSync(SCRIPT));
	empreinte.update(JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')).dependencies['@bytecodealliance/jco']);
	return empreinte.digest('hex').slice(0, 16);
}

/**
 * Les projets Cargo de travail : une copie de rust/projet/ et de rust/projet-rust/ (sans les sources de l'apprenant),
 * dans un dossier inscriptible, avec les crates corrigés par lien. Recopiées à chaque démarrage : une nouvelle image
 * apporte peut-être un nouveau Cargo.lock, et le cache de Cargo (target/) qui vit à côté se met à jour tout seul.
 */
function preparerProjets(): void {
	for (const { modele, travail } of Object.values(PROJETS)) {
		if (!travail) continue;
		mkdirSync(travail, { recursive: true });
		for (const nom of readdirSync(modele)) {
			if (['target', 'correctifs', 'src', 'database', 'tests'].includes(nom)) continue;
			rmSync(join(travail, nom), { recursive: true, force: true });
			cpSync(join(modele, nom), join(travail, nom), { recursive: true });
		}
		if (!existsSync(join(modele, 'correctifs'))) continue;
		const lien = join(travail, 'correctifs');
		if (existsSync(lien) || isLien(lien)) rmSync(lien, { recursive: true, force: true });
		symlinkSync(join(modele, 'correctifs'), lien);
	}
}

function isLien(chemin: string): boolean {
	try {
		return lstatSync(chemin).isSymbolicLink();
	} catch {
		return false;
	}
}

/**
 * `delai_s` : celui d'une demande d'apprenant par défaut, 0 pour aucun (le préchauffage part d'un cache vide).
 * `suivre` : appelé deux fois par seconde pendant la compilation, avec ce que dit le journal.
 */
function compiler(source: string, sortie: string, quoi: Quoi, genre: Genre, delai_s = DELAI_S, suivre?: (progres: Progres) => void): Promise<{ code: number | null; tue: boolean }> {
	return new Promise((resolve) => {
		const minuteur = suivre ? setInterval(() => suivre(lireJournal(sortie)), 500) : undefined;
		const enfant = execFile(SCRIPT, [source, sortie, quoi, genre], { maxBuffer: 1 << 26, timeout: delai_s * 1000, killSignal: 'SIGKILL' }, (error) => {
			clearInterval(minuteur);
			resolve({ code: error ? (typeof error.code === 'number' ? error.code : null) : 0, tue: enfant.killed || error?.signal === 'SIGKILL' });
		});
	});
}

/**
 * Le journal de rust/compiler.sh, pour l'apprenant : ses commandes et ce qu'elles écrivent, sans les résumés
 * d'avertissements des crates corrigés (correctifs/), qui ne le concernent pas, ni les dossiers du serveur. L'étape est celle de la dernière
 * commande.
 */
function lireJournal(sortie: string): Progres {
	let texte = '';
	try {
		texte = readFileSync(join(sortie, 'journal.txt'), 'utf8');
	} catch {
		// pas encore de journal
	}
	const lignes = texte.split('\n')
		.filter((l) => l.trim() && !/^correctifs\/|^warning: `[^`]+` \([^)]*\) generated /.test(l))
		// « Compiling projet v0.1.0 (/travail/…) » : le dossier du serveur ne dit rien à l'apprenant.
		.map((l) => l.replace(/ \(\/[^)]*\)$/, ''));
	const derniere = lignes.findLast((l) => l.startsWith('$ '));
	return { etape: derniere?.startsWith('$ jco ') ? 'conversion' : 'compilation', journal: lignes.slice(-40).join('\n') };
}

/** Compile une demande dans un dossier temporaire, et dit ce qu'il en est. */
async function traiter(fichiers: Record<string, string>, quoi: Quoi, genre: Genre, sortie: string, suivre?: (progres: Progres) => void): Promise<Etat> {
	const debut = Date.now();
	const duree = () => Math.round((Date.now() - debut) / 100) / 10;
	const source = join(sortie, '.source');
	for (const [chemin, contenu] of Object.entries(fichiers)) {
		if (!SOURCES.test(chemin) || chemin.includes('..') || typeof contenu !== 'string') return { etat: 'erreur', erreurs: `Fichier refusé : ${chemin}`, duree: duree() };
		mkdirSync(dirname(join(source, chemin)), { recursive: true });
		writeFileSync(join(source, chemin), contenu);
	}
	const { code, tue } = await compiler(source, sortie, quoi, genre, DELAI_S, suivre);
	rmSync(source, { recursive: true, force: true });
	if (tue) return { etat: 'erreur', erreurs: `La compilation a dépassé ${DELAI_S} secondes.`, provisoire: true, duree: duree() };
	const erreurs = join(sortie, 'erreurs.txt');
	if (code !== 0) {
		// Code 1 avec erreurs.txt : le code ne compile pas, c'est définitif. Autre chose : la machine, provisoire.
		if (code === 1 && existsSync(erreurs)) return { etat: 'erreur', erreurs: readFileSync(erreurs, 'utf8'), duree: duree() };
		return { etat: 'erreur', erreurs: `Le compilateur a échoué (code ${code}).`, provisoire: true, duree: duree() };
	}
	precompresser(sortie);
	if (quoi === 'app') return { etat: 'pret', app: 'app/app.js', duree: duree() };
	const tests = Object.fromEntries(readdirSync(join(sortie, 'tests'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => [e.name, `tests/${e.name}/${e.name}.js`]));
	return { etat: 'pret', tests, duree: duree() };
}

/** Une variante .gz de chaque fichier, que Caddy sert telle quelle (file_server precompressed) : ≈ 15 Mo → 5 Mo. */
function precompresser(dossier: string): void {
	for (const entree of readdirSync(dossier, { withFileTypes: true })) {
		const chemin = join(dossier, entree.name);
		if (entree.isDirectory()) precompresser(chemin);
		else if (/\.(js|wasm)$/.test(entree.name)) writeFileSync(`${chemin}.gz`, gzipSync(readFileSync(chemin), { level: 6 }));
	}
}

/** La plus ancienne demande que ce compilateur réussit à prendre, ou null. */
function prendre(): { empreinte: string; fichier: string } | null {
	const demandes = join(DOSSIER, 'demandes');
	if (!existsSync(demandes)) return null;
	const fichiers = readdirSync(demandes)
		.filter((nom) => /^[0-9a-f]{64}\.json$/.test(nom))
		.map((nom) => ({ nom, date: statSync(join(demandes, nom), { throwIfNoEntry: false })?.mtimeMs ?? 0 }))
		.sort((a, b) => a.date - b.date || a.nom.localeCompare(b.nom));
	for (const { nom } of fichiers) {
		const fichier = join(DOSSIER, 'en-cours', nom);
		try {
			renameSync(join(demandes, nom), fichier);
			return { empreinte: nom.slice(0, -5), fichier };
		} catch {
			// un autre compilateur l'a prise
		}
	}
	return null;
}

async function service(): Promise<void> {
	preparerProjets();
	const v = version();
	for (const sous of ['demandes', 'en-cours', 'resultats', 'compilateurs']) mkdirSync(join(DOSSIER, sous), { recursive: true });
	const battre = () => writeFileSync(join(DOSSIER, 'compilateurs', `${ID}.json`), JSON.stringify({ version: v, vu: Math.floor(Date.now() / 1000) }));
	battre();
	setInterval(battre, 5_000).unref();
	journal(`prêt, version ${v}`);
	let arret = false;
	for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => {
		arret = true;
		rmSync(join(DOSSIER, 'compilateurs', `${ID}.json`), { force: true });
	});
	while (!arret) {
		const demande = prendre();
		if (!demande) {
			await new Promise((r) => setTimeout(r, 250));
			continue;
		}
		const final = join(DOSSIER, 'resultats', demande.empreinte);
		const progres = join(DOSSIER, 'en-cours', `${demande.empreinte}.progres.json`);
		let dernier = '';
		// Écrit à côté puis renommé : la plateforme ne lit jamais un fichier à moitié écrit.
		const suivre = (p: Progres) => {
			const json = JSON.stringify(p);
			if (json === dernier) return;
			dernier = json;
			writeFileSync(`${progres}.tmp`, json);
			renameSync(`${progres}.tmp`, progres);
		};
		const temporaire = join(DOSSIER, 'resultats', `.${demande.empreinte}.${randomBytes(4).toString('hex')}.tmp`);
		let etat: Etat;
		try {
			const { quoi, fichiers, projet = 'laravel-rust' } = JSON.parse(readFileSync(demande.fichier, 'utf8')) as { quoi: Quoi; fichiers: Record<string, string>; projet?: string };
			mkdirSync(temporaire, { recursive: true });
			etat = (quoi === 'app' || quoi === 'tests') && Object.hasOwn(PROJETS, projet)
				? await traiter(fichiers, quoi, projet as Genre, temporaire, suivre)
				: { etat: 'erreur', erreurs: 'Demande illisible.', duree: 0 };
		} catch (error) {
			etat = { etat: 'erreur', erreurs: `Demande illisible : ${error instanceof Error ? error.message : String(error)}`, provisoire: true, duree: 0 };
		}
		writeFileSync(join(temporaire, 'etat.json'), JSON.stringify(etat));
		rmSync(join(temporaire, 'erreurs.txt'), { force: true });
		rmSync(join(temporaire, 'journal.txt'), { force: true });
		rmSync(final, { recursive: true, force: true });
		renameSync(temporaire, final);
		rmSync(demande.fichier, { force: true });
		rmSync(progres, { force: true });
		journal(`${demande.empreinte.slice(0, 12)} : ${etat.etat} en ${etat.duree} s`);
	}
}

/** Le cache chaud de l'image : le projet d'un environnement compilé une fois, app et tests. */
async function prechauffer(projet: string, genre: Genre): Promise<void> {
	preparerProjets();
	const sortie = join(DOSSIER, 'prechauffage');
	rmSync(sortie, { recursive: true, force: true });
	for (const quoi of ['app', 'tests'] as const) {
		// Tout le framework se compile ici : plus long que le délai d'une demande (≈ 170 s pour app et tests en CI).
		const debut = Date.now();
		const { code } = await compiler(projet, sortie, quoi, genre, 0);
		journal(`préchauffage ${genre} ${quoi} : ${Math.round((Date.now() - debut) / 1000)} s`);
		if (code !== 0) throw new Error(`Préchauffage (${quoi}) : code ${code}${existsSync(join(sortie, 'erreurs.txt')) ? `\n${readFileSync(join(sortie, 'erreurs.txt'), 'utf8')}` : ''}`);
	}
	rmSync(sortie, { recursive: true, force: true });
	journal(`cache ${genre} préparé, version ${version()}`);
}

const [option, valeur, genre = 'laravel-rust'] = process.argv.slice(2);
if (option === '--prechauffer') {
	if (!Object.hasOwn(PROJETS, genre)) throw new Error(`Genre inconnu : ${genre}`);
	await prechauffer(valeur, genre as Genre);
}
else if (option === '--version') process.stdout.write(`${version()}\n`);
else await service();

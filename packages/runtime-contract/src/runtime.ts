import type { FrameworkProfile } from './framework.ts';

/**
 * Contrat d'exécution indépendant de la technologie : aujourd'hui des runtimes qui tournent dans
 * le navigateur (un worker), demain un conteneur serveur pour les parcours qui en ont besoin
 * (base de données, files de messages, déploiement…).
 */

/** Environnement de base d'un parcours (un framework, sa version, son lanceur de tests). */
export interface EnvironmentSpec {
	id: string;
	/**
	 * Ce que le moteur déclare du framework : console, dossiers du projet, caches, namespaces
	 * (voir App\Content\Framework\FrameworkProfile). C'est son champ `runtime` qui dit qui l'exécute,
	 * résolu par le registre des runtimes du playground.
	 */
	framework: FrameworkProfile;
	/** Options propres au runtime, qu'il est seul à lire (une version d'interpréteur…). */
	options?: Readonly<Record<string, string>>;
	/** Archive zip du projet (vendor inclus). */
	archiveUrl: string;
	/** Préfixe d'URL sous lequel l'application est servie dans l'aperçu. */
	previewBasePath: string;
	/**
	 * L'aperçu est servi en HTTPS (origine du bac à sable). L'application doit le savoir : sinon les URL
	 * absolues qu'elle produit partent en http:// et le navigateur les bloque depuis une page https
	 * (contenu mixte : feuille de style ignorée, formulaire non envoyé).
	 */
	previewSecure: boolean;
}

export interface HttpRequest {
	method: string;
	/** Chemin + query string, préfixe d'aperçu inclus (ex. /preview/menu?x=1). */
	url: string;
	headers: Record<string, string>;
	body?: Uint8Array;
}

export interface HttpResponse {
	status: number;
	headers: Record<string, string[]>;
	body: Uint8Array;
	durationMs: number;
}

export type TestStatus = 'passed' | 'failed' | 'error' | 'skipped';

export interface TestCaseResult {
	/** Classe ou suites englobantes (`describe`, séparées par « > »). */
	className: string;
	/** Nom du test : c'est lui que désigne un objectif d'exercice. */
	name: string;
	/** Fichier du test, relatif au projet. */
	file?: string;
	status: TestStatus;
	message?: string;
	/**
	 * Ce qu'on montre à l'apprenant sous un objectif manqué, tiré du message par le runtime qui sait le
	 * lire (sans en-tête ni trace). Absent : la page prend les premières lignes du message.
	 */
	summary?: string;
	timeMs: number;
}

export interface TestRunResult {
	exitCode: number;
	cases: TestCaseResult[];
	/** Sortie texte du lanceur de tests (ou erreur fatale). */
	output: string;
	durationMs: number;
}

/**
 * Notation des tests écrits par l'apprenant (même logique que content:check, côté plateforme) :
 *  - « own-tests » : ses tests passent tous sur l'application correcte (au moins un) ;
 *  - « mutant:<id> » : ils échouent sur l'application cassée par ce mutant ;
 *  - étape rouge d'un exercice à étapes (`red`) : « own-tests-fail », au moins un échoue sur le code de l'apprenant,
 *    et « own-tests-reference », ils passent tous sur le code attendu de l'étape.
 */
export interface Grading {
	ownTests: string[];
	mutants: { id: string; label: string; changes: { file: string; search: string; replace: string }[] }[];
	/** Étape rouge : le code attendu (contenu par chemin), posé le temps d'un run des tests de l'apprenant. */
	red?: { reference: Record<string, string> };
}

export interface CommandResult {
	exitCode: number;
	/** Sortie de la commande, avec ses codes couleur ANSI. */
	output: string;
	durationMs: number;
	/** Fichiers du projet créés ou modifiés par la commande (ex. doctrine:migrations:diff). */
	fichiers?: Record<string, string>;
	/** Fichiers du projet supprimés par la commande. */
	supprimes?: string[];
}

/**
 * Une valeur telle que la base la range : texte, nombre ou NULL, ou des octets qui ne sont pas du texte
 * (une colonne chiffrée, un BLOB), dont on ne montre que la taille et le début en hexadécimal.
 */
export type DatabaseValue = string | number | null | { bytes: number; hex: string };

export interface DatabaseTable {
	name: string;
	columns: string[];
	/** Les premières lignes seulement : `count` dit combien la table en a. */
	rows: DatabaseValue[][];
	count: number;
}

/** Une base du projet (un fichier SQLite), telle que l'application l'a laissée. */
export interface DatabaseSnapshot {
	/** Relatif au projet (ex. var/data_dev.db). */
	file: string;
	tables: DatabaseTable[];
	/** La base n'a pas pu être lue : ses tables manquent, et ce message dit pourquoi. */
	error?: string;
}

export interface BootProgress {
	step: 'download' | 'unpack' | 'boot';
	/** Entre 0 et 1, ou null si inconnu. */
	ratio: number | null;
	label: string;
}

/**
 * Où en est une compilation (runtimes compilés : Laravel Rust, Rust), de la file d'attente au chargement du résultat.
 * Le runtime en envoie autant qu'il veut ; la page affiche le dernier.
 */
export interface CompileProgress {
	/** L'aperçu (app) ou les tests. */
	target: 'app' | 'tests';
	/**
	 * queued : dans la file du serveur (`position` : 1 = la prochaine) ; compiling (cargo), converting (jco) : chez le
	 * compilateur ; loading : téléchargement et démarrage du résultat ; done ; failed (`errors`).
	 */
	phase: 'queued' | 'compiling' | 'converting' | 'loading' | 'done' | 'failed';
	position?: number;
	/** Ce que le compilateur a écrit jusque-là (ses commandes et leur sortie), dernières lignes. */
	log?: string;
	/** Les messages du compilateur, quand la compilation échoue. */
	errors?: string;
	/** Depuis le début de la demande. */
	elapsedMs: number;
}

/** Le résultat d'une compilation demandée par la page (Runtime.compile). */
export type CompileResult = { ok: true; durationMs: number } | { ok: false; errors: string; durationMs: number };

export interface Runtime {
	boot(env: EnvironmentSpec, onProgress?: (p: BootProgress) => void): Promise<void>;
	/** Chemins relatifs à la racine du projet (ex. src/pages/menu.vue). */
	writeFile(path: string, content: string): Promise<void>;
	/** Plusieurs fichiers d'un coup (le projet de départ) : un seul message au lieu d'un par fichier. */
	writeFiles(files: Record<string, string>): Promise<void>;
	readFile(path: string): Promise<string | null>;
	/** Tous les fichiers du projet (hors vendor/, var/ et caches), pour l'explorateur. */
	listFiles(): Promise<string[]>;
	deleteFile(path: string): Promise<void>;
	request(request: HttpRequest): Promise<HttpResponse>;
	runTests(grading?: Grading): Promise<TestRunResult>;
	/**
	 * Facultatif : un runtime compilé (Laravel Rust, Rust) ne recompile que sur demande. Les fichiers modifiés restent
	 * en attente, l'aperçu garde la dernière compilation, et la page offre un bouton « Compiler ». Les tests compilent
	 * eux-mêmes ce qui a changé. La progression arrive par onCompileProgress.
	 */
	compile?(): Promise<CompileResult>;
	/** Facultatif, avec compile : chaque étape d'une compilation, demandée par la page ou par les tests. */
	onCompileProgress?(listener: (progress: CompileProgress) => void): void;
	/**
	 * Facultatif : la console du projet (celle que déclare le profil), arguments déjà découpés, exécutée
	 * dans le projet de l'aperçu. Un runtime sans console ne la déclare pas : la page n'offre alors ni champ
	 * de commande ni commandes de préparation, plutôt qu'une console qui échoue à chaque fois.
	 */
	runCommand?(args: string[]): Promise<CommandResult>;
	/**
	 * Facultatif : les bases de l'aperçu (fichiers SQLite du projet), pour l'onglet « Base » de la page. Un runtime
	 * qui ne sait pas les lire ne la déclare pas, et l'onglet n'apparaît pas.
	 */
	inspectDatabase?(): Promise<DatabaseSnapshot[]>;
	/**
	 * Facultatif : des secrets de l'apprenant (sa clé d'API d'IA), passés en variables d'environnement à l'aperçu et à la
	 * console, et à rien d'autre : ni aux tests (qui rejouent des réponses enregistrées, comme le vérificateur du serveur),
	 * ni aux fichiers du projet, donc ni aux sauvegardes ni aux liens partagés. Chaque appel remplace les précédents ;
	 * un objet vide les retire.
	 */
	setSecrets?(secrets: Record<string, string>): Promise<void>;
	/**
	 * Facultatif : prévient quand le runtime a dû être relancé parce qu'il ne répondait plus (une boucle
	 * infinie dans le code de l'apprenant). Les fichiers sont rejoués ; ce qui ne vivait qu'en mémoire
	 * (base de l'aperçu, sessions) est perdu.
	 */
	onRestart?(listener: (event: RuntimeRestart) => void): void;
}

export type RuntimeRestart =
	/** Le runtime vient d'être arrêté ; les appels en cours ont échoué avec `reason`. */
	| { phase: 'restarting'; reason: string }
	/** Un runtime neuf a démarré, avec les fichiers du projet. */
	| { phase: 'restarted' }
	/** Le nouveau runtime n'a pas démarré : il faut recharger la page. */
	| { phase: 'failed'; error: string };

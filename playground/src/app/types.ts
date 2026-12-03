import type { FrameworkProfile, Grading } from '@forelse/runtime-contract';
import type { ShareLinks } from './share';

/** Exercice tel que servi par GET /api/exercises/{track}/{exercise} (ou /api/exercises/pratique/{exercise}). */
export interface ExercisePayload {
	id: string;
	/** null pour un exercice de Pratique, hors parcours. */
	trackId: string | null;
	title: string;
	concepts: string[];
	/** L'adresse de la page des notions qui en ont une (vue sur plus d'un exercice), par notion. */
	conceptUrls: Record<string, string>;
	xp: number;
	access: 'free' | 'account';
	open: string;
	preview: string;
	editable: string[];
	readonly: string[];
	objectives: { test: string; label: string }[];
	hints: string[];
	/** Guidage pas à pas (exercice d'accueil) : ce qu'il faut écrire, en markdown d'une ligne ; null sans guidage. */
	guide?: string | null;
	/** Markdown. */
	instructions: string;
	/** La consigne rendue par la plateforme (LessonRenderer : code coloré, titre de tête retiré). */
	instructionsHtml: string;
	/** Commandes bin/console lancées au chargement (ex. doctrine:schema:update --force). */
	setup: string[];
	/** Tests écrits par l'apprenant, et mutants qu'ils doivent détecter (voir Grading). */
	ownTests: string[];
	mutants: Grading['mutants'];
	/** Documentation utile pour résoudre l'exercice (URL http(s), vérifiées côté plateforme). */
	docs: { title: string; url: string }[];
	/** Requêtes d'exemple de l'onglet « Requêtes » (API JSON…). */
	requests: ExampleRequest[];
	/** État de départ, par chemin relatif au projet. */
	files: Record<string, string>;
	/** Tests cachés (tests/…). */
	tests: Record<string, string>;
	environment: {
		id: string;
		phpVersion: string;
		/** Extensions que le PHP du navigateur charge en plus (intl). Absent d'un moteur antérieur. */
		phpExtensions?: string[];
		/** Les API d'IA que le PHP du navigateur peut appeler (parcours IA) ; absent ou vide pour les autres. */
		network?: { provider: string; host: string }[];
		/** Ce que le moteur sait de ce framework (voir App\Content\Framework\FrameworkProfile). */
		framework: FrameworkProfile;
		archiveUrl: string;
		completionIndexUrl: string;
		/** Le catalogue des paquets Composer que `composer require` sait poser (packages.ts) ; absent sans catalogue. */
		packagesUrl?: string | null;
	};
	/** Exercice de parcours : son chapitre et sa place (« exercice 2 sur 5 »), pour le fil d'Ariane. Null en Pratique. */
	chapter: { title: string; number: number; position: number; total: number; url: string } | null;
	previous: { id: string; title: string; url: string } | null;
	next: { id: string; title: string; url: string } | null;
	/** Sur le dernier exercice d'un parcours : le parcours conseillé ensuite. */
	nextTrack: { id: string; title: string; description: string; url: string } | null;
	/** Fiche de cours que la réussite de cet exercice débloque (dernier exercice de son chapitre). */
	lesson: { title: string; url: string } | null;
	/** Exercice de Pratique : d'où vient la fonctionnalité (version du framework, page de cette version, pull request). */
	practice: {
		framework: string;
		version: string | null;
		/** Ce que la fonctionnalité apporte, en une phrase : le chapeau de la page publique. */
		summary: string;
		versionUrl: string | null;
		pullRequest: string | null;
		published: string;
		/** Le parcours du même framework, proposé après la réussite (null : aucun de visible). */
		track: { id: string; title: string; description: string; url: string } | null;
		/** Les contenus proches (exercices, articles, notions), d'après la recherche du site ; vide sans elle. */
		related?: { type: string; title: string; url: string }[];
	} | null;
	/**
	 * Exercice à étapes (rouge, vert, refacto) : le code de l'apprenant continue d'une étape à l'autre. Vide pour un
	 * exercice ordinaire ; alors `objectives` sont ceux de la dernière étape, et `editable` réunit ceux de toutes.
	 */
	steps?: ExerciseStep[];
	/** Présent uniquement en environnement de développement de la plateforme. */
	solution?: Record<string, string>;
	/** Développement de la plateforme : la solution de chaque étape (et des précédentes). */
	stepSolutions?: Record<string, string>[];
}

export type StepPhase = 'red' | 'green' | 'refactor';

/** Une étape d'un exercice à étapes (voir App\Content\ExerciseStep). */
export interface ExerciseStep {
	id: string;
	phase: StepPhase;
	title: string;
	instructionsHtml: string;
	/** Les fichiers modifiables pendant l'étape ; ceux des autres étapes restent visibles, verrouillés. */
	editable: string[];
	open: string;
	objectives: { test: string; label: string }[];
	/** Les mutants (ids de `mutants`) que ses objectifs citent. */
	mutants: string[];
	/** Étape rouge : le code attendu, sur lequel les tests de l'apprenant doivent passer. */
	reference: Record<string, string> | null;
}

export interface ExampleRequest {
	title: string;
	method: string;
	path: string;
	headers: Record<string, string>;
	/** Peut contenir {{ date:+N }} (date du jour + N jours). */
	body: string | null;
}

// Le profil du framework fait partie du contrat des runtimes : réexporté pour les appelants d'ici.
export type { FrameworkId, FrameworkProfile } from '@forelse/runtime-contract';

/** Configuration passée par la page Twig (attribut data-config). */
export interface PlaygroundConfig {
	exerciseUrl: string;
	sandboxUrl: string;
	/** L'identité de l'instance, pour la barre du haut (voir App\Theme\Theme). */
	brand: { name: string; chip: string; title: string; logoUrl: string | null };
	/** Exercice d'un parcours, de la Pratique (sans suite, sans XP, sans fiche de cours), ou bac à sable (sans objectif). */
	context: 'track' | 'practice' | 'scratch';
	/** Le lien de retour de la barre : le parcours, ou la liste de la Pratique. */
	back: { title: string; url: string };
	progress: { mode: 'api'; url: string } | { mode: 'local' };
	/** L'apprenant connecté ; null pour un invité. */
	user: { name: string; xp: number } | null;
	loginUrl?: string | null;
	/**
	 * Exercice d'accueil, juste après l'inscription : l'exercice d'où l'on venait, à reprendre (« Passer la démo »
	 * dans la barre de guidage, puis après la réussite au lieu de l'exercice suivant). Absent ailleurs.
	 */
	resume?: { title: string; url: string } | null;
	/** Pour inviter l'invité à créer un compte après une réussite. */
	registerUrl?: string | null;
	/** Bêta fermée : la liste d'attente, pour l'invité qui n'a pas de code d'invitation. */
	waitlistUrl?: string | null;
	/** Où envoyer un avis sur l'exercice (POST JSON) ; null pour un invité. */
	feedbackUrl?: string | null;
	/** Le mentor (revue de code, erreurs expliquées) ; null pour un invité ou sans clé d'API côté serveur. */
	mentor?: { reviewUrl: string; explainUrl: string } | null;
	/** L'API de compilation (runtimes compilés côté serveur, Laravel Rust). Absent d'un moteur antérieur. */
	compilationUrl?: string;
	/** Pratique : les liens de partage, pour inviter à faire l'exercice ou annoncer sa réussite (App\Share\PracticeShare). */
	/** `embed` : le code HTML qui intègre l'exercice sur un autre site (Pratique seulement, voir PracticeEmbed). */
	share?: { invite: ShareLinks; success: ShareLinks; embed?: string | null } | null;
	/** Parcours, dernier exercice d'un chapitre : de quoi annoncer le chapitre terminé (lien vers la page du parcours). */
	chapterShare?: ShareLinks | null;
	/** Bac à sable : où aller ensuite (l'autre framework, la Pratique), sous la consigne. */
	/** Le bac à sable : les liens d'après, et le catalogue des paquets Composer (PHP sans framework, Symfony ; packages.ts). */
	scratch?: {
		links: { title: string; url: string }[];
		packages?: { url: string; requestUrl: string | null } | null;
		/** Les liens courts (scratch-share.ts) : l'API qui les crée ; absent, le lien long seulement. */
		shortLinks?: { url: string } | null;
		/** Le parcours proposé sous l'aperçu après quelques exécutions (scratch-offer.ts) ; absent s'il n'est pas en vente. */
		offer?: ScratchOffer | null;
	} | null;
}

/** L'encart d'un parcours sous l'aperçu du bac à sable : textes traduits et prix formaté par le serveur. */
export interface ScratchOffer {
	/** L'identifiant du parcours : la croix est retenue par parcours, et la mesure le porte. */
	track: string;
	title: string;
	text: string;
	price: string;
	cta: string;
	url: string;
	/** Le libellé de la croix. */
	dismiss: string;
}

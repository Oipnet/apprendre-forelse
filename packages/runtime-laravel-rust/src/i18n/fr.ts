/** Les textes du runtime Laravel Rust en français (la référence) : voir index.ts. */
export const fr = {
	boot: {
		unpacking: (nom: string) => `Décompression du projet ${nom}`,
		starting: (nom: string) => `Démarrage de ${nom}`,
		notStarted: 'Le runtime Laravel Rust n\'a pas démarré.',
		archiveMissing: (status: number) => `Archive du projet introuvable (HTTP ${status}).`,
	},
	compilation: {
		running: 'Compilation du code Rust…',
		loading: 'Chargement de l\'application compilée',
		failedTitle: 'Le code ne compile pas',
		failedIntro: 'Le compilateur Rust a refusé le projet. Ses messages :',
		unavailable: (detail: string) => `La compilation n'a pas pu se faire : ${detail}`,
		timeout: 'La compilation n\'a pas répondu à temps. Réessayez dans un instant.',
		http: (status: number) => `le serveur de compilation a répondu HTTP ${status}`,
		session: 'Votre session a expiré : rechargez la page.',
		reseau: 'Le serveur de compilation est injoignable : vérifiez votre connexion, puis rechargez la page.',
		panic: 'L\'application s\'est arrêtée sur une erreur (panic) :',
	},
	programme: {
		title: 'Sortie du programme',
		empty: 'Le programme n\'a rien affiché.',
		exit: (code: number | null) => (code === null ? 'Le programme s\'est arrêté sur une erreur (panic).' : `Le programme s'est terminé avec le code ${code}.`),
	},
	tests: {
		noOwnTest: 'Aucun de vos tests ne s\'est exécuté.',
		skipped: '(ignoré)',
		notFinished: 'Le test ne s\'est pas terminé.',
		compileFailed: 'Les tests ne compilent pas :',
		summary: (passed: number, failed: number) => `(${passed} réussi${passed > 1 ? 's' : ''}, ${failed} en échec)`,
	},
};

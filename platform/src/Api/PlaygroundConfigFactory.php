<?php

namespace App\Api;

use App\Ai\Mentor;
use App\Content\ChapterOutline;
use App\Content\ContentRepository;
use App\Content\Exercise;
use App\Content\Track;
use App\Content\TrackVisibility;
use App\Entity\User;
use App\Scratch\ScratchFramework;
use App\Scratch\ScratchOfferFactory;
use App\Share\ShareLinks;
use App\Share\SiteHost;
use App\Theme\Theme;
use App\Security\ReturnPath;
use App\Security\SandboxOrigin;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * Configuration du playground (attribut data-config de exercise/play.html.twig), pour un exercice de parcours
 * comme pour la Pratique. Contrat : playground/src/app/types.ts (PlaygroundConfig).
 */
final readonly class PlaygroundConfigFactory
{
    public function __construct(
        private ContentRepository $content,
        private ExerciseUrls $exerciseUrls,
        private UrlGeneratorInterface $urls,
        private SandboxOrigin $sandbox,
        private Mentor $mentor,
        private Theme $theme,
        private Security $security,
        private TranslatorInterface $translator,
        private EnvironmentAssetUrls $assets,
        private SiteHost $site,
        private ScratchOfferFactory $scratchOffers,
        private ReturnPath $returnPath,
        private TrackVisibility $visibility,
        private RequestStack $requests,
        /** Bêta fermée : l'inscription exige un code de cohorte, l'invité sans code est orienté vers la liste d'attente. */
        #[Autowire(env: 'bool:REGISTRATION_INVITE_ONLY')]
        private bool $inviteOnly,
    ) {
    }

    /** @return array<string, mixed> */
    public function create(Exercise $exercise): array
    {
        $user = $this->security->getUser();
        $track = null === $exercise->trackId ? null : $this->content->findTrack($exercise->trackId, $exercise->locale);
        $next = $this->content->next($exercise);

        return [
            'context' => null === $track ? 'practice' : 'track',
            'exerciseUrl' => $this->exerciseUrls->generate('api_exercise', $exercise),
            'sandboxUrl' => $this->sandbox->relayUrl(),
            // La marque, comme dans l'en-tête du site (la page n'a pas cet en-tête : le playground dessine sa barre).
            'brand' => $this->brand(),
            // Le lien de retour de la barre : le parcours, ou la liste de la Pratique.
            'back' => null === $track
                ? ['title' => $this->translator->trans('playground.retour_pratique', [], 'apprentissage'), 'url' => $this->urls->generate('app_practice')]
                : ['title' => $track->title, 'url' => $this->urls->generate('app_track', ['trackId' => $track->id])],
            'progress' => $user
                ? ['mode' => 'api', 'url' => $this->exerciseUrls->generate('api_progress_show', $exercise)]
                : ['mode' => 'local'],
            // Qui joue : affiché dans la barre du playground (la page n'a pas l'en-tête du site).
            'user' => $user instanceof User ? ['name' => $user->getDisplayName(), 'xp' => $user->getXp()] : null,
            'feedbackUrl' => $user ? $this->exerciseUrls->generate('api_feedback', $exercise) : null,
            // Le mentor (revue de code, erreurs expliquées) : comptes seulement, et si une clé d'API est fournie.
            'mentor' => $user && $this->mentor->disponible() ? [
                'reviewUrl' => $this->exerciseUrls->generate('api_mentor_review', $exercise),
                'explainUrl' => $this->exerciseUrls->generate('api_mentor_explain', $exercise),
            ] : null,
            // Sans ?suite= : la page de l'exercice est le Referer, où la connexion ramène (voir ReturnPath). Le lien est
            // affiché au chargement, un robot qui exécute le JavaScript le suivrait.
            'loginUrl' => $user ? null : $this->urls->generate('app_login'),
            // Lui garde ?suite= : il mène à l'exercice SUIVANT, pas à la page courante, et n'apparaît qu'après une
            // réussite (panneau de réussite), qu'aucun robot n'atteint.
            'registerUrl' => $user ? null : $this->urls->generate('app_register', $next ? [
                'suite' => $this->exerciseUrls->generate('app_exercise', $next),
            ] : []),
            // Bêta fermée : l'invité sans code d'invitation est orienté vers la liste d'attente plutôt que vers un formulaire qu'il ne peut pas remplir.
            'waitlistUrl' => !$user && $this->inviteOnly ? $this->urls->generate('app_home').'#liste-attente' : null,
            'chapterShare' => null === $track ? null : $this->chapterShare($exercise, $track),
            // Où un runtime compilé côté serveur (Laravel Rust) envoie le code ; dans la langue de la page.
            'compilationUrl' => $this->urls->generate('api_compilation'),
            'resume' => $exercise->welcome && $user ? $this->resume() : null,
        ];
    }

    /**
     * L'exercice d'où l'on s'est inscrit (`?reprendre=`, voir WelcomeExercise) : la démo propose de le reprendre, dans
     * sa barre (« Passer la démo ») et après la réussite, au lieu de l'exercice suivant. Null s'il n'existe pas.
     *
     * @return array{title: string, url: string}|null
     */
    private function resume(): ?array
    {
        $path = $this->requests->getCurrentRequest()?->query->getString('reprendre') ?: null;
        $route = $this->returnPath->exercise($path);
        if (null === $route || null === $path) {
            return null;
        }
        $locale = $route['_locale'] ?? Exercise::LOCALE;
        // Un parcours que ce compte ne voit pas (en préparation, hors de sa cohorte) ne livre pas ses titres.
        $exercise = isset($route['trackId'])
            ? (null === $this->visibility->find($route['trackId']) ? null : $this->content->findExercise($route['trackId'], $route['exerciseId'], $locale))
            : $this->content->findPractice($route['exerciseId'], $locale)?->exercise;

        return null === $exercise || $exercise->welcome ? null : ['title' => $exercise->title, 'url' => $path];
    }

    /**
     * Le dernier exercice d'un chapitre réussi, l'apprenant peut l'annoncer : « J'ai terminé le chapitre 2… ». Le lien
     * mène à la page publique du parcours (les exercices, eux, demandent un compte). Rien pour un parcours en
     * préparation : sa page n'existe pas pour qui suivrait le lien.
     *
     * @return array{text: string, linkedin: string, x: string, bluesky: string, lien: string, natif: string}|null
     */
    private function chapterShare(Exercise $exercise, Track $track): ?array
    {
        $chapter = $this->content->chapterOf($exercise);
        if (null === $chapter || $track->isRestricted() || !$this->content->closesChapter($exercise)) {
            return null;
        }

        return ShareLinks::of(
            $this->urls->generate('app_track', ['trackId' => $track->id], UrlGeneratorInterface::ABSOLUTE_URL),
            $this->translator->trans('share.texte.chapitre', [
                'numero' => ChapterOutline::numberOf($track, $chapter),
                'chapitre' => $chapter->title,
                'parcours' => $track->title,
                'site' => $this->site->name(),
            ]),
            'chapitre',
        );
    }

    /**
     * Le bac à sable : un projet sans objectif, gardé dans le navigateur, pour tout visiteur. Ni mentor, ni avis, ni
     * inscription proposée : on y essaie du code, et on le partage (lien court gardé sur le serveur, ou lien long qui porte le code, voir scratch.ts).
     *
     * @return array<string, mixed>
     */
    public function scratch(ScratchFramework $framework, Request $request): array
    {
        $user = $this->security->getUser();
        $share = ShareLinks::of(
            $this->urls->generate('app_scratch_'.$framework->value, [], UrlGeneratorInterface::ABSOLUTE_URL),
            $this->translator->trans('bac_a_sable.partage.texte', ['framework' => $framework->label()], 'apprentissage'),
            'bac-a-sable',
        );

        return [
            'context' => 'scratch',
            'exerciseUrl' => $this->urls->generate('api_scratch', ['framework' => $framework->value]),
            'sandboxUrl' => $this->sandbox->relayUrl(),
            'brand' => $this->brand(),
            // Le retour mène au choix du framework.
            'back' => ['title' => $this->translator->trans('bac_a_sable.retour', [], 'apprentissage'), 'url' => $this->urls->generate('app_scratch')],
            'progress' => ['mode' => 'local'],
            'user' => $user instanceof User ? ['name' => $user->getDisplayName(), 'xp' => $user->getXp()] : null,
            'loginUrl' => $user ? null : $this->urls->generate('app_login'),
            'registerUrl' => null,
            'waitlistUrl' => null,
            'feedbackUrl' => null,
            'mentor' => null,
            'compilationUrl' => $this->urls->generate('api_compilation'),
            'share' => ['invite' => $share, 'success' => $share],
            // Pour aller plus loin, sous la consigne : l'autre framework, et les exercices guidés de la Pratique.
            'scratch' => [
                'links' => [
                    ...array_map(fn (ScratchFramework $other) => [
                        'title' => $this->translator->trans('bac_a_sable.autre', ['framework' => $other->label()], 'apprentissage'),
                        'url' => $this->urls->generate('app_scratch_'.$other->value),
                    ], array_values(array_filter(ScratchFramework::cases(), static fn (ScratchFramework $f) => $f !== $framework))),
                    ['title' => $this->translator->trans('bac_a_sable.pratique', [], 'apprentissage'), 'url' => $this->urls->generate('app_practice')],
                ],
                // Les liens courts (ScratchShareController) : la case « Lien court » de la boîte de partage, cochée par défaut.
                'shortLinks' => ['url' => $this->urls->generate('api_scratch_share', ['framework' => $framework->value])],
                // Le parcours proposé sous l'aperçu, après quelques exécutions réussies ; null s'il n'est pas en vente.
                'offer' => $this->scratchOffers->create($framework),
                // Les paquets Composer à ajouter (PHP sans framework, Symfony), tant que leur catalogue a été construit
                // (environments/bin/build-paquets.php) ; un paquet qui manque se demande par la page de contact.
                'packages' => null === ($catalogue = $framework->packageCatalog()) || null === ($url = $this->assets->builtUrl($catalogue, $request)) ? null : [
                    'url' => $url,
                    'requestUrl' => $this->urls->generate('app_contact'),
                ],
            ],
        ];
    }

    /** @return array{name: string, chip: string, title: string, logoUrl: ?string} */
    private function brand(): array
    {
        return [
            'name' => $this->theme->name(),
            'chip' => $this->theme->chip(),
            'title' => $this->theme->title(),
            'logoUrl' => $this->theme->logoLargeUrl(),
        ];
    }
}

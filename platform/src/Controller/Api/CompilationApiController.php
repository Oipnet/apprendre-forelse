<?php

namespace App\Controller\Api;

use App\Compilation\CompilationStatus;
use App\Compilation\CompilationStore;
use App\Compilation\SourceGuard;
use App\Entity\User;
use App\Security\ClientKey;
use Psr\Clock\ClockInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * La compilation des runtimes que le navigateur ne sait pas compiler (Laravel Rust, Rust sans framework). Le code part dans la file du
 * service « compilateur » (voir App\Compilation\CompilationStore) ; la réponse donne le résultat s'il existe déjà,
 * sinon de quoi l'attendre : le sujet Mercure où le relais le publiera, et une adresse de suivi.
 * Contrat : packages/runtime-laravel-rust/src/browser/serveur.ts.
 */
#[Route(['fr' => '/api/compilation', 'en' => '/en/api/compilation'], format: 'json')]
final class CompilationApiController extends AbstractController
{
    public function __construct(
        private readonly CompilationStore $store,
        private readonly CompilationStatus $status,
        private readonly TranslatorInterface $translator,
        private readonly ClockInterface $clock,
        #[Autowire(service: 'limiter.compilation')]
        private readonly RateLimiterFactoryInterface $userLimiter,
        #[Autowire(service: 'limiter.compilation_ip')]
        private readonly RateLimiterFactoryInterface $ipLimiter,
        #[Autowire(env: 'int:COMPILATIONS_QUEUE_MAX')]
        private readonly int $queueMax = 20,
    ) {
    }

    #[Route('', name: 'api_compilation', methods: ['POST'])]
    public function compile(Request $request): JsonResponse
    {
        if (!$this->store->isEnabled()) {
            throw $this->indisponible();
        }
        $payload = json_decode($request->getContent(), true);
        $quoi = \is_array($payload) ? ($payload['quoi'] ?? null) : null;
        $fichiers = \is_array($payload) ? ($payload['fichiers'] ?? null) : null;
        // Le projet Cargo que le compilateur assemble autour des fichiers : Laravel Rust, ou Rust sans framework.
        $projet = \is_array($payload) ? ($payload['projet'] ?? CompilationStore::LARAVEL_RUST) : null;
        if (!\in_array($quoi, ['app', 'tests'], true) || !\is_array($fichiers) || !\in_array($projet, CompilationStore::PROJETS, true)) {
            throw new BadRequestHttpException($this->translator->trans('api.compilation.demande_invalide', [], 'apprentissage'));
        }
        $refus = SourceGuard::refus($fichiers);
        if (null !== $refus) {
            throw new HttpException(Response::HTTP_UNPROCESSABLE_ENTITY, $this->translator->trans($refus['cle'], $refus['parametres'], 'apprentissage'));
        }
        /** @var array<string, string> $fichiers */
        $compilateur = $this->store->compilateur() ?? throw $this->indisponible();
        $empreinte = CompilationStore::empreinte($compilateur['version'], $quoi, $fichiers, $projet);

        // Déjà compilé (le code de départ d'un exercice, une version déjà essayée), ou déjà dans la file : rien à payer.
        $etat = $this->status->of($empreinte);
        if (null !== $etat) {
            return $this->json($etat);
        }
        if (!$compilateur['vivant']) {
            throw $this->indisponible();
        }
        $this->consommer($request);
        if ($this->store->longueur() >= $this->queueMax) {
            throw new HttpException(Response::HTTP_SERVICE_UNAVAILABLE, $this->translator->trans('api.compilation.file_pleine', [], 'apprentissage'), headers: ['Retry-After' => '30']);
        }
        $this->store->deposer($empreinte, $quoi, $fichiers, $projet);

        return $this->json($this->status->enCours($empreinte, $this->store->position($empreinte) ?? 1), Response::HTTP_ACCEPTED);
    }

    #[Route('/{empreinte}', name: 'api_compilation_suivi', requirements: ['empreinte' => '[0-9a-f]{64}'], methods: ['GET'])]
    public function suivi(string $empreinte): JsonResponse
    {
        if (!$this->store->isEnabled()) {
            throw $this->indisponible();
        }

        return $this->json($this->status->of($empreinte) ?? throw new NotFoundHttpException($this->translator->trans('api.compilation.perdue', [], 'apprentissage')));
    }

    /** Par compte pour un apprenant connecté, par adresse IP pour un invité. */
    private function consommer(Request $request): void
    {
        $user = $this->getUser();
        $limiter = $user instanceof User
            ? $this->userLimiter->create((string) $user->getId())
            : $this->ipLimiter->create(ClientKey::of($request->getClientIp()));
        $limit = $limiter->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException($limit->getRetryAfter()->getTimestamp() - $this->clock->now()->getTimestamp(), $this->translator->trans('api.compilation.trop_de_compilations', [], 'apprentissage'));
        }
    }

    private function indisponible(): HttpException
    {
        return new HttpException(Response::HTTP_SERVICE_UNAVAILABLE, $this->translator->trans('api.compilation.indisponible', [], 'apprentissage'));
    }
}

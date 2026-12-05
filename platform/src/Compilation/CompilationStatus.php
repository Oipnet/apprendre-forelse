<?php

namespace App\Compilation;

use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

/**
 * Ce que l'API répond sur une compilation, et ce que le relais publie sur Mercure : le même état, pour que le
 * navigateur le lise de la même façon d'où qu'il vienne (packages/runtime-laravel-rust/src/browser/serveur.ts).
 */
final readonly class CompilationStatus
{
    /** Le chemin sous lequel Caddy sert les résultats (docker/Caddyfile). */
    public const string ARTEFACTS = '/compilations/';
    public const string HUB = '/.well-known/mercure';

    public function __construct(
        private CompilationStore $store,
        private MercurePublisher $mercure,
        private UrlGeneratorInterface $urls,
    ) {
    }

    public static function sujet(string $empreinte): string
    {
        return 'urn:compilation:'.$empreinte;
    }

    /**
     * L'état d'une compilation, ou null si elle n'est ni terminée, ni en attente.
     *
     * @return array<string, mixed>|null
     */
    public function of(string $empreinte): ?array
    {
        $resultat = $this->store->resultat($empreinte);
        if (null !== $resultat) {
            return $this->termine($empreinte, $resultat);
        }
        $position = $this->store->position($empreinte);

        return null === $position ? null : $this->enCours($empreinte, $position);
    }

    /**
     * Une compilation en attente (position ≥ 1) ou prise par un compilateur (0) : alors, son étape et le journal du
     * compilateur, que la popin du playground affiche en direct.
     *
     * @return array<string, mixed>
     */
    public function enCours(string $empreinte, int $position): array
    {
        return [
            'etat' => 'en-cours',
            'suivi' => $this->urls->generate('api_compilation_suivi', ['empreinte' => $empreinte]),
            'position' => $position,
            ...($this->mercure->hubOuvert() ? ['hub' => self::HUB, 'sujet' => self::sujet($empreinte)] : []),
            ...(0 === $position ? $this->store->progres($empreinte) ?? [] : []),
        ];
    }

    /**
     * @param array<string, mixed> $resultat le etat.json écrit par le compilateur
     *
     * @return array<string, mixed>
     */
    public function termine(string $empreinte, array $resultat): array
    {
        if ('pret' !== ($resultat['etat'] ?? null)) {
            return ['etat' => 'erreur', 'erreurs' => \is_string($resultat['erreurs'] ?? null) ? $resultat['erreurs'] : ''];
        }
        $url = static fn (string $chemin) => self::ARTEFACTS.$empreinte.'/'.ltrim($chemin, '/');
        $etat = ['etat' => 'pret'];
        if (\is_string($resultat['app'] ?? null)) {
            $etat['app'] = $url($resultat['app']);
        }
        if (\is_array($resultat['tests'] ?? null)) {
            $etat['tests'] = array_map(static fn ($chemin) => $url((string) $chemin), $resultat['tests']);
        }

        return $etat;
    }
}

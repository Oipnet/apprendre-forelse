<?php

namespace App\Compilation;

use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Publie sur le hub Mercure de FrankenPHP (docker/Caddyfile), par son adresse interne au réseau Docker. Une mise à
 * jour = un POST signé d'un jeton JWT (HS256) qui donne le droit de publier ; inutile d'ajouter une bibliothèque pour
 * si peu. MERCURE_INTERNAL_URL vide : rien n'est publié, le navigateur interroge l'adresse de suivi.
 */
final readonly class MercurePublisher
{
    public function __construct(
        private HttpClientInterface $http,
        private LoggerInterface $logger,
        #[Autowire(env: 'MERCURE_INTERNAL_URL')]
        private string $hubUrl = '',
        #[Autowire(env: 'MERCURE_JWT_SECRET')]
        private string $secret = '',
    ) {
    }

    public function isEnabled(): bool
    {
        return '' !== $this->hubUrl && '' !== $this->secret;
    }

    /**
     * Le hub public existe-t-il ? Caddy ne l'ouvre qu'avec une clé (docker-entrypoint.sh) : c'est elle qui décide, que
     * ce conteneur publie ou non (seul le relais publie, « app » ne fait qu'annoncer le hub au navigateur).
     */
    public function hubOuvert(): bool
    {
        return '' !== $this->secret;
    }

    /** @param array<string, mixed> $data */
    public function publish(string $topic, array $data): bool
    {
        if (!$this->isEnabled()) {
            return false;
        }
        try {
            $response = $this->http->request('POST', $this->hubUrl, [
                'headers' => ['Authorization' => 'Bearer '.$this->jeton()],
                'body' => ['topic' => $topic, 'data' => json_encode($data, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE | \JSON_UNESCAPED_SLASHES)],
                'timeout' => 5,
            ]);
            $response->getContent();

            return true;
        } catch (\Throwable $e) {
            // Le navigateur interroge aussi l'adresse de suivi : une publication perdue ne bloque personne.
            $this->logger->warning('Mercure : publication impossible ({message})', ['message' => $e->getMessage()]);

            return false;
        }
    }

    private function jeton(): string
    {
        $encode = static fn (string $texte) => rtrim(strtr(base64_encode($texte), '+/', '-_'), '=');
        $entete = $encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'], \JSON_THROW_ON_ERROR));
        $corps = $encode(json_encode(['mercure' => ['publish' => ['*']], 'exp' => time() + 300], \JSON_THROW_ON_ERROR));

        return $entete.'.'.$corps.'.'.$encode(hash_hmac('sha256', $entete.'.'.$corps, $this->secret, true));
    }
}

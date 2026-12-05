<?php

namespace App\Compilation;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Filesystem\Filesystem;

/**
 * Le dossier partagé avec le service « compilateur » (packages/runtime-laravel-rust/bin/compilateur.ts), qui n'a ni
 * base, ni réseau, ni secrets : c'est lui, la file d'attente. Une compilation est désignée par l'empreinte de ce
 * qu'elle compile (version du compilateur, projet, app ou tests, fichiers) : le même code n'est compilé qu'une fois.
 *
 *     demandes/<empreinte>.json     déposée ici (quoi, fichiers), du plus ancien au plus récent
 *     en-cours/<empreinte>.json     prise par un compilateur (renommage : un seul la prend)
 *     en-cours/<empreinte>.progres.json  où elle en est : l'étape (cargo, jco) et le journal du compilateur
 *     resultats/<empreinte>/        etat.json, puis app/ ou tests/ : servis par Caddy sous /compilations/
 *     compilateurs/<id>.json        chaque compilateur y dit qu'il vit (toutes les 5 s) et sa version
 *
 * COMPILATIONS_DIR vide : la compilation est éteinte, l'API répond 503.
 */
final readonly class CompilationStore
{
    /** Les projets Cargo du compilateur (packages/runtime-laravel-rust/rust/projet et projet-rust). */
    public const string LARAVEL_RUST = 'laravel-rust';
    public const string RUST = 'rust';
    public const array PROJETS = [self::LARAVEL_RUST, self::RUST];

    /** Un compilateur muet depuis plus longtemps est tenu pour arrêté. */
    private const int VIVANT_S = 30;
    /** Un échec provisoire (délai dépassé, compilateur arrêté) est oublié après ce délai : on pourra réessayer. */
    private const int PROVISOIRE_S = 60;

    public function __construct(
        #[Autowire(env: 'COMPILATIONS_DIR')]
        private string $directory = '',
        private Filesystem $filesystem = new Filesystem(),
    ) {
    }

    public function isEnabled(): bool
    {
        return '' !== $this->directory;
    }

    /**
     * La version du compilateur le plus récemment vivant, et s'il l'est encore. Null : aucun compilateur ne s'est
     * jamais annoncé.
     *
     * @return array{version: string, vivant: bool}|null
     */
    public function compilateur(?int $now = null): ?array
    {
        $now ??= time();
        $meilleur = null;
        foreach (glob($this->directory.'/compilateurs/*.json') ?: [] as $file) {
            $data = json_decode((string) @file_get_contents($file), true);
            if (!\is_array($data) || !\is_string($data['version'] ?? null) || !\is_int($data['vu'] ?? null)) {
                continue;
            }
            if (null === $meilleur || $data['vu'] > $meilleur['vu']) {
                $meilleur = $data;
            }
        }

        return null === $meilleur ? null : ['version' => $meilleur['version'], 'vivant' => $now - $meilleur['vu'] <= self::VIVANT_S];
    }

    /** @param array<string, string> $fichiers */
    public static function empreinte(string $version, string $quoi, array $fichiers, string $projet = self::LARAVEL_RUST): string
    {
        ksort($fichiers, \SORT_STRING);

        return hash('sha256', json_encode([$version, $projet, $quoi, $fichiers], \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE));
    }

    /**
     * Le résultat d'une compilation terminée, ou null. Lu, il est « touché » : les plus anciens résultats sont
     * effacés d'abord (voir purger()), ceux qu'on relit restent.
     *
     * @return array<string, mixed>|null
     */
    public function resultat(string $empreinte, ?int $now = null): ?array
    {
        $file = $this->directory.'/resultats/'.$empreinte.'/etat.json';
        $data = json_decode((string) @file_get_contents($file), true);
        if (!\is_array($data)) {
            return null;
        }
        if (true === ($data['provisoire'] ?? false) && ($now ?? time()) - (int) @filemtime($file) > self::PROVISOIRE_S) {
            $this->filesystem->remove(\dirname($file));

            return null;
        }
        @touch($file);

        return $data;
    }

    /** La place dans la file (1 = la prochaine), 0 si un compilateur l'a prise, null si elle n'y est pas. */
    public function position(string $empreinte): ?int
    {
        if (is_file($this->directory.'/en-cours/'.$empreinte.'.json')) {
            return 0;
        }
        $demandes = $this->demandes();
        $index = array_search($this->directory.'/demandes/'.$empreinte.'.json', $demandes, true);

        return false === $index ? null : $index + 1;
    }

    /**
     * Où en est une compilation prise par un compilateur : son étape et les dernières lignes de son journal, ou null.
     *
     * @return array{etape: string, journal: string}|null
     */
    public function progres(string $empreinte): ?array
    {
        $data = json_decode((string) @file_get_contents($this->directory.'/en-cours/'.$empreinte.'.progres.json'), true);
        if (!\is_array($data) || !\is_string($data['etape'] ?? null) || !\is_string($data['journal'] ?? null)) {
            return null;
        }

        return ['etape' => $data['etape'], 'journal' => $data['journal']];
    }

    /**
     * Les progressions écrites depuis l'instant donné, pour le relais Mercure.
     *
     * @return array<string, int> empreinte => date de la progression
     */
    public function progresDepuis(int $depuis): array
    {
        $progres = [];
        foreach (glob($this->directory.'/en-cours/*.progres.json') ?: [] as $file) {
            $date = (int) @filemtime($file);
            if ($date >= $depuis) {
                $progres[basename($file, '.progres.json')] = $date;
            }
        }

        return $progres;
    }

    public function longueur(): int
    {
        return \count($this->demandes());
    }

    /** @param array<string, string> $fichiers */
    public function deposer(string $empreinte, string $quoi, array $fichiers, string $projet = self::LARAVEL_RUST): void
    {
        $directory = $this->directory.'/demandes';
        if (!is_dir($directory)) {
            $this->filesystem->mkdir($directory, 0o755);
        }
        // Écrite à côté puis renommée : le compilateur ne voit jamais une demande à moitié écrite.
        $temporary = sprintf('%s/.%s.%s.tmp', $directory, $empreinte, bin2hex(random_bytes(4)));
        file_put_contents($temporary, json_encode(['quoi' => $quoi, 'projet' => $projet, 'fichiers' => $fichiers], \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE));
        chmod($temporary, 0o644);
        rename($temporary, $directory.'/'.$empreinte.'.json');
    }

    /**
     * Les résultats terminés depuis l'instant donné (date de leur etat.json), pour le relais Mercure.
     *
     * @return array<string, array<string, mixed>> empreinte => état
     */
    public function terminesDepuis(int $depuis): array
    {
        $termines = [];
        foreach (glob($this->directory.'/resultats/*/etat.json') ?: [] as $file) {
            if ((int) @filemtime($file) < $depuis) {
                continue;
            }
            $data = json_decode((string) @file_get_contents($file), true);
            if (\is_array($data)) {
                $termines[basename(\dirname($file))] = $data;
            }
        }

        return $termines;
    }

    /**
     * Le ménage : les demandes et compilations abandonnées (plus de dix minutes), puis les résultats les moins
     * récemment lus, jusqu'à repasser sous la taille permise.
     *
     * @return int le nombre de résultats effacés
     */
    public function purger(int $maxOctets, ?int $now = null): int
    {
        $now ??= time();
        foreach ([...$this->demandes(), ...(glob($this->directory.'/en-cours/*.json') ?: []), ...(glob($this->directory.'/resultats/.*.tmp') ?: [])] as $file) {
            if ($now - (int) @filemtime($file) > 600) {
                $this->filesystem->remove($file);
            }
        }
        $resultats = [];
        $total = 0;
        foreach (glob($this->directory.'/resultats/*', \GLOB_ONLYDIR) ?: [] as $directory) {
            $taille = $this->taille($directory);
            $resultats[] = ['dossier' => $directory, 'lu' => (int) @filemtime($directory.'/etat.json'), 'taille' => $taille];
            $total += $taille;
        }
        usort($resultats, static fn (array $a, array $b) => $a['lu'] <=> $b['lu']);
        $effaces = 0;
        foreach ($resultats as $resultat) {
            if ($total <= $maxOctets) {
                break;
            }
            $this->filesystem->remove($resultat['dossier']);
            $total -= $resultat['taille'];
            ++$effaces;
        }

        return $effaces;
    }

    /** @return list<string> les demandes en attente, de la plus ancienne à la plus récente */
    private function demandes(): array
    {
        $files = glob($this->directory.'/demandes/*.json') ?: [];
        usort($files, static fn (string $a, string $b) => (@filemtime($a) ?: 0) <=> (@filemtime($b) ?: 0) ?: strcmp($a, $b));

        return $files;
    }

    private function taille(string $directory): int
    {
        $taille = 0;
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS)) as $file) {
            $taille += $file instanceof \SplFileInfo && $file->isFile() ? $file->getSize() : 0;
        }

        return $taille;
    }
}

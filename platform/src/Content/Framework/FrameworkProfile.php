<?php

namespace App\Content\Framework;

use Symfony\Component\Translation\IdentityTranslator;
use Symfony\Contracts\Translation\TranslatableInterface;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * Ce que le moteur sait d'un framework : de quoi le faire tourner, le vérifier, le décrire et l'écrire.
 *
 * C'était, jusqu'ici, la même connaissance recopiée dans une dizaine d'endroits — un `match` dans le
 * vérificateur, un autre dans les rédacteurs, une table de libellés dans un contrôleur, trois tables de
 * plus dans le playground. Un profil la déclare **une fois** ; le navigateur la reçoit dans la charge
 * utile de l'exercice au lieu de la réécrire.
 *
 * C'est aussi la moitié serveur du contrat qu'un paquet de plateforme devra remplir : ajouter un
 * framework, c'est fournir un FrameworkProfileProvider (plus, s'il s'agit d'une nouvelle famille, un
 * worker côté navigateur — celui-là reste du code).
 */
final readonly class FrameworkProfile
{
    /** Lanceurs de tests connus du moteur : PHPUnit en PHP natif, Vitest sous Node. */
    public const string PHPUNIT = 'phpunit';
    public const string VITEST = 'vitest';
    /** Tests Go (fonctions TestXxx), lancés par le binaire du runtime Goravel sous Node. */
    public const string GOTEST = 'gotest';
    /** Tests Rust (#[test], #[laravel::test]), compilés par Cargo et exécutés sous Node par le runtime Laravel Rust. */
    public const string CARGOTEST = 'cargotest';

    /** Runtimes du navigateur : PHP compilé en WebAssembly, le simulateur Nuxt, Goravel compilé en WebAssembly. */
    public const string PHP_WASM = 'php-wasm';
    public const string NUXT_SIM = 'nuxt-sim';
    public const string GORAVEL_WASM = 'goravel-wasm';
    /** Laravel Rust : compilé en wasm32-wasip2 par le serveur (API de compilation), exécuté dans le navigateur. */
    public const string LARAVEL_RUST_WASM = 'laravel-rust-wasm';

    /**
     * « versionPackage » d'un projet sans framework : la version qui fait foi pour « version: » est celle de PHP,
     * déclarée par l'environnement (clé « php »), et non celle d'un paquet de composer.lock.
     */
    public const string PHP_VERSION = 'php';

    /**
     * @param string                       $id              identifiant écrit dans environment.yaml (« symfony »)
     * @param string                       $label           nom affiché (« Symfony »)
     * @param int                          $order           rang dans les listes (le plus petit d'abord), comme « order: » d'un parcours
     * @param string                       $console         la console du projet, telle qu'on la tape (« bin/console »)
     * @param string                       $consoleExample  commande d'exemple, en filigrane du champ de la console
     * @param string|TranslatableInterface $bootNote        ce qu'on explique à l'apprenant pendant le démarrage ; un
     *                                                      message traduit (domaine apprentissage, playground.*) pour les
     *                                                      profils du moteur, un texte tel quel pour celui d'un paquet
     * @param string|TranslatableInterface $unpackLabel     étape de démarrage : « Décompression du projet Symfony »
     * @param string                       $testRunner      PHPUNIT ou VITEST : comment content:check et le navigateur notent
     * @param string|null                  $versionPackage  paquet dont la version fait foi pour « version: » (null : pas de versions, PHP_VERSION : celle de PHP)
     * @param list<string>                 $projectDirs     dossiers du projet, visibles dans l'explorateur
     * @param list<string>                 $codeDirs        ce qui est « du code » pour la rédaction assistée (hors tests et assets)
     * @param list<string>                 $cacheDirs       caches à vider entre deux runs, côté serveur (content:check)
     * @param list<string>                 $testCaches      caches à vider entre deux runs, côté navigateur
     * @param list<string>                 $hidden          dossiers masqués dans l'explorateur
     * @param array<string, string>        $namespaceRoots  premier dossier => racine de namespace (« src » => « App »)
     * @param string                       $lessonLanguages langages des blocs de code d'une fiche de cours
     * @param string|null                  $drafting        conventions du projet, données au modèle qui rédige (null : il ne sait pas)
     * @param string                       $runtime         qui l'exécute dans le navigateur (PHP_WASM, NUXT_SIM, ou un runtime ajouté)
     * @param list<string>                 $snippets        familles d'extraits proposés par l'éditeur (« php », « laravel », « docker »)
     * @param array<string, string>        $consoleAliases  préfixes tolérés dans la console => ce qui les remplace (« » : retiré)
     * @param int                          $versionParts    combien de composants de « version: » font une page de nouveautés
     * @param list<string>                 $rawCommands     commandes que la console affiche telles quelles, sans le nom de la console
     *                                                      (« sh », « *.sh » : tout ce qui finit par .sh)
     */
    public function __construct(
        public string $id,
        public string $label,
        public int $order,
        public string $console,
        public string $consoleExample,
        public string|TranslatableInterface $bootNote,
        public string|TranslatableInterface $unpackLabel,
        public string $testRunner,
        public ?string $versionPackage,
        public array $projectDirs,
        public array $codeDirs,
        public array $cacheDirs,
        public array $testCaches,
        public array $hidden,
        public array $namespaceRoots,
        public string $lessonLanguages,
        public ?string $drafting,
        public string $runtime = self::PHP_WASM,
        public array $snippets = [],
        public array $consoleAliases = [],
        /**
         * Le module Node qui lance les tests de ce framework pour `content:check`, quand ce ne sont pas
         * des tests PHPUnit.
         *
         * Un **spécificateur de paquet**, jamais un chemin : le moteur le résout depuis le playground
         * (`node --input-type=module -e "import.meta.resolve(…)"`). Un runtime livré par un paquet
         * déclare ainsi son lanceur sans que le moteur sache où ce paquet est installé — ni qu'il
         * existe. Le module reçoit le dossier du projet puis les fichiers de test, et écrit sur la
         * sortie standard un JSON `{cases: [{name, status, file, message}], output}`.
         */
        public ?string $testModule = null,
        /**
         * Les pages de nouveautés (/pratique/nouveautes/<version>) groupent les exercices par version, et
         * les frameworks ne versionnent pas au même rythme : une nouveauté Symfony appartient à une version
         * mineure qu'on attend (8.2), une nouveauté Laravel sort dans un patch parmi vingt (13.26). Deux
         * composants donnent « Symfony 8.2 », un seul « Laravel 13 » — ce que l'on cherche, dans les deux cas.
         * La carte d'un exercice, elle, affiche toujours la version exacte qu'il déclare.
         */
        public int $versionParts = 2,
        public array $rawCommands = [],
    ) {
    }

    /** Les tests de ce framework sont-ils des tests PHPUnit ? (Sinon : Vitest, sous Node.) */
    public function runsPhpunit(): bool
    {
        return self::PHPUNIT === $this->testRunner;
    }

    /** Le nom du lanceur de tests, tel que la sortie des tests le montre à l'apprenant. */
    public function testRunnerLabel(): string
    {
        return match ($this->testRunner) {
            self::PHPUNIT => 'PHPUnit',
            self::VITEST => 'Vitest',
            self::GOTEST => 'go test',
            self::CARGOTEST => 'cargo test',
            default => $this->testRunner,
        };
    }

    /** Le code qui décrit l'état de l'application, hors tests, assets et fichiers de départ du framework. */
    public function isCode(string $path): bool
    {
        foreach ($this->codeDirs as $dossier) {
            if (str_starts_with($path, $dossier)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Ce que le navigateur a besoin de savoir du framework (voir playground/src/app/types.ts). Les textes lus par
     * l'apprenant sont traduits dans la langue de la page ; sans traducteur, un message traduisible donne sa clé.
     *
     * @return array<string, mixed>
     */
    public function forBrowser(?TranslatorInterface $translator = null): array
    {
        $translator ??= new IdentityTranslator();
        $text = static fn (string|TranslatableInterface $text): string => \is_string($text) ? $text : $text->trans($translator);

        return [
            'id' => $this->id,
            'label' => $this->label,
            'console' => $this->console,
            'consoleExample' => $this->consoleExample,
            'bootNote' => $text($this->bootNote),
            'unpackLabel' => $text($this->unpackLabel),
            'testRunner' => $this->testRunner,
            'testRunnerLabel' => $this->testRunnerLabel(),
            'runtime' => $this->runtime,
            'snippets' => $this->snippets,
            'consoleAliases' => (object) $this->consoleAliases,
            'rawCommands' => $this->rawCommands,
            'projectDirs' => $this->projectDirs,
            'testCaches' => $this->testCaches,
            'hidden' => $this->hidden,
            'namespaceRoots' => (object) $this->namespaceRoots,
        ];
    }
}

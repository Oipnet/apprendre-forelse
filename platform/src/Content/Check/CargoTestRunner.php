<?php

namespace App\Content\Check;

use App\Content\Environment;
use App\Content\Framework\FrameworkProfile;
use Symfony\Component\DependencyInjection\Attribute\AsTaggedItem;

/**
 * Tests Rust (#[test], #[laravel::test]), lancés comme les tests Go : par le module Node que le framework
 * déclare (`testModule`), qui compile avec Cargo puis exécute avec l'hôte WASI du navigateur. Seule la façon
 * de reconnaître un test change.
 */
#[AsTaggedItem(FrameworkProfile::CARGOTEST)]
final readonly class CargoTestRunner implements TestRunner
{
    public function __construct(
        private NodeModuleRunner $node,
    ) {
    }

    public function unavailable(Environment $environment): ?string
    {
        return $this->node->unavailable($environment);
    }

    /** Une fonction de ce nom, précédée d'un attribut de test (#[test], #[tokio::test], #[laravel::test]). */
    public function declares(string $testCode, string $test): bool
    {
        return 1 === preg_match('/#\[(?:\w+::)*test(?:\([^)]*\))?\]\s*(?:#\[[^\]]*\]\s*)*(?:pub\s+)?(?:async\s+)?fn\s+'.preg_quote($test, '/').'\s*\(/u', $testCode);
    }

    public function testNoun(): string
    {
        return 'fonction de test Rust (#[laravel::test] async fn …)';
    }

    public function run(Environment $environment, string $workdir, array $paths = []): RunReport
    {
        return $this->node->run($environment, $workdir, $paths);
    }
}

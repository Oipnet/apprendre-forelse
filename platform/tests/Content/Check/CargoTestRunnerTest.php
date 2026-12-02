<?php

namespace App\Tests\Content\Check;

use App\Content\Check\CargoTestRunner;
use App\Content\Check\NodeModuleRunner;
use App\Content\Check\ProcessEnvironment;
use PHPUnit\Framework\TestCase;

/** content:check vérifie que chaque test nommé par un exercice existe : la forme des tests Laravel Rust. */
final class CargoTestRunnerTest extends TestCase
{
    public function testReconnaitUnTestLaravelRust(): void
    {
        $runner = new CargoTestRunner(new NodeModuleRunner(new ProcessEnvironment()));
        $code = <<<'RUST'
            use laravel::testing::prelude::*;

            #[laravel::test]
            async fn on_enregistre_un_coursier(app: Application) {}

            #[test]
            #[should_panic]
            fn un_test_simple() {}

            async fn pas_un_test() {}
            RUST;

        $this->assertTrue($runner->declares($code, 'on_enregistre_un_coursier'));
        $this->assertTrue($runner->declares($code, 'un_test_simple'));
        $this->assertFalse($runner->declares($code, 'pas_un_test'));
        $this->assertFalse($runner->declares($code, 'on_enregistre'));
    }
}

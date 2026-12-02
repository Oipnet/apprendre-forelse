<?php

namespace App\Tests\Compilation;

use App\Compilation\SourceGuard;
use PHPUnit\Framework\TestCase;

/**
 * Le code envoyé au compilateur : il tourne isolé, mais ne doit recevoir que du Rust de l'apprenant, et aucune macro qui
 * lirait sa machine. Le compilateur pose ces fichiers à côté de son propre Cargo.toml : en accepter un autre
 * remplacerait le manifeste (dépendances, build.rs exécuté à la compilation).
 */
final class SourceGuardTest extends TestCase
{
    public function testLeCodeDeLApprenantPasse(): void
    {
        $this->assertNull(SourceGuard::refus([
            'src/routes/web.rs' => 'pub fn routes() {}',
            'database/migrations/2026_12_01_000000_create_coursiers_table.rs' => '',
            'tests/coursiers.rs' => '#[laravel::test] async fn ok(app: Application) {}',
        ]));
    }

    public function testRienDAutreQueDuRustDeSesDossiers(): void
    {
        foreach (['Cargo.toml', 'build.rs', 'src/../build.rs', 'runtime/composant.rs', 'src/lib.txt', '/src/lib.rs', 'src//lib.rs'] as $chemin) {
            $this->assertSame('api.compilation.fichier_refuse', SourceGuard::refus([$chemin => ''])['cle'] ?? null, $chemin);
        }
    }

    public function testLesMacrosQuiLisentLaMachineSontRefusees(): void
    {
        foreach (['include_str!("/etc/passwd")', 'include_bytes! ("x")', 'include!("../../Cargo.toml")', 'env!("HOME")', 'option_env!("CARGO")', "#[path = \"/etc\"]\nmod x;", '#![feature(asm)]'] as $code) {
            $this->assertSame('api.compilation.macro_refusee', SourceGuard::refus(['src/lib.rs' => $code])['cle'] ?? null, $code);
        }
        $this->assertNull(SourceGuard::refus(['src/lib.rs' => '// pas de environment! ici, ni de mon_include!()']), 'Un identifiant qui contient le mot n\'est pas la macro.');
        $this->assertNull(SourceGuard::refus(['src/testing.rs' => '.for_testing(env!("CARGO_MANIFEST_DIR"))']), 'Les variables de Cargo ne disent rien de la machine.');
        $this->assertNotNull(SourceGuard::refus(['src/lib.rs' => 'env!(concat!("CARGO_", "X"))']));
        $this->assertNotNull(SourceGuard::refus(['src/lib.rs' => 'env!("CARGO_HOME_X", "HOME")']));
    }
}

<?php

namespace App\Tests\Compilation;

use App\Compilation\CompilationStore;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Filesystem\Filesystem;

final class CompilationStoreTest extends TestCase
{
    private string $dossier;

    protected function setUp(): void
    {
        $this->dossier = sys_get_temp_dir().'/compilations-'.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        (new Filesystem())->remove($this->dossier);
    }

    /** Un compilateur arrêté au milieu d'une compilation ne doit pas faire attendre pour toujours le même code. */
    public function testUnEchecProvisoireSOublie(): void
    {
        $store = new CompilationStore($this->dossier);
        $this->resultat('a', ['etat' => 'erreur', 'erreurs' => 'délai dépassé', 'provisoire' => true], time() - 120);
        $this->resultat('b', ['etat' => 'erreur', 'erreurs' => 'error[E0425]'], time() - 120);

        $this->assertNull($store->resultat('a'), 'Oublié : la prochaine demande recompile.');
        $this->assertSame('error[E0425]', $store->resultat('b')['erreurs'] ?? null, 'Une erreur du code, elle, est définitive.');
    }

    public function testLeMenageGardeLesResultatsRecemmentLus(): void
    {
        $store = new CompilationStore($this->dossier);
        $this->resultat('ancien', ['etat' => 'pret'], time() - 3000, 600);
        $this->resultat('relu', ['etat' => 'pret'], time() - 4000, 600);
        $this->resultat('recent', ['etat' => 'pret'], time() - 10, 600);
        $store->resultat('relu');
        mkdir($this->dossier.'/demandes');
        touch($this->dossier.'/demandes/abandonnee.json', time() - 700);

        $this->assertSame(1, $store->purger(1300));

        $this->assertDirectoryDoesNotExist($this->dossier.'/resultats/ancien');
        $this->assertDirectoryExists($this->dossier.'/resultats/relu');
        $this->assertDirectoryExists($this->dossier.'/resultats/recent');
        $this->assertFileDoesNotExist($this->dossier.'/demandes/abandonnee.json');
    }

    /** @param array<string, mixed> $etat */
    private function resultat(string $empreinte, array $etat, int $date, int $taille = 0): void
    {
        mkdir($this->dossier.'/resultats/'.$empreinte, 0o777, true);
        file_put_contents($this->dossier.'/resultats/'.$empreinte.'/app.wasm', str_repeat('x', $taille));
        file_put_contents($this->dossier.'/resultats/'.$empreinte.'/etat.json', json_encode($etat));
        touch($this->dossier.'/resultats/'.$empreinte.'/etat.json', $date);
    }
}

<?php

namespace App\Tests\Controller;

use App\Compilation\CompilationStore;
use App\Tests\DatabaseTrait;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Filesystem\Filesystem;

/**
 * L'API de compilation (Laravel Rust) avec un dossier partagé de test, sans compilateur : le test joue son rôle en
 * écrivant les fichiers qu'il écrirait. Contrat : packages/runtime-laravel-rust/src/browser/serveur.ts.
 */
final class CompilationApiTest extends WebTestCase
{
    use DatabaseTrait;

    private const array FICHIERS = ['src/lib.rs' => 'pub mod app;', 'tests/a.rs' => ''];

    private KernelBrowser $client;
    private string $dossier;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->resetDatabase();
        $this->dossier = sys_get_temp_dir().'/compilations-'.bin2hex(random_bytes(4));
        mkdir($this->dossier.'/compilateurs', 0o777, true);
        // Le dossier de test reste branché d'une requête à l'autre.
        $this->client->disableReboot();
        static::getContainer()->set(CompilationStore::class, new CompilationStore($this->dossier));
    }

    protected function tearDown(): void
    {
        (new Filesystem())->remove($this->dossier);
        parent::tearDown();
    }

    public function testSansCompilateurLaCompilationEstIndisponible(): void
    {
        $reponse = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'fichiers' => self::FICHIERS]);

        $this->assertResponseStatusCodeSame(503);
        $this->assertStringContainsString('indisponible', $reponse['detail']);
    }

    public function testUnCodeNouveauVaDansLaFileEtSeSuit(): void
    {
        $this->battre();
        $reponse = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'fichiers' => self::FICHIERS]);

        $this->assertResponseStatusCodeSame(202);
        $this->assertSame('en-cours', $reponse['etat']);
        $this->assertSame(1, $reponse['position']);
        $empreinte = basename($reponse['suivi']);
        $demande = json_decode((string) file_get_contents($this->dossier.'/demandes/'.$empreinte.'.json'), true);
        $this->assertSame(['quoi' => 'app', 'projet' => 'laravel-rust', 'fichiers' => self::FICHIERS], $demande, 'Le compilateur reçoit le code tel quel.');

        // Le compilateur la prend, puis dépose le résultat : le suivi le donne, avec l'adresse des fichiers.
        mkdir($this->dossier.'/en-cours');
        rename($this->dossier.'/demandes/'.$empreinte.'.json', $this->dossier.'/en-cours/'.$empreinte.'.json');
        $this->assertSame(0, $this->json($this->client, 'GET', $reponse['suivi'])['position']);
        // Pendant la compilation : l'étape et le journal du compilateur, pour la popin du playground.
        file_put_contents($this->dossier.'/en-cours/'.$empreinte.'.progres.json', json_encode(['etape' => 'compilation', 'journal' => "$ cargo build\n   Compiling projet v0.1.0"]));
        $suivi = $this->json($this->client, 'GET', $reponse['suivi']);
        $this->assertSame(['compilation', "$ cargo build\n   Compiling projet v0.1.0"], [$suivi['etape'], $suivi['journal']]);
        mkdir($this->dossier.'/resultats/'.$empreinte, 0o777, true);
        file_put_contents($this->dossier.'/resultats/'.$empreinte.'/etat.json', json_encode(['etat' => 'pret', 'app' => 'app/app.js']));

        $this->assertSame(['etat' => 'pret', 'app' => '/compilations/'.$empreinte.'/app/app.js'], $this->json($this->client, 'GET', $reponse['suivi']));
    }

    /** Le code de départ d'un exercice est compilé une fois pour tous : la réponse est immédiate, et gratuite. */
    public function testUnCodeDejaCompileRepondTout(): void
    {
        $this->battre();
        $empreinte = CompilationStore::empreinte('v1', 'tests', self::FICHIERS);
        mkdir($this->dossier.'/resultats/'.$empreinte, 0o777, true);
        file_put_contents($this->dossier.'/resultats/'.$empreinte.'/etat.json', json_encode(['etat' => 'erreur', 'erreurs' => "error[E0425]: cannot find function `inconnu`\n --> src/lib.rs:1:1"]));

        $reponse = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'tests', 'fichiers' => self::FICHIERS]);

        $this->assertResponseStatusCodeSame(200);
        $this->assertSame('erreur', $reponse['etat']);
        $this->assertStringContainsString('src/lib.rs:1:1', $reponse['erreurs']);
        $this->assertDirectoryDoesNotExist($this->dossier.'/demandes');
    }

    /** Rust sans framework : le même code, autour d'un autre Cargo.toml, est une autre compilation. */
    public function testUnProjetRustSansFrameworkEstUneAutreCompilation(): void
    {
        $this->battre();
        $laravel = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'fichiers' => self::FICHIERS]);
        $rust = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'projet' => 'rust', 'fichiers' => self::FICHIERS]);

        $this->assertResponseStatusCodeSame(202);
        $this->assertNotSame($laravel['suivi'], $rust['suivi']);
        $demande = json_decode((string) file_get_contents($this->dossier.'/demandes/'.basename($rust['suivi']).'.json'), true);
        $this->assertSame('rust', $demande['projet']);

        $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'projet' => 'rails', 'fichiers' => self::FICHIERS]);
        $this->assertResponseStatusCodeSame(400);
    }

    public function testUnFichierHorsDuProjetEstRefuse(): void
    {
        $this->battre();
        $reponse = $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'fichiers' => ['build.rs' => 'fn main() {}']]);

        $this->assertResponseStatusCodeSame(422);
        $this->assertStringContainsString('build.rs', $reponse['detail']);
    }

    public function testLaFileAUneLimite(): void
    {
        $this->battre();
        mkdir($this->dossier.'/demandes');
        for ($i = 0; $i < 20; ++$i) {
            touch(sprintf('%s/demandes/%064d.json', $this->dossier, $i));
        }

        $this->json($this->client, 'POST', '/api/compilation', ['quoi' => 'app', 'fichiers' => self::FICHIERS]);

        $this->assertResponseStatusCodeSame(503);
        $this->assertResponseHeaderSame('Retry-After', '30');
    }

    private function battre(): void
    {
        file_put_contents($this->dossier.'/compilateurs/compilateur-1.json', json_encode(['version' => 'v1', 'vu' => time()]));
    }
}

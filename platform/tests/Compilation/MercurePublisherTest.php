<?php

namespace App\Tests\Compilation;

use App\Compilation\MercurePublisher;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

/** Le hub n'accepte une publication que signée de sa clé (docker/caddy/mercure-actif.caddy, HS256). */
final class MercurePublisherTest extends TestCase
{
    public function testLaPublicationEstSigneeDeLaCleDuHub(): void
    {
        $requete = null;
        $http = new MockHttpClient(function (string $method, string $url, array $options) use (&$requete) {
            $requete = $options;

            return new MockResponse('urn:uuid:1');
        });

        $publie = (new MercurePublisher($http, new NullLogger(), 'http://app:2021/.well-known/mercure', 'cle'))->publish('urn:compilation:abc', ['etat' => 'pret']);

        $this->assertTrue($publie);
        parse_str($requete['body'], $corps);
        $this->assertSame(['topic' => 'urn:compilation:abc', 'data' => '{"etat":"pret"}'], $corps);
        $jeton = substr((string) array_values(array_filter($requete['headers'], static fn ($h) => str_starts_with($h, 'Authorization:')))[0], \strlen('Authorization: Bearer '));
        [$entete, $charge, $signature] = explode('.', $jeton);
        $this->assertSame(rtrim(strtr(base64_encode(hash_hmac('sha256', $entete.'.'.$charge, 'cle', true)), '+/', '-_'), '='), $signature);
        $this->assertSame(['*'], json_decode(base64_decode(strtr($charge, '-_', '+/')), true)['mercure']['publish']);
    }

    public function testSansCleRienNEstPublie(): void
    {
        $this->assertFalse((new MercurePublisher(new MockHttpClient(), new NullLogger(), 'http://app:2021/.well-known/mercure', ''))->publish('x', []));
    }
}

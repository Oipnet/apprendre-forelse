<?php

namespace App\Compilation;

/**
 * Ce que le serveur accepte de compiler. Le compilateur pose ces fichiers à côté d'un Cargo.toml, d'un build.rs et
 * d'un composant qu'il fournit lui-même : seul du code Rust de src/, database/ et tests/ passe. Les macros qui lisent
 * le disque ou l'environnement de la machine qui compile (include_str!, env!, #[path]) sont refusées : le
 * compilateur n'a rien de secret, mais son contenu ne regarde pas l'apprenant.
 */
final class SourceGuard
{
    public const string CHEMIN = '#^(src|database|tests)/[A-Za-z0-9_./-]+\.rs$#';
    public const int MAX_FICHIERS = 120;
    public const int MAX_OCTETS = 262_144;

    /** Macros et attributs refusés, avec ce qu'on dit à l'apprenant. */
    private const array INTERDITS = [
        '/\b(include|include_str|include_bytes)\s*!/' => 'include!, include_str! et include_bytes!',
        // Sauf les variables que Cargo pose lui-même (CARGO_MANIFEST_DIR, que src/testing.rs du squelette emploie).
        '/\b(env|option_env)\s*!\s*[(\[{]\s*(?!"CARGO_[A-Z_]+"\s*[)\]}])/' => 'env! et option_env! (hors variables CARGO_*)',
        '/#\s*\[\s*path\b/' => '#[path = …]',
        '/#!\s*\[\s*feature\b/' => '#![feature(…)]',
    ];

    /**
     * Ce qui ne va pas, ou null si tout passe.
     *
     * @param array<mixed> $fichiers
     *
     * @return array{cle: string, parametres: array<string, string|int>}|null
     */
    public static function refus(array $fichiers): ?array
    {
        if ([] === $fichiers || \count($fichiers) > self::MAX_FICHIERS) {
            return ['cle' => 'api.compilation.trop_de_fichiers', 'parametres' => ['max' => self::MAX_FICHIERS]];
        }
        $total = 0;
        foreach ($fichiers as $chemin => $contenu) {
            if (!\is_string($chemin) || !\is_string($contenu) || 1 !== preg_match(self::CHEMIN, $chemin) || str_contains($chemin, '..') || str_contains($chemin, '//')) {
                return ['cle' => 'api.compilation.fichier_refuse', 'parametres' => ['fichier' => \is_string($chemin) ? $chemin : '?']];
            }
            $total += \strlen($contenu);
            foreach (self::INTERDITS as $motif => $nom) {
                if (1 === preg_match($motif, $contenu)) {
                    return ['cle' => 'api.compilation.macro_refusee', 'parametres' => ['fichier' => $chemin, 'macro' => $nom]];
                }
            }
        }
        if ($total > self::MAX_OCTETS) {
            return ['cle' => 'api.compilation.trop_gros', 'parametres' => ['max' => intdiv(self::MAX_OCTETS, 1024)]];
        }

        return null;
    }
}

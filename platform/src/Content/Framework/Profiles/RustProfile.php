<?php

namespace App\Content\Framework\Profiles;

use App\Content\Framework\FrameworkProfile;
use App\Content\Framework\FrameworkProfileProvider;
use Symfony\Component\Translation\TranslatableMessage;

/**
 * Rust sans framework (parcours « Rust pour les devs PHP ») : une bibliothèque (src/lib.rs), son programme
 * (src/main.rs) et des tests #[test] dans tests/. Même runtime que Laravel Rust (packages/runtime-laravel-rust) :
 * le serveur de compilation assemble le projet avec un autre Cargo.toml, sans dépendance
 * (rust/projet-rust/), et l'aperçu montre la sortie du programme au lieu d'une application web.
 */
final class RustProfile implements FrameworkProfileProvider
{
    public function profile(): FrameworkProfile
    {
        return new FrameworkProfile(
            id: 'rust',
            label: 'Rust',
            order: 80,
            console: 'cargo run --',
            consoleExample: '',
            bootNote: new TranslatableMessage('playground.framework.rust.demarrage', [], 'apprentissage'),
            unpackLabel: new TranslatableMessage('playground.framework.rust.decompression', [], 'apprentissage'),
            testRunner: FrameworkProfile::CARGOTEST,
            // La version de Rust est celle de l'image du compilateur (Dockerfile), pas d'un fichier du projet.
            versionPackage: null,
            projectDirs: ['src', 'tests'],
            codeDirs: ['src/'],
            cacheDirs: [],
            testCaches: [],
            hidden: ['target', '.git'],
            namespaceRoots: [],
            lessonLanguages: '```rust, ```php, ```bash',
            drafting: null,
            runtime: FrameworkProfile::LARAVEL_RUST_WASM,
            snippets: [],
            consoleAliases: [],
            testModule: '@forelse/runtime-laravel-rust/tests',
        );
    }
}

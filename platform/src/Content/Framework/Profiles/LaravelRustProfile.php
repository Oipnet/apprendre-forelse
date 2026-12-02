<?php

namespace App\Content\Framework\Profiles;

use App\Content\Framework\FrameworkProfile;
use App\Content\Framework\FrameworkProfileProvider;
use Symfony\Component\Translation\TranslatableMessage;

/**
 * Laravel Rust (framework Rust officiel de Laravel, bêta 0.x), servi par packages/runtime-laravel-rust. Le
 * navigateur ne sait pas compiler du Rust : le code de l'apprenant part à l'API de compilation
 * (App\Compilation), qui le compile en composant WebAssembly (wasm32-wasip2) dans un conteneur isolé ; le
 * navigateur l'exécute ensuite. Les tests sont des fonctions #[laravel::test], une instance par test.
 * content:check les lance sous Node, avec Cargo sur la machine qui vérifie.
 */
final class LaravelRustProfile implements FrameworkProfileProvider
{
    public function profile(): FrameworkProfile
    {
        return new FrameworkProfile(
            id: 'laravel-rust',
            label: 'Laravel Rust',
            order: 70,
            console: 'cargo run --',
            consoleExample: 'route:list',
            bootNote: new TranslatableMessage('playground.framework.laravel_rust.demarrage', [], 'apprentissage'),
            unpackLabel: new TranslatableMessage('playground.framework.laravel_rust.decompression', [], 'apprentissage'),
            testRunner: FrameworkProfile::CARGOTEST,
            // La version est celle du crate épinglé par le serveur de compilation (rust/projet/Cargo.toml).
            versionPackage: null,
            projectDirs: ['src', 'database', 'tests'],
            codeDirs: ['src/', 'database/'],
            cacheDirs: [],
            testCaches: [],
            hidden: ['target', '.git'],
            namespaceRoots: [],
            lessonLanguages: '```rust, ```bash',
            drafting: null,
            runtime: FrameworkProfile::LARAVEL_RUST_WASM,
            snippets: [],
            consoleAliases: [],
            testModule: '@forelse/runtime-laravel-rust/tests',
        );
    }
}

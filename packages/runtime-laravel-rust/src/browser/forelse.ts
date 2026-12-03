import type { RuntimeManifest } from '@forelse/runtime-contract';
import { LaravelRustRuntime } from './LaravelRustRuntime.ts';

/**
 * Ce que ce paquet déclare au playground (voir `forelse.runtime` dans package.json). Le code Rust
 * est compilé par le serveur (POST /api/compilation) ; le navigateur n'exécute que le composant wasm.
 */
export default {
	id: 'laravel-rust-wasm',
	label: 'Laravel Rust',
	create: () => new LaravelRustRuntime(),
} satisfies RuntimeManifest;

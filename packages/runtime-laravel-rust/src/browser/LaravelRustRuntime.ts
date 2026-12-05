import { WorkerRuntime } from '@forelse/runtime-contract';
import workerUrl from './laravel-rust-worker.ts?worker&url';

/**
 * Le runtime Laravel Rust : le projet et le composant compilé dans un worker. Sans console ni base à inspecter :
 * la commande `laravel` n'existe pas dans le navigateur, et la base vit dans le composant. Compilé sur demande : la
 * page offre un bouton « Compiler ».
 */
export class LaravelRustRuntime extends WorkerRuntime {
	constructor() {
		super(workerUrl, 'laravel-rust-wasm', { label: 'Laravel Rust', commands: false, compile: true });
	}
}

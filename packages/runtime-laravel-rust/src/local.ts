/**
 * Compiler et charger sous Node, sans le serveur : Cargo sur cette machine (rust/compiler.sh), pour content:check
 * (bin/tests.ts) et les tests du paquet. Il faut Rust, la cible wasm32-wasip2, clang et les en-têtes wasi-libc,
 * et avoir lancé rust/preparer.sh une fois.
 */
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Shim } from './hote.ts';
import type { Chargeur, Compilateur, Compilation, EchecDeCompilation, Genre, Quoi } from './project.ts';

const SCRIPT = fileURLToPath(new URL('../rust/compiler.sh', import.meta.url));

/** Laravel Rust demande le projet préparé (crates corrigés) ; Rust sans framework, seulement Cargo et sa cible. */
export function rustPret(genre: Genre = 'laravel-rust'): boolean {
	if (genre === 'rust') return cibleWasi();
	return existsSync(fileURLToPath(new URL('../rust/projet/correctifs', import.meta.url)));
}

function cibleWasi(): boolean {
	try {
		return execFileSync('rustup', ['target', 'list', '--installed'], { encoding: 'utf8' }).split('\n').includes('wasm32-wasip2');
	} catch {
		return false;
	}
}

/** Compile dans un dossier par contenu : le même code n'est compilé qu'une fois. Une compilation à la fois. */
export class CompilateurLocal implements Compilateur {
	private file: Promise<unknown> = Promise.resolve();
	private readonly cache: string;
	private readonly genre: Genre;

	constructor(genre: Genre = 'laravel-rust', cache = join(tmpdir(), `forelse-${genre}`)) {
		this.genre = genre;
		this.cache = cache;
	}

	compiler(fichiers: Record<string, string>, quoi: Quoi): Promise<Compilation | EchecDeCompilation> {
		const suite = this.file.then(() => this.executer(fichiers, quoi));
		this.file = suite.catch(() => undefined);
		return suite;
	}

	private async executer(fichiers: Record<string, string>, quoi: Quoi): Promise<Compilation | EchecDeCompilation> {
		const empreinte = createHash('sha256').update(JSON.stringify(Object.entries(fichiers).sort())).digest('hex').slice(0, 32);
		const dossier = join(this.cache, empreinte);
		const sortie = join(dossier, 'sortie');
		const fait = quoi === 'app' ? join(sortie, 'app', 'app.js') : join(sortie, 'tests', '.fait');
		if (!existsSync(fait)) {
			const source = join(dossier, 'source');
			rmSync(source, { recursive: true, force: true });
			for (const [chemin, contenu] of Object.entries(fichiers)) {
				mkdirSync(dirname(join(source, chemin)), { recursive: true });
				writeFileSync(join(source, chemin), contenu);
			}
			const code = await new Promise<number>((resolve) => {
				execFile(SCRIPT, [source, sortie, quoi, this.genre], { maxBuffer: 1 << 26 }, (error) => resolve(error ? (typeof error.code === 'number' ? error.code : 1) : 0));
			});
			if (code !== 0) {
				const erreurs = join(sortie, 'erreurs.txt');
				return { ok: false, erreurs: existsSync(erreurs) ? readFileSync(erreurs, 'utf8') : `rust/compiler.sh : code ${code}` };
			}
			if (quoi === 'tests') writeFileSync(fait, '');
		}
		const url = (chemin: string) => pathToFileURL(join(sortie, chemin)).href;
		if (quoi === 'app') return { ok: true, app: url('app/app.js') };
		const tests = Object.fromEntries(readdirSync(join(sortie, 'tests'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => [e.name, url(`tests/${e.name}/${e.name}.js`)]));
		return { ok: true, tests };
	}
}

const modules = new Map<string, Promise<WebAssembly.Module>>();

export const chargeurLocal: Chargeur = {
	importer: (url) => import(url),
	// Chaque test tourne dans sa propre instance : le module compilé sert à toutes.
	module(url) {
		let module = modules.get(url);
		if (!module) modules.set(url, (module = WebAssembly.compile(readFileSync(fileURLToPath(url)))));
		return module;
	},
};

/** La version navigateur du shim WASI de jco, chargée par chemin : celle que le worker utilise. */
export async function shimNavigateur(): Promise<Shim> {
	// L'entrée Node du paquet (dist/nodejs/index.js) : sa version navigateur est à côté.
	const nodejs = dirname(createRequire(import.meta.url).resolve('@bytecodealliance/preview2-shim'));
	const index = await import(pathToFileURL(join(nodejs, '..', 'browser', 'index.js')).href);
	return index as unknown as Shim;
}

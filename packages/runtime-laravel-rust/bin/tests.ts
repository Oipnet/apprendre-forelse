/**
 * Lance les tests Rust d'un projet Laravel Rust (ou Rust sans framework) comme le playground, pour content:check (NodeModuleRunner) : le
 * projet est compilé en composants WebAssembly par Cargo sur cette machine (rust/compiler.sh), puis exécuté avec le
 * même hôte WASI que dans le navigateur. Sortie : JSON sur la sortie standard.
 *
 *     node --experimental-transform-types bin/tests.ts <dossier du projet> [fichiers de test…]
 *
 * Avec des fichiers en argument, seuls les tests de ces fichiers sont rapportés. FORELSE_FRAMEWORK (posée par
 * NodeModuleRunner) dit le framework de l'environnement : « rust » compile avec le projet Cargo sans framework.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { CompilateurLocal, chargeurLocal, rustPret, shimNavigateur } from '../src/local.ts';
import { LaravelRustProject, genreDe } from '../src/project.ts';

const [directory, ...only] = process.argv.slice(2);
if (!directory) {
	process.stderr.write('usage : bin/tests.ts <dossier du projet> [fichiers de test…]\n');
	process.exit(2);
}
const genre = genreDe(process.env.FORELSE_FRAMEWORK);
if (!rustPret(genre)) {
	process.stderr.write(genre === 'rust'
		? 'Rust et sa cible wasm32-wasip2 sont introuvables : rustup target add wasm32-wasip2.\n'
		: 'Projet Rust non préparé : npm run prepare:rust, dans packages/runtime-laravel-rust.\n');
	process.exit(1);
}

const root = resolve(directory);
const files: Record<string, Uint8Array> = {};
(function walk(dir: string) {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		const rel = relative(root, path);
		if (statSync(path).isDirectory()) {
			if (!['target', '.git', 'node_modules'].includes(rel)) walk(path);
		} else if (rel !== 'environment.yaml') {
			files[rel] = readFileSync(path);
		}
	}
})(root);

const wanted = new Set(only.map((file) => relative(root, resolve(root, file))));
const project = new LaravelRustProject(new CompilateurLocal(genre), chargeurLocal, await shimNavigateur(), files, { genre });
const result = await project.runTests();
const cases = result.cases.filter((c) => wanted.size === 0 || (c.file && wanted.has(c.file)));
process.stdout.write(`${JSON.stringify({
	exitCode: result.exitCode,
	output: result.output,
	cases: cases.map((c) => ({ ...c, file: c.file ? join(root, c.file) : undefined })),
})}\n`);
process.exit(0);

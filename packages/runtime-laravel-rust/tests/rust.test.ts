/**
 * Rust sans framework (environnement rust-1), sous Node : compilé par Cargo sur cette machine avec le projet
 * rust/projet-rust/, exécuté avec l'hôte WASI du navigateur. Sans la cible wasm32-wasip2, ces tests sont ignorés.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CompilateurLocal, chargeurLocal, rustPret, shimNavigateur } from '../src/local.ts';
import type { CompileProgress } from '@forelse/runtime-contract';
import { LaravelRustProject } from '../src/project.ts';

const environment = fileURLToPath(new URL('../../../environments/rust-1', import.meta.url));

function projectFiles(): Record<string, Uint8Array> {
	const files: Record<string, Uint8Array> = {};
	(function walk(dir: string) {
		for (const name of readdirSync(dir)) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (name !== 'environment.yaml') files[relative(environment, path)] = readFileSync(path);
		}
	})(environment);
	return files;
}

const text = (body: Uint8Array) => new TextDecoder().decode(body);
const compilateur = new CompilateurLocal('rust');

describe.skipIf(!rustPret('rust'))('Rust sans framework compilé en wasm', () => {
	const project = async () => new LaravelRustProject(compilateur, chargeurLocal, await shimNavigateur(), projectFiles(), { basePath: '/preview/abc', genre: 'rust' });

	it('montre dans l\'aperçu ce que le programme affiche, et son code de sortie s\'il échoue', async () => {
		const p = await project();
		const page = await p.request({ method: 'GET', url: '/preview/abc/', headers: {} });
		expect(page.status).toBe(200);
		expect(text(page.body)).toContain('Bonjour, le monde !');
		p.writeFile('src/main.rs', 'fn main() {\n    println!("avant");\n    std::process::exit(3);\n}\n');
		const sortie = text((await p.request({ method: 'GET', url: '/preview/abc/', headers: {} })).body);
		expect(sortie).toContain('avant');
		// Selon la version de Rust, un code non nul arrive tel quel ou ramené à 1 (WASI 0.2 sans exit-with-code).
		expect(sortie).toMatch(/code [13]\./);
		p.writeFile('src/main.rs', 'fn main() {\n    let v: Vec<u8> = Vec::new();\n    println!("{}", v[1]);\n}\n');
		expect(text((await p.request({ method: 'GET', url: '/preview/abc/', headers: {} })).body)).toContain('index out of bounds');
	});

	it('à la demande, l\'aperçu garde la dernière compilation jusqu\'à compile(), qui signale ses étapes', async () => {
		const etapes: CompileProgress[] = [];
		const p = new LaravelRustProject(compilateur, chargeurLocal, await shimNavigateur(), projectFiles(), { basePath: '/preview/abc', genre: 'rust', compileOnDemand: true, onCompile: (e) => etapes.push(e) });
		const apercu = async () => text((await p.request({ method: 'GET', url: '/preview/abc/', headers: {} })).body);
		expect(await apercu()).toContain('Bonjour, le monde !');
		p.writeFile('src/main.rs', 'fn main() {\n    println!("modifié");\n}\n');
		expect(await apercu()).toContain('Bonjour, le monde !');
		etapes.length = 0;
		expect((await p.compile()).ok).toBe(true);
		expect(await apercu()).toContain('modifié');
		expect(etapes.map((e) => e.phase)).toEqual(['queued', 'done']);
		p.writeFile('src/main.rs', 'fn main() {\n    inconnu();\n}\n');
		const echec = await p.compile();
		expect(echec.ok).toBe(false);
		expect(etapes.at(-1)).toMatchObject({ target: 'app', phase: 'failed' });
		expect(etapes.at(-1)!.errors).toContain('src/main.rs');
	});

	it('montre l\'erreur du compilateur, avec le fichier et la ligne', async () => {
		const p = await project();
		p.writeFile('src/lib.rs', 'pub fn saluer(nom: &str) -> String {\n    nom\n}\n');
		const page = await p.request({ method: 'GET', url: '/preview/abc/', headers: {} });
		expect(page.status).toBe(500);
		expect(text(page.body)).toContain('src/lib.rs:2');
	});

	it('lance les #[test] de tests/, un par instance, et donne le message de l\'assertion ratée', async () => {
		const p = await project();
		// L'environnement n'a pas de tests : ceux des exercices remplacent sa bibliothèque.
		p.writeFile('tests/saluer.rs', 'use app::saluer;\n\n#[test]\nfn on_salue_par_son_nom() {\n    assert_eq!(saluer("Léa"), "Bonjour, Léa !");\n}\n\n#[test]\nfn on_salue_en_anglais() {\n    assert_eq!(saluer("Ada"), "Hello, Ada!");\n}\n');
		const resultat = await p.runTests();
		const etats = Object.fromEntries(resultat.cases.map((c) => [c.name, c.status]));
		expect(etats).toEqual({ on_salue_par_son_nom: 'passed', on_salue_en_anglais: 'failed' });
		expect(resultat.cases.find((c) => c.status === 'failed')!.summary).toContain('Hello, Ada!');
	});

	it('rend chaque test à son fichier quand les fichiers de tests/ sont compilés ensemble', async () => {
		const p = await project();
		p.writeFile('tests/saluer.rs', 'use app::saluer;\n\n#[test]\nfn on_salue() {\n    assert_eq!(saluer("Léa"), "Bonjour, Léa !");\n}\n');
		p.writeFile('tests/autre.rs', '#[test]\nfn un_autre_fichier() {\n    assert_eq!(1 + 1, 3);\n}\n');
		const resultat = await p.runTests();
		expect(Object.fromEntries(resultat.cases.map((c) => [c.name, c.file]))).toEqual({ on_salue: 'tests/saluer.rs', un_autre_fichier: 'tests/autre.rs' });
		expect(resultat.cases.find((c) => c.status === 'failed')!.message).toContain('tests/autre.rs:3');
	});
});

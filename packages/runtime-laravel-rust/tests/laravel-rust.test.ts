/**
 * Le runtime de bout en bout, sous Node : l'environnement laravel-rust-1 compilé par Cargo sur cette machine
 * (rust/compiler.sh), exécuté avec l'hôte WASI du navigateur. Sans projet préparé (npm run prepare:rust),
 * ces tests sont ignorés.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CompilateurLocal, chargeurLocal, rustPret, shimNavigateur } from '../src/local.ts';
import { LaravelRustProject } from '../src/project.ts';

const environment = fileURLToPath(new URL('../../../environments/laravel-rust-1', import.meta.url));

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
const compilateur = new CompilateurLocal();

describe.skipIf(!rustPret())('Laravel Rust compilé en wasm', () => {
	const project = async () => new LaravelRustProject(compilateur, chargeurLocal, await shimNavigateur(), projectFiles(), { basePath: '/preview/abc' });

	it('sert les routes sous le préfixe de l\'aperçu, garde la base SQLite entre deux requêtes', async () => {
		const p = await project();
		const accueil = await p.request({ method: 'GET', url: '/preview/abc/', headers: {} });
		expect(accueil.status).toBe(200);
		expect(text(accueil.body)).toContain('Coursiers');
		// Sinon le navigateur refuse d'afficher l'aperçu, iframe d'une autre origine que la page.
		expect(accueil.headers['x-frame-options']).toBeUndefined();
		const json = { 'content-type': 'application/json', accept: 'application/json' };
		const cree = await p.request({ method: 'POST', url: '/preview/abc/api/coursiers', headers: json, body: new TextEncoder().encode('{"nom":"Ada"}') });
		expect(cree.status).toBe(201);
		const liste = await p.request({ method: 'GET', url: '/preview/abc/api/coursiers', headers: json });
		expect(JSON.parse(text(liste.body))[0].nom).toBe('Ada');
		expect((await p.request({ method: 'GET', url: '/preview/abc/rien', headers: {} })).status).toBe(404);
	});

	it('montre l\'erreur du compilateur, avec le fichier et la ligne', async () => {
		const p = await project();
		p.writeFile('src/routes/web.rs', 'use laravel::prelude::*;\n\npub fn routes(route: &mut Router) {\n    inconnu();\n}\n');
		const page = await p.request({ method: 'GET', url: '/preview/abc/', headers: {} });
		expect(page.status).toBe(500);
		expect(text(page.body)).toContain('src/routes/web.rs:4');
	});

	it('lance les tests de l\'apprenant, un par instance, et donne le message de l\'assertion ratée', async () => {
		const p = await project();
		p.writeFile('tests/coursiers.rs', p.readFile('tests/coursiers.rs')!.replace('assert_json_path("0.nom", "Margot")', 'assert_json_path("0.nom", "Margaux")'));
		const resultat = await p.runTests();
		const etats = Object.fromEntries(resultat.cases.map((c) => [c.name, c.status]));
		expect(etats).toEqual({ on_enregistre_un_coursier: 'failed', un_nom_trop_court_est_refuse: 'passed', un_coursier_inconnu_renvoie_404: 'passed' });
		expect(resultat.cases.find((c) => c.status === 'failed')!.summary).toContain('Margaux');
	});
});

/**
 * Worker Laravel Rust : le « serveur » de l'aperçu des parcours Laravel Rust. Il tient les fichiers du projet,
 * fait compiler le code Rust par le serveur du site quand il change, et sert l'aperçu avec le composant obtenu.
 */
import * as shim from '@bytecodealliance/preview2-shim';
import { unzipSync } from 'fflate';
import { serveRuntime, type BootProgress, type CompileProgress, type EnvironmentSpec, type HttpRequest, type HttpResponse, type Runtime } from '@forelse/runtime-contract';
import type { Shim } from '../hote.ts';
import { catalogue, type Messages } from '../i18n/index.ts';
import { LaravelRustProject, genreDe, type Chargeur } from '../project.ts';
import { CompilateurServeur } from './serveur.ts';

let project: LaravelRustProject | undefined;
/** Les textes, dans la langue de la page (option « locale » du démarrage) : le français avant le démarrage. */
let m: Messages = catalogue('fr');

function ready(): LaravelRustProject {
	if (!project) throw new Error(m.boot.notStarted);
	return project;
}

const modules = new Map<string, Promise<WebAssembly.Module>>();

const chargeur: Chargeur = {
	importer: (url) => import(/* @vite-ignore */ url),
	// Chaque test tourne dans sa propre instance : le module compilé sert à toutes.
	module(url) {
		let module = modules.get(url);
		if (!module) {
			module = WebAssembly.compileStreaming(fetch(url));
			modules.set(url, module);
			module.catch(() => modules.delete(url));
		}
		return module;
	},
};

const api: Runtime = {
	async boot(env: EnvironmentSpec, onProgress?: (p: BootProgress) => void, onCompileProgress?: (p: CompileProgress) => void) {
		m = catalogue(env.options?.locale);
		// Le même runtime sert Laravel Rust et Rust sans framework (rust-1) : seul le projet Cargo du serveur change.
		const genre = genreDe(env.framework?.id);
		const nom = genre === 'rust' ? 'Rust' : 'Laravel Rust';
		onProgress?.({ step: 'download', ratio: null, label: m.boot.unpacking(nom) });
		const archive = await fetch(env.archiveUrl).then((r) => {
			if (!r.ok) throw new Error(m.boot.archiveMissing(r.status));
			return r.arrayBuffer();
		});
		const files = Object.fromEntries(Object.entries(unzipSync(new Uint8Array(archive))).filter(([path]) => !path.endsWith('/')));
		onProgress?.({ step: 'boot', ratio: null, label: m.boot.starting(nom) });
		// L'adresse de compilation vient de la page (elle dépend de la langue : /en/api/compilation).
		const url = env.options?.compilationUrl ?? new URL('/api/compilation', self.location.href).href;
		project = new LaravelRustProject(new CompilateurServeur(url, m, genre), chargeur, shim as unknown as Shim, files, {
			basePath: env.previewBasePath,
			locale: env.options?.locale,
			genre,
			// Le playground ne recompile que sur demande (bouton « Compiler »), et montre chaque étape.
			compileOnDemand: true,
			onCompile: onCompileProgress,
		});
	},

	async writeFile(path, content) {
		ready().writeFile(path, content);
	},

	async writeFiles(files) {
		for (const [path, content] of Object.entries(files)) ready().writeFile(path, content);
	},

	async readFile(path) {
		return ready().readFile(path);
	},

	async listFiles() {
		return ready().listFiles();
	},

	async deleteFile(path) {
		ready().deleteFile(path);
	},

	async request(request: HttpRequest): Promise<HttpResponse> {
		return ready().request(request);
	},

	async runTests(grading) {
		return ready().runTests(grading);
	},

	async compile() {
		return ready().compile();
	},

	// Pas de runCommand : la console `laravel` n'est pas compilée dans le composant du navigateur.
};

serveRuntime(api);

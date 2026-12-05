import { PING, type OptionalWorkerMethod, type WorkerArgs, type WorkerCall, type WorkerMessage, type WorkerMethod, type WorkerResult } from './protocol.ts';
import type { BootProgress, CompileProgress, EnvironmentSpec } from './runtime.ts';

type WorkerFunction<M extends WorkerMethod> = M extends 'boot'
	? (env: EnvironmentSpec, onProgress: (progress: BootProgress) => void, onCompileProgress: (progress: CompileProgress) => void) => Promise<void>
	: (...args: WorkerArgs[M]) => Promise<WorkerResult[M]>;

/**
 * Ce que le worker expose : chaque méthode du Runtime, avec ses arguments tels qu'ils voyagent ; les
 * facultatives peuvent manquer. `boot` reçoit en plus de quoi signaler à la page sa progression, et celle des
 * compilations qui suivront (runtimes compilés).
 */
export type WorkerApi = { [M in Exclude<WorkerMethod, OptionalWorkerMethod>]: WorkerFunction<M> } & { [M in OptionalWorkerMethod]?: WorkerFunction<M> };

/** Le côté worker de postMessage : `self` dans un worker, une doublure dans les tests. */
export interface WorkerEndpoint {
	addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
	postMessage(message: WorkerMessage, transfer: Transferable[]): void;
}

/** Les méthodes qu'un worker sert : toutes celles du contrat (le type oblige à n'en oublier aucune). */
const METHODS: Record<WorkerMethod, true> = {
	boot: true,
	writeFile: true,
	writeFiles: true,
	readFile: true,
	listFiles: true,
	deleteFile: true,
	request: true,
	runTests: true,
	compile: true,
	runCommand: true,
	inspectDatabase: true,
	setSecrets: true,
};

export interface ServeOptions {
	/**
	 * Les corps de réponse que renvoie `request` sont des copies neuves, que le runtime ne garde pas :
	 * ils sont alors transférés à la page plutôt que copiés. À ne pas activer si une réponse peut porter un
	 * tableau que le runtime (ou le code de l'apprenant) conserve : le transfert le viderait.
	 */
	transferResponseBodies?: boolean;
}

/**
 * Sert un runtime dans un worker : le répartiteur que les workers de tous les runtimes partagent.
 *
 * Les appels s'exécutent un par un, dans l'ordre d'arrivée. Traités en parallèle, ils se croisaient :
 * une écriture arrivée pendant la notation par mutants était écrasée par la restauration du code d'origine,
 * une frappe arrivée pendant une commande console passait pour une modification de la commande.
 * Le battement de cœur (PING) ne passe pas par cette file : il répond aussitôt, y compris pendant un long
 * run de tests, et c'est ce qui dit à la page que le worker est occupé plutôt que bloqué.
 */
export function serveRuntime(api: WorkerApi, options: ServeOptions = {}, endpoint: WorkerEndpoint = self as unknown as WorkerEndpoint): void {
	let queue = Promise.resolve();
	const progress = (p: BootProgress) => endpoint.postMessage({ type: 'progress', progress: p }, []);
	// Hors de la file : la progression d'une compilation arrive pendant l'appel qui la fait.
	const compileProgress = (p: CompileProgress) => endpoint.postMessage({ type: 'compile', progress: p }, []);
	endpoint.addEventListener('message', (event: MessageEvent<WorkerCall | typeof PING>) => {
		const data = event.data;
		if (data === PING) return endpoint.postMessage({ type: 'pong' }, []);
		queue = queue.then(() => answer(data));
	});

	async function answer(call: WorkerCall) {
		try {
			const result = await invoke(call);
			const transfer = options.transferResponseBodies && call.method === 'request' ? transferable((result as WorkerResult['request']).body) : [];
			endpoint.postMessage({ type: 'result', id: call.id, result }, transfer);
		} catch (error) {
			endpoint.postMessage({ type: 'error', id: call.id, error: error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error) }, []);
		}
	}

	function invoke<M extends WorkerMethod>(call: WorkerCall<M>): Promise<WorkerResult[M]> {
		// Le message vient d'une autre page du même site, mais rien ne garantit qu'il nomme une vraie méthode.
		// Une méthode du contrat seulement : l'api peut être une instance de classe, dont le prototype porte aussi toString.
		const method = (Object.hasOwn(METHODS, call.method) ? api[call.method] : undefined) as ((...args: unknown[]) => Promise<WorkerResult[M]>) | undefined;
		if (typeof method !== 'function') {
			return Promise.reject(new Error(`Méthode inconnue du runtime : ${String(call.method)}.`));
		}
		// Appelée sur l'api : un runtime peut être une instance de classe, dont les méthodes lisent `this`.
		return call.method === 'boot' ? method.call(api, ...call.args, progress, compileProgress) : method.apply(api, call.args);
	}
}

/**
 * Le tampon d'un corps, s'il peut être cédé : il doit lui appartenir en entier. Une vue sur la mémoire de
 * WebAssembly (ou sur un tampon plus grand) ne se transfère pas ; elle est copiée, comme avant.
 */
function transferable(body: Uint8Array): Transferable[] {
	const buffer = body.buffer;
	return buffer instanceof ArrayBuffer && body.byteOffset === 0 && body.byteLength === buffer.byteLength ? [buffer] : [];
}

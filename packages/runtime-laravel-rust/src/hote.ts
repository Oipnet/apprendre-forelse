/**
 * L'hôte WASI des composants Laravel Rust : ce que le code Rust appelle pour l'heure, le hasard, la sortie
 * standard. On part de l'implémentation navigateur de jco (@bytecodealliance/preview2-shim), avec deux
 * remplacements :
 *
 *  - les attentes sont synchrones. Le composant est appelé sans JSPI : quand Tokio n'a plus rien à faire, il
 *    attend un minuteur (un `tokio::time::sleep` de l'apprenant) avec `wasi:io/poll`. La version du shim
 *    renvoie une promesse et laisse un setTimeout qui lève une erreur après coup ; ici, on attend l'échéance sur
 *    place, d'après l'horloge, comme le ferait un serveur bloqué sur un sleep ;
 *  - la sortie standard et les arguments sont propres à chaque instance (tests, journaux de l'aperçu).
 *
 * Le shim est passé en paramètre : sa version navigateur, importée par le worker, ou la même chargée par
 * chemin sous Node (bin/tests.ts).
 */

/** Ce qu'on utilise du shim (dist/browser/index.js), avec createCli de dist/browser/cli.js. */
export interface Shim {
	cli: Record<string, unknown> & { createCli(config: CliConfig): Record<string, unknown> };
	clocks: { monotonicClock: Record<string, unknown>; wallClock: unknown };
	filesystem: Record<string, unknown>;
	io: Record<string, unknown> & { pollableCreate(source?: { ready(): boolean; wait(): Promise<void> }): Pollable };
	random: Record<string, unknown>;
	sockets: Record<string, unknown>;
}

interface Pollable {
	ready(): boolean;
}

interface CliConfig {
	arguments?: string[];
	environment?: Record<string, string>;
	stdout?: StreamSink;
	stderr?: StreamSink;
}

interface StreamSink {
	write(contents: Uint8Array): void;
	flush(): void;
	blockingFlush(): void;
}

export interface HoteOptions {
	/** argv du programme (le premier est son nom). */
	arguments?: string[];
	environment?: Record<string, string>;
	/** Sortie standard et d'erreur, ligne par ligne. */
	onOutput?: (text: string) => void;
}

/** Une attente plus longue ne finit jamais d'elle-même : on rend la main (le composant revérifie). */
const ATTENTE_MAX_MS = 30_000;

/** Les imports d'un composant transpilé par jco (`instantiate(getCoreModule, imports)`). */
export function hote(shim: Shim, options: HoteOptions = {}): Record<string, unknown> {
	const sortie = sink(options.onOutput);
	const cli = shim.cli.createCli({
		arguments: options.arguments ?? ['app'],
		environment: options.environment ?? {},
		stdout: sortie,
		stderr: sortie,
	});
	const echeance = (ms: number): Pollable => shim.io.pollableCreate({ ready: () => performance.now() >= ms, wait: () => new Promise((r) => setTimeout(r, Math.max(0, ms - performance.now()))) });
	const monotonicClock = {
		...shim.clocks.monotonicClock,
		subscribeDuration: (duration: bigint) => echeance(performance.now() + Number(duration) / 1e6),
		subscribeInstant: (instant: bigint) => echeance(Number(instant) / 1e6),
	};
	const poll = {
		// Pollable, la classe : jco la reçoit avec l'interface.
		...(shim.io.poll as Record<string, unknown>),
		poll(list: Pollable[]): Uint32Array {
			const limite = performance.now() + ATTENTE_MAX_MS;
			for (;;) {
				const prets = list.flatMap((p, i) => (p.ready() ? [i] : []));
				if (prets.length || performance.now() > limite) return new Uint32Array(prets.length ? prets : list.map((_, i) => i));
			}
		},
	};
	const groupes: Record<string, Record<string, unknown>> = {
		'wasi:cli': cli,
		'wasi:clocks': { ...shim.clocks, monotonicClock },
		'wasi:filesystem': shim.filesystem,
		'wasi:io': { ...shim.io, poll },
		'wasi:random': shim.random,
		'wasi:sockets': shim.sockets,
	};
	const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
	// jco demande chaque interface par son nom complet (« wasi:io/poll@0.2.12 ») : on répond pour toute version.
	return new Proxy({}, {
		get(_, cle) {
			const [paquet, iface] = String(cle).replace(/@.*$/, '').split('/');
			return groupes[paquet]?.[camel(iface ?? '')];
		},
		has: () => true,
	});
}

function sink(onOutput?: (text: string) => void): StreamSink {
	const decoder = new TextDecoder();
	let reste = '';
	const emettre = (final: boolean) => {
		const lignes = reste.split('\n');
		reste = final ? '' : (lignes.pop() ?? '');
		for (const ligne of lignes) if (ligne || !final) onOutput?.(ligne);
	};
	return {
		write(contents) {
			reste += decoder.decode(contents, { stream: true });
			emettre(false);
		},
		flush: () => emettre(true),
		blockingFlush: () => emettre(true),
	};
}

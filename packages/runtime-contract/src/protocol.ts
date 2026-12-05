import type { BootProgress, CompileProgress, EnvironmentSpec, Runtime } from './runtime.ts';

/**
 * Méthodes exposées par un worker : exactement celles du Runtime, sauf les abonnements (redémarrages, progression
 * des compilations), locaux à la page : la progression arrive par des messages `compile`.
 */
export type WorkerMethod = Exclude<keyof Runtime, 'onRestart' | 'onCompileProgress'>;

/** Les méthodes qu'un runtime peut ne pas avoir (runCommand, inspectDatabase) : un worker peut ne pas les servir. */
export type OptionalWorkerMethod = { [M in WorkerMethod]-?: undefined extends Runtime[M] ? M : never }[WorkerMethod];

/**
 * Les arguments de chaque méthode, tels qu'ils voyagent. Sans fonction : le suivi du boot passe par des
 * messages `progress`, et serveRuntime rend au runtime son `onProgress` côté worker.
 */
export type WorkerArgs = { [M in WorkerMethod]: M extends 'boot' ? [env: EnvironmentSpec] : Parameters<NonNullable<Runtime[M]>> };

/** Le résultat de chaque méthode, une fois la promesse résolue. */
export type WorkerResult = { [M in WorkerMethod]: Awaited<ReturnType<NonNullable<Runtime[M]>>> };

/** Un appel : la méthode et ses arguments vont ensemble, ce qui permet de l'exécuter sans transtypage. */
export type WorkerCall<M extends WorkerMethod = WorkerMethod> = { [K in M]: { id: number; method: K; args: WorkerArgs[K] } }[M];

/**
 * Le battement de cœur : tant qu'un appel attend, la page l'envoie chaque seconde, et le worker répond
 * `pong` aussitôt, avant tout `await`. Un worker coincé dans une boucle infinie ne répond plus : c'est
 * ainsi que WorkerRuntime le distingue d'un worker simplement occupé.
 */
export const PING = 'forelse:ping';

export type WorkerMessage =
	| { type: 'result'; id: number; result: unknown }
	| { type: 'error'; id: number; error: string }
	| { type: 'progress'; progress: BootProgress }
	| { type: 'compile'; progress: CompileProgress }
	| { type: 'pong' };

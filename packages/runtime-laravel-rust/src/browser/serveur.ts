/**
 * Le compilateur du navigateur : le serveur du site (POST /api/compilation, voir
 * platform/src/Compilation). Le code est compilé dans un conteneur à part ; la réponse arrive tout de suite si
 * ce code a déjà été compilé, sinon par Mercure (le hub de FrankenPHP) quand le compilateur a fini. En attendant,
 * l'étape et la sortie du compilateur arrivent par le même chemin. Si Mercure ne répond pas (ou n'est pas configuré),
 * on interroge l'adresse de suivi chaque seconde.
 */
import type { Compilateur, Compilation, EchecDeCompilation, Genre, Quoi, Suivi } from '../project.ts';
import type { Messages } from '../i18n/index.ts';

/** Ce que répond le serveur, à la demande comme dans l'événement Mercure. */
type Etat =
	| { etat: 'pret'; app?: string; tests?: Record<string, string> }
	| { etat: 'erreur'; erreurs: string }
	| { etat: 'en-cours'; suivi: string; hub?: string; sujet?: string; position?: number; etape?: Suivi['etape']; journal?: string };

const DELAI_MAX_MS = 180_000;
const SUIVI_MS = 1_000;

export class CompilateurServeur implements Compilateur {
	private readonly url: string;
	private readonly m: Messages;
	private readonly genre: Genre;

	constructor(url: string, m: Messages, genre: Genre = 'laravel-rust') {
		this.url = url;
		this.m = m;
		this.genre = genre;
	}

	async compiler(fichiers: Record<string, string>, quoi: Quoi, onSuivi?: (suivi: Suivi) => void): Promise<Compilation | EchecDeCompilation> {
		const reponse = await this.joindre(this.url, {
			method: 'POST',
			headers: { accept: 'application/json', 'content-type': 'application/json' },
			body: JSON.stringify({ quoi, fichiers, projet: this.genre }),
			credentials: 'same-origin',
		});
		const etat = await this.lire(reponse);
		if (etat.etat !== 'en-cours') return this.resultat(etat);
		const suivre = (en: Extract<Etat, { etat: 'en-cours' }>) => onSuivi?.({ position: en.position, etape: en.etape, journal: en.journal });
		suivre(etat);
		return this.resultat(await this.attendre(etat, suivre));
	}

	/**
	 * Un fetch qui n'aboutit pas (réseau coupé, requête refusée par la CSP du worker) lève un TypeError
	 * « Failed to fetch » qui n'explique rien à l'élève : on le remplace par un message lisible, la cause en dessous.
	 */
	private async joindre(url: string, init: RequestInit): Promise<Response> {
		try {
			return await fetch(url, init);
		} catch (error) {
			throw new Error(this.m.compilation.reseau, { cause: error });
		}
	}

	private async lire(reponse: Response): Promise<Etat> {
		if (reponse.status === 401) throw new Error(this.m.compilation.session);
		if (!reponse.ok) {
			// Le serveur explique ses refus (débit dépassé, fichier refusé…) dans `detail`.
			const detail = await reponse.json().then((e: { detail?: string }) => e.detail).catch(() => undefined);
			throw new Error(this.m.compilation.unavailable(detail || this.m.compilation.http(reponse.status)));
		}
		return (await reponse.json()) as Etat;
	}

	/** Le premier qui parle : l'événement Mercure, ou l'adresse de suivi interrogée régulièrement. */
	private attendre(enCours: Extract<Etat, { etat: 'en-cours' }>, onEnCours: (etat: Extract<Etat, { etat: 'en-cours' }>) => void): Promise<Etat> {
		return new Promise((resolve, reject) => {
			let fini = false;
			let source: EventSource | null = null;
			let minuteur: ReturnType<typeof setTimeout> | undefined;
			const finir = (etat: Etat | Error) => {
				if (fini) return;
				fini = true;
				source?.close();
				clearTimeout(minuteur);
				clearTimeout(limite);
				if (etat instanceof Error) reject(etat);
				else resolve(etat);
			};
			const limite = setTimeout(() => finir(new Error(this.m.compilation.timeout)), DELAI_MAX_MS);
			if (enCours.hub && enCours.sujet && typeof EventSource !== 'undefined') {
				const hub = new URL(enCours.hub, location.href);
				hub.searchParams.append('topic', enCours.sujet);
				source = new EventSource(hub);
				source.onmessage = (evenement) => {
					try {
						const etat = JSON.parse(evenement.data) as Etat;
						if (etat.etat !== 'en-cours') finir(etat);
						else if (!fini) onEnCours(etat);
					} catch {
						// un message illisible : le suivi prendra le relais
					}
				};
			}
			const suivre = async () => {
				if (fini) return;
				try {
					const etat = await this.lire(await this.joindre(enCours.suivi, { headers: { accept: 'application/json' }, credentials: 'same-origin' }));
					if (etat.etat !== 'en-cours') return finir(etat);
					if (!fini) onEnCours(etat);
				} catch (error) {
					return finir(error instanceof Error ? error : new Error(String(error)));
				}
				minuteur = setTimeout(suivre, SUIVI_MS);
			};
			minuteur = setTimeout(suivre, SUIVI_MS);
		});
	}

	private resultat(etat: Etat): Compilation | EchecDeCompilation {
		if (etat.etat === 'erreur') return { ok: false, erreurs: etat.erreurs };
		if (etat.etat !== 'pret') throw new Error(this.m.compilation.timeout);
		const absolue = (url: string) => new URL(url, location.href).href;
		return {
			ok: true,
			app: etat.app ? absolue(etat.app) : undefined,
			tests: etat.tests ? Object.fromEntries(Object.entries(etat.tests).map(([nom, url]) => [nom, absolue(url)])) : undefined,
		};
	}
}

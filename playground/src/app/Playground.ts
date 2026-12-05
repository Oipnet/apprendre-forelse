import type { CompletionIndex } from '../editor/completion';
import { PreviewBridge } from '../preview/bridge';
import type { CommandResult, Runtime } from '@forelse/runtime-contract';
import '../runtime/builtin';
import { createRuntime, runtimeLabel } from '../runtime/registry';
import { apresDemarrage } from './attente';
import { ConsolePanel } from './console';
import { DatabasePanel } from './database';
import { cheminsExplicites, estModifiable } from './editable';
import { Emitter, Mailbox } from './emitter';
import { undoToast } from './dialogs';
import { FeedbackDialog } from './feedback';
import { PaneFolding, type Foldable } from './folding';
import { shareDialog } from './share';
import { HintsAndSolution } from './HintsAndSolution';
import { escapeHtml } from './html';
import { layout } from './layout';
import { bindRetry, bootFailureActionsHtml, bootKey, firstLoadNote, loadErrorHtml, suivreDemarrage } from './boot';
import { MentorClient, errorTextOf, hasPhpFatalError, stripAnsi } from './mentor';
import { MentorPanel } from './MentorPanel';
import { m } from '../i18n';
import { mesurer } from '../mesure';
import { suggestDesktop } from './mobile';
import { bindPaneTabs, bindWorkpanes, bootProgress, fitEditor } from './panes';
import { ApiProgressStore, LocalProgressStore, type ProgressStore, type SavedProgress } from './progress';
import { ProjectFilesController } from './ProjectFilesController';
import { RequestsPanel } from './requests';
import { changedFiles, decodeFragment, encodeFragment, NEW_PROJECT, withFragment } from './scratch';
import { scratchShareDialog } from './scratch-share';
import { composerRequest, knownPackages, Packages, packagesDialog, parseCatalog, parseInvalidation, readSelection, requiredPackages, writeSelection } from './packages';
import { ExerciseSession } from './session';
import { modifierLabel, shortcutOf, shortcutsHelpHtml, type Shortcut } from './shortcuts';
import { StepsController } from './steps';
import { SuccessPanel } from './SuccessPanel';
import { Guide } from './guide';
import { TestResultsView } from './TestResultsView';
import { ApiKeyPanel, redactSecrets } from './api-key';
import { bindRunButton } from './run';
import { CompilationDialog } from './compilation';
import { ScratchOfferBanner } from './scratch-offer';
import { statusBar } from './status';
import type { ExercisePayload, PlaygroundConfig } from './types';

/** « Exécuter » n'attend pas plus longtemps une page de l'aperçu qui ne se charge pas. */
const RELOAD_TIMEOUT_MS = 30_000;

/** Monte l'environnement d'exercice complet dans `root`. */
export async function mountPlayground(root: HTMLElement, config: PlaygroundConfig) {
	const metrics: Record<string, number> = {};
	const t0 = performance.now();
	const mark = (name: string) => (metrics[name] = Math.round(performance.now() - t0));
	// Monaco pèse plusieurs Mo : importé statiquement, il se téléchargeait avant même que le worker ne démarre.
	// Il arrive maintenant pendant que PHP démarre, et n'est attendu qu'au moment de créer l'éditeur.
	const editeur = Promise.all([import('../editor/monaco'), import('../editor/completion'), import('./diff')]);
	editeur.catch(() => {}); // attendu plus bas : son échec éventuel s'y affiche

	const response = await fetch(config.exerciseUrl, { headers: { accept: 'application/json' }, credentials: 'same-origin' }).catch(() => null);
	if (!response?.ok) {
		root.innerHTML = loadErrorHtml(response?.status ?? null, config.loginUrl);
		bindRetry(root);
		return;
	}
	const exercise = (await response.json()) as ExercisePayload;
	// Ce que le moteur sait du framework : le playground le lit, il ne le redéclare pas (voir FrameworkProfile).
	const framework = exercise.environment.framework;
	/** La console du projet, telle qu'un développeur la tape dans son terminal. */
	const consoleName = framework.console;
	const practice = config.context === 'practice';
	/** Le bac à sable : ni objectif ni test, un brouillon dans le navigateur, et le code partagé par l'adresse (scratch.ts). */
	const scratch = config.context === 'scratch';
	// Un invité joue la Pratique (sans parcours : clé `formation:null/<id>`, reprise telle quelle par entries/site.ts).
	// Le brouillon du bac à sable a sa propre clé : il n'a rien à remonter sur un compte.
	const progress: ProgressStore =
		config.progress.mode === 'api'
			? new ApiProgressStore(config.progress.url)
			: new LocalProgressStore(scratch ? `forelse:bac-a-sable:${exercise.id}` : `formation:${exercise.trackId}/${exercise.id}`, exercise.xp);
	/** Le code arrivé par un lien partagé : il remplace le brouillon, et l'aperçu attend qu'on accepte de l'exécuter. */
	const shared = scratch ? decodeFragment(location.hash) : null;
	/** « #nouveau » (les cartes de /bac-a-sable) : un projet vierge, le brouillon reste repris en un clic. */
	const fresh = scratch && !shared && location.hash === `#${NEW_PROJECT}`;
	/** Ce qui identifie l'exercice dans la mesure d'audience : du contenu public, rien de l'apprenant. */
	const mesure = { exercice: exercise.id, parcours: scratch ? 'bac-a-sable' : (exercise.trackId ?? 'pratique') };

	root.innerHTML = layout(exercise, config);
	const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;

	// L'aide « Raccourcis clavier » : lisible dès l'affichage, même si le démarrage échoue ensuite.
	const mod = modifierLabel(navigator.platform);
	const help = document.createElement('dialog');
	help.className = 'feedback shortcuts';
	help.setAttribute('aria-labelledby', 'shortcuts-title');
	help.innerHTML = shortcutsHelpHtml(mod, navigator.platform);
	root.append(help);
	help.querySelector('[data-close]')!.addEventListener('click', () => help.close());
	$('#shortcuts').addEventListener('click', () => help.showModal());
	// Partager l'exercice : comme l'aide, utilisable même si le démarrage échoue. La boîte propose aussi le partage du
	// système quand le navigateur en a un.
	if (config.share && !scratch) {
		const share = config.share.invite;
		const embed = config.share.embed ?? null;
		$<HTMLButtonElement>('#share').addEventListener('click', () => shareDialog(root, share, m.layout.shareTitle, mesure, embed));
	}
	const status = statusBar($('.status'));
	// Sur un téléphone : proposer de reprendre sur ordinateur, sans empêcher de continuer ici (mobile.ts).
	suggestDesktop(root, exercise.title, mesure);

	// --- Petits écrans : un volet à la fois, explorateur replié, éditeur compact -------------
	const narrow = window.matchMedia('(max-width: 800px)');
	const compact = window.matchMedia('(max-width: 1100px)');
	const showWorkpane = bindWorkpanes(root, narrow);
	// --- Écrans plus larges : consignes et aperçu repliables, état retenu pour tous les exercices ---
	const folding = new PaneFolding(root, narrow, compact, (() => {
		try {
			return localStorage;
		} catch {
			return null; // stockage bloqué : tout ouvert, rien de retenu
		}
	})(), (volet: Foldable, replie: boolean) => mesurer('volet-replie', { ...mesure, volet, replie }));
	/** Amène l'apprenant sur un volet : celui du petit écran, et les consignes rouvertes si elles étaient repliées. */
	const revealPane = (pane: 'brief' | 'code') => {
		showWorkpane(pane);
		if (pane === 'brief') folding.open('brief');
	};

	// --- Le mentor (comptes seulement, et si le serveur a une clé d'API) -------------------
	const mentor = new MentorPanel(root, config.mentor ? new MentorClient(config.mentor) : null, () => revealPane('brief'));

	// --- Runtime et aperçu isolé ---------------------------------------------------------
	// La page se monte sans attendre PHP : consignes, éditeur et explorateur s'affichent tout de suite, et chaque appel
	// au runtime (frappes, lecture d'un fichier, aperçu) attend `demarre` : PHP prêt, projet de départ écrit. Seuls le
	// bouton Exécuter et la mise en route de l'aperçu attendent la fin de tout le démarrage.
	// Le réseau vers les API d'IA : seulement pour un environnement qui le déclare, et jamais dans le bac à sable, dont le
	// code peut venir d'un lien partagé par quelqu'un d'autre.
	const reseau = !scratch && framework.runtime === 'php-wasm' && Boolean(exercise.environment.network?.length);
	const moteur = createRuntime(reseau ? 'php-wasm-network' : framework.runtime);
	let demarrer!: (etapes: Promise<void>) => void;
	const demarre = new Promise<void>((resolve) => (demarrer = resolve));
	demarre.catch(() => {}); // l'échec s'affiche plus bas, dans l'écran de démarrage
	const runtime = apresDemarrage(moteur, demarre);
	// Parcours IA : la clé de l'apprenant, donnée à l'aperçu et à la console (jamais aux tests), et retirée de ce qu'on
	// envoie au mentor.
	const cleApi = reseau
		? new ApiKeyPanel(root, $<HTMLButtonElement>('#api-key'), exercise.environment.network!, runtime, (() => {
				try {
					return sessionStorage;
				} catch {
					return null;
				}
			})())
		: null;
	const sansCle = (texte: string) => (cleApi ? redactSecrets(texte, cleApi.current()) : texte);
	// Bac à sable PHP : les paquets Composer du catalogue (packages.ts), ceux du lien partagé ou ceux laissés la dernière fois.
	const stockage = (() => {
		try {
			return localStorage;
		} catch {
			return null;
		}
	})();
	const catalogue = scratch ? (config.scratch?.packages ?? null) : null;
	// Le même catalogue sert `composer require` dans la console, bac à sable comme exercices (environnement sans framework).
	const catalogueUrl = catalogue?.url ?? exercise.environment.packagesUrl ?? null;
	const paquets: Promise<Packages | null> = catalogueUrl
		? fetch(catalogueUrl)
				.then((response) => (response.ok ? response.json() : null))
				.then((data: unknown) => new Packages(parseCatalog(data), new URL(catalogueUrl, location.href), moteur, undefined, parseInvalidation(data)))
				.catch(() => null)
		: Promise.resolve(null);
	const urlInput = $<HTMLInputElement>('#url');
	// La console est créée plus bas : les messages de l'aperçu arrivés avant sont gardés en attente.
	const messagesDeLApercu = new Mailbox<[level: 'warn' | 'error', message: string]>();
	const versLaConsole = (level: 'warn' | 'error', message: string) => messagesDeLApercu.post([level, message]);
	/**
	 * Le composer.json suit les paquets posés hors de la console (bouton 📦, lien partagé), comme après un
	 * `composer require` : le projet téléchargé les retrouve avec un `composer install`.
	 */
	const declarerDansComposerJson = async (moteurPhp: Pick<Runtime, 'runCommand'>, action: 'require' | 'remove', noms: string[]): Promise<CommandResult | null> => {
		if (!noms.length || !moteurPhp.runCommand || !framework.rawCommands?.includes('composer')) return null;
		const resultat = await moteurPhp.runCommand(['composer', action, ...noms, '--quiet']);
		if (resultat.exitCode !== 0) versLaConsole('error', resultat.output);
		return resultat;
	};
	// L'onglet « Base », créé plus bas : chaque réponse de l'aperçu peut avoir changé la base.
	let base: DatabasePanel | null = null;
	// L'encart du parcours, sous l'aperçu du bac à sable : il compte les exécutions réussies (scratch-offer.ts).
	const offre = scratch && config.scratch?.offer ? new ScratchOfferBanner($('.pane-preview'), config.scratch.offer, mesure) : null;
	// Les rechargements qui attendent que la page de l'aperçu soit affichée (voir reload).
	let affichee: Array<() => void> = [];
	const pageAffichee = () => {
		const attentes = affichee;
		affichee = [];
		attentes.forEach((resoudre) => resoudre());
	};
	const bridge = new PreviewBridge(runtime, $<HTMLIFrameElement>('#frame'), config.sandboxUrl, {
		onConsole: versLaConsole,
		onNavigated: (path) => {
			urlInput.value = path || '/';
			$('#preview-frozen').hidden = true;
			pageAffichee();
		},
		// Envoyé à chaque chargement, même quand la page a quitté le bac à sable (lien externe) et n'a pas de « navigated ».
		onTitle: (title) => {
			$('#pagetab-title').textContent = title;
			$('#pagetab').hidden = !title;
			pageAffichee();
		},
		// Une boucle infinie dans le code de la page (onMounted, watch, clic…) gèle l'aperçu : le relais est
		// recréé, mais la page n'est pas rechargée, elle retomberait dans la boucle. La prochaine modification,
		// ou ⟳, la recharge.
		onFrozen: () => {
			pageAffichee();
			$('#preview-frozen').hidden = false;
			status(m.playground.previewFrozen, 'ko');
			versLaConsole('error', m.playground.previewFrozenConsole);
		},
		onRecovered: () => status(m.playground.previewRecovered, 'idle'),
		onRestartFailed: (message) => {
			status(m.playground.previewRestartFailed, 'ko');
			versLaConsole('error', m.preview.relayError(message));
		},
		onResponse: (request, res) => {
			const path = request.url.slice(bridge.base.length) || '/';
			$('#requestlog').innerHTML = `<span class="method">${escapeHtml(request.method)}</span> ${escapeHtml(path)} <span class="code c${String(res.status)[0]}">${res.status}</span> · ${Math.round(res.durationMs)} ms`;
			if (!metrics.firstRequest) mark('firstRequest');
			base?.changed();
			offre?.response(res.status);
			// Une réponse en erreur : le mentor peut l'expliquer (si l'apprenant a un compte).
			const contentType = res.headers['content-type']?.[0];
			const enErreur = res.status >= 500 || hasPhpFatalError(res.body, contentType);
			mentor.setError('preview', enErreur ? sansCle(`${request.method} ${path} → ${res.status}\n\n${errorTextOf(res.body, contentType)}`) : null);
		},
	});
	// Le relais de l'aperçu (page du bac à sable, Service Worker) se prépare pendant que PHP démarre : il n'a
	// besoin du runtime qu'à la première requête. Il attendait la fin du boot et l'écriture des fichiers.
	const relais = bridge.start();
	relais.catch(() => {}); // attendu plus bas : son échec éventuel s'y affiche
	// Premier téléchargement de cette archive : on prévient que c'est long, et que ce ne sera plus le cas.
	const archiveUrl = new URL(exercise.environment.archiveUrl, location.href).href;
	const seen = (() => {
		try {
			return localStorage.getItem(bootKey(exercise.environment.id));
		} catch {
			return null; // stockage indisponible : on prévient par défaut
		}
	})();
	const note = firstLoadNote(seen, archiveUrl);
	if (note) $('#boot-first').textContent = note;
	const demarrage = suivreDemarrage(mesure, note !== null, t0);
	// Le brouillon d'une session précédente se charge pendant le téléchargement : il fait partie du projet de départ.
	const depart = (shared ? Promise.resolve<SavedProgress | null>({ files: shared.files, hintsUsed: 0, completed: false }) : progress.load())
		.catch(() => null)
		.then((loaded) => {
			const saved = fresh ? null : loaded;
			const initial: Record<string, string> = { ...exercise.files };
			// Les motifs (migrations/*.php) couvrent les fichiers générés lors d'une session précédente.
			for (const [path, content] of Object.entries(saved?.files ?? {})) if (estModifiable(path, exercise.editable)) initial[path] = content;
			return { saved, initial, draft: fresh ? (loaded?.files ?? null) : null };
		});
	const suivreProgression = bootProgress(root);
	demarrer(
		(async () => {
			await moteur.boot(
				{
					id: exercise.environment.id,
					framework,
					options: {
						phpVersion: exercise.environment.phpVersion,
						// La langue de la page : celle des messages d'un runtime qui tourne hors de la page (Goravel).
						locale: document.documentElement.lang || 'fr',
						// Où un runtime compilé côté serveur (Laravel Rust) envoie le code : URL absolue, comme archiveUrl.
						compilationUrl: new URL(config.compilationUrl ?? '/api/compilation', location.href).href,
						// Les options d'un runtime sont des chaînes : la liste voyage séparée par des virgules.
						...(exercise.environment.phpExtensions?.length ? { phpExtensions: exercise.environment.phpExtensions.join(',') } : {}),
						...(reseau ? { network: exercise.environment.network!.map((n) => n.host).join(',') } : {}),
					},
					// URL absolue : le worker peut tourner depuis une URL blob: (dev), sans base relative.
					archiveUrl,
					previewBasePath: bridge.base,
					previewSecure: new URL(config.sandboxUrl).protocol === 'https:',
				},
				(p) => {
					suivreProgression(p);
					// L'écran de démarrage ne couvre que l'aperçu (replié, ou caché sur petit écran) : la barre de statut le dit aussi.
					status(p.label, 'busy');
				},
			);
			mark('runtimeReady');
			try {
				localStorage.setItem(bootKey(exercise.environment.id), archiveUrl);
			} catch {
				// stockage indisponible : le prochain démarrage préviendra encore, sans conséquence
			}
			// Un seul message pour tout le projet de départ, au lieu d'un aller-retour par fichier.
			await moteur.writeFiles({ ...(await depart).initial, ...exercise.tests });
			mark('filesWritten');
			const projetPaquets = await paquets;
			// Comme un `composer install` : les paquets du composer.json de départ (ou du brouillon) sont posés.
			const composerJson = projetPaquets ? await moteur.readFile('composer.json') : null;
			if (projetPaquets) {
				const choisis = scratch ? (shared ? shared.packages : readSelection(stockage, exercise.id)) : [];
				for (const nom of knownPackages([...choisis, ...requiredPackages(composerJson)], projetPaquets.catalog)) {
					status(m.packages.adding(nom), 'busy');
					await projetPaquets.add(nom).catch((error: unknown) => versLaConsole('error', m.packages.failed(nom, error instanceof Error ? error.message : String(error))));
				}
				const declares = new Set(requiredPackages(composerJson));
				await declarerDansComposerJson(moteur, 'require', projetPaquets.names.filter((nom) => !declares.has(nom)));
				if (shared) writeSelection(stockage, exercise.id, projetPaquets.names);
			}
			// Un composer.json apporté par l'exercice ou le brouillon (autre namespace, paquets) : l'autoload de
			// l'archive ne le connaît pas, il est régénéré comme après un `composer install`.
			if ('composer.json' in (await depart).initial && moteur.runCommand && framework.rawCommands?.includes('composer')) {
				const installation = await moteur.runCommand(['composer', 'install', '--quiet']);
				if (installation.exitCode !== 0) versLaConsole('error', installation.output);
			}
		})(),
	);

	const { saved, initial, draft } = await depart;
	const editables = [...new Set([...cheminsExplicites(exercise.editable), ...Object.keys(initial).filter((path) => estModifiable(path, exercise.editable))])];

	/**
	 * Recharge l'aperçu ; pendant le démarrage, rien : il s'ouvrira de lui-même à la fin. La promesse se résout quand la
	 * page est affichée, ou au bout de RELOAD_TIMEOUT_MS (page qui ne se charge pas) : « Exécuter » l'attend.
	 */
	let apercuPret = false;
	// --- Runtimes compilés (Laravel Rust, Rust) : on ne recompile que sur demande, popin pendant la compilation ---
	const compileButton = moteur.compile ? $<HTMLButtonElement>('#compile') : null;
	if (moteur.onCompileProgress) {
		const popin = new CompilationDialog(root);
		moteur.onCompileProgress((progress) => popin.update(progress));
	}
	/** Compile le code tel qu'il est dans l'éditeur, puis recharge l'aperçu (sur l'erreur, si ça ne compile pas). */
	const compileEtRecharge = async (): Promise<void> => {
		await session.flush().catch(() => false);
		delete compileButton!.dataset.stale;
		status(m.compilation.running, 'busy');
		try {
			const resultat = await runtime.compile!();
			status(resultat.ok ? m.compilation.done(resultat.durationMs / 1000) : m.compilation.error, resultat.ok ? 'ok' : 'ko');
		} catch (error) {
			status(error instanceof Error ? error.message.split('\n')[0] : String(error), 'ko');
		}
		await reload();
	};
	const reload = (): Promise<void> => {
		if (!apercuPret) return Promise.resolve();
		return new Promise<void>((resolve) => {
			const fin = setTimeout(resolve, RELOAD_TIMEOUT_MS);
			affichee.push(() => {
				clearTimeout(fin);
				resolve();
			});
			bridge.navigate(urlInput.value || '/');
		});
	};
	urlInput.addEventListener('keydown', (e) => e.key === 'Enter' && void reload());
	$('#reload').addEventListener('click', () => void reload());
	const panneauApercu = $('.pane-preview');
	const running = (enCours: boolean) => {
		panneauApercu.classList.toggle('running', enCours);
		$('#preview-running').hidden = !enCours;
	};

	// --- Aperçu / console ----------------------------------------------------------------
	bindPaneTabs(root, Boolean(runtime.runCommand));
	// Une commande peut créer ou modifier des fichiers (doctrine:migrations:diff…) : l'éditeur s'y abonne plus bas.
	const commandRan = new Emitter<CommandResult>();
	// `composer require` : le paquet du catalogue est téléchargé et posé avant que PHP mette composer.json à jour.
	const commandesComposer: Pick<Runtime, 'runCommand'> = {
		runCommand: runtime.runCommand && (async (args: string[]) => {
			const demande = composerRequest(args);
			const projetPaquets = demande ? await paquets : null;
			const noms = projetPaquets && demande ? knownPackages(demande.names, projetPaquets.catalog) : [];
			if (demande?.action === 'require') for (const nom of noms) await projetPaquets!.add(nom);
			const result = await runtime.runCommand!(args);
			if (demande?.action === 'remove' && result.exitCode === 0) for (const nom of noms) projetPaquets!.forget(nom);
			if (scratch && projetPaquets && noms.length) writeSelection(stockage, exercise.id, projetPaquets.names);
			return result;
		}),
	};
	const consolePanel = new ConsolePanel($('#console-output'), $<HTMLInputElement>('#console-cmd'), commandesComposer, (result) => {
		commandRan.emit(result);
		mentor.setError('console', result.exitCode === 0 ? null : sansCle(stripAnsi(result.output)));
		reload();
	}, consoleName, framework.consoleAliases, framework.rawCommands);
	messagesDeLApercu.deliverTo(([level, message]) => {
		consolePanel.logFromPreview(level, message);
		// Le badge signale un message qu'on n'a pas encore vu, sauf si la console est déjà affichée.
		// Aperçu replié : sa rail le signale aussi.
		if ($('.pane-console').hidden) {
			$('.pane-tabs .badge').title = m.playground.previewProblem;
			$('.pane-tabs .badge').hidden = false;
		}
		folding.showPreviewAlert(m.playground.previewProblemSpoken);
	});
	// Un runtime sans console (le simulateur Nuxt) : l'onglet garde les messages de l'aperçu, sans champ de commande.
	const commandes = exercise.setup.length > 0 && runtime.runCommand ? exercise.setup : [];
	if (!runtime.runCommand) $('.console-input').hidden = true;

	// Une boucle infinie bloque le runtime : il est relancé avec les fichiers, mais ce qui vivait en mémoire
	// (la base de l'aperçu) est à refaire. L'aperçu n'est pas rechargé : il retomberait dans la boucle.
	// La prochaine modification le rechargera.
	moteur.onRestart?.((event) => {
		if (event.phase === 'restarting') status(m.playground.restarting, 'ko');
		else if (event.phase === 'failed') status(m.playground.restartFailed(String(event.error)), 'ko');
		else void (async () => {
			for (const command of commandes) await consolePanel.run(command, { quiet: true });
			status(m.playground.restarted, 'idle');
		})();
	});

	// --- Éditeur -------------------------------------------------------------------------
	const session = new ExerciseSession(runtime, progress, {
		files: Object.fromEntries(editables.map((p) => [p, initial[p] ?? ''])),
		hintsUsed: saved?.hintsUsed ?? 0,
		solutionRevealed: saved?.solutionRevealed ?? false,
		completed: saved?.completed ?? false,
		// Exercice à étapes : on reprend à l'étape enregistrée (voir StepsController).
		...(exercise.steps?.length ? { step: saved?.step ?? 0 } : {}),
	}, {
		// Un runtime compilé garde la dernière compilation : le bouton « Compiler » signale que le code a changé.
		onWritten: () => {
			if (compileButton) compileButton.dataset.stale = '';
			return reload();
		},
		// L'enregistrement automatique échoue (session expirée, accès terminé) : l'apprenant doit le savoir avant de fermer.
		onDraftError: (error) => status(m.playground.draftNotSaved(error.message), 'ko'),
	});
	window.addEventListener('pagehide', () => session.saveOnExit());
	if (fresh) history.replaceState(history.state, '', location.pathname + location.search);
	if (shared) {
		// Le code partagé devient le brouillon, et l'adresse le perd : recharger la page ne l'imposera plus aux
		// modifications faites depuis.
		void session.saveDraft();
		history.replaceState(history.state, '', location.pathname + location.search);
	}
	// Partager le bac à sable : les fichiers modifiés, les dernières frappes comprises, dans un lien court (gardé sur le
	// serveur) ou dans le lien long (après le #), au choix du visiteur (scratch-share.ts).
	if (config.share && scratch) {
		const share = config.share.invite;
		$<HTMLButtonElement>('#share').addEventListener('click', async () => {
			await session.flush().catch(() => false);
			const fragment = encodeFragment(changedFiles(session.current, exercise.files), (await paquets)?.names ?? []);
			scratchShareDialog(root, { title: m.scratch.shareTitle, fragment, longLinks: withFragment(share, fragment), shortLinksUrl: config.scratch?.shortLinks?.url ?? null, mesure });
		});
	}
	if (catalogue) {
		$<HTMLButtonElement>('#packages').addEventListener('click', async () => {
			const projetPaquets = await paquets;
			if (!projetPaquets?.catalog.length) {
				status(m.packages.unavailable, 'ko');
				return;
			}
			packagesDialog(root, projetPaquets, {
				lang: document.documentElement.lang || 'fr',
				requestUrl: catalogue.requestUrl,
				intro: framework.id === 'symfony' ? m.packages.introSymfony : undefined,
				onChange: (paquet, ajoute, changements) => {
					writeSelection(stockage, exercise.id, projetPaquets.names);
					mesurer('bac-a-sable-paquet', { ...mesure, paquet, ajoute });
					// Les fichiers de la recette Flex (config/packages/…, bundles.php, .env) dans l'explorateur et l'éditeur,
					// et dans la console ce qu'aurait affiché le composer require équivalent.
					files.synchronise(changements);
					if (changements.rapport) consolePanel.logCommand(`composer ${ajoute ? 'require' : 'remove'} ${paquet}`, changements.rapport);
					// Le composer.json suit (PHP sans framework, où la console a composer) ; puis l'aperçu se recharge.
					void declarerDansComposerJson(runtime, ajoute ? 'require' : 'remove', [paquet])
						.then((resultat) => resultat && commandRan.emit(resultat))
						.finally(reload);
				},
			});
		});
	}
	const [{ EditorPanel, monaco }, { registerCompletion }, { BeforeAfterDialog }] = await editeur;
	mark('editorLoaded');
	// Exercice d'accueil : le guidage pas à pas, tant qu'il n'est pas réussi (guide.ts). Il démarre avec l'aperçu.
	const guide = exercise.guide && !scratch && !saved?.completed
		? new Guide(root, exercise.guide, { storage: stockage, key: `guide:${exercise.trackId}/${exercise.id}`, narrow: () => narrow.matches, skipUrl: config.resume?.url })
		: null;
	const editor = new EditorPanel($('#tabs'), $('#editor'), (path, content) => {
		session.edit(path, content);
		guide?.edited();
	});
	// Un catalogue de paquets (PHP sans framework) : le message de composer.json dit comment en ajouter un.
	if (catalogueUrl) editor.composerMessage = m.editor.composerCatalogMessage(!!catalogue);
	const files = new ProjectFilesController(root, editor, runtime, exercise, session, compact.matches, scratch ? m.scratch.newProject : m.files);
	// Les fichiers modifiables arrivent tout de suite ; ceux à lire seulement, quand PHP peut les lire.
	const fichiersALire = files.addInitialFiles(initial, editables);
	// Explorateur : tout le projet, sauf les tests cachés de l'exercice (ils donneraient la solution).
	files.load();
	commandRan.on((result) => files.synchronise(result));
	fitEditor(editor, narrow);
	// Projet vierge demandé alors qu'un brouillon existait : il ne sera remplacé qu'à la première frappe.
	if (draft && Object.keys(changedFiles(draft, exercise.files)).length) undoToast(root, m.scratch.newProjectDone, m.scratch.resumeDraft, () => files.restore(draft));
	if (editor.has(exercise.open)) files.openStart();
	else void fichiersALire.then(() => files.openStart(), () => {});
	mark('editorShown');

	// Onglet « Requêtes » : les dernières frappes sont écrites dans PHP avant chaque envoi.
	new RequestsPanel($('.pane-requests'), exercise.requests, runtime, bridge.base, new URL(config.sandboxUrl).host, async () => (await session.flush()) && reload());

	// Onglet « Base » : seulement si le runtime sait lire les bases du projet, et à partir de la première créée.
	if (runtime.inspectDatabase) {
		base = new DatabasePanel($('.pane-database'), $('.pane-tabs button[data-pane="database"]'), () => runtime.inspectDatabase!());
		commandRan.on(() => base?.changed());
		base.changed();
	}

	fetch(exercise.environment.completionIndexUrl)
		.then((r) => r.json() as Promise<CompletionIndex>)
		// Les fichiers du projet, édités compris : la complétion y lit les classes de l'apprenant.
		.then((index) => registerCompletion(monaco.languages, index, () => monaco.editor.getModels(), framework.snippets, () => ({ ...initial, ...session.current })))
		.catch((e) => console.warn('Complétion indisponible', e));

	// --- Mentor, tests et réussite -------------------------------------------------------
	mentor.connect({
		files: () => session.current,
		openAt: async (path, line) => {
			await files.openFile(path);
			if (line > 0) editor.goToLine(line);
		},
	});
	const success = new SuccessPanel(root, exercise, config, {
		session,
		mentor,
		/** Pratique : le code de départ face au code de l'apprenant. */
		beforeAfter: practice ? new BeforeAfterDialog(root, exercise.files, () => session.current) : null,
		savedReview: saved?.review,
		mesure,
	});
	const results = new TestResultsView(root, mentor);
	// Exercice à étapes : la frise, l'étape en cours, ses fichiers et ses objectifs (steps.ts).
	const steps = exercise.steps?.length && !scratch ? new StepsController(root, exercise, { session, editor, status }) : null;
	if (steps) {
		files.onReset = () => void steps.goTo(0);
		files.editableNow = () => steps.current.editable;
		files.onRestore = (etape) => void steps.goTo(etape ?? 0);
	}
	const runButton = $<HTMLButtonElement>('#run');
	// Bac à sable d'un runtime compilé : « Exécuter » compile, il n'y a pas de bouton à part.
	const scratchCompile = scratch && compileButton !== null;
	if (compileButton && !scratchCompile) {
		compileButton.hidden = false;
		compileButton.addEventListener('click', async () => {
			if (compileButton.disabled) return;
			compileButton.disabled = true;
			compileButton.setAttribute('aria-busy', 'true');
			try {
				await compileEtRecharge();
			} finally {
				compileButton.disabled = false;
				compileButton.removeAttribute('aria-busy');
			}
		});
	}
	bindRunButton(runButton, { exercise, scratch, runtime, session, results, success, folding, status, reload: scratchCompile ? compileEtRecharge : reload, running, showWorkpane, metrics, mesure, steps, onScratchRun: () => offre?.ran(), onTestsDone: (passed, total) => guide?.testsDone(passed, total) });

	// --- Indices et solution -------------------------------------------------------------
	new HintsAndSolution(root, exercise, config, { session, editor, revealPane, mesure });

	// --- Raccourcis clavier : Monaco les reçoit quand il a le focus, le document ailleurs --------
	runButton.title = scratch ? m.scratch.runTitle(mod) : m.playground.runTitle(mod);
	const saveNow = async () => {
		try {
			if (await session.flush()) reload();
			await session.saveNow();
			status(m.playground.draftSaved, 'ok');
		} catch (error) {
			status(m.playground.draftNotSaved(error instanceof Error ? error.message : String(error)), 'ko');
		}
	};
	const act = (shortcut: Shortcut) => {
		if (shortcut === 'save') void saveNow();
		else if (shortcut === 'fold-brief') {
			if (!scratch) folding.toggle('brief');
		}
		else if (shortcut === 'fold-preview') folding.toggle('preview');
		else if (!runButton.disabled) runButton.click();
	};
	editor.instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => act('run'));
	editor.instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => act('save'));
	// WinCtrl : la touche Ctrl sur toutes les plateformes, Mac compris (voir shortcutOf).
	editor.instance.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyMod.Alt | monaco.KeyCode.KeyB, () => act('fold-brief'));
	editor.instance.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyMod.Alt | monaco.KeyCode.KeyP, () => act('fold-preview'));
	document.addEventListener('keydown', (event) => {
		const shortcut = event.defaultPrevented ? null : shortcutOf(event);
		if (!shortcut) return;
		event.preventDefault(); // Ctrl+S : pas la boîte « Enregistrer la page » du navigateur
		act(shortcut);
	});

	// --- Retour sur l'exercice (apprenant connecté) ----------------------------------------
	if (config.feedbackUrl) new FeedbackDialog(root, $<HTMLButtonElement>('#feedback'), config.feedbackUrl, () => ({ hintsUsed: session.hintsUsed, completed: session.completed }));

	// Rappel « déjà réussi » : la revue de code, la fiche de cours et le bouton avant/après.
	if (session.completed) success.markCompleted(true);

	// --- Fin du démarrage : PHP, puis les commandes de préparation et l'aperçu -------------------
	try {
		await demarre;
	} catch (error) {
		$('#boot-label').textContent = m.boot.runtimeFailed(runtimeLabel(framework.runtime), error instanceof Error ? error.message.split('\n')[0] : String(error));
		$('#boot-first').textContent = '';
		status(m.boot.startFailed, 'ko');
		$('.boot').insertAdjacentHTML('beforeend', bootFailureActionsHtml());
		bindRetry(root, () => {
			const overlay = $('.overlay');
			overlay.classList.add('hidden');
			overlay.inert = true;
			revealPane('brief');
		});
		root.dataset.bootFailed = '';
		demarrage.echec(error);
		throw error;
	}
	// Les paquets s'écrivent dans PHP : le bouton attend qu'il ait démarré.
	if (catalogue) $<HTMLButtonElement>('#packages').disabled = false;
	await relais;
	mark('relayReady');
	// Commandes de préparation (ex. schéma de la base de l'aperçu, qui vit en mémoire).
	for (const command of commandes) {
		$('#boot-label').textContent = m.boot.preparing(`${consoleName} ${command}`);
		status(m.boot.preparing(`${consoleName} ${command}`), 'busy');
		const result = await consolePanel.run(command, { quiet: true });
		if (result?.exitCode !== 0) {
			$('.pane-tabs .badge').hidden = false;
			folding.showPreviewAlert(m.playground.setupFailedSpoken);
		}
	}
	// Un lien partagé porte le code de quelqu'un d'autre : il se lit dans l'éditeur, mais ne s'exécute qu'avec l'accord
	// du visiteur. L'aperçu (autre origine, sans cookie) en limite la portée ; une fausse page ou une boucle restent possibles.
	if (shared) {
		status(m.scratch.sharedStatus, 'idle');
		const boot = $('.boot');
		boot.innerHTML = `<p role="status"><strong>${m.scratch.sharedTitle}</strong></p><p>${m.scratch.sharedDetail}</p><p class="boot-actions"><button type="button" class="primary" data-run-shared>▶ ${m.scratch.sharedRun}</button></p>`;
		await new Promise<void>((resolve) => boot.querySelector('[data-run-shared]')!.addEventListener('click', () => resolve(), { once: true }));
		mesurer('bac-a-sable-code-partage-execute', mesure);
	}
	apercuPret = true;
	// Les frappes faites pendant le chargement sont dans PHP avant que l'aperçu ne s'ouvre.
	await session.flush().catch(() => false);
	bridge.navigate(exercise.preview);

	// --- Prêt ----------------------------------------------------------------------------
	runButton.disabled = false;
	if (compileButton) compileButton.disabled = false;
	const overlay = $('.overlay');
	overlay.classList.add('hidden');
	// Estompé, il resterait lu au clavier et par les lecteurs d'écran : il sort de l'arbre d'accessibilité.
	overlay.inert = true;
	overlay.setAttribute('aria-hidden', 'true');
	mark('ready');
	// Brouillon repris (le code a déjà changé) : on propose directement de lancer les tests.
	guide?.start(Object.keys(changedFiles(session.current, exercise.files)).length > 0);
	demarrage.pret({ compte: config.progress.mode === 'api', ...(scratch ? { partage: shared !== null } : {}) });
	status(m.playground.ready(metrics.ready / 1000), 'ok');
	Object.assign(window, { playground: { metrics, runtime, editor: editor.instance, monaco } }); // debug / mesures
}

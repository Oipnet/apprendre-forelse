import type { CompileProgress } from '@forelse/runtime-contract';
import { m } from '../i18n';

/** Les étapes affichées, dans l'ordre : la file d'attente du serveur, cargo, jco, puis le chargement du résultat. */
const ETAPES = ['queued', 'compiling', 'converting', 'loading'] as const;
type Etape = (typeof ETAPES)[number];

/**
 * La popin de compilation des runtimes compilés (Laravel Rust, Rust) : elle s'ouvre dès qu'une compilation part chez
 * le serveur (bouton « Compiler », ou les tests), montre l'étape, le temps écoulé et ce que le compilateur écrit, puis
 * se ferme d'elle-même quand c'est prêt. Quand l'aperçu ne compile pas, elle garde les erreurs de rustc. Celles des
 * tests s'affichent dans les résultats : la popin se ferme.
 *
 * « Masquer » la ferme sans rien arrêter : la compilation continue, et la barre de statut dira la fin.
 */
export class CompilationDialog {
	private readonly dialog: HTMLDialogElement;
	private readonly titre: HTMLElement;
	private readonly etapes: HTMLOListElement;
	private readonly duree: HTMLElement;
	private readonly journal: HTMLPreElement;
	private readonly erreurs: HTMLPreElement;
	/** La compilation suivie, et l'instant (horloge de la page) où elle a commencé : le chrono avance entre deux nouvelles. */
	private cible: CompileProgress['target'] | null = null;
	private debut = 0;
	private minuteur?: ReturnType<typeof setInterval>;
	/** Masquée par l'apprenant : elle ne se rouvre qu'à la compilation suivante. */
	private masquee = false;
	/** L'ouverture attend un instant : un code déjà compilé répond tout de suite, sans popin qui clignote. */
	private ouverture?: ReturnType<typeof setTimeout>;

	constructor(host: HTMLElement) {
		this.dialog = document.createElement('dialog');
		this.dialog.className = 'feedback compilation';
		this.dialog.setAttribute('aria-labelledby', 'compilation-title');
		this.dialog.innerHTML = `
			<h2 id="compilation-title"></h2>
			<ol class="compilation-steps">${ETAPES.map((e) => `<li data-step="${e}"><span class="dot" aria-hidden="true"></span><span>${m.compilation.steps[e]}</span></li>`).join('')}</ol>
			<p class="compilation-time" aria-hidden="true"></p>
			<details class="compilation-log" open>
				<summary>${m.compilation.log}</summary>
				<pre tabindex="0"></pre>
			</details>
			<pre class="compilation-errors" tabindex="0" hidden></pre>
			<p class="confirm-actions"><button type="button" class="ghost" data-close>${m.compilation.hide}</button></p>`;
		this.titre = this.dialog.querySelector('h2')!;
		this.etapes = this.dialog.querySelector('ol')!;
		this.duree = this.dialog.querySelector('.compilation-time')!;
		this.journal = this.dialog.querySelector('.compilation-log pre')!;
		this.erreurs = this.dialog.querySelector('.compilation-errors')!;
		this.dialog.querySelector('[data-close]')!.addEventListener('click', () => this.dialog.close());
		// Échap ou « Masquer » : la compilation continue sans la popin.
		this.dialog.addEventListener('close', () => {
			this.masquee = this.cible !== null;
			this.arreterChrono();
		});
		host.append(this.dialog);
	}

	/** Une nouvelle du runtime (Runtime.onCompileProgress). */
	update(progress: CompileProgress): void {
		if (progress.phase === 'queued' && this.cible !== progress.target) this.commencer(progress);
		if (this.cible !== progress.target) return;
		this.debut = performance.now() - progress.elapsedMs;
		if (progress.phase === 'done') return this.terminer();
		if (progress.phase === 'failed') {
			// Les erreurs des tests vont dans les résultats ; celles de l'aperçu restent ici.
			if (progress.target === 'tests' || !progress.errors) return this.terminer();
			return this.echouer(progress.errors);
		}
		this.etape(progress.phase, progress.position);
		if (progress.log !== undefined && progress.log !== this.journal.textContent) {
			// Collé en bas, on suit la sortie ; remonté pour lire, on n'est pas ramené en bas.
			const enBas = this.journal.scrollHeight - this.journal.scrollTop - this.journal.clientHeight < 8;
			this.journal.textContent = progress.log;
			if (enBas) this.journal.scrollTop = this.journal.scrollHeight;
		}
		// Le chargement (et un panic qui fait redémarrer l'aperçu) ne rouvre pas une popin fermée.
		if (!this.dialog.open && !this.masquee && progress.phase !== 'loading') this.ouvrirBientot();
	}

	private ouvrirBientot(): void {
		this.ouverture ??= setTimeout(() => {
			this.ouverture = undefined;
			if (this.cible === null || this.dialog.open || this.masquee) return;
			this.dialog.showModal();
			this.dialog.querySelector<HTMLButtonElement>('[data-close]')!.focus();
		}, 300);
	}

	private commencer(progress: CompileProgress): void {
		this.cible = progress.target;
		this.masquee = false;
		this.titre.textContent = progress.target === 'tests' ? m.compilation.titleTests : m.compilation.title;
		this.dialog.classList.remove('failed');
		this.journal.textContent = '';
		this.erreurs.textContent = '';
		this.erreurs.hidden = true;
		this.journal.parentElement!.hidden = false;
		this.arreterChrono();
		this.minuteur = setInterval(() => this.afficherDuree(), 100);
	}

	private etape(phase: Etape, position?: number): void {
		const rang = ETAPES.indexOf(phase);
		for (const li of this.etapes.querySelectorAll<HTMLLIElement>('li')) {
			const i = ETAPES.indexOf(li.dataset.step as Etape);
			li.dataset.state = i < rang ? 'done' : i === rang ? 'current' : 'todo';
			if (i === rang) li.setAttribute('aria-current', 'step');
			else li.removeAttribute('aria-current');
		}
		const file = this.etapes.querySelector<HTMLElement>('[data-step="queued"] span:last-child')!;
		file.textContent = phase === 'queued' && position && position > 1 ? m.compilation.queuePosition(position) : m.compilation.steps.queued;
		this.afficherDuree();
	}

	private terminer(): void {
		this.cible = null;
		clearTimeout(this.ouverture);
		this.ouverture = undefined;
		this.arreterChrono();
		if (this.dialog.open) this.dialog.close();
		this.masquee = false;
	}

	private echouer(erreurs: string): void {
		this.cible = null;
		clearTimeout(this.ouverture);
		this.ouverture = undefined;
		this.arreterChrono();
		this.afficherDuree();
		this.titre.textContent = m.compilation.failed;
		const courante = this.etapes.querySelector<HTMLLIElement>('[data-state="current"]');
		if (courante) courante.dataset.state = 'failed';
		this.dialog.classList.add('failed');
		this.journal.parentElement!.hidden = true;
		this.erreurs.textContent = erreurs.trim();
		this.erreurs.hidden = false;
		this.dialog.querySelector('[data-close]')!.textContent = m.compilation.close;
		if (!this.dialog.open) this.dialog.showModal();
		this.erreurs.focus();
	}

	private afficherDuree(): void {
		this.duree.textContent = m.compilation.elapsed((performance.now() - this.debut) / 1000);
	}

	private arreterChrono(): void {
		clearInterval(this.minuteur);
		this.minuteur = undefined;
		this.dialog.querySelector('[data-close]')!.textContent = m.compilation.hide;
	}
}

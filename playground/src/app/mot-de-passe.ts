/**
 * Le mot de passe trop faible, vu avant l'envoi : le serveur (App\Validator\StrongPassword) refuse sous 8 caractères
 * ou sous la force « moyenne » de Symfony, et chaque refus vide le champ. Le 16/12/2026, un visiteur a envoyé
 * l'inscription six fois avant qu'un mot de passe passe : un mot de passe court et varié (« Xk9#mP2$vL7q ») est
 * refusé alors qu'il a l'air solide. Ici, la même estimation, octet pour octet, et la règle (l'aide sous le champ)
 * dans la bulle du navigateur tant qu'elle n'est pas remplie. Le serveur reste juge : il vérifie aussi les fuites
 * connues, que le navigateur ne voit pas.
 */

/** Le seuil de Symfony pour PasswordStrength::STRENGTH_MEDIUM, en bits. */
const MEDIUM = 80;
/** Assert\Length(min: 8) de StrongPassword. */
const MIN_LENGTH = 8;

/**
 * L'entropie estimée par Symfony\Component\Validator\Constraints\PasswordStrengthValidator::estimateStrength() :
 * les octets UTF-8 distincts, leurs familles (chiffres, majuscules, minuscules, symboles, contrôles, non ASCII), et
 * les répétitions.
 */
export function entropy(password: string): number {
	const bytes = new TextEncoder().encode(password);
	if (!bytes.length) return 0;
	const counts = new Map<number, number>();
	for (const byte of bytes) counts.set(byte, (counts.get(byte) ?? 0) + 1);
	let control = 0, digit = 0, upper = 0, lower = 0, symbol = 0, other = 0;
	for (const chr of counts.keys()) {
		if (chr < 32 || chr === 127) control = 33;
		else if (chr >= 48 && chr <= 57) digit = 10;
		else if (chr >= 65 && chr <= 90) upper = 26;
		else if (chr >= 97 && chr <= 122) lower = 26;
		else if (chr >= 128) other = 128;
		else symbol = 33;
	}
	const chars = counts.size;
	const pool = lower + upper + digit + symbol + control + other;
	return chars * Math.log2(pool) + (bytes.length - chars) * Math.log2(chars);
}

/** Ce que le serveur accepterait, hors fuites connues. */
export function acceptable(password: string): boolean {
	return [...password].length >= MIN_LENGTH && entropy(password) >= MEDIUM;
}

/** Les champs `data-mot-de-passe` : la bulle du navigateur porte l'aide du champ (`<id>_help`) tant qu'il est trop faible. */
export function mountPasswordCheck(input: HTMLInputElement): void {
	const help = document.getElementById(`${input.id}_help`)?.textContent?.trim();
	if (!help) return;
	const check = () => input.setCustomValidity(input.value === '' || acceptable(input.value) ? '' : help);
	input.addEventListener('input', check);
	check();
}

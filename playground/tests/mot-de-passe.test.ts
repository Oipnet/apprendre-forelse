// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { acceptable, entropy, mountPasswordCheck } from '../src/app/mot-de-passe.ts';

/**
 * Valeurs de PasswordStrengthValidator::estimateStrength() (Symfony 8.1.12), lues sous PHP : si le navigateur et le
 * serveur divergent, l'un laisse partir un mot de passe que l'autre refuse, ou bloque l'envoi d'un mot de passe accepté.
 */
const SYMFONY: [string, number][] = [
	['Xk9#mP2$vL7q', 78.8383],
	['Bordeaux2026!', 82.4232],
	['Password123!', 75.7278],
	['four cats drink tea', 101.3938],
	['quatre chats boivent du thé', 177.5434],
	['correcthorsebattery', 76.9018],
	['aaaaaaaa', 4.7004],
];

describe('mot de passe', () => {
	it.each(SYMFONY)('estime %s comme Symfony', (password, bits) => {
		expect(entropy(password)).toBeCloseTo(bits, 3);
	});

	it('refuse sous 80 bits ou sous 8 caractères, comme StrongPassword', () => {
		expect(acceptable('Xk9#mP2$vL7q')).toBe(false);
		expect(acceptable('four cats drink tea')).toBe(true);
		expect(acceptable('é€ü✓')).toBe(false);
	});

	it("met l'aide du champ dans la bulle du navigateur tant que le mot de passe est trop faible", () => {
		document.body.innerHTML = `
			<input id="pw" data-mot-de-passe>
			<div id="pw_help">Une phrase de quatre mots ou plus.</div>`;
		const input = document.querySelector<HTMLInputElement>('#pw')!;
		mountPasswordCheck(input);
		expect(input.validationMessage).toBe('');

		input.value = 'Xk9#mP2$vL7q';
		input.dispatchEvent(new Event('input'));
		expect(input.validationMessage).toBe('Une phrase de quatre mots ou plus.');

		input.value = 'four cats drink tea';
		input.dispatchEvent(new Event('input'));
		expect(input.validationMessage).toBe('');
	});
});

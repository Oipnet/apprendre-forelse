import { describe, expect, it } from 'vitest';
import { SOURCES, lireTests, resumer } from '../src/project.ts';

describe('la sortie JSON de libtest', () => {
	it('donne un cas par test terminé, avec le message du panic en résumé', () => {
		const { cases } = lireTests([
			'{ "type": "test", "event": "started", "name": "un_test" }',
			'{ "type": "test", "name": "un_test", "event": "failed", "exec_time": 0.012, "stdout": "thread \'un_test\' (1) panicked at tests/a.rs:8:5:\\nassertion `left == right` failed\\nnote: run with `RUST_BACKTRACE=1` environment variable to display a backtrace\\n" }',
			'{ "type": "test", "name": "autre", "event": "ok", "exec_time": 0.001 }',
		], 'tests/a.rs');
		expect(cases.map((c) => [c.name, c.status])).toEqual([['un_test', 'failed'], ['autre', 'passed']]);
		expect(cases[0].summary).toBe('assertion `left == right` failed');
		expect(cases[0].timeMs).toBe(12);
	});

	it('n\'accepte comme sources que le code Rust des dossiers de l\'apprenant', () => {
		expect(SOURCES.test('src/http/handlers/coursiers.rs')).toBe(true);
		expect(SOURCES.test('Cargo.toml')).toBe(false);
		expect(SOURCES.test('build.rs')).toBe(false);
		expect(SOURCES.test('runtime/composant.rs')).toBe(false);
	});

	it('résume un message sans en-tête de panic tel quel', () => {
		expect(resumer('attendu 201, reçu 422')).toBe('attendu 201, reçu 422');
	});
});

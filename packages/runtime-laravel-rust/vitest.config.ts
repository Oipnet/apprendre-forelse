import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['tests/*.test.ts'],
		// Une compilation à froid prend deux minutes ; une recompilation, quelques secondes.
		testTimeout: 300_000,
		hookTimeout: 300_000,
	},
});

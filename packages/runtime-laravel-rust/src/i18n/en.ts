import type { Messages } from './index.ts';

/** The Laravel Rust runtime's messages in English: see index.ts. */
export const en: Messages = {
	boot: {
		unpacking: 'Unpacking the Laravel Rust project',
		starting: 'Starting Laravel Rust',
		notStarted: 'The Laravel Rust runtime has not started.',
		archiveMissing: (status: number) => `Project archive not found (HTTP ${status}).`,
	},
	compilation: {
		running: 'Compiling the Rust code…',
		loading: 'Loading the compiled application',
		failedTitle: 'The code does not compile',
		failedIntro: 'The Rust compiler rejected the project. Its messages:',
		unavailable: (detail: string) => `The code could not be compiled: ${detail}`,
		timeout: 'Compilation did not answer in time. Try again in a moment.',
		http: (status: number) => `the compilation server answered HTTP ${status}`,
		session: 'Your session has expired: reload the page.',
		panic: 'The application stopped on an error (panic):',
	},
	tests: {
		noOwnTest: 'None of your tests ran.',
		skipped: '(skipped)',
		notFinished: 'The test did not finish.',
		compileFailed: 'The tests do not compile:',
		summary: (passed: number, failed: number) => `(${passed} passed, ${failed} failed)`,
	},
};

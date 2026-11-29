import { describe, expect, it } from 'vitest';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

const STATE = '/src/lib/components/state/';
const UI = '/src/lib/components/ui/';

const strip = (text: string) => text.replace(/<!--[\s\S]*?-->/g, '');
const noScripts = (text: string) => text.replace(/<script[\s\S]*?<\/script>/g, '');

const svelte = Object.entries(raw)
	.filter(([path]) => path.endsWith('.svelte') && !path.startsWith(STATE) && !path.startsWith(UI))
	.map(([path, text]): [string, string] => [path, strip(text)]);

const offenders = (test: (path: string, text: string) => boolean) =>
	svelte.filter(([path, text]) => test(path, text)).map(([path]) => path);

describe('states go through the shared components', () => {
	it('has sources to read', () => {
		expect(svelte.length).toBeGreaterThan(0);
	});

	it('no hand-written loading text', () => {
		const bad = offenders((_, t) => /\bLoading\b|\b(Working|Calculating)(\.\.\.|…)/.test(noScripts(t)));
		expect(bad, `use LoadingState in:\n${bad.join('\n')}`).toEqual([]);
	});

	it('errors go through ErrorState', () => {
		const bad = offenders((_, t) => {
			const markup = noScripts(t);
			return (
				t.includes('role="alert"') ||
				/Could not (load|build)/.test(markup) ||
				// a test id that ends in -error(s) on anything but an ErrorState
				/<(?!ErrorState\b)[A-Za-z][^>]*data-testid="[a-z0-9-]*-errors?"/.test(markup)
			);
		});
		expect(bad, `use ErrorState in:\n${bad.join('\n')}`).toEqual([]);
	});

	it('no browser dialogs', () => {
		const pattern = /(^|[^.\w$])(confirm|alert)\s*\(/m;
		const bad = Object.entries(raw)
			.filter(([path]) => (path.endsWith('.svelte') || (path.endsWith('.ts') && !path.endsWith('.test.ts'))) && !path.startsWith(STATE))
			.filter(([, text]) => pattern.test(text))
			.map(([path]) => path);
		expect(bad, `use confirmer.ask in:\n${bad.join('\n')}`).toEqual([]);
	});

	it('no floating notice', () => {
		// built from pieces so that this file does not contain the words it forbids
		const gone = new RegExp(`${['options', 'notice'].join('-')}|dismiss${'Notice'}`);
		const bad = Object.entries(raw)
			.filter(([path, text]) => !path.endsWith('sweep.test.ts') && gone.test(text))
			.map(([path]) => path);
		expect(bad, `use notify in:\n${bad.join('\n')}`).toEqual([]);
	});
});

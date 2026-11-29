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

/**
 * The names of the elements that carry a test id ending in -error or -errors. The tag is found by walking back
 * from the attribute, because an attribute before it may hold a `>` (an arrow function).
 */
function errorIdOwners(markup: string): string[] {
	const owners: string[] = [];
	for (const m of markup.matchAll(/data-testid=(?:"[^"]*-errors?"|\{[^\n]*?-errors?[`'"]\})/g)) {
		const tags = [...markup.slice(0, m.index).matchAll(/<([A-Za-z][\w.:-]*)/g)];
		owners.push(tags.at(-1)?.[1] ?? '');
	}
	return owners;
}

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
				errorIdOwners(markup).some((tag) => tag !== 'ErrorState')
			);
		});
		expect(bad, `use ErrorState in:\n${bad.join('\n')}`).toEqual([]);
	});

	it('no browser dialogs', () => {
		const pattern = /(^|[^.\w$])(confirm|alert)\s*\(/m;
		const bad = Object.entries(raw)
			.filter(([path]) => path.endsWith('.svelte') || (path.endsWith('.ts') && !path.endsWith('.test.ts')))
			.filter(([, text]) => pattern.test(text))
			.map(([path]) => path);
		expect(bad, `use confirmer.ask in:\n${bad.join('\n')}`).toEqual([]);
	});

	it('finds the element a test id sits on', () => {
		expect(errorIdOwners('<p class="x" data-testid="gear-error">a</p>')).toEqual(['p']);
		expect(errorIdOwners('<span onclick={() => go()} data-testid="hit-errors">a</span>')).toEqual(['span']);
		expect(errorIdOwners('<div><ErrorState inline {error} />\n<b data-testid={`${id}-error`}>a</b></div>')).toEqual(['b']);
		// an ErrorState takes its id as `testid`, and an id that only contains the word is not an error line
		expect(errorIdOwners('<ErrorState testid="map-error" {error} /><p data-testid="error-count">1</p>')).toEqual([]);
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

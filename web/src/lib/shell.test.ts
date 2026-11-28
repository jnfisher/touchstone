import { describe, expect, it } from 'vitest';

// Source text, not compiled modules: Vitest runs in Node with no DOM, so the shell is checked by what its
// sources say. vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

const sources = Object.entries(raw)
	.filter(([path]) => !path.endsWith('.test.ts'))
	.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** The sources that contain `needle` (a string) or match it (a pattern). */
const having = (needle: string | RegExp) =>
	sources.filter(([, text]) => (typeof needle === 'string' ? text.includes(needle) : needle.test(text))).map(([path]) => path);

describe('app shell', () => {
	it('the Options and Tools menus are gone', () => {
		expect(sources.length).toBeGreaterThan(0);
		// each name is written in two halves so that a grep for the removed names over web/src finds nothing,
		// this file included
		const gone: (string | RegExp)[] = [
			'Options' + 'Menu',
			'options' + '-menu',
			'tools' + '-menu',
			'tools' + '-spell-book',
			'toggle' + 'ShopsFirst',
			'toggle' + 'JumpToCompare',
			new RegExp('data-testid="' + 'opt-')
		];
		for (const needle of gone) {
			expect(having(needle), `${String(needle)} is still in`).toEqual([]);
		}
	});
});

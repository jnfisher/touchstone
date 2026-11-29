import { describe, expect, it } from 'vitest';

// Source text, not compiled modules: Vitest runs in Node with no DOM, so the shell is checked by what its
// sources say. vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

// controls-legacy.ts lists files by name and keeps the names of deleted ones on purpose, so it is not a source here.
const sources = Object.entries(raw)
	.filter(([path]) => !path.endsWith('.test.ts') && path !== '/src/lib/controls-legacy.ts')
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

	it('the layout has its landmarks', () => {
		const layout = raw['/src/routes/+layout.svelte'];
		for (const needle of ['data-testid="rail"', 'data-testid="bottom-bar"', 'data-testid="top-bar"', 'id="main"']) {
			expect(layout, needle).toContain(needle);
		}
		// one navigation landmark for the rail and one for the bottom bar
		expect(layout.split('aria-label="Sections"')).toHaveLength(3);
	});

	it('the old chrome is gone', () => {
		const gone: string[] = [
			'Profile' + 'Badge',
			'Info' + 'Popover',
			'Refresh' + 'Button',
			// quoted: the Monsters list's own "monster-calc-menu" stays
			'"calc' + '-menu"',
			'calc' + '-link-',
			'data-testid="' + 'tabs"',
			'info' + '-button',
			'h-' + 'screen'
		];
		for (const needle of gone) {
			expect(having(needle), `${needle} is still in`).toEqual([]);
		}
	});

	it('no section keys', () => {
		expect(having(new RegExp('section' + 'ForKey|key' + 'ForSection|key' + 'Lines'))).toEqual([]);
	});

	it('the app has no history of its own', () => {
		// the browser's Back and Forward restore a list from its address; halves again, so a grep finds nothing
		const gone: string[] = ['nav' + 'history', 'nav' + '-back', 'nav' + '-forward', 'selection' + '.set('];
		for (const needle of gone) {
			expect(having(needle), `${needle} is still in`).toEqual([]);
		}
	});

	it('the lists carry the hook the / key looks for', () => {
		// without the attribute the key does nothing and no other test notices
		// the explorer lists' box is the filter bar's, drawn with the shared Input
		for (const file of ['filter/FilterBar.svelte', 'chests/ChestsTab.svelte']) {
			expect(raw[`/src/lib/components/${file}`], file).toMatch(/<[Ii]nput\s[^>]*\bdata-list-filter\b/);
		}
	});

	it('the global filter bar is gone', () => {
		// halves, as above
		const gone: string[] = [
			'GlobalFilter' + 'Bar',
			'shows' + 'GlobalFilter',
			'data-testid="' + 'global-filter"',
			'clear-all' + '-filters'
		];
		for (const needle of gone) {
			expect(having(needle), `${needle} is still in`).toEqual([]);
		}
	});

	it('the old filter frames are gone', () => {
		const gone: string[] = [
			'MonsterFilters',
			'SpellFilters',
			'DamageQuestion',
			'damage-q-',
			'data-testid="mf-more"',
			'data-testid="sf-'
		];
		for (const needle of gone) {
			expect(having(needle), `${needle} is still in`).toEqual([]);
		}
	});

	it('the monster list calculates instead of asking', () => {
		const view = raw['/src/lib/components/ExplorerView.svelte'];
		for (const needle of ['calculateFirst', 'damage.busy', 'ondamage']) expect(view, needle).toContain(needle);
		const party = raw['/src/lib/components/MonsterParty.svelte'];
		for (const needle of ['applyParty(', 'ondamage']) expect(party, needle).toContain(needle);
	});

	it('the rail and the bar draw the same groups', () => {
		for (const file of ['Rail.svelte', 'BottomBar.svelte']) {
			expect(raw[`/src/lib/components/shell/${file}`], file).toContain('NAV_GROUPS');
		}
	});
});

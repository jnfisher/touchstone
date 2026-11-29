import { describe, expect, it } from 'vitest';
import pagesData from '../../scripts/ui-pages.json';
import knownData from '../../scripts/ui-check-known.json';
import checkScript from '../../scripts/ui-check.cjs?raw';
import { NAV_GROUPS } from './nav';
import { THEME_KEY } from './theme.svelte';
import { TOOLS, toolHref } from './tools';

// Source text, so a test id is found whether it is written out or passed as a `testid` prop.
const sources = Object.values(
	import.meta.glob<string>('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true })
);

const paths = pagesData.pages.map((p) => p.path);

function inSource(needle: string): boolean {
	return sources.some((text) => text.includes(needle));
}

describe('browser check page list', () => {
	it('every page of the rail is checked', () => {
		const missing = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)).filter((href) => !paths.includes(href));
		expect(missing).toEqual([]);
	});

	it('every tool is checked', () => {
		const want = ['/tools', ...TOOLS.map((t) => toolHref(t.slug))];
		expect(want.filter((p) => !paths.includes(p))).toEqual([]);
	});

	it('page names are unique and paths are app paths', () => {
		const names = pagesData.pages.map((p) => p.name);
		expect(new Set(names).size).toBe(names.length);
		for (const p of paths) expect(p.startsWith('/')).toBe(true);
	});

	it('four views: both themes at desktop and phone width', () => {
		const got = pagesData.views.map((v) => `${v.width}:${v.theme}`).sort();
		expect(got).toEqual(['1440:dark', '1440:light', '390:dark', '390:light']);
		// the script sets a view's theme under the app's own storage key; under another every view would be dark
		expect(checkScript).toContain(`'${THEME_KEY}'`);
	});

	it('every test id the check relies on exists in the app', () => {
		const ids = [...pagesData.pages.map((p) => p.wait), ...pagesData.uses.filter((u) => !u.endsWith('-'))];
		const absent = ids.filter((id) => !inSource(`testid="${id}"`));
		const absentPrefixes = pagesData.uses
			.filter((u) => u.endsWith('-'))
			.filter((u) => !sources.some((text) => new RegExp(`testid="${u}[^"]`).test(text)));
		expect([...absent, ...absentPrefixes]).toEqual([]);
	});

	it('the script reaches test ids only through the list', () => {
		expect(checkScript.split('data-testid').length - 1).toBe(1);
		expect(checkScript).not.toContain('getByTestId(');

		// The ids the script names are checked here too, so a typo fails in PR CI and not first in the manual
		// run, and the list holds no id the script has stopped using.
		const named = [...checkScript.matchAll(/tid\('([^']+)'\)/g)].map((m) => m[1]);
		const waits = pagesData.pages.map((p) => p.wait);
		const covers = (entry: string, id: string) => (entry.endsWith('-') ? id.startsWith(entry) : id === entry);
		expect(named.filter((id) => !waits.includes(id) && !pagesData.uses.some((u) => covers(u, id)))).toEqual([]);
		// some ids reach `tid` through a variable, so for this direction any quoted word of the script counts
		const quoted = [...checkScript.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
		expect(pagesData.uses.filter((u) => !quoted.some((id) => covers(u, id)))).toEqual([]);
	});

	it('known failures give a reason', () => {
		for (const k of knownData.known) expect((k as { reason?: string }).reason?.trim()).toBeTruthy();
	});
});

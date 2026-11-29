import { describe, expect, it } from 'vitest';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const svelte = import.meta.glob<string>('/src/**/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});
const html = import.meta.glob<string>('/src/app.html', { query: '?raw', import: 'default', eager: true });

const UI = '/src/lib/components/ui/';

/** Every source the lint reads, path to text with markup comments removed (a comment may name a class). */
const sources = Object.entries({ ...svelte, ...html })
	.map(([path, text]): [string, string] => [path, text.replace(/<!--[\s\S]*?-->/g, '')])
	.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
const text = (path: string) => sources.find(([p]) => p === path)?.[1] ?? '';

// A class token is unprefixed when a quote, a space, a brace or the start of a line comes before it,
// so `lg:min-w-[400px]` is not one.
const START = String.raw`(?:^|["'\s{\`])`;
const pxClass = (name: string) => new RegExp(`${START}${name}-\\[(\\d+(?:\\.\\d+)?)px\\]`, 'gm');
const outsideUi = sources.filter(([path]) => !path.startsWith(UI));

function lengthsAbove(re: RegExp, limit: number): (path: string, src: string) => string[] {
	return (path, src) =>
		[...src.matchAll(re)].filter((m) => Number(m[1]) > limit).map((m) => `${path}: ${m[0].trim()}`);
}

describe('phone layout', () => {
	it('no fixed width wider than a phone', () => {
		expect(sources.length).toBeGreaterThan(0);
		const minPx = lengthsAbove(pxClass('min-w'), 320);
		const wPx = lengthsAbove(pxClass('w'), 358);
		const minN = lengthsAbove(new RegExp(`${START}min-w-(\\d+)(?![\\w\\[.-])`, 'gm'), 80);
		const offenders = outsideUi.flatMap(([path, src]) => [...minPx(path, src), ...wPx(path, src), ...minN(path, src)]);
		expect(offenders, `behind a breakpoint or max-w-full:\n${offenders.join('\n')}`).toEqual([]);
	});

	it('fixed grid tracks sit behind a breakpoint', () => {
		const offenders: string[] = [];
		for (const [path, src] of outsideUi) {
			for (const m of src.matchAll(new RegExp(`${START}grid-cols-\\[([^\\]]*)\\]`, 'gm'))) {
				const big = [...m[1].matchAll(/(\d+(?:\.\d+)?)(px|rem)/g)].some(
					(l) => Number(l[1]) >= (l[2] === 'px' ? 320 : 20)
				);
				if (big) offenders.push(`${path}: ${m[0].trim()}`);
			}
		}
		expect(offenders).toEqual([]);
	});

	it('full height follows the dynamic viewport', () => {
		const offenders = sources.filter(([, src]) => /h-screen|100vh/.test(src)).map(([path]) => path);
		expect(offenders).toEqual([]);
	});

	it('the split has a sheet for phones', () => {
		const src = text('/src/lib/components/SplitPane.svelte');
		expect(src).toContain('data-mode');
		expect(src).toContain('detail-sheet');
		expect(src).toContain('ui/sheet');
	});

	it('every split can open its sheet', () => {
		const users = sources.filter(([, src]) => src.includes('<SplitPane'));
		expect(users.length).toBeGreaterThan(0);
		const offenders = users.filter(([, src]) => !src.includes('bind:detailOpen')).map(([path]) => path);
		expect(offenders).toEqual([]);
	});

	it('the page covers the safe area', () => {
		expect(text('/src/app.html')).toContain('viewport-fit=cover');
		expect(text('/src/routes/+layout.svelte')).toContain('safe-area-inset-bottom');
	});

	it('the grid pins the name on a phone', () => {
		const src = text('/src/lib/grid/DataGrid.svelte');
		expect(src).toContain('pinned');
		expect(src).toContain('isPhone');
	});
});

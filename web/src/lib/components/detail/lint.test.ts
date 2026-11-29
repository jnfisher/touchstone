import { describe, expect, it } from 'vitest';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/lib/components/detail/**/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});
const pure = import.meta.glob<string>(['/src/lib/components/detail/view.ts', '/src/lib/components/detail/links.ts'], {
	query: '?raw',
	import: 'default',
	eager: true
});

// Every app source, to check that nothing still uses the pane this framework replaced.
const app = import.meta.glob<string>('/src/**/*.{svelte,ts}', { query: '?raw', import: 'default', eager: true });

const DIR = '/src/lib/components/detail/';
/** Path to text with markup comments removed (a comment may name an element). */
const sources = Object.entries(raw).map(([path, text]): [string, string] => [path, text.replace(/<!--[\s\S]*?-->/g, '')]);

const offenders = (re: RegExp | string) =>
	sources.filter(([, text]) => (typeof re === 'string' ? text.includes(re) : re.test(text))).map(([path]) => path);

const PARTS = [
	'DetailView',
	'DetailHeader',
	'DetailActions',
	'StatTiles',
	'DetailSection',
	'FactTable',
	'ChipList',
	'RequirementList',
	'CompareTable',
	'SourcesTable',
	'RecordLink',
	'LinesTable',
	'GenericBody'
];

describe('detail sources', () => {
	it('use the shared controls', () => {
		expect(sources.length).toBeGreaterThan(0);
		expect(offenders(/<(input|select|textarea|button)[\s>/]/)).toEqual([]);
		expect(offenders('border-input')).toEqual([]);
	});

	it('take every colour from a theme token', () => {
		expect(offenders(/#[0-9a-fA-F]{3,8}\b|rgb\(|oklch\(/)).toEqual([]);
		expect(offenders(/\b(text|bg|border)-(red|green|blue|yellow|purple|pink|orange|gray|slate|zinc|neutral)-\d/)).toEqual([]);
	});

	it('give no element a fixed text colour and a tone', () => {
		// Two colour classes on one element are settled by their order in the stylesheet, not in the
		// attribute: there `text-muted-foreground` comes after `text-destructive` and `text-info` and wins.
		const fixed = String.raw`\btext-(?:muted-foreground|foreground|primary|info|positive|destructive|warning|violet)\b`;
		const tone = String.raw`\{toneClass\([^}]*\)\}`;
		expect(offenders(new RegExp(`class="(?:[^"]*${fixed}[^"]*${tone}|[^"]*${tone}[^"]*${fixed})`))).toEqual([]);
	});

	it('have every part', () => {
		const missing = PARTS.filter((p) => !(`${DIR}${p}.svelte` in raw));
		expect(missing).toEqual([]);
		expect(raw[`${DIR}DetailView.svelte`]).toContain('data-testid="detail"');
		expect(raw[`${DIR}DetailHeader.svelte`]).toContain('data-testid="detail-name"');
	});

	it('keep view.ts and links.ts free of the kinds', () => {
		expect(Object.keys(pure).sort()).toEqual([`${DIR}links.ts`, `${DIR}view.ts`]);
		const cyclic = Object.entries(pure)
			.filter(([, text]) => /import\.meta\.glob|from\s+['"][^'"]*(kinds\/|registry)/.test(text))
			.map(([path]) => path);
		expect(cyclic).toEqual([]);
	});

	it('leave no user of the old pane', () => {
		// built here so that this file does not name it either
		const name = 'Detail' + 'Pane';
		const users = Object.entries(app)
			.filter(([path]) => !path.endsWith('.test.ts') && path !== '/src/lib/controls-legacy.ts')
			.filter(([, text]) => text.includes(name))
			.map(([path]) => path);
		expect(users).toEqual([]);
	});
});

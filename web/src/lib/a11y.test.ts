import { describe, expect, it } from 'vitest';
import { LEGACY_CONTROL_FILES } from './controls-legacy';

// Source text, not compiled modules: vite-plugin-svelte leaves `?raw` requests to Vite.
const raw = import.meta.glob<string>('/src/**/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});

const UI = '/src/lib/components/ui/';
const COMMENT = /<!--[\s\S]*?-->/g;

/** Every component outside ui/, path to source, sorted so a failure lists files in a stable order. */
const files = Object.entries(raw)
	.filter(([path]) => !path.startsWith(UI))
	.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
// A comment may name an element or an attribute; only the first case reads them.
const markup = files.map(([path, text]): [string, string] => [path, text.replace(COMMENT, '')]);

type Tag = { name: string; /** the tag with every `{...}` blanked, so only its own attributes show */ attrs: string; line: number };

/**
 * The start tags of a component's markup. Attributes hold `=>`, `>` and quotes inside `{...}`, so a tag ends
 * at the first `>` outside quotes at brace depth 0; `<script>` and `<style>` bodies are skipped.
 */
function tags(src: string): Tag[] {
	const out: Tag[] = [];
	let i = 0;
	while (i < src.length) {
		const open = src.indexOf('<', i);
		if (open < 0) break;
		const m = /^<([A-Za-z][\w.:-]*)/.exec(src.slice(open, open + 80));
		if (!m) {
			i = open + 1;
			continue;
		}
		const name = m[1];
		let j = open + m[0].length;
		let depth = 0;
		let quote = '';
		let attrs = '';
		for (; j < src.length; j++) {
			const c = src[j];
			if (quote) {
				if (c === '\\' && depth > 0) {
					j++;
					continue;
				}
				if (c === quote) quote = '';
				if (depth === 0) attrs += c;
				continue;
			}
			if (c === '"' || c === "'" || (c === '`' && depth > 0)) {
				quote = c;
				if (depth === 0) attrs += c;
				continue;
			}
			if (c === '{') depth++;
			else if (c === '}') depth--;
			else if (c === '>' && depth === 0) break;
			attrs += depth > 0 || c === '}' ? ' ' : c;
		}
		out.push({ name, attrs, line: src.slice(0, open).split('\n').length });
		i = j + 1;
		if (name === 'script' || name === 'style') {
			const close = src.indexOf(`</${name}>`, i);
			i = close < 0 ? src.length : close;
		}
	}
	return out;
}

const allTags = markup.flatMap(([path, text]) => tags(text).map((t) => ({ path, ...t })));
const where = (t: { path: string; line: number }) => `${t.path}:${t.line}`;

// The cases step 2 of U-052b allows: a focusable scroll region, and the map and the resize handle, whose
// keyboard path lives on another element than the one the compiler checks.
const ALLOWED_IGNORES = new Set([
	'a11y_no_noninteractive_tabindex',
	'a11y_no_noninteractive_element_interactions',
	'a11y_no_static_element_interactions',
	'a11y_click_events_have_key_events'
]);
const MAX_IGNORES = 6;

// Shared controls that spread `title` onto their element, where it reaches the DOM as a native tooltip.
const SPREADING = new Set(['Button', 'Input', 'Textarea', 'Checkbox', 'Switch', 'SimpleSelect', 'Badge', 'Chip']);

describe('accessibility', () => {
	it('the scanner sees the components', () => {
		expect(allTags.length).toBeGreaterThan(100);
		// a handler's arrow and a nested object do not end the tag early
		const t = tags('<Button onclick={() => (a = b > c ? {x: 1} : "}")} aria-label="Go" title={t}>x</Button>');
		expect(t[0].name).toBe('Button');
		expect(t[0].attrs).toContain('aria-label="Go"');
		expect(t[0].attrs).toMatch(/\stitle=/);
	});

	it('a11y ignores are rare and explained', () => {
		const found = files.flatMap(([path, text]) =>
			[...text.matchAll(/<!--\s*svelte-ignore\s+(a11y[^]*?)-->/g)].map((m) => ({ path, body: m[1] }))
		);
		const bad = found
			.filter(({ body }) => {
				const rules = body.replace(/\([^]*\)/, '').split(/[\s,]+/).filter(Boolean);
				return !/\([^)]+\)/.test(body) || rules.some((r) => !ALLOWED_IGNORES.has(r));
			})
			.map(({ path, body }) => `${path}: ${body.trim()}`);
		expect(bad, 'only the four rules of a focusable region, each with a (reason)').toEqual([]);
		expect(found.length).toBeLessThanOrEqual(MAX_IGNORES);
	});

	it('icon buttons have a name', () => {
		const bad = allTags
			.filter((t) => t.name === 'Button' && /\ssize="icon/.test(t.attrs) && !/\saria-label=/.test(t.attrs))
			.map(where);
		expect(bad).toEqual([]);
	});

	it('no title attribute on elements', () => {
		const bad = allTags
			.filter((t) => /^[a-z]/.test(t.name) || t.name.includes('.') || SPREADING.has(t.name))
			.filter((t) => t.name !== 'title' && /\stitle=/.test(t.attrs))
			.map(where);
		expect(bad, 'wrap the control in a Hint, or put the text on the page').toEqual([]);
	});

	it('dialogs are the shared dialog', () => {
		const bad = markup.filter(([, text]) => text.includes('role="dialog"')).map(([path]) => path);
		expect(bad, 'build overlays on $lib/components/ui/dialog').toEqual([]);
	});

	it('the shell has landmarks', () => {
		const layout = raw['/src/routes/+layout.svelte'];
		expect(layout).toBeDefined();
		for (const needle of ['href="#main"', 'id="main"', 'aria-label="Sections"', '<header']) {
			expect(layout, needle).toContain(needle);
		}
	});

	it('counts are live', () => {
		const bad = allTags
			.filter((t) => /\sdata-testid="count"/.test(t.attrs) && !/\saria-live=/.test(t.attrs))
			.map(where);
		expect(bad).toEqual([]);
	});

	it('reduced motion is honoured', () => {
		// read from disk as tokens.test.ts does: Vitest hands back an empty string for a `?raw` stylesheet, and
		// the web project has no Node typings
		const { process } = globalThis as unknown as {
			process: { getBuiltinModule(id: 'node:fs'): { readFileSync(path: URL, encoding: 'utf8'): string } };
		};
		const css = process.getBuiltinModule('node:fs').readFileSync(new URL('../app.css', import.meta.url), 'utf8');
		expect(css).toContain('prefers-reduced-motion');
	});

	it('no legacy controls left', () => {
		expect(LEGACY_CONTROL_FILES).toHaveLength(0);
	});
});

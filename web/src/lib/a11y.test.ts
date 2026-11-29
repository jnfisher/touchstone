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
// A comment may name an element or an attribute; only the first case reads them. Its line breaks stay, so a
// failure still names the right line.
const markup = files.map(([path, text]): [string, string] => [path, text.replace(COMMENT, (c) => c.replace(/[^\n]/g, ''))]);

type Tag = { name: string; /** the tag with every `{...}` blanked, so only its own attributes show */ attrs: string; line: number };

/**
 * The start tags of a component's markup. Attributes hold `=>`, `>` and quotes inside `{...}`, so a tag ends
 * at the first `>` outside quotes at brace depth 0; `<script>` and `<style>` bodies are skipped. A JS comment
 * inside `{...}` is skipped whole: an apostrophe in its prose is not the start of a string.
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
			if (depth > 0 && c === '/' && (src[j + 1] === '/' || src[j + 1] === '*')) {
				const end = src[j + 1] === '/' ? src.indexOf('\n', j) : src.indexOf('*/', j + 2) + 1;
				j = end < j ? src.length : end;
				attrs += ' ';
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
		// an apostrophe in a comment inside an expression does not swallow the rest of the file
		const c = tags("<div class={cn(\n// a site's class\n'a', /* isn't */ b)}><span title=\"x\">y</span></div>");
		expect(c.map((x) => x.name)).toEqual(['div', 'span']);
		expect(c[1].attrs).toMatch(/\stitle=/);
		// every end tag has a start tag: a file with fewer starts than ends is one the scanner lost its place in
		const lost = markup
			.filter(([, text]) => {
				const starts = tags(text).filter((x) => x.name !== 'script' && x.name !== 'style').length;
				const body = text.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
				return starts < (body.match(/<\/[A-Za-z][\w.:-]*\s*>/g) ?? []).length;
			})
			.map(([path]) => path);
		expect(lost).toEqual([]);
	});

	it('a11y ignores are rare and explained', () => {
		const found = files.flatMap(([path, text]) =>
			// an a11y rule may follow another rule in the same comment
			[...text.matchAll(/<!--\s*svelte-ignore\s+([^]*?)-->/g)].filter((m) => /\ba11y/.test(m[1].replace(/\([^]*\)/, ''))).map((m) => ({ path, body: m[1] }))
		);
		const bad = found
			.filter(({ body }) => {
				const rules = body.replace(/\([^]*\)/, '').split(/[\s,]+/).filter((r) => r.startsWith('a11y'));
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
		// an alert dialog is as much a hand-built overlay as a plain one
		const bad = markup.filter(([, text]) => /role="(alert)?dialog"/.test(text)).map(([path]) => path);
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

	it('text is not dimmed with opacity', () => {
		// Half opacity took the Hit Calculator's muted captions under 4.5:1; a disabled control says so itself, and
		// faint text uses --muted-foreground, whose contrast tokens.test.ts checks.
		const bad = markup.flatMap(([path, text]) =>
			text
				.split('\n')
				.map((line, i) => ({ path, line: i + 1, hit: /(?:^|[\s"'{:])opacity-\d/.test(line) }))
				.filter((l) => l.hit)
				.map(where)
		);
		expect(bad).toEqual([]);
	});

	it('nothing is drawn on --input but the switch track', () => {
		// --input is a control's edge at 3:1, mid-grey: as a fill under text (shadcn's dark:bg-input/30) it took
		// the character sheet's 11 px muted labels under 4.5:1.
		const bad = Object.entries(raw)
			.flatMap(([path, text]) => [...text.matchAll(/\bbg-input\b(?:\/\d+)?/g)].map((m) => `${path}: ${m[0]}`))
			.filter((hit) => hit !== `${UI}switch/switch.svelte: bg-input`);
		expect(bad).toEqual([]);
	});

	it('a tab list holds tabs that control a panel', () => {
		// The Weapon Simulator's "tab list" was two buttons that re-rank one grid: a pressed-button group says that.
		const bad = markup
			.filter(([, text]) => /role="tablist"/.test(text))
			.filter(([, text]) => !/role="tab"(?!list)/.test(text) || !/aria-controls=/.test(text) || !/role="tabpanel"/.test(text))
			.map(([path]) => path);
		expect(bad).toEqual([]);
	});

	it('a sideways scroll box leaves room for focus rings', () => {
		// overflow-x-auto clips a first-column link's ring; scroll-x (app.css) pads the box and takes the padding
		// back. The filter bar pads its own rows, and the Gear Planner's slot table sits in a bordered card
		// whose cells are padded.
		const bad = allTags
			.filter((t) => /class="[^"]*\boverflow-x-auto\b/.test(t.attrs))
			// `border` itself, not border-b or border-input: a rule under a row is not a card
			.filter((t) => t.path !== '/src/lib/components/filter/FilterBar.svelte' && !/class="(?:[^"]*\s)?border(?:\s[^"]*)?"/.test(t.attrs))
			.map(where);
		expect(bad, 'use the scroll-x class').toEqual([]);
		const boxes = allTags.filter((t) => /class="(?:[^"]*\s)?scroll-x(?:\s[^"]*)?"/.test(t.attrs));
		expect(boxes.length).toBeGreaterThan(10);
		// scroll-x sets its own margin and padding: a spacing class beside it would win or lose by source order
		expect(boxes.filter((t) => !/class="scroll-x"/.test(t.attrs)).map(where), 'scroll-x stands alone; space it with a wrapper').toEqual([]);
	});

	it('a capped box that scrolls a table takes keyboard focus', () => {
		// axe's scrollable-region-focusable: the Exp Calculator's list, and the same list on a class or race page,
		// scrolled under a mouse only. A table in a box with a height cap and its own scrolling has nothing in it
		// to tab to, so the box itself is the named, focusable thing.
		const capped = allTags.filter(
			(t, i) =>
				t.name === 'div' &&
				/class="[^"]*\bmax-h-/.test(t.attrs) &&
				/class="[^"]*\boverflow(?:-y)?-auto\b/.test(t.attrs) &&
				allTags[i + 1]?.path === t.path &&
				allTags[i + 1].name === 'table'
		);
		expect(capped.length).toBeGreaterThanOrEqual(2);
		const bad = capped
			.filter((t) => !/\stabindex="0"/.test(t.attrs) || !/\srole="(?:region|group)"/.test(t.attrs) || !/\saria-label(?:ledby)?=/.test(t.attrs))
			.map(where);
		expect(bad, 'tabindex="0", role="region" and a name').toEqual([]);
	});

	it('overlay animations follow bits-ui\'s data-state and stay short', () => {
		// bits-ui marks open and closed with data-state; Tailwind's data-open: and data-closed: look for attributes
		// it never sets, so those animations never ran.
		const stale = Object.entries(raw)
			.filter(([, text]) => /\bdata-(open|closed):/.test(text))
			.map(([path]) => path);
		expect(stale).toEqual([]);
		const animated = Object.entries(raw).filter(([path]) => /\/ui\/(dialog|dropdown-menu|tooltip)\//.test(path) && /animate-(in|out)/.test(raw[path]));
		expect(animated.length).toBeGreaterThanOrEqual(4);
		const slow = animated
			.filter(([, text]) => [...text.matchAll(/\bduration-(\d+)/g)].some((m) => Number(m[1]) > 150) || !/\bduration-\d+/.test(text))
			.map(([path]) => path);
		expect(slow, 'each animated overlay sets a duration of 150 ms or less').toEqual([]);
	});

	it('a confirmation opens above any other dialog', () => {
		expect(raw['/src/lib/components/state/ConfirmDialog.svelte']).toMatch(/<Dialog\.Content\s+top\b/);
	});

	it('no legacy controls left', () => {
		expect(LEGACY_CONTROL_FILES).toHaveLength(0);
	});
});

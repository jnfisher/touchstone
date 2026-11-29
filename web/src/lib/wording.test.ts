import { describe, expect, it } from 'vitest';
import rs from '../../../bin/touchstone/src/evaluate.rs?raw';
import {
	BANNED_TERMS,
	CELL_WORDS,
	COLUMN_WORDS,
	HEADER_WORDS,
	LINE_WORDS,
	cellWording,
	columnWording,
	copyHeader,
	lineWording,
	type CalcSection
} from './wording';

// The web project has no Node typings, so the fixture is read from disk through Node's built-in lookup, as
// tokens.test.ts reads app.css.
type NodeFs = { readFileSync(path: URL, encoding: 'utf8'): string };
const { process } = globalThis as unknown as {
	process: { getBuiltinModule(id: 'node:fs'): NodeFs };
};
const lineLabels = JSON.parse(
	process.getBuiltinModule('node:fs').readFileSync(new URL('../../../fixtures/data/monster_line_labels.json', import.meta.url), 'utf8')
) as { labels: { section: CalcSection; label: string }[] };

// Labels of the calculated sections that are words already: they are shown as the server sends them.
const PLAIN_LABELS = new Set(['scripting:Scripting']);

const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

// detail.samples.ts holds MME's own pane text for the detail tests
const SKIPPED = ['/src/lib/detail.samples.ts', '/src/lib/map-fixtures/', '/src/lib/wording.ts', '/src/lib/components/ui/'];
const NINES = /\b9{4,}\b/;

// a `/` after one of these words starts a regular expression, not a division
const BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'do', 'else', 'void', 'delete', 'throw', 'new', 'yield', 'await']);

/** Whether the `/` at `at` can start a regular expression: it follows an operator or a keyword, not a value. */
function regexStarts(code: string, at: number): boolean {
	let j = at - 1;
	while (j >= 0 && /\s/.test(code[j])) j--;
	if (j < 0) return true;
	if (code[j] === ')' || code[j] === ']' || code[j] === '}') return false;
	if (!/[\w$]/.test(code[j])) return true;
	let k = j;
	while (k >= 0 && /[\w$]/.test(code[k])) k--;
	return BEFORE_REGEX.has(code.slice(k + 1, j + 1));
}

/** The index after the regular expression that starts at `at`, or after the `/` alone when the line does not close one. */
function skipRegex(code: string, at: number): number {
	let inClass = false;
	for (let i = at + 1; i < code.length && code[i] !== '\n'; i++) {
		const c = code[i];
		if (c === '\\') i++;
		else if (c === '[') inClass = true;
		else if (c === ']') inClass = false;
		else if (c === '/' && !inClass) return i + 1;
	}
	return at + 1;
}

/**
 * Walks code from `from` and hands each string literal's text and start to `onString`. A quote inside a
 * comment or a regular expression opens nothing, and the code inside a template's `${...}` is walked
 * like any other, so a literal nested there is still seen. With `inner` the walk ends after the `}`
 * that closes the expression it started in. Returns where it stopped.
 */
function walkCode(code: string, from: number, inner: boolean, onString: (value: string, begin: number) => void): number {
	const escaped = (i: number) => (/[nrt]/.test(code[i + 1] ?? '') ? ' ' : (code[i + 1] ?? ''));
	let depth = 0;
	let i = from;
	while (i < code.length) {
		const c = code[i];
		if (c === '/' && code[i + 1] === '/') {
			while (i < code.length && code[i] !== '\n') i++;
		} else if (c === '/' && code[i + 1] === '*') {
			const end = code.indexOf('*/', i + 2);
			i = end < 0 ? code.length : end + 2;
		} else if (c === '/' && regexStarts(code, i)) {
			i = skipRegex(code, i);
		} else if (c === "'" || c === '"') {
			const begin = i++;
			let value = '';
			while (i < code.length && code[i] !== c && code[i] !== '\n') {
				if (code[i] === '\\') {
					value += escaped(i);
					i += 2;
				} else value += code[i++];
			}
			i++;
			onString(value, begin);
		} else if (c === '`') {
			const begin = i++;
			let value = '';
			while (i < code.length && code[i] !== '`') {
				if (code[i] === '\\') {
					value += escaped(i);
					i += 2;
				} else if (code[i] === '$' && code[i + 1] === '{') {
					value += ' ';
					i = walkCode(code, i + 2, true, onString);
				} else value += code[i++];
			}
			i++;
			onString(value, begin);
		} else if (inner && c === '{') {
			depth++;
			i++;
		} else if (inner && c === '}') {
			i++;
			if (depth-- === 0) return i;
		} else i++;
	}
	return i;
}

/** `{...}` expressions of markup, each to the brace that closes it; the markup is what is left. */
function splitMarkup(markup: string): { text: string; exprs: string[] } {
	let text = '';
	const exprs: string[] = [];
	let i = 0;
	while (i < markup.length) {
		if (markup[i] !== '{') {
			text += markup[i++];
			continue;
		}
		// a block's closing tag (`{/if}`) holds no code, and its slash is not a regular expression's
		const closing = /^\{\/[a-z]+\s*\}/.exec(markup.slice(i, i + 24));
		const end = closing ? i + closing[0].length : walkCode(markup, i + 1, true, () => {});
		exprs.push(markup.slice(i + 1, markup[end - 1] === '}' ? end - 1 : end));
		i = end;
	}
	return { text, exprs };
}

/** The contents of string literals in code, each with whether its line is marked as server text. */
function stringLiterals(code: string): { value: string; wire: boolean }[] {
	const out: { value: string; wire: boolean }[] = [];
	walkCode(code, 0, false, (value, begin) => {
		const stop = code.indexOf('\n', begin);
		const line = code.slice(code.lastIndexOf('\n', begin) + 1, stop < 0 ? code.length : stop);
		out.push({ value, wire: /\/\/ wire text\s*$/.test(line) });
	});
	return out;
}

function around(text: string, at: number): string {
	return JSON.stringify(text.slice(Math.max(0, at - 25), at + 35).replace(/\s+/g, ' '));
}

function hits(file: string, text: string, withNines: boolean, found: string[]) {
	for (const { pattern, use } of BANNED_TERMS) {
		const m = pattern.exec(text);
		if (m) found.push(`${file}: "${m[0]}" in ${around(text, m.index)} (use ${use})`);
	}
	const nines = withNines ? NINES.exec(text) : null;
	if (nines) found.push(`${file}: "${nines[0]}" in ${around(text, nines.index)} (blank means no limit)`);
}

function scan(file: string, source: string, found: string[]) {
	if (!file.endsWith('.svelte')) {
		for (const s of stringLiterals(source)) if (!s.wire) hits(file, s.value, false, found);
		return;
	}
	const scripts = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
	const markup = source
		.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
		.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
		.replace(/<!--[\s\S]*?-->/g, '');
	const { text, exprs } = splitMarkup(markup);
	hits(file, text.replace(/data-testid="[^"]*"/g, ''), true, found);
	for (const code of [...scripts, ...exprs]) {
		for (const s of stringLiterals(code)) if (!s.wire) hits(file, s.value, false, found);
	}
}

describe('wording', () => {
	it('every server column has words', () => {
		const ids = [...rs.matchAll(/(?:col|tagged)\(\s*"([a-z0-9_]+)"/g)].map((m) => m[1]);
		expect(ids.length).toBeGreaterThan(30);
		const known = new Set(Object.values(COLUMN_WORDS).flatMap((t) => Object.keys(t)));
		expect(ids.filter((id) => !known.has(id))).toEqual([]);
		const all = [...Object.values(COLUMN_WORDS).flatMap((t) => Object.values(t)), ...Object.values(HEADER_WORDS)];
		const banned = all.flatMap((x) =>
			[x.label, x.hint ?? ''].filter((t) => BANNED_TERMS.some((b) => b.pattern.test(t)))
		);
		expect(banned).toEqual([]);
	});

	it('words for MME headers', () => {
		// fn columns of bin/touchstone/src/evaluate.rs: the header MME's Armour list shows
		expect(columnWording('armour', { id: 'type', header: 'Armr Type' }).label).toBe('Armour type');
		// fn monster_columns of bin/touchstone/src/evaluate.rs
		expect(columnWording('monsters', { id: 'rgn', header: 'Rgn' }).label).toBe('Regen');
		// fn columns of bin/touchstone/src/evaluate.rs
		expect(columnWording('weapons', { id: 'lvl', header: 'LVL' }).label).toBe('Level');
		// fn columns of bin/touchstone/src/evaluate.rs: the Spells list swaps in "Cast" for column 6
		expect(columnWording('spells', { id: 'diff', header: 'Cast' }).label).toBe('Cast %');
		// fn columns of bin/touchstone/src/evaluate.rs: the same column under its own header
		expect(columnWording('spells', { id: 'diff', header: 'Diff' }).label).toBe('Difficulty');
		// fn monster_columns of bin/touchstone/src/evaluate.rs: column 11 swaps to "Exp/Hour"
		expect(columnWording('monsters', { id: 'exp_dmg_hp', header: 'Exp/Hour' }).label).toBe('Exp per hour');
		expect(columnWording('monsters', { id: 'zz', header: 'Zed' }).label).toBe('Zed');
		// an id that is a property every object inherits is still an unknown column
		expect(columnWording('monsters', { id: 'constructor', header: 'Zed' })).toEqual({ label: 'Zed' });
	});

	it('every calculated line the server sends has words', () => {
		// fixtures/data/monster_line_labels.json: the labels of the stock monsters (bin/touchstone/tests/all/pane_labels.rs)
		expect(lineLabels.labels.length).toBeGreaterThan(25);
		// through the function the pane uses; a label kept as it is (Reachable) counts once it has a hint
		const unworded = ({ section, label }: { section: CalcSection; label: string }) => {
			const words = lineWording(section, label);
			return words.label === label && !words.hint;
		};
		const missing = lineLabels.labels
			.filter((l) => unworded(l) && !PLAIN_LABELS.has(`${l.section}:${l.label}`))
			.map(({ section, label }) => `${section}: ${label}`);
		expect(missing).toEqual([]);
		// the list of plain labels holds nothing that has words or that the server no longer sends
		const sent = new Set(lineLabels.labels.filter(unworded).map((l) => `${l.section}:${l.label}`));
		expect([...PLAIN_LABELS].filter((l) => !sent.has(l))).toEqual([]);
		const texts = [
			...Object.values(LINE_WORDS).flatMap((t) => Object.values(t).flatMap((x) => [x.label, x.hint ?? ''])),
			...Object.values(CELL_WORDS)
		];
		expect(texts.filter((t) => BANNED_TERMS.some((b) => b.pattern.test(t)))).toEqual([]);
		// a text with a figure in it is a calculated value: none is listed to be reworded
		expect(Object.keys(CELL_WORDS).filter((k) => /\d/.test(k))).toEqual([]);
	});

	it('words for the calculated lines', () => {
		// PullMonsterDetail's lair stats label
		expect(lineWording('lair', 'AVG DMG/mob')).toEqual({
			label: 'Damage per monster',
			hint: 'Average damage one monster of a lair deals a round'
		});
		// a label outside the calculated sections is the server's
		expect(lineWording('attributes', 'Charm LVL')).toEqual({ label: 'Charm LVL' });
		expect(lineWording(undefined, 'AVG HP')).toEqual({ label: 'AVG HP' });
		expect(lineWording('lair', 'Zed')).toEqual({ label: 'Zed' });
		expect(lineWording('lair', 'constructor')).toEqual({ label: 'constructor' });
		// AddMonsterReachRows' row before anything is computed: a button here
		expect(cellWording('reach', '(double-click to compute)')).toBe('Calculate');
		// AddMonsterReachRows' "Yes" row with no route: nothing opens from it
		expect(cellWording('reach', 'Yes - Double-Click for Detail')).toBe('Yes');
		// a cell with a figure keeps the server's text, whatever it says about clicking
		const computed = 'Yes (12 steps from Bank of Godfrey) - Double-Click for Detail';
		expect(cellWording('reach', computed)).toBe(computed);
		// PullMonsterDetail's scripting heading without a character in use
		expect(cellWording('scripting', '(global filter inactive. default stats used.)')).toBe(
			'No character is in use, so default stats were used.'
		);
		expect(cellWording('attacks', '(double-click to compute)')).toBe('(double-click to compute)');
		expect(cellWording('lair', '12 / 40')).toBe('12 / 40');
	});

	it("copyHeader keeps MME's header", () => {
		expect(copyHeader({ headerName: 'Level', colId: 'lvl', context: { mmeHeader: 'LVL' } })).toBe('LVL');
		expect(copyHeader({ headerName: 'Level', colId: 'lvl' })).toBe('Level');
		expect(copyHeader({ colId: 'lvl', context: {} })).toBe('lvl');
		expect(copyHeader({})).toBe('');
	});

	it('the lint reads text and string literals, and nothing else', () => {
		const found = (file: string, source: string) => {
			const out: string[] = [];
			scan(file, source, out);
			return out.length;
		};
		expect(found('a.ts', "const l = 'Dmg';")).toBe(1);
		expect(found('a.ts', "const l = 'Dmg'; // wire text")).toBe(0);
		expect(found('a.ts', "// it's the 'Dmg' column\nconst l = dmg.Lvl;")).toBe(0);
		// a literal inside a template's expression, and a template inside a template
		expect(found('a.ts', "const l = `${short ? 'Dmg' : 'Damage'} per round`;")).toBe(1);
		expect(found('a.ts', "const l = `${n ? `Lvl ${n}` : ''} more`;")).toBe(1);
		// a quote or a pair of slashes in a regular expression hides nothing after it
		expect(found('a.ts', "const l = s.replace(/'/g, '') + 'Dmg';")).toBe(1);
		expect(found('a.ts', "const l = /^https?:\\/\\//.test(s) ? 'Dmg' : '';")).toBe(1);
		expect(found('a.ts', "const l = total / count + ' Dmg / round';")).toBe(1);
		// an escaped line break does not join a term to the word before it
		expect(found('a.ts', "const l = 'Total\\nDmg';")).toBe(1);
		expect(found('a.svelte', '<script lang="ts">const l = \'Dmg\';</script>\n<p>fine</p>')).toBe(1);
		expect(found('a.svelte', '<p title="Lvl needed">Dmg</p>')).toBe(2);
		expect(found('a.svelte', "{#if on}<p>{on ? 'Dmg' : `${'Lvl'} up`}</p>{/if}<b>fine</b>")).toBe(2);
		expect(found('a.svelte', "<p>{s.replace(/'/g, '')} {'Dmg'}</p>")).toBe(1);
		expect(found('a.svelte', '<input placeholder="9999" />')).toBe(1);
		expect(found('a.svelte', '<!-- as MME does --><input max={9999} data-testid="mf-x-BS" />')).toBe(0);
	});

	it('no MME shorthand in visible text', () => {
		const found: string[] = [];
		for (const [path, source] of Object.entries(raw)) {
			if (/\.(test|fixture)\.ts$/.test(path) || SKIPPED.some((s) => path.startsWith(s) || path === s)) continue;
			scan(path, source, found);
		}
		expect(found, `MME shorthand in visible text:\n${found.join('\n')}`).toEqual([]);
	});
});

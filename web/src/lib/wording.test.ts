import { describe, expect, it } from 'vitest';
import rs from '../../../bin/touchstone/src/evaluate.rs?raw';
import { BANNED_TERMS, COLUMN_WORDS, HEADER_WORDS, columnWording, copyHeader } from './wording';

const raw = import.meta.glob<string>('/src/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});

// detail.samples.ts holds MME's own pane text for the detail tests
const SKIPPED = ['/src/lib/detail.samples.ts', '/src/lib/map-fixtures/', '/src/lib/wording.ts', '/src/lib/components/ui/'];
const NINES = /\b9{4,}\b/;

/** `{...}` expressions of markup by brace depth, outside quotes; the markup is what is left. */
function splitMarkup(markup: string): { text: string; exprs: string[] } {
	let text = '';
	const exprs: string[] = [];
	let i = 0;
	while (i < markup.length) {
		if (markup[i] !== '{') {
			text += markup[i++];
			continue;
		}
		let depth = 0;
		let quote = '';
		const start = i;
		for (; i < markup.length; i++) {
			const c = markup[i];
			if (quote) {
				if (c === '\\') i++;
				else if (c === quote) quote = '';
			} else if (c === "'" || c === '"' || c === '`') quote = c;
			else if (c === '{') depth++;
			else if (c === '}' && --depth === 0) {
				i++;
				break;
			}
		}
		exprs.push(markup.slice(start + 1, i - 1));
	}
	return { text, exprs };
}

/** The contents of string literals in code, each with whether its line is marked as server text. */
function stringLiterals(code: string): { value: string; wire: boolean }[] {
	const out: { value: string; wire: boolean }[] = [];
	const lines = code.split('\n');
	const lineStart: number[] = [];
	let at = 0;
	for (const l of lines) {
		lineStart.push(at);
		at += l.length + 1;
	}
	const lineOf = (pos: number) => {
		let lo = 0;
		for (let k = 0; k < lineStart.length; k++) if (lineStart[k] <= pos) lo = k;
		return lo;
	};
	let i = 0;
	while (i < code.length) {
		const c = code[i];
		if (c === '/' && code[i + 1] === '/') {
			while (i < code.length && code[i] !== '\n') i++;
		} else if (c === '/' && code[i + 1] === '*') {
			const end = code.indexOf('*/', i + 2);
			i = end < 0 ? code.length : end + 2;
		} else if (c === "'" || c === '"' || c === '`') {
			const begin = i++;
			let value = '';
			while (i < code.length && code[i] !== c && (c === '`' || code[i] !== '\n')) {
				if (code[i] === '\\') value += code[i++];
				value += code[i++] ?? '';
			}
			i++;
			// code inside `${...}` is not text
			if (c === '`') value = value.replace(/\$\{[^}]*\}/g, ' ');
			const line = lines[lineOf(begin)];
			out.push({ value, wire: /\/\/ wire text\s*$/.test(line) });
		} else i++;
	}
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
		expect(columnWording('spells', { id: 'diff', header: 'Diff' }).label).toBe('Difficulty');
		// fn monster_columns of bin/touchstone/src/evaluate.rs: column 11 swaps to "Exp/Hour"
		expect(columnWording('monsters', { id: 'exp_dmg_hp', header: 'Exp/Hour' }).label).toBe('Exp per hour');
		expect(columnWording('monsters', { id: 'zz', header: 'Zed' }).label).toBe('Zed');
	});

	it("copyHeader keeps MME's header", () => {
		expect(copyHeader({ headerName: 'Level', colId: 'lvl', context: { mmeHeader: 'LVL' } })).toBe('LVL');
		expect(copyHeader({ headerName: 'Level', colId: 'lvl' })).toBe('Level');
		expect(copyHeader({ colId: 'lvl', context: {} })).toBe('lvl');
		expect(copyHeader({})).toBe('');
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

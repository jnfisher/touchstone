import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SideTable } from '$lib/sidebyside';
import SideBySide from './SideBySide.svelte';

// invented records: 10 and 20 are in the database, 99 is not
const table: SideTable = {
	columns: [
		{ number: 10, name: 'Axe', missing: false },
		{ number: 20, name: 'Bow', missing: false },
		{ number: 99, name: '#99', missing: true }
	],
	rows: [
		{
			id: 'speed',
			label: 'Speed',
			numeric: true,
			same: false,
			cells: [
				{ text: '1,000', diff: '', best: false },
				{ text: '800', diff: '-200', best: true },
				{ text: '', diff: '', best: false }
			]
		},
		{
			id: 'lvl',
			label: 'LVL',
			numeric: true,
			same: true,
			cells: [
				{ text: '10', diff: '', best: false },
				{ text: '10', diff: '', best: false },
				{ text: '', diff: '', best: false }
			]
		}
	]
};

// Vitest runs in Node with no DOM, so the table is checked on the server-rendered markup.
const html = (diffOnly: boolean) =>
	render(SideBySide, { props: { kind: 'weapons', table, diffOnly, onunpin: () => {}, onbaseline: () => {} } }).body;
const count = (markup: string, part: string) => markup.split(part).length - 1;
/** The markup of the body row with this id, up to the end of the row. */
const bodyRow = (markup: string, id: string) => new RegExp(`<tr[^>]*data-row="${id}"[\\s\\S]*?</tr>`).exec(markup)?.[0] ?? '';

describe('side-by-side table', () => {
	it('has a column per pin: the first is the baseline, the others can become it, all can be unpinned', () => {
		const out = html(false);
		expect(count(out, 'data-testid="compare-column"')).toBe(3);
		expect(count(out, 'Baseline')).toBe(1);
		expect(count(out, 'data-testid="compare-baseline"')).toBe(2);
		expect(count(out, 'data-testid="compare-unpin"')).toBe(3);
	});

	it('links a name to the record page, and says so when the record is not in the database', () => {
		const out = html(false);
		expect(out).toMatch(/<a\b[^>]*href="\/weapons\/10"[^>]*>Axe<\/a>/);
		expect(out).toMatch(/<a\b[^>]*href="\/weapons\/20"[^>]*>Bow<\/a>/);
		expect(out).not.toContain('/weapons/99');
		expect(out).toContain('#99');
		expect(count(out, 'Not in this database')).toBe(1);
	});

	it('marks the best cell only, and puts the difference after its value', () => {
		const out = html(false);
		expect(count(out, 'data-best="true"')).toBe(1);
		const speed = bodyRow(out, 'speed');
		expect(speed).toMatch(/data-best="true"[^>]*>800<\/span>/);
		expect(speed.indexOf('-200')).toBeGreaterThan(speed.indexOf('>800<'));
		expect(bodyRow(out, 'lvl')).not.toContain('data-best');
	});

	it('hides the rows that are the same everywhere when only differences are asked for', () => {
		expect(bodyRow(html(false), 'lvl')).toContain('LVL');
		const out = html(true);
		expect(bodyRow(out, 'lvl')).toBe('');
		expect(bodyRow(out, 'speed')).toContain('Speed');
	});
});

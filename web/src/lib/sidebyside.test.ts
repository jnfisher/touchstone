import { describe, expect, it } from 'vitest';
import { emptyLists } from './compare';
import type { EvalCell, EvalTable } from './evaluate';
import { BETTER, diffText, kindFromQuery, leadNumber, plainNumber, sideBySide } from './sidebyside';

const n = (v: number, text = String(v)): EvalCell => ({ text, sort: v });
const t = (text: string): EvalCell => ({ text, sort: text });

// invented rows: numbers 10, 20, 30
const table: EvalTable = {
	columns: [
		{ id: 'num', header: '#', numeric: true },
		{ id: 'name', header: 'Name', numeric: false },
		{ id: 'speed', header: 'Speed', numeric: true },
		{ id: 'dmg_rnd', header: 'Dmg/Rnd', numeric: true },
		{ id: 'ac_dr', header: 'AC/DR', numeric: false },
		{ id: 'ability', header: 'Ability', numeric: false }
	],
	rows: [
		{ number: 10, cells: [n(10), t('Axe'), n(1000, '1,000'), n(5), { text: '12/3', sort: 12 }, t('Fire')] },
		{ number: 20, cells: [n(20), t('Bow'), n(800, '800'), n(9.5), { text: '12/3', sort: 12 }, t('Ice')] },
		{ number: 30, cells: [n(30), t('Club'), n(800, '800'), n(5), { text: '10/3', sort: 10 }, t('Fire')] }
	]
};

const row = (s: ReturnType<typeof sideBySide>, id: string) => s.rows.find((r) => r.id === id)!;

describe('sideBySide', () => {
	it('one column per pin in pin order, named from the name cell', () => {
		const s = sideBySide('weapons', [30, 10], table);
		expect(s.columns).toEqual([
			{ number: 30, name: 'Club', missing: false },
			{ number: 10, name: 'Axe', missing: false }
		]);
	});

	it('a pin with no row is missing and has empty cells', () => {
		const s = sideBySide('weapons', [10, 99], table);
		expect(s.columns[1]).toEqual({ number: 99, name: '#99', missing: true });
		expect(row(s, 'speed').cells[1]).toEqual({ text: '', diff: '', best: false });
	});

	it('rows are the columns after number and name, labelled in words', () => {
		// the words of `wording.ts`; a column it has none for keeps the server's header
		const s = sideBySide('weapons', [10], table);
		expect(s.rows.map((r) => [r.id, r.label, r.numeric])).toEqual([
			['speed', 'Speed', true],
			['dmg_rnd', 'Damage per round', true],
			['ac_dr', 'AC/DR', false],
			['ability', 'Ability', false]
		]);
	});

	it('shows the difference from the first column for plain numbers only', () => {
		const s = sideBySide('weapons', [10, 20, 30], table);
		expect(row(s, 'speed').cells.map((c) => c.diff)).toEqual(['', '-200', '-200']);
		expect(row(s, 'dmg_rnd').cells.map((c) => c.diff)).toEqual(['', '+4.5', '']);
		expect(row(s, 'ac_dr').cells.map((c) => c.diff)).toEqual(['', '', '']);
		expect(row(s, 'ability').cells.map((c) => c.diff)).toEqual(['', '', '']);
	});

	it('marks the best value by direction', () => {
		const s = sideBySide('weapons', [10, 20, 30], table);
		expect(row(s, 'speed').cells.map((c) => c.best)).toEqual([false, true, true]);
		expect(row(s, 'dmg_rnd').cells.map((c) => c.best)).toEqual([false, true, false]);
		// not in BETTER
		expect(row(s, 'ac_dr').cells.some((c) => c.best)).toBe(false);
		// all equal
		expect(sideBySide('weapons', [10, 30], table).rows.find((r) => r.id === 'dmg_rnd')!.cells.some((c) => c.best)).toBe(false);
		// only one cell has a number
		expect(sideBySide('weapons', [10, 99], table).rows.find((r) => r.id === 'speed')!.cells.some((c) => c.best)).toBe(false);
		// monsters are never marked
		expect(Object.keys(BETTER.monsters)).toEqual([]);
		expect(sideBySide('monsters', [10, 20], table).rows.some((r) => r.cells.some((c) => c.best))).toBe(false);
	});

	it("marks a weapon's AC and first-round damage by the number the cell shows", () => {
		// the server's weapon cells (rows.rs): AC reads "AC/DR"; the first round sorts by its damage plus the round's / 100
		const weapons: EvalTable = {
			columns: [
				{ id: 'num', header: '#', numeric: true },
				{ id: 'name', header: 'Name', numeric: false },
				{ id: 'ac', header: 'AC', numeric: true },
				{ id: 'dmg_1st', header: 'Dmg/1st', numeric: true }
			],
			rows: [
				{ number: 1, cells: [n(1), t('Axe'), { text: '5/3', sort: '5/3' }, { text: '40', sort: 40.55 }] },
				{ number: 2, cells: [n(2), t('Bow'), { text: '7/1', sort: '7/1' }, { text: '38', sort: 38.6 }] }
			]
		};
		const s = sideBySide('weapons', [1, 2], weapons);
		expect(row(s, 'ac').cells.map((c) => [c.text, c.best, c.diff])).toEqual([
			['5/3', false, ''],
			['7/1', true, '']
		]);
		expect(row(s, 'dmg_1st').cells.map((c) => [c.text, c.best, c.diff])).toEqual([
			['40', true, ''],
			['38', false, '-2']
		]);
		expect([leadNumber('12/3'), leadNumber(' 1,000'), leadNumber('-4.5'), leadNumber('n/a')]).toEqual([12, 1000, -4.5, undefined]);
	});

	it('knows when a row is the same everywhere', () => {
		const s = sideBySide('weapons', [10, 30], table);
		expect(row(s, 'ability').same).toBe(true);
		expect(row(s, 'speed').same).toBe(false);
		expect(sideBySide('weapons', [10], table).rows.some((r) => r.same)).toBe(false);
		expect(sideBySide('weapons', [10, 99], table).rows.some((r) => r.same)).toBe(false);
	});

	it('a blank cell is never the best', () => {
		const blank: EvalTable = {
			columns: [
				{ id: 'num', header: '#', numeric: true },
				{ id: 'name', header: 'Name', numeric: false },
				{ id: 'speed', header: 'Speed', numeric: true }
			],
			rows: [
				{ number: 1, cells: [n(1), t('A'), { text: '', sort: 0 }] },
				{ number: 2, cells: [n(2), t('B'), n(40)] },
				{ number: 3, cells: [n(3), t('C'), n(55)] }
			]
		};
		const s = sideBySide('weapons', [1, 2, 3], blank);
		expect(s.rows[0].cells.map((c) => c.best)).toEqual([false, true, false]);
	});
});

describe('diffText', () => {
	it('signs and trims', () => {
		expect(diffText(0)).toBe('');
		expect(diffText(3)).toBe('+3');
		expect(diffText(-0.5)).toBe('-0.5');
		expect(diffText(1.239)).toBe('+1.24');
		expect(diffText(2.5)).toBe('+2.5');
	});
});

describe('plainNumber', () => {
	it('is the sort only when the text shows it', () => {
		expect(plainNumber(n(1200, '1,200'))).toBe(1200);
		expect(plainNumber({ text: '12/3', sort: 12 })).toBeUndefined();
		expect(plainNumber(t('Fire'))).toBeUndefined();
		expect(plainNumber({ text: '', sort: 0 })).toBeUndefined();
	});
});

describe('kindFromQuery', () => {
	it('takes a kind, else the first with pins, else weapons', () => {
		const lists = { ...emptyLists(), spells: [1], monsters: [2] };
		expect(kindFromQuery('monsters', lists)).toBe('monsters');
		expect(kindFromQuery('nonsense', lists)).toBe('spells');
		expect(kindFromQuery(null, emptyLists())).toBe('weapons');
	});
});

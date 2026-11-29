import { describe, expect, it, vi } from 'vitest';
import { newCharacter } from './character';
import { DEFAULT_FILTER } from './globalfilter';
import {
	cellClasses,
	colorClass,
	createEvaluateClient,
	evaluateBody,
	EvaluateError,
	isEvalTab,
	toColDefs,
	unlockOrder,
	unlockText,
	type EvalRow,
	type EvalTable
} from './evaluate';

const columns = [
	{ id: 'num', header: '#', numeric: true },
	{ id: 'name', header: 'Name', numeric: false },
	{ id: 'dmg', header: 'Dmg/1st', numeric: true }
];
const row: EvalRow = {
	number: 7,
	cells: [
		{ text: '7', sort: 7 },
		{ text: 'Sword', sort: 'Sword', color: 0x8000 },
		{ text: '12', sort: 12.5 }
	]
};

describe('request', () => {
	const picked = { ...newCharacter('Bo'), class: 1, race: 2 };
	const mirror = { ...DEFAULT_FILTER, use_character: true, min_item_level: 4 };
	const own = { ...DEFAULT_FILTER, use_character: false, class: 3, level: 20, alignment: 2 };
	it('sends the character only while the bar mirrors it and it is complete', () => {
		expect(evaluateBody(picked, mirror, { attack: 4 })).toEqual({
			character: picked,
			global_filter: mirror,
			options: { attack: 4 }
		});
		// the bar's own values: no character
		expect(evaluateBody(picked, own)).toEqual({ global_filter: own, options: {} });
		// mirroring an unfinished or missing character falls back to the bar's own values
		expect(evaluateBody(newCharacter('x'), mirror)).toEqual({
			global_filter: { ...mirror, use_character: false },
			options: {}
		});
		expect(evaluateBody(undefined, mirror).character).toBeUndefined();
		expect(evaluateBody(undefined, mirror).global_filter.use_character).toBe(false);
	});
	it('can keep a complete character the bar does not mirror, for the monsters list', () => {
		expect(evaluateBody(picked, own, {}, true)).toEqual({ character: picked, global_filter: own, options: {} });
		// never an unfinished one: the server would refuse it
		expect(evaluateBody(newCharacter('x'), own, {}, true).character).toBeUndefined();
		expect(evaluateBody(undefined, own, {}, true).character).toBeUndefined();
	});
	it('sends levels ahead only while the character is mirrored', () => {
		expect(evaluateBody(picked, mirror, {}, false, 5).global_filter).toEqual({ ...mirror, level_ahead: 5 });
		expect('level_ahead' in evaluateBody(picked, mirror, {}, false, 0).global_filter).toBe(false);
		expect('level_ahead' in evaluateBody(picked, mirror).global_filter).toBe(false);
		expect('level_ahead' in evaluateBody(picked, own, {}, false, 5).global_filter).toBe(false);
		// a half-made character is not mirrored, so there is no level to move
		expect('level_ahead' in evaluateBody(newCharacter('x'), mirror, {}, false, 5).global_filter).toBe(false);
	});
	it('knows the tabs it serves', () => {
		expect(isEvalTab('weapons')).toBe(true);
		expect(isEvalTab('monsters')).toBe(true);
		expect(isEvalTab('rooms')).toBe(false);
	});
});

describe('column mapping', () => {
	const defs = toColDefs(columns, { col: 'name', dir: 'asc' });
	const get = (i: number, field: 'valueGetter' | 'valueFormatter') =>
		(defs[i][field] as (p: { data: EvalRow }) => unknown)({ data: row });

	it('sorts by the sort key and shows the text', () => {
		expect(get(2, 'valueGetter')).toBe(12.5);
		expect(get(2, 'valueFormatter')).toBe('12');
		expect(get(1, 'valueGetter')).toBe('Sword');
		expect(defs[2].filter).toBe('agNumberColumnFilter');
		expect(defs[1].sort).toBe('asc');
	});
	it('sorts text without regard to case, as MME does', () => {
		const cmp = defs[1].comparator as (a: string, b: string) => number;
		expect(cmp('abe', 'Bob')).toBe(-1);
		expect(cmp('Bob', 'bob')).toBe(0);
	});
	it('maps MME cell colours to theme classes', () => {
		const cls = defs[1].cellClass as (p: { data: EvalRow }) => string[];
		expect(cls({ data: row })).toEqual(['ts-cell-above']);
		expect(colorClass(0x80)).toBe('ts-cell-below');
		// a monster cell calculated against the character, and a row that fails the filter
		expect(colorClass(193 + 232 * 65536)).toBe('ts-cell-calc');
		expect(colorClass(192 + 192 * 256 + 192 * 65536)).toBe('ts-cell-nomatch');
		expect(colorClass(undefined)).toBeUndefined();
		expect(colorClass(0x123456)).toBeUndefined();
	});
	it('numeric cells are right-aligned', () => {
		expect(cellClasses(true, undefined, 'min')).toEqual(['ag-right-aligned-cell']);
		expect(cellClasses(false, undefined, 'name')).toEqual([]);
		// the alignment survives beside a cell colour
		expect(cellClasses(true, 0x80, 'min')).toEqual(['ag-right-aligned-cell', 'ts-cell-below']);
		const cls = defs[2].cellClass as (p: { data: EvalRow }) => string[];
		expect(cls({ data: row })).toContain('ag-right-aligned-cell');
		expect(defs[2].type).toBe('rightAligned');
	});
	it('record numbers are muted and can be hidden', () => {
		expect(cellClasses(true, undefined, 'num')).toContain('ts-cell-muted');
		const cls = defs[0].cellClass as (p: { data: EvalRow }) => string[];
		expect(cls({ data: row })).toEqual(['ag-right-aligned-cell', 'ts-cell-muted']);
		expect(toColDefs(columns, undefined, { hideNumbers: true }).map((d) => d.hide)).toEqual([true, undefined, undefined]);
		expect(toColDefs(columns).some((d) => 'hide' in d)).toBe(false);
		expect(defs.some((d) => 'hide' in d)).toBe(false);
	});
	it("names every column's sort so applying the definitions twice gives the same sort", () => {
		const by = (id: string, list: ReturnType<typeof toColDefs>) => {
			const d = list.find((x) => x.colId === id);
			return [d?.sort, d?.sortIndex];
		};
		const two = toColDefs(columns, [
			{ col: 'dmg', dir: 'desc' },
			{ col: 'name', dir: 'asc' }
		]);
		expect(by('dmg', two)).toEqual(['desc', 0]);
		expect(by('name', two)).toEqual(['asc', 1]);
		// null, not undefined: the grid keeps the sort of a column whose definition says nothing
		expect(by('num', two)).toEqual([null, null]);
		// one spec is a list of one, and no spec leaves no column sorted
		expect(by('name', defs)).toEqual(['asc', 0]);
		expect(by('dmg', defs)).toEqual([null, null]);
		expect(toColDefs(columns).map((d) => [d.sort, d.sortIndex])).toEqual([[null, null], [null, null], [null, null]]);
	});
});

describe('client', () => {
	it('posts the body and returns the table', async () => {
		const fetchFn = vi.fn(async () => new Response(JSON.stringify({ columns, rows: [row] })));
		const t = await createEvaluateClient(fetchFn as unknown as typeof fetch).evaluate('weapons', { global_filter: DEFAULT_FILTER, options: {} });
		expect(t.rows).toHaveLength(1);
		const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('/api/evaluate/weapons');
		expect(init.method).toBe('POST');
	});
	it('reports the server reason', async () => {
		const fetchFn = vi.fn(async () => new Response('pick a class and race', { status: 422 }));
		await expect(createEvaluateClient(fetchFn as unknown as typeof fetch).evaluate('spells', { global_filter: DEFAULT_FILTER, options: {} })).rejects.toMatchObject({
			status: 422,
			message: 'pick a class and race'
		});
		expect(new EvaluateError(400, 'x').name).toBe('EvaluateError');
	});
});

describe('levels ahead column', () => {
	const later: EvalRow = { ...row, number: 8, unlock_level: 35 };
	const table: EvalTable = { columns, rows: [row, later] };
	type Getter = (p: { data: EvalRow }) => unknown;

	it('adds the Unlocks column after the name when a row unlocks later', () => {
		expect(unlockText(later)).toBe('at 35');
		expect(unlockText(row)).toBe('');
		const defs = toColDefs(columns, undefined, { table });
		expect(defs.map((d) => d.colId)).toEqual(['num', 'name', 'unlock', 'dmg']);
		const unlock = defs[2];
		expect(unlock.headerName).toBe('Unlocks at');
		expect(unlock.type).toBe('rightAligned');
		expect((unlock.valueGetter as Getter)({ data: later })).toBe(35);
		expect((unlock.valueGetter as Getter)({ data: row })).toBeNull();
		expect((unlock.valueFormatter as Getter)({ data: later })).toBe('at 35');
		expect((unlock.getQuickFilterText as Getter)({ data: later })).toBe('');
		const render = unlock.cellRenderer as Getter;
		expect(render({ data: row })).toBe('');
		expect(render({ data: later })).toBe('<span class="ts-badge">at 35</span>');
		expect([unlock.sort, unlock.sortIndex]).toEqual([null, null]);
		const sorted = toColDefs(columns, [{ col: 'unlock', dir: 'asc' }], { table }).find((d) => d.colId === 'unlock');
		expect([sorted?.sort, sorted?.sortIndex]).toEqual(['asc', 0]);
		expect(toColDefs(columns, undefined, { table: { columns, rows: [row] } }).some((d) => d.colId === 'unlock')).toBe(
			false
		);
		expect(toColDefs(columns).some((d) => d.colId === 'unlock')).toBe(false);
	});

	it('rows that unlock come first whichever way the column is sorted', () => {
		expect(unlockOrder(31, 35, false)).toBeLessThan(0);
		expect(unlockOrder(null, 35, false)).toBeGreaterThan(0);
		expect(unlockOrder(null, 35, true)).toBeLessThan(0);
		expect(unlockOrder(null, null, true)).toBe(0);
		// the column hands the grid's direction on (its comparator's fifth argument), or a descending sort
		// would put the rows without a level on top
		type Order = (a: unknown, b: unknown, nodeA: unknown, nodeB: unknown, descending: boolean) => number;
		const order = toColDefs(columns, undefined, { table }).find((d) => d.colId === 'unlock')?.comparator as Order;
		expect(order(null, 35, undefined, undefined, true)).toBeLessThan(0);
		expect(order(undefined, 35, undefined, undefined, false)).toBeGreaterThan(0);
		expect(order(31, 35, undefined, undefined, true)).toBeLessThan(0);
	});
});

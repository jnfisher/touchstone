import type { ColDef } from 'ag-grid-community';
import { describe, expect, it, vi } from 'vitest';
import { newCharacter } from './character';
import { DEFAULT_FILTER } from './globalfilter';
import {
	cellClasses,
	deltaClasses,
	deltaText,
	isWornRow,
	VS_WORN_WORDS,
	colorClass,
	createEvaluateClient,
	evaluateBody,
	EvaluateError,
	hasSortColumn,
	showsVsWorn,
	isEvalTab,
	toColDefs,
	unlockOrder,
	unlockText,
	type EvalRow,
	type EvalTable
} from './evaluate';
import { COLUMN_WORDS } from './wording';

const columns = [
	{ id: 'num', header: '#', numeric: true },
	{ id: 'name', header: 'Name', numeric: false },
	{ id: 'dmg_1st', header: 'Dmg/1st', numeric: true }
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

const cols0 = (list: ReturnType<typeof toColDefs>) => list.filter((d): d is ColDef<EvalRow> => !('children' in d));

describe('column mapping', () => {
	const defs = toColDefs('weapons', columns, { col: 'name', dir: 'asc' });
	const cols = cols0(defs);
	const get = (i: number, field: 'valueGetter' | 'valueFormatter') =>
		(cols[i][field] as (p: { data: EvalRow }) => unknown)({ data: row });

	it('sorts by the sort key and shows the text', () => {
		expect(get(2, 'valueGetter')).toBe(12.5);
		expect(get(2, 'valueFormatter')).toBe('12');
		expect(get(1, 'valueGetter')).toBe('Sword');
		expect(cols[2].filter).toBe('agNumberColumnFilter');
		expect(cols[1].sort).toBe('asc');
	});
	it('words the header and keeps MME\'s for copying', () => {
		// fn columns of bin/touchstone/src/evaluate.rs: the weapon list's tagged "Dmg/1st" column
		expect(cols[2].headerName).toBe('First round');
		expect(cols[2].headerTooltip).toBe('Damage in the first round');
		expect(cols[2].context).toEqual({ mmeHeader: 'Dmg/1st' });
	});
	it('sorts text without regard to case, as MME does', () => {
		const cmp = cols[1].comparator as (a: string, b: string) => number;
		expect(cmp('abe', 'Bob')).toBe(-1);
		expect(cmp('Bob', 'bob')).toBe(0);
	});
	it('maps MME cell colours to theme classes', () => {
		const cls = cols[1].cellClass as (p: { data: EvalRow }) => string[];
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
		const cls = cols[2].cellClass as (p: { data: EvalRow }) => string[];
		expect(cls({ data: row })).toContain('ag-right-aligned-cell');
		expect(cols[2].type).toBe('rightAligned');
	});
	it('record numbers are muted and can be hidden', () => {
		expect(cellClasses(true, undefined, 'num')).toContain('ts-cell-muted');
		const cls = cols[0].cellClass as (p: { data: EvalRow }) => string[];
		expect(cls({ data: row })).toEqual(['ag-right-aligned-cell', 'ts-cell-muted']);
		expect(cols0(toColDefs('weapons', columns, undefined, { hideNumbers: true })).map((d) => d.hide)).toEqual([true, undefined, undefined]);
		expect(cols0(toColDefs('weapons', columns)).some((d) => 'hide' in d)).toBe(false);
		expect(cols.some((d) => 'hide' in d)).toBe(false);
	});
	it("names every column's sort so applying the definitions twice gives the same sort", () => {
		const by = (id: string, list: ReturnType<typeof toColDefs>) => {
			const d = cols0(list).find((x) => x.colId === id);
			return [d?.sort, d?.sortIndex];
		};
		const two = toColDefs('weapons', columns, [
			{ col: 'dmg_1st', dir: 'desc' },
			{ col: 'name', dir: 'asc' }
		]);
		expect(by('dmg_1st', two)).toEqual(['desc', 0]);
		expect(by('name', two)).toEqual(['asc', 1]);
		// null, not undefined: the grid keeps the sort of a column whose definition says nothing
		expect(by('num', two)).toEqual([null, null]);
		// one spec is a list of one, and no spec leaves no column sorted
		expect(by('name', defs)).toEqual(['asc', 0]);
		expect(by('dmg_1st', defs)).toEqual([null, null]);
		expect(cols0(toColDefs('weapons', columns)).map((d) => [d.sort, d.sortIndex])).toEqual([[null, null], [null, null], [null, null]]);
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

const ids = (list: ReturnType<typeof toColDefs>) => list.map((d) => ('children' in d ? d.groupId : d.colId));

describe('levels ahead column', () => {
	const later: EvalRow = { ...row, number: 8, unlock_level: 35 };
	const table: EvalTable = { columns, rows: [row, later] };
	type Getter = (p: { data: EvalRow }) => unknown;

	it('adds the Unlocks column after the name when a row unlocks later', () => {
		expect(unlockText(later)).toBe('at 35');
		expect(unlockText(row)).toBe('');
		const defs = toColDefs('weapons', columns, undefined, { table });
		expect(ids(defs)).toEqual(['num', 'name', 'unlock', 'dmg_1st']);
		const unlock = defs[2] as ColDef<EvalRow>;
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
		const sorted = toColDefs('weapons', columns, [{ col: 'unlock', dir: 'asc' }], { table }).find(
			(d) => 'colId' in d && d.colId === 'unlock'
		) as ColDef<EvalRow> | undefined;
		expect([sorted?.sort, sorted?.sortIndex]).toEqual(['asc', 0]);
		expect(
			toColDefs('weapons', columns, undefined, { table: { columns, rows: [row] } }).some(
				(d) => 'colId' in d && d.colId === 'unlock'
			)
		).toBe(false);
		expect(toColDefs('weapons', columns).some((d) => 'colId' in d && d.colId === 'unlock')).toBe(false);
	});

	it('rows that unlock come first whichever way the column is sorted', () => {
		expect(unlockOrder(31, 35, false)).toBeLessThan(0);
		expect(unlockOrder(null, 35, false)).toBeGreaterThan(0);
		expect(unlockOrder(null, 35, true)).toBeLessThan(0);
		expect(unlockOrder(null, null, true)).toBe(0);
		// the column hands the grid's direction on (its comparator's fifth argument), or a descending sort
		// would put the rows without a level on top
		type Order = (a: unknown, b: unknown, nodeA: unknown, nodeB: unknown, descending: boolean) => number;
		const unlockDef = toColDefs('weapons', columns, undefined, { table }).find(
			(d) => 'colId' in d && d.colId === 'unlock'
		) as ColDef<EvalRow>;
		const order = unlockDef.comparator as Order;
		expect(order(null, 35, undefined, undefined, true)).toBeLessThan(0);
		expect(order(undefined, 35, undefined, undefined, false)).toBeGreaterThan(0);
		expect(order(31, 35, undefined, undefined, true)).toBeLessThan(0);
	});
});

describe('vs worn columns', () => {
	const compared = [
		{ id: 'ac', header: 'AC', of: 'ac', better: 'higher' as const },
		{ id: 'enc', header: 'Enc', of: 'enc', better: 'lower' as const }
	];
	const withVs = (n: number, deltas: number[], worn = 99): EvalRow => ({
		...row,
		number: n,
		vs_worn: { slot: 1, worn, deltas, upgrade: true }
	});
	const table: EvalTable = { columns, rows: [withVs(row.number, [2, -3])], vs_worn: { columns: compared, worn: [] } };
	type Fn = (p: { data?: EvalRow; valueFormatted?: string | null }) => unknown;

	it('words a difference with its sign', () => {
		expect(deltaText(0)).toBe('0');
		expect(deltaText(1.5)).toBe('+1.5');
		expect(deltaText(-20)).toBe('\u221220');
		expect(deltaText(0.25)).toBe('+0.25');
		expect(deltaText(3)).toBe('+3');
	});

	it('colours a difference by which way is better', () => {
		const align = 'ag-right-aligned-cell';
		expect(deltaClasses(2, 'higher')).toEqual([align, 'ts-cell-positive']);
		expect(deltaClasses(0, 'higher')).toEqual([align, 'ts-cell-muted']);
		expect(deltaClasses(-2, 'higher')).toEqual([align, 'ts-cell-negative']);
		expect(deltaClasses(2, 'lower')).toEqual([align, 'ts-cell-negative']);
		expect(deltaClasses(0, 'lower')).toEqual([align, 'ts-cell-muted']);
		expect(deltaClasses(-2, 'lower')).toEqual([align, 'ts-cell-positive']);
	});

	it('a compared column has the name of the column it compares', () => {
		// the list's header, the vs worn header and the sheet's candidates name one column one way
		for (const tab of ['weapons', 'armour'] as const) {
			for (const [id, words] of Object.entries(VS_WORN_WORDS)) {
				if (Object.hasOwn(COLUMN_WORDS[tab], id)) expect([tab, id, words.label]).toEqual([tab, id, COLUMN_WORDS[tab][id].label]);
			}
		}
		const vs = { columns: [{ id: 'dmg_rnd', header: 'Dmg/Rnd', of: 'dmg_rnd', better: 'higher' as const }], worn: [] };
		const group = toColDefs('weapons', columns, undefined, { table: { ...table, vs_worn: vs } })[2];
		if (!('children' in group)) throw new Error('not a group');
		expect(group.children.map((k) => k.headerName)).toEqual(['Damage per round']);
	});

	it('adds the vs worn group after the name', () => {
		const defs = toColDefs('weapons', columns, [{ col: 'vs_enc', dir: 'asc' }], { table });
		expect(ids(defs)).toEqual(['num', 'name', 'vs_worn', 'dmg_1st']);
		const group = defs[2];
		if (!('children' in group)) throw new Error('not a group');
		expect(group.headerName).toBe('vs worn');
		const kids = group.children as ColDef<EvalRow>[];
		expect(kids.map((k) => k.colId)).toEqual(['vs_ac', 'vs_enc']);
		// the page's words, not the server's header ("Enc")
		expect(kids.map((k) => k.headerName)).toEqual(['AC', 'Weight']);
		expect(kids.map((k) => k.headerName)).toEqual([VS_WORN_WORDS.ac.label, VS_WORN_WORDS.enc.label]);
		expect(kids[0].headerTooltip).toBe('Armour class, compared with what is worn in that slot');
		expect(kids.map((k) => [k.type, k.filter])).toEqual([
			['rightAligned', 'agNumberColumnFilter'],
			['rightAligned', 'agNumberColumnFilter']
		]);
		expect([kids[1].sort, kids[1].sortIndex]).toEqual(['asc', 0]);
		expect([kids[0].sort, kids[0].sortIndex]).toEqual([null, null]);
		expect(kids[0].minWidth).toBe(64);

		const better = withVs(8, [2, -1.5]);
		const noVs = row;
		const worn = withVs(99, [0, 0], 99);
		const get = (k: ColDef<EvalRow>, f: 'valueGetter' | 'valueFormatter', r: EvalRow) => (k[f] as Fn)({ data: r });
		expect(get(kids[0], 'valueGetter', better)).toBe(2);
		expect(get(kids[1], 'valueFormatter', better)).toBe('\u22121.5');
		expect(get(kids[0], 'valueGetter', noVs)).toBeNull();
		expect(get(kids[0], 'valueFormatter', noVs)).toBe('');
		expect(get(kids[0], 'valueFormatter', worn)).toBe('worn');
		expect(get(kids[1], 'valueFormatter', worn)).toBe('');
		expect(isWornRow(worn)).toBe(true);
		expect(isWornRow(better)).toBe(false);
		expect(isWornRow(noVs)).toBe(false);
		expect((kids[0].cellRenderer as Fn)({ data: worn })).toBe('<span class="ts-badge">worn</span>');
		expect((kids[0].cellRenderer as Fn)({ data: better, valueFormatted: '+2' })).toBe('+2');
		expect((kids[1].cellClass as Fn)({ data: better })).toEqual(['ag-right-aligned-cell', 'ts-cell-positive']);
		expect((kids[0].cellClass as Fn)({ data: better })).toEqual(['ag-right-aligned-cell', 'ts-cell-positive']);
		expect((kids[1].cellClass as Fn)({ data: withVs(9, [0, 3]) })).toEqual(['ag-right-aligned-cell', 'ts-cell-negative']);
		expect((kids[1].cellClass as Fn)({ data: noVs })).toEqual(['ag-right-aligned-cell']);
		// the worn row's zeros are not differences: no tone, and only the badge's column says anything
		expect((kids[0].cellClass as Fn)({ data: worn })).toEqual(['ag-right-aligned-cell']);
		expect(get(kids[1], 'valueGetter', worn)).toBe(0);
		expect(kids[1].cellRenderer).toBeUndefined();
		expect(kids[1].minWidth).toBeUndefined();
		expect((kids[0].getQuickFilterText as Fn)({ data: better })).toBe('');
	});

	it('the group follows the Unlocks at column when levels ahead added one', () => {
		const later: EvalRow = { ...row, number: 8, unlock_level: 35 };
		const defs = toColDefs('weapons', columns, undefined, { table: { ...table, rows: [withVs(1, [2, -3]), later] } });
		expect(ids(defs)).toEqual(['num', 'name', 'unlock', 'vs_worn', 'dmg_1st']);
	});

	it('no group when no listed row has a worn item to stand against', () => {
		// Armour for a character who wears nothing: the server names the compared columns, no row carries deltas
		const bare: EvalTable = { ...table, rows: [row] };
		expect(showsVsWorn(bare)).toBe(false);
		expect(ids(toColDefs('weapons', columns, undefined, { table: bare }))).toEqual(['num', 'name', 'dmg_1st']);
		expect(hasSortColumn(bare, 'vs_ac')).toBe(false);
		expect(showsVsWorn(table)).toBe(true);
		expect(showsVsWorn(undefined)).toBe(false);
	});

	it("an id the page has no words for keeps the server's header and gets no hint", () => {
		const odd = { id: 'toString', header: 'Odd', of: 'dmg', better: 'higher' as const };
		const defs = toColDefs('weapons', columns, undefined, { table: { ...table, vs_worn: { columns: [odd], worn: [] } } });
		const group = defs[2];
		if (!('children' in group)) throw new Error('not a group');
		const kid = group.children[0] as ColDef<EvalRow>;
		expect([kid.colId, kid.headerName]).toEqual(['vs_toString', 'Odd']);
		expect('headerTooltip' in kid).toBe(false);
	});

	it("no group without the server's comparison", () => {
		const bare = { columns, rows: [row] };
		expect(ids(toColDefs('weapons', columns, undefined, { table: bare }))).toEqual(
			ids(toColDefs('weapons', columns, undefined, { table })).filter((i) => i !== 'vs_worn')
		);
		expect(ids(toColDefs('weapons', columns, undefined, { table: { ...bare, vs_worn: { columns: [], worn: [] } } }))).toEqual([
			'num',
			'name',
			'dmg_1st'
		]);
	});
	it('a sort from the address holds on a vs worn column, and only while the list has it', () => {
		expect(hasSortColumn(table, 'vs_ac')).toBe(true);
		expect(hasSortColumn(table, 'vs_enc')).toBe(true);
		expect(hasSortColumn(table, 'name')).toBe(true);
		// a difference the server did not compare, and the group's own id, sort nothing
		expect(hasSortColumn(table, 'vs_dr')).toBe(false);
		expect(hasSortColumn(table, 'vs_worn')).toBe(false);
		expect(hasSortColumn({ columns, rows: [row] }, 'vs_ac')).toBe(false);
		// "Unlocks at" is there only when levels ahead listed a row
		expect(hasSortColumn(table, 'unlock')).toBe(false);
		expect(hasSortColumn({ columns, rows: [{ ...row, unlock_level: 35 }] }, 'unlock')).toBe(true);
		const group = toColDefs('weapons', columns, [{ col: 'vs_ac', dir: 'desc' }], { table }).find((d) => 'children' in d);
		const kids = (group && 'children' in group ? group.children : []) as ColDef<EvalRow>[];
		expect(kids.find((c) => c.colId === 'vs_ac')?.sort).toBe('desc');
	});
});

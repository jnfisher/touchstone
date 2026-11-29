import { describe, expect, it } from 'vitest';
import {
	characterColumns,
	characterFilterDefs,
	characterPath,
	characterRows,
	filterCharacters,
	kindCounts,
	parseSheetPath,
	selectedKey,
	turns,
	type CharacterRow
} from './characters';
import { emptyValues, setValue } from './components/filter/model';
import type { ActiveChoice } from './character.svelte';
import { roster } from './realm.fixture';

const raceNames: Record<number, string> = { 1: 'Human', 2: 'Dwarf' };
const classNames: Record<number, string> = { 1: 'Warrior', 12: 'Mage' };
const lookups = {
	raceName: (n: number | null) => (n === null ? '' : (raceNames[n] ?? '')),
	className: (n: number | null) => (n === null ? '' : (classNames[n] ?? ''))
};
const saved = [
	{ name: 'Alpha', race: 1, class: 1, level: 7 },
	{ name: 'Beta', race: null, class: null, level: 1 }
];
const sandbox: ActiveChoice = { kind: 'sandbox' };

function rows(over: { storedName?: string; active?: ActiveChoice } = {}): CharacterRow[] {
	return characterRows({
		doc: { name: '', race: 2, class: 12, level: 3 },
		storedName: over.storedName,
		saved,
		realm: roster,
		active: over.active ?? sandbox,
		...lookups
	});
}

describe('character addresses', () => {
	it('builds the two addresses', () => {
		expect(characterPath({ kind: 'sandbox' })).toBe('/character/sandbox');
		expect(characterPath({ kind: 'realm', id: 12 })).toBe('/character/realm/12');
	});
	it('reads an address back', () => {
		expect(parseSheetPath('realm', '12')).toEqual({ kind: 'realm', id: 12 });
		expect(parseSheetPath('sandbox', undefined)).toEqual({ kind: 'sandbox' });
		expect(parseSheetPath('realm', undefined)).toBeUndefined();
		expect(parseSheetPath('realm', '0')).toBeUndefined();
		expect(parseSheetPath(undefined, undefined)).toBeUndefined();
		expect(parseSheetPath('bogus', '1')).toBeUndefined();
	});
});

describe('the characters list', () => {
	it('lists the open sandbox character, the saved ones, then the realm', () => {
		const r = rows();
		expect(r.map((x) => x.key)).toEqual(['sandbox', 'saved:Alpha', 'saved:Beta', 'realm:1', 'realm:2', 'realm:3', 'realm:4']);
		expect(r[0]).toMatchObject({ name: 'Unsaved character', race: 'Dwarf', class: 'Mage', level: 3, open: true });
		expect(r[1]).toMatchObject({ saved: 'Alpha', race: 'Human', class: 'Warrior', level: 7, open: false });
		expect(r[2]).toMatchObject({ race: '', class: '', raceId: null });
		expect(r[5]).toMatchObject({ kind: 'realm', name: 'Cormac Fixture', race: 'Dwarf', class: 'Priest', level: 16 });
		const stored = rows({ storedName: 'Beta' });
		expect(stored.map((x) => x.key)).toEqual(['saved:Alpha', 'saved:Beta', 'realm:1', 'realm:2', 'realm:3', 'realm:4']);
		// the open saved row follows the document being edited
		expect(stored[1]).toMatchObject({ open: true, race: 'Dwarf', level: 3 });
	});
	it('marks the active character', () => {
		expect(rows().filter((x) => x.active).map((x) => x.key)).toEqual(['sandbox']);
		expect(rows({ storedName: 'Alpha' }).filter((x) => x.active).map((x) => x.key)).toEqual(['saved:Alpha']);
		expect(rows({ active: { kind: 'realm', id: 3 } }).filter((x) => x.active).map((x) => x.key)).toEqual(['realm:3']);
	});
	it('selects the row of the sheet on screen', () => {
		expect(selectedKey(rows(), sandbox)).toBe('sandbox');
		expect(selectedKey(rows({ storedName: 'Alpha' }), sandbox)).toBe('saved:Alpha');
		expect(selectedKey(rows(), { kind: 'realm', id: 2 })).toBe('realm:2');
	});
	it('filters by kind, race, class, level and words', () => {
		const r = rows();
		const defs = characterFilterDefs(r);
		const keys = (v = emptyValues(defs), q = '') => filterCharacters(r, v, q).map((x) => x.key);
		expect(keys()).toHaveLength(7);
		expect(keys(setValue(defs, emptyValues(defs), 'kind', 'realm'))).toEqual(['realm:1', 'realm:2', 'realm:3', 'realm:4']);
		expect(keys(setValue(defs, emptyValues(defs), 'race', '1'))).toEqual(['saved:Alpha', 'realm:1', 'realm:4']);
		expect(keys(setValue(defs, emptyValues(defs), 'class', '12'))).toEqual(['sandbox', 'realm:4']);
		let v = setValue(defs, emptyValues(defs), 'level_min', 9);
		v = setValue(defs, v, 'level_max', 16);
		expect(keys(v)).toEqual(['realm:2', 'realm:3']);
		expect(keys(emptyValues(defs), 'priest dwarf')).toEqual(['realm:3']);
		expect(keys(emptyValues(defs), 'ironwood')).toEqual(['realm:1', 'realm:3']);
		expect(defs.find((d) => d.id === 'race')?.options?.map((o) => o.label)).toEqual(['Dwarf', 'Elf', 'Human']);
	});
	it('counts the kinds', () => {
		expect(kindCounts(rows())).toEqual({ sandbox: 3, realm: 4 });
	});
	it('has a column for each field', () => {
		const cols = characterColumns();
		expect(cols.map((c) => c.colId)).toEqual(['name', 'kind', 'race', 'class', 'level', 'exp', 'gang', 'laston', 'lives', 'differs']);
		const r = rows({ active: { kind: 'realm', id: 3 } });
		const cellClass = cols[0].cellClass as (p: { data: CharacterRow }) => string | undefined;
		expect(cellClass({ data: r.find((x) => x.key === 'realm:3')! })).toBe('font-semibold');
		expect(cellClass({ data: r[0] })).toBeUndefined();
		const exp = cols.find((c) => c.colId === 'exp')!;
		const get = exp.valueGetter as (p: { data: CharacterRow }) => unknown;
		const text = exp.valueFormatter as (p: { value: unknown }) => string;
		// a sandbox row has no realm figures: the cell is blank, not a zero
		expect(text({ value: get({ data: r[0] }) })).toBe('');
		// roster's Cormac (realm.fixture.ts): exp is level 16 * 1000
		expect(text({ value: get({ data: r[5] }) })).toBe('16,000');
	});
});

describe('taking turns', () => {
	it('starts a job only when the one before it has finished, also after a failure', async () => {
		const inTurn = turns();
		const log: string[] = [];
		let release = () => {};
		const held = new Promise<void>((ok) => (release = ok));
		const first = inTurn(async () => {
			log.push('first starts');
			await held;
			log.push('first ends');
			throw new Error('first failed');
		});
		const second = inTurn(() => void log.push('second'));
		await Promise.resolve();
		expect(log).toEqual(['first starts']);
		release();
		await expect(first).rejects.toThrow('first failed');
		await second;
		expect(log).toEqual(['first starts', 'first ends', 'second']);
	});
});

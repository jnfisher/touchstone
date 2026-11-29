import { describe, expect, it } from 'vitest';
import {
	activeCount,
	clearAll,
	emptyValues,
	fromQuery,
	pills,
	setValue,
	toQuery,
	type FilterValues
} from './components/filter/model';
import { MONSTER_FILTERS, monsterFilterControls } from './monsterfilters';
import { DEFAULT_CONTROLS, DEFAULT_EXTRAS } from './monsters';
import { PARAM } from './urlstate';

const ABILITIES = [
	{ value: '11', label: 'Fire resistance' },
	{ value: '23', label: 'Magic resistance' }
];
const defs = MONSTER_FILTERS.defs({ abilities: ABILITIES });

function chosen(entries: FilterValues): FilterValues {
	let values = emptyValues(defs);
	for (const [id, value] of Object.entries(entries)) values = setValue(defs, values, id, value);
	return values;
}

const unfiltered = Object.fromEntries(Object.entries(DEFAULT_CONTROLS).filter(([k]) => k !== 'party'));

describe('monster filters', () => {
	it('nothing chosen is what RemoveFilters leaves', () => {
		// monsters.ts DEFAULT_CONTROLS: the boxes as MME's RemoveFilters leaves them
		expect(monsterFilterControls(emptyValues(defs))).toEqual({ ...unfiltered, lair: false });
		expect(MONSTER_FILTERS.options(emptyValues(defs))).toEqual({});
		expect(MONSTER_FILTERS.usableBy).toBe(false);
	});

	it('a blank box is MME\'s no limit and no label says 9999', () => {
		for (const d of defs) {
			for (const text of [d.label, d.hint ?? '', d.placeholder ?? '']) expect(text, d.id).not.toContain('9999');
		}
		const c = monsterFilterControls(chosen({ armour_class: 50 }));
		expect(c.extras).toEqual({ ...DEFAULT_EXTRAS, enabled: true, armour_class: 50 });
	});

	it('regen direction', () => {
		const most = monsterFilterControls(chosen({ regen: 20 }));
		expect([most.regen, most.regen_op]).toEqual(['20', 0]);
		const least = monsterFilterControls(chosen({ regen: 20, regen_least: true }));
		expect([least.regen, least.regen_op]).toEqual(['20', 1]);
		// the direction alone filters nothing
		expect(monsterFilterControls(chosen({ regen_least: true })).regen_op).toBe(0);
		expect(pills(defs, chosen({ regen: 20 }))[0]?.text).toBe('Regen at most 20');
		expect(pills(defs, chosen({ regen: 20, regen_least: true }))[0]?.text).toBe('Regen at least 20');
	});

	it('magic level switches the magic box on', () => {
		const c = monsterFilterControls(chosen({ magic: 3 }));
		expect([c.magic, c.magic_value]).toEqual([true, '3']);
		expect(monsterFilterControls(chosen({ hp: 300, damage: 40 }))).toMatchObject({ hp: '300', damage: '40', magic: false });
	});

	it('experience keeps its K and M', () => {
		expect(monsterFilterControls(chosen({ exp: '5K' })).exp).toBe('5K');
		expect(monsterFilterControls(chosen({ exp: ' 2M ' })).exp).toBe('2M');
	});

	it('ability rows', () => {
		const c = monsterFilterControls(chosen({ ab2: '23', ab2_value: 4, ab2_most: true }));
		expect(c.extras.abilities).toEqual([
			[0, 1, 1],
			[23, 0, 4],
			[0, 1, 1]
		]);
		expect(c.extras.enabled).toBe(true);
		// the value without its ability counts for nothing
		expect(monsterFilterControls(chosen({ ab1_value: 4 })).extras).toEqual(DEFAULT_EXTRAS);
		expect(monsterFilterControls(chosen({ ab1: '11' })).extras.abilities[0]).toEqual([11, 1, 1]);
		expect(pills(defs, chosen({ ab1: '11', ab1_value: 2 }))[0]?.text).toBe('Fire resistance at least 2');
		expect(pills(defs, chosen({ ab3: '23', ab3_most: true }))[0]?.text).toBe('Magic resistance at most 1');
		// Before the names load the select takes any text from the address. What cannot be a record number is no
		// ability, and does not switch the extra filters on by itself.
		const unnamed = MONSTER_FILTERS.defs({ abilities: [] });
		for (const text of ['x', '0', '-1', '2.5', '32768']) {
			const loose = setValue(unnamed, emptyValues(unnamed), 'ab1', text);
			expect(loose.ab1, text).toBe(text);
			expect(monsterFilterControls(setValue(unnamed, loose, 'ab1_value', 4)).extras, text).toEqual(DEFAULT_EXTRAS);
		}
		expect(monsterFilterControls(setValue(unnamed, emptyValues(unnamed), 'ab1', '32767')).extras.abilities[0]).toEqual([
			32767, 1, 1
		]);
	});

	it('lairs of a size', () => {
		const c = monsterFilterControls(chosen({ num_mobs_gte: 2, num_mobs_lte: 4, at_least_lairs: 3 }));
		expect(c.extras).toEqual({
			...DEFAULT_EXTRAS,
			enabled: true,
			num_mobs_gte: 2,
			num_mobs_lte: 4,
			at_least_lairs_on: true,
			at_least_lairs: 3
		});
	});

	it('by lair', () => {
		const values = chosen({ lair: true });
		expect(monsterFilterControls(values)).toEqual({ ...unfiltered, lair: true });
		// a mode, not a filter: no pill, and Clear all leaves it
		expect(pills(defs, values)).toEqual([]);
		expect(toQuery(defs, values)).toEqual({ lair: '1' });
		expect(activeCount(defs, values)).toBe(0);
		const cleared = clearAll(defs, chosen({ lair: true, hp: 300, dodge: 20, ab1: '11' }));
		expect(cleared).toEqual(values);
	});

	it('params are unique and none is q, sort or sel', () => {
		const params = defs.map((d) => d.param);
		const ids = defs.map((d) => d.id);
		expect(new Set(params).size).toBe(params.length);
		expect(new Set(ids).size).toBe(ids.length);
		expect(params.filter((p) => (Object.values(PARAM) as string[]).includes(p))).toEqual([]);
	});

	it('a link round-trips', () => {
		const values = chosen({
			lair: true,
			regen: 10,
			regen_least: true,
			exp: '5K',
			magic: 2,
			dodge: 30,
			drops_r: true,
			ab1: '23',
			ab1_value: 5,
			reachable_only: true
		});
		const query = toQuery(defs, values);
		expect(fromQuery(defs, (p) => query[p] ?? null)).toEqual(values);
		expect(monsterFilterControls(fromQuery(defs, (p) => query[p] ?? null))).toEqual(monsterFilterControls(values));
	});
});

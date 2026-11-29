import { describe, expect, it } from 'vitest';
import { emptyValues, fromQuery, setValue, toQuery, type FilterValues } from './components/filter/model';
import { AHEAD, LIST_FILTERS, listFiltersFor, withAhead, type ListFilterSpec } from './listfilters';
import { MONSTER_FILTERS } from './monsterfilters';
import { SPELL_FILTERS } from './spellfilters';
import { PARAM } from './urlstate';

const ABILITIES = [
	{ value: '11', label: 'Fire resistance' },
	{ value: '23', label: 'Magic resistance' }
];

function specOf(tab: string): ListFilterSpec {
	const spec = listFiltersFor(tab);
	if (!spec) throw new Error(`no filters for ${tab}`);
	return spec;
}

const defsOf = (tab: string) => {
	const spec = specOf(tab);
	return [...spec.defs({ abilities: ABILITIES }), ...(spec.usableBy ? [AHEAD] : [])];
};

/** `values` with each entry set through the model, as the bar sets them. */
function chosen(tab: string, entries: FilterValues): FilterValues {
	const defs = defsOf(tab);
	let values = emptyValues(defs);
	for (const [id, value] of Object.entries(entries)) values = setValue(defs, values, id, value);
	return values;
}

// Weapons and Armour always ask for the comparison with what is worn; Items do not.
const vsWorn = (tab: string) => (tab === 'items' ? {} : { vs_worn: true });

describe('list filters', () => {
	it('nothing chosen sends nothing', () => {
		for (const tab of ['weapons', 'armour']) {
			// the comparison with what is worn is always asked for; the server ignores it without a character
			expect(specOf(tab).options(emptyValues(defsOf(tab))), tab).toEqual({ vs_worn: true });
		}
		expect(specOf('items').options(emptyValues(defsOf('items')))).toEqual({});
		expect(listFiltersFor('shops')).toBeUndefined();
		expect(listFiltersFor('toString')).toBeUndefined();
	});

	it('Upgrades only asks the server to cut', () => {
		for (const tab of ['weapons', 'armour']) {
			const values = chosen(tab, { upgrades: true });
			expect(specOf(tab).options(values), tab).toEqual({ vs_worn: true, upgrades_only: true });
			const defs = defsOf(tab);
			expect(fromQuery(defs, (p) => new URLSearchParams(toQuery(defs, values)).get(p))).toEqual(values);
			expect(new URLSearchParams(toQuery(defs, values)).get('up')).toBe('1');
		}
	});

	it('weapon chips and limits become options.weapons', () => {
		const values = chosen('weapons', {
			type: ['2h_sharp', '1h_blunt'],
			no_limited: true,
			max_speed: '1200',
			max_str: 60,
			magic: 2,
			non_magic: true,
			backstab: true,
			min_damage: 15
		});
		expect(specOf('weapons').options(values)).toEqual({
			vs_worn: true,
			weapons: {
				// in the chips' order, whatever order they were clicked in
				types: ['1h_blunt', '2h_sharp'],
				include_limited: false,
				max_speed: 1200,
				max_str: 60,
				magic_level: 2,
				non_magic: true,
				backstab_only: true,
				min_damage: 15
			}
		});
	});

	it('armour slot and type become options.armour', () => {
		const values = chosen('armour', { slot: 'off_hand', kind: 'chainmail', no_limited: true, non_magic: true });
		expect(specOf('armour').options(values)).toEqual({
			vs_worn: true,
			armour: { slot: 'off_hand', types: ['chainmail'], no_limit: true, non_magic: true }
		});
		expect(specOf('armour').options(chosen('armour', { slot: 'head' }))).toEqual({
			vs_worn: true,
			armour: { slot: 'head' }
		});
	});

	it('the ability picker sends number, value and direction', () => {
		for (const tab of ['weapons', 'armour', 'items']) {
			const spec = specOf(tab);
			expect(spec.options(chosen(tab, { ability: '11' })), tab).toEqual({ ...vsWorn(tab), ability: 11 });
			expect(spec.options(chosen(tab, { ability: '11', ability_value: 5, ability_most: true })), tab).toEqual({
				...vsWorn(tab),
				ability: 11,
				ability_value: '5',
				ability_op: 'le'
			});
			expect(spec.options(chosen(tab, { ability_value: 5, ability_most: true })), tab).toEqual(vsWorn(tab));
		}
		const defs = defsOf('armour');
		const pill = defs.find((d) => d.id === 'ability')?.pill;
		expect(pill?.('11', chosen('armour', { ability: '11' }))).toBe('Fire resistance');
		expect(pill?.('11', chosen('armour', { ability: '11', ability_value: 5 }))).toBe('Fire resistance at least 5');
		expect(pill?.('11', chosen('armour', { ability: '11', ability_value: 5, ability_most: true }))).toBe(
			'Fire resistance at most 5'
		);
		// bin/touchstone/src/evaluate.rs ability_filter: no value is 1, so "at most" alone is "at most 1"
		expect(pill?.('11', chosen('armour', { ability: '11', ability_most: true }))).toBe('Fire resistance at most 1');
	});

	it('an ability from the address that cannot be a record number is not sent', () => {
		// before the names load the select has no options and takes any text; the server answers 400 or 422
		// for the whole request when the number is not one
		for (const tab of ['weapons', 'armour', 'items']) {
			const spec = specOf(tab);
			const defs = spec.defs({ abilities: [] });
			const from = (abil: string) => fromQuery(defs, (p) => (p === 'abil' ? abil : p === 'abilval' ? '5' : null));
			expect(spec.options(from('11')), tab).toEqual({ ...vsWorn(tab), ability: 11, ability_value: '5' });
			for (const bad of ['abc', '-1', '0', '1.5', '40000'])
				expect(spec.options(from(bad)), `${tab} ${bad}`).toEqual(vsWorn(tab));
		}
	});

	it('combat options need the switch', () => {
		const spec = specOf('weapons');
		const detail = { attack: '4', vs_ac: 40, vs_dr: 10, vs_dodge: 25, slow: true };
		expect(spec.options(chosen('weapons', detail))).toEqual({ vs_worn: true });
		expect(spec.options(chosen('weapons', { ...detail, combat: true }))).toEqual({
			vs_worn: true,
			calc_combat: true,
			attack: 4,
			vs_ac: '40',
			vs_dr: '10',
			vs_dodge: '25',
			slow_85: true
		});
		const pill = defsOf('weapons').find((d) => d.id === 'combat')?.pill;
		expect(pill?.(true, chosen('weapons', { combat: true }))).toBe('Combat values');
		expect(pill?.(true, chosen('weapons', { combat: true, attack: '7' }))).toBe('Combat values: smash');
	});

	it('params are unique per list and none is q, sort or sel', () => {
		const shared: string[] = Object.values(PARAM);
		for (const tab of Object.keys(LIST_FILTERS)) {
			const defs = defsOf(tab);
			const params = defs.map((d) => d.param);
			const ids = defs.map((d) => d.id);
			expect(new Set(params).size, tab).toBe(params.length);
			expect(new Set(ids).size, tab).toBe(ids.length);
			expect(params.filter((p) => shared.includes(p)), tab).toEqual([]);
		}
	});

	it("the facet values are the server's keys", () => {
		// bin/touchstone/src/list_filters.rs: ArmourSlot and WeaponKind as they are named on the wire
		const armourSlot = [
			'nowhere', 'head', 'hands', 'finger', 'feet', 'arms', 'back', 'neck', 'legs',
			'waist', 'torso', 'off_hand', 'wrist', 'ears', 'worn', 'eyes', 'face', 'everywhere'
		];
		const weaponKind = ['1h_blunt', '2h_blunt', '1h_sharp', '2h_sharp'];
		const options = (tab: string, id: string) =>
			(defsOf(tab).find((d) => d.id === id)?.options ?? []).map((o) => o.value);
		expect(new Set(options('armour', 'slot'))).toEqual(new Set(armourSlot));
		expect(options('armour', 'slot')).toHaveLength(18);
		expect(new Set(options('weapons', 'type'))).toEqual(new Set(weaponKind));
		expect(specOf('armour').facets).toEqual({ slot: 'slot' });
		expect(specOf('weapons').facets).toEqual({ type: 'type' });
	});

	it('a link round-trips', () => {
		const defs = defsOf('armour');
		const values = chosen('armour', {
			slot: 'neck',
			kind: 'silk',
			non_magic: true,
			ability: '23',
			ability_value: 3,
			ahead: 5
		});
		const query = toQuery(defs, values);
		expect(query.ahead).toBe('5');
		expect(fromQuery(defs, (p) => query[p] ?? null)).toEqual(values);
	});

	it('spells and monsters are registered', () => {
		expect(LIST_FILTERS.spells).toBe(SPELL_FILTERS);
		expect(LIST_FILTERS.monsters).toBe(MONSTER_FILTERS);
		expect(specOf('spells').options(emptyValues(defsOf('spells')))).toEqual({});
		expect(specOf('monsters').options(emptyValues(defsOf('monsters')))).toEqual({});
	});

	it('spells have Usable by, monsters do not', () => {
		expect(specOf('spells').usableBy).toBe(true);
		expect(specOf('monsters').usableBy).toBe(false);
		expect(defsOf('spells').some((d) => d.id === AHEAD.id)).toBe(true);
		expect(defsOf('monsters').some((d) => d.id === AHEAD.id)).toBe(false);
	});

	it('no levels ahead leaves no parameter', () => {
		const defs = defsOf('weapons');
		const five = withAhead(defs, emptyValues(defs), 5);
		expect(toQuery(defs, five)).toEqual({ ahead: '5' });
		// the popover's Reset and an emptied box both report 0
		expect(toQuery(defs, withAhead(defs, five, 0))).toEqual({});
		expect(withAhead(defs, five, 0)).toEqual(emptyValues(defs));
		expect(toQuery(defs, withAhead(defs, five, 1000))).toEqual({ ahead: '999' });
	});
});

import { describe, expect, it } from 'vitest';
import { emptyValues, fromQuery, setValue, toQuery, type FilterValues } from './components/filter/model';
import { AHEAD } from './listfilters';
import { SPELL_FILTERS, spellBoxes } from './spellfilters';
import { spellBarOptions, spellFilterOptions, type SpellFilterBoxes } from './spelltools';
import { PARAM } from './urlstate';

const ABILITIES = [
	{ value: '11', label: 'Fire resistance' },
	{ value: '23', label: 'Magic resistance' }
];
const defs = [...SPELL_FILTERS.defs({ abilities: ABILITIES }), AHEAD];

function chosen(entries: FilterValues): FilterValues {
	let values = emptyValues(defs);
	for (const [id, value] of Object.entries(entries)) values = setValue(defs, values, id, value);
	return values;
}

describe('spell filters', () => {
	it('nothing chosen sends nothing', () => {
		expect(SPELL_FILTERS.options(emptyValues(defs))).toEqual({});
		expect(SPELL_FILTERS.usableBy).toBe(true);
		expect(SPELL_FILTERS.facets).toEqual({});
	});

	it('the fields become options.spells', () => {
		const values = chosen({ magery: '2', magery_level: '3', learnable: true, attack_type: '4', target: '5', ability: '23' });
		// spelltools.ts SpellFilterBoxes: MME's cmbSpell* list indexes, where "Any" is 0
		const boxes: SpellFilterBoxes = {
			magery: 2,
			magery_level: 3,
			learnable_only: true,
			attack_type: 4,
			target: 5,
			contains_ability: 23
		};
		expect(spellBoxes(values)).toEqual(boxes);
		expect(SPELL_FILTERS.options(values)).toEqual(spellFilterOptions(spellBoxes(values)));
		expect(SPELL_FILTERS.options(chosen({ target: '1' }))).toEqual({
			spells: { magery: 0, magery_level: 0, learnable_only: false, attack_type: 0, target: 1, contains_ability: 0 }
		});
		// Before the names load the select takes any text from the address; the server refuses the whole request
		// for an ability above 32767, so what cannot be a record number is sent as no ability.
		const unnamed = SPELL_FILTERS.defs({ abilities: [] });
		for (const text of ['x', '0', '-1', '2.5', '32768']) {
			const loose = setValue(unnamed, emptyValues(unnamed), 'ability', text);
			expect(loose.ability, text).toBe(text);
			expect(SPELL_FILTERS.options(loose), text).toEqual({});
		}
	});

	it('combat options need the switch', () => {
		expect(SPELL_FILTERS.options(chosen({ vs_mr: 40, anti_magic: true }))).toEqual({});
		expect(SPELL_FILTERS.options(chosen({ combat: true, vs_mr: 40, anti_magic: true }))).toEqual(
			spellBarOptions({ calcCombat: true, vsMr: '40', antiMagic: true })
		);
		// the old "vs MR" box started at 0
		expect(SPELL_FILTERS.options(chosen({ combat: true }))).toEqual(
			spellBarOptions({ calcCombat: true, vsMr: '0', antiMagic: false })
		);
	});

	it('params are unique and none is q, sort or sel', () => {
		const params = defs.map((d) => d.param);
		const ids = defs.map((d) => d.id);
		expect(new Set(params).size).toBe(params.length);
		expect(new Set(ids).size).toBe(ids.length);
		expect(params.filter((p) => (Object.values(PARAM) as string[]).includes(p))).toEqual([]);
	});

	it('a link round-trips', () => {
		const values = chosen({ magery: '5', magery_level: '1', ability: '11', combat: true, vs_mr: 60, ahead: 5 });
		const query = toQuery(defs, values);
		expect(query.magery).toBe('5');
		expect(fromQuery(defs, (p) => query[p] ?? null)).toEqual(values);
	});
});

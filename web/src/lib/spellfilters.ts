// The Spells list's filter bar: MME's spell filter boxes and the Spells tab's combat options as filter definitions.
// The request is built by the functions the old boxes used, so a choice sends what the boxes sent for it.
import type { EvalOptions } from './evaluate';
import { isActive, type FilterDef, type FilterValues } from './components/filter/model';
import type { ListFilterSpec, SpecContext } from './listfilters';
import {
	DEFAULT_SPELL_FILTERS,
	MAGERY_LEVELS,
	MAGERY_NAMES,
	SPELL_ATTACK_TYPES,
	SPELL_TARGETS,
	spellBarOptions,
	spellFilterOptions,
	type SpellFilterBoxes
} from './spelltools';

// The boxes are list indexes: entry 0 is "Any", which the bar spells as no value.
const indexed = (names: readonly string[]) => names.slice(1).map((label, i) => ({ value: String(i + 1), label }));

function defs(ctx: SpecContext): FilterDef[] {
	return [
		{ id: 'magery', param: 'magery', kind: 'facet', label: 'Magery', options: indexed(MAGERY_NAMES) },
		{ id: 'magery_level', param: 'mlevel', kind: 'select', label: 'Magery level up to', options: indexed(MAGERY_LEVELS) },
		{ id: 'learnable', param: 'learn', kind: 'toggle', label: 'Learnable only' },
		{ id: 'attack_type', param: 'element', kind: 'select', label: 'Attack type', options: indexed(SPELL_ATTACK_TYPES) },
		{ id: 'target', param: 'target', kind: 'select', label: 'Target', options: indexed(SPELL_TARGETS) },
		{ id: 'ability', param: 'abil', kind: 'select', label: 'Has ability', options: ctx.abilities },
		{
			id: 'combat',
			param: 'combat',
			kind: 'toggle',
			label: 'Calculate combat values',
			group: 'Combat',
			pill: (_value, values) => {
				const parts = ['Combat values'];
				if (typeof values.vs_mr === 'number') parts.push(`against magic resistance ${values.vs_mr}`);
				if (values.anti_magic === true) parts.push('target has anti-magic');
				return parts.join(', ');
			}
		},
		{
			id: 'vs_mr',
			param: 'mr',
			kind: 'number',
			label: 'Against magic resistance',
			group: 'Combat',
			min: 0,
			max: 32767,
			needs: 'combat',
			pillOf: 'combat'
		},
		{
			id: 'anti_magic',
			param: 'am',
			kind: 'toggle',
			label: 'Target has anti-magic',
			group: 'Combat',
			needs: 'combat',
			pillOf: 'combat'
		}
	];
}

const DEFS = defs({ abilities: [] });

/** A list index from a select or facet; anything else is the box's "Any". */
function index(values: FilterValues, id: string): number {
	if (!isActive(DEFS, values, id)) return 0;
	const n = Number(values[id]);
	return Number.isInteger(n) && n > 0 ? n : 0;
}

/** The filter boxes the values stand for. */
export function spellBoxes(values: FilterValues): SpellFilterBoxes {
	// Until the names load the select takes any text from the address; only what can be an ability number goes.
	const ability = index(values, 'ability');
	return {
		...DEFAULT_SPELL_FILTERS,
		magery: index(values, 'magery'),
		magery_level: index(values, 'magery_level'),
		learnable_only: isActive(DEFS, values, 'learnable'),
		attack_type: index(values, 'attack_type'),
		target: index(values, 'target'),
		contains_ability: ability <= 32767 ? ability : 0
	};
}

function options(values: FilterValues): EvalOptions {
	const on = (id: string) => isActive(DEFS, values, id);
	const mr = on('vs_mr') ? values.vs_mr : null;
	return {
		// The old "vs MR" box started at 0, so the switch alone sends 0 as it did.
		...spellBarOptions({ calcCombat: on('combat'), vsMr: String(mr ?? 0), antiMagic: on('anti_magic') }),
		...spellFilterOptions(spellBoxes(values))
	};
}

// The server sends no counts for spells, so every magery chip is drawn.
export const SPELL_FILTERS: ListFilterSpec = { usableBy: true, abilities: true, facets: {}, defs, options };

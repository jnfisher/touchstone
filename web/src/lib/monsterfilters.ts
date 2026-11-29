// The Monsters list's filter bar: MME's monster boxes and its "Monster Filters" window as filter definitions.
// The values do not go into the request themselves: they become the monster controls (`monsterFilterControls`),
// which the store holds because the pane and the damage calculation read them too.
import { isActive, type FilterDef, type FilterValues } from './components/filter/model';
import type { ListFilterSpec, SpecContext } from './listfilters';
import { DEFAULT_CONTROLS, DEFAULT_EXTRAS, NO_LIMIT, type ExtraFilters, type MonsterControls } from './monsters';

export type MonsterFilterControls = Omit<MonsterControls, 'party' | 'ask_damage'>;

// Wide enough for any figure the game has; the store clamps its numbers to the same.
const BIG = 1e9;

type NumKey = { [K in keyof ExtraFilters]: ExtraFilters[K] extends number ? K : never }[keyof ExtraFilters];
type FlagKey = { [K in keyof ExtraFilters]: ExtraFilters[K] extends boolean ? K : never }[keyof ExtraFilters];

const num = (id: NumKey, param: string, label: string, group: string, hint?: string): FilterDef => ({
	id,
	param,
	kind: 'number',
	label,
	group,
	min: 0,
	max: BIG,
	...(hint ? { hint } : {})
});
const flag = (id: FlagKey, param: string, label: string, group: string, hint?: string): FilterDef => ({
	id,
	param,
	kind: 'toggle',
	label,
	group,
	...(hint ? { hint } : {})
});

const ROWS = [1, 2, 3] as const;

function abilityRow(ctx: SpecContext, k: number): FilterDef[] {
	const id = `ab${k}`;
	return [
		{
			id,
			param: id,
			kind: 'select',
			label: `Ability ${k}`,
			group: 'Abilities',
			options: ctx.abilities,
			pill: (value, values) => {
				const name = ctx.abilities.find((a) => a.value === value)?.label ?? `Ability ${String(value)}`;
				const n = typeof values[`${id}_value`] === 'number' ? values[`${id}_value`] : 1;
				return `${name} ${values[`${id}_most`] === true ? 'at most' : 'at least'} ${n}`;
			}
		},
		{
			id: `${id}_value`,
			param: `${id}v`,
			kind: 'number',
			label: 'Value',
			group: 'Abilities',
			min: 0,
			max: 32767,
			needs: id,
			pillOf: id
		},
		{
			id: `${id}_most`,
			param: `${id}max`,
			kind: 'toggle',
			label: 'At most (instead of at least)',
			group: 'Abilities',
			needs: id,
			pillOf: id
		}
	];
}

function defs(ctx: SpecContext): FilterDef[] {
	return [
		// The list's mode, drawn by the view as two chips beside the search.
		{ id: 'lair', param: 'lair', kind: 'toggle', label: 'By lair', place: 'custom' },
		{
			id: 'regen',
			param: 'regen',
			kind: 'number',
			label: 'Regen',
			min: 0,
			// MME's box holds four digits
			max: NO_LIMIT,
			pill: (value, values) => `Regen ${values.regen_least === true ? 'at least' : 'at most'} ${String(value)}`
		},
		{
			id: 'regen_least',
			param: 'regenmin',
			kind: 'toggle',
			label: 'At least (instead of at most)',
			needs: 'regen',
			pillOf: 'regen'
		},
		{ id: 'hp', param: 'hp', kind: 'number', label: 'Hit points at most', min: 0, max: BIG },
		{
			id: 'exp',
			param: 'exp',
			kind: 'text',
			label: 'Experience at least',
			placeholder: '5K, 2M',
			hint: 'By lair this is experience per hour'
		},
		{ id: 'damage', param: 'dmg', kind: 'number', label: 'Damage at most', min: 0, max: BIG },
		{ id: 'magic', param: 'magic', kind: 'number', label: 'Magic level at most', min: 0, max: BIG },
		num('armour_class', 'ac', 'Armour class at most', 'Defences'),
		num('damage_resist', 'dr', 'Damage resistance at most', 'Defences'),
		num('magic_res', 'mr', 'Magic resistance at most', 'Defences'),
		num('bs_def', 'bsdef', 'Backstab defence at most', 'Defences'),
		num('dodge', 'dodge', 'Dodge at most', 'Defences'),
		num('atk_accuracy_maj', 'accmaj', 'Usual accuracy at most', 'Attacks'),
		num('atk_accuracy_max', 'accmax', 'Highest accuracy at most', 'Attacks'),
		flag('atk_no_poison', 'nopoison', 'No poison attacks', 'Attacks'),
		flag('atk_no_confusion', 'noconf', 'No confusion attacks', 'Attacks'),
		flag('atk_no_fear', 'nofear', 'No fear attacks', 'Attacks'),
		num('avg_lair_exp', 'lairexp', 'Lair experience at least', 'Lairs'),
		num('num_lairs', 'lairs', 'Lairs at least', 'Lairs'),
		num('num_mobs_gte', 'mobsmin', 'Monsters per spawn at least', 'Lairs'),
		num('num_mobs_lte', 'mobsmax', 'Monsters per spawn at most', 'Lairs'),
		num(
			'at_least_lairs',
			'sized',
			'Lairs of that size at least',
			'Lairs',
			'Counts lairs whose monsters per spawn are in the range above'
		),
		num('follow_gte', 'followmin', 'Follow chance at least', 'Behaviour'),
		num('follow_lte', 'followmax', 'Follow chance at most', 'Behaviour'),
		num('game_limit', 'limit', 'Game limit at most', 'Behaviour'),
		flag('is_undead', 'undead', 'Undead only', 'Behaviour'),
		flag('non_hostile_vs_evil', 'calmevil', 'Not hostile to evil', 'Behaviour'),
		flag('non_hostile_vs_ng', 'calmgood', 'Not hostile to neutral or good', 'Behaviour'),
		flag(
			'reachable_only',
			'reach',
			'Reachable only',
			'Behaviour',
			'Hides monsters the character cannot reach at its level; maps the realm on first use'
		),
		flag('show_all', 'all', 'Show all, grey the ones that fail', 'Behaviour'),
		flag('drops_cash', 'cash', 'Drops cash', 'Drops'),
		flag('drops_r', 'runic', 'Drops runic', 'Drops'),
		flag('drops_p', 'plat', 'Drops platinum', 'Drops'),
		flag('drops_g', 'gold', 'Drops gold', 'Drops'),
		flag('drops_s', 'silver', 'Drops silver', 'Drops'),
		...ROWS.flatMap((k) => abilityRow(ctx, k))
	];
}

const DEFS = defs({ abilities: [] });
// Everything outside the main boxes belongs to the "Monster Filters" window, which applies only while switched on.
const MAIN = new Set(['lair', 'regen', 'regen_least', 'hp', 'exp', 'damage', 'magic']);
const EXTRA_IDS = DEFS.map((d) => d.id).filter((id) => !MAIN.has(id));

/** An ability record number from the select; until the names load it takes any text from the address. */
function abilityNumber(values: FilterValues, id: string): number {
	if (!isActive(DEFS, values, id)) return 0;
	const n = Number(values[id]);
	return Number.isInteger(n) && n >= 1 && n <= 32767 ? n : 0;
}

/**
 * The monster controls the values stand for. A blank field is the value MME's `RemoveFilters` leaves in its box, so
 * nothing chosen is the unfiltered list.
 */
export function monsterFilterControls(values: FilterValues): MonsterFilterControls {
	const on = (id: string) => isActive(DEFS, values, id);
	const n = (id: string) => values[id] as number;
	const d = DEFAULT_CONTROLS;
	const extras: ExtraFilters = structuredClone(DEFAULT_EXTRAS);
	for (const def of DEFS) {
		if (!EXTRA_IDS.includes(def.id) || !on(def.id) || !Object.hasOwn(DEFAULT_EXTRAS, def.id)) continue;
		if (def.kind === 'toggle') (extras[def.id as FlagKey] as boolean) = true;
		else (extras[def.id as NumKey] as number) = n(def.id);
	}
	extras.at_least_lairs_on = on('at_least_lairs');
	extras.abilities = ROWS.map((k) => {
		const ability = abilityNumber(values, `ab${k}`);
		if (ability === 0) return [0, 1, 1];
		const value = on(`ab${k}_value`) ? n(`ab${k}_value`) : 1;
		return [ability, on(`ab${k}_most`) ? 0 : 1, value];
	}) as ExtraFilters['abilities'];
	// An ability row counts only with a number the server can take, as it is only then sent.
	extras.enabled = EXTRA_IDS.some((id) => (/^ab\d/.test(id) ? abilityNumber(values, id.slice(0, 3)) > 0 : on(id)));
	return {
		lair: on('lair'),
		regen_op: on('regen_least') ? 1 : 0,
		regen: on('regen') ? String(n('regen')) : d.regen,
		hp: on('hp') ? String(n('hp')) : d.hp,
		exp: on('exp') ? String(values.exp).trim() : d.exp,
		damage: on('damage') ? String(n('damage')) : d.damage,
		magic: on('magic'),
		magic_value: on('magic') ? String(n('magic')) : d.magic_value,
		extras
	};
}

// The monster controls travel through the store (the pane and the damage calculation read them), not as options.
export const MONSTER_FILTERS: ListFilterSpec = { usableBy: false, abilities: true, facets: {}, defs, options: () => ({}) };

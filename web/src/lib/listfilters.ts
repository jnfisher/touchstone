// The filters each explorer list offers in its filter bar, as definitions for the bar's model, and how their
// values become the evaluate request's options. The server runs MME's filters (FilterWeapons, FilterArmour,
// FilterSundry); this module only names the boxes and spells out their values on the wire.
import type { EvalOptions, EvalTab } from './evaluate';
import { isActive, setValue, type FilterDef, type FilterOption, type FilterValues } from './components/filter/model';
import { MONSTER_FILTERS } from './monsterfilters';
import { SPELL_FILTERS } from './spellfilters';

export interface SpecContext {
	abilities: FilterOption[];
}

export interface ListFilterSpec {
	/** The list has the Usable by pill. */
	usableBy: boolean;
	/** The defs need the ability names. */
	abilities: boolean;
	/** Facet def id -> key of the response's `facets`. */
	facets: Record<string, string>;
	defs(ctx: SpecContext): FilterDef[];
	/**
	 * Only what the values ask for: `{}` while nothing filters, except that Weapons and Armour always carry
	 * `vs_worn` (the server answers it only while a character is in use).
	 */
	options(values: FilterValues): EvalOptions;
}

/** Levels ahead: drawn by the Usable by popover, not by the bar, but kept in the address like the rest. */
export const AHEAD: FilterDef = {
	id: 'ahead',
	param: 'ahead',
	kind: 'number',
	label: 'Levels ahead',
	min: 0,
	max: 999,
	place: 'custom'
};

/**
 * `values` with levels ahead set to `n`. None is the def's off value and not 0: to the model a 0 is a limit
 * like any other, and `ahead=0` would then be written into the address.
 */
export function withAhead(defs: FilterDef[], values: FilterValues, n: number): FilterValues {
	return setValue(defs, values, AHEAD.id, n > 0 ? n : null);
}

const ATTACKS: FilterOption[] = [
	{ value: '4', label: 'Backstab' },
	{ value: '6', label: 'Bash' },
	{ value: '7', label: 'Smash' }
];

function abilityDefs(ctx: SpecContext): FilterDef[] {
	return [
		{
			id: 'ability',
			param: 'abil',
			kind: 'select',
			label: 'Has ability',
			group: 'Ability',
			options: ctx.abilities,
			pill: (value, values) => {
				const name = ctx.abilities.find((a) => a.value === value)?.label ?? `Ability ${String(value)}`;
				const most = values.ability_most === true;
				// Without a value the server compares with 1, as MME's box starts. "At least 1" is having the
				// ability at all and needs no words; "at most 1" hides most of what has it, so the pill says so.
				const n = typeof values.ability_value === 'number' ? values.ability_value : most ? 1 : undefined;
				if (n === undefined) return name;
				return `${name} ${most ? 'at most' : 'at least'} ${n}`;
			}
		},
		{
			id: 'ability_value',
			param: 'abilval',
			kind: 'number',
			label: 'Value',
			group: 'Ability',
			min: 0,
			max: 32767,
			needs: 'ability',
			pillOf: 'ability'
		},
		{
			id: 'ability_most',
			param: 'abilmax',
			kind: 'toggle',
			label: 'At most this value (instead of at least)',
			group: 'Ability',
			needs: 'ability',
			pillOf: 'ability'
		}
	];
}

function abilityOptions(defs: FilterDef[], values: FilterValues): EvalOptions {
	const on = (id: string) => isActive(defs, values, id);
	if (!on('ability')) return {};
	// Until the names have loaded the select takes any text from the address. Only what can be a record
	// number is sent: the server refuses the whole request for anything else, and its -1 is MME's "Negates"
	// entry, which is not offered.
	const ability = Number(values.ability);
	if (!Number.isInteger(ability) || ability < 1 || ability > 32767) return {};
	const out: EvalOptions = { ability };
	if (on('ability_value')) out.ability_value = String(values.ability_value);
	if (on('ability_most')) out.ability_op = 'le';
	return out;
}

/** Weapons and Armour: the server's cut to the rows it calls an upgrade on what is worn. */
const UPGRADES: FilterDef = {
	id: 'upgrades',
	param: 'up',
	kind: 'toggle',
	label: 'Upgrades only',
	hint: 'Only items better than what is worn in their slot. Needs a character in Usable by.'
};

function weaponDefs(ctx: SpecContext): FilterDef[] {
	return [
		{
			id: 'type',
			param: 'type',
			kind: 'facet',
			multiple: true,
			label: 'Type',
			options: [
				{ value: '1h_blunt', label: '1H blunt' },
				{ value: '2h_blunt', label: '2H blunt' },
				{ value: '1h_sharp', label: '1H sharp' },
				{ value: '2h_sharp', label: '2H sharp' }
			]
		},
		{ id: 'no_limited', param: 'nolimit', kind: 'toggle', label: 'Hide limited items' },
		{ id: 'max_speed', param: 'speed', kind: 'number', label: 'Speed at most', min: 0, max: 999999 },
		{ id: 'max_str', param: 'str', kind: 'number', label: 'Strength needed at most', min: 0, max: 999 },
		{ id: 'magic', param: 'magic', kind: 'number', label: 'Magic level at least', min: 0, max: 100 },
		{ id: 'non_magic', param: 'nonmagic', kind: 'toggle', label: 'Non-magical only' },
		{ id: 'backstab', param: 'bs', kind: 'toggle', label: 'Can backstab' },
		UPGRADES,
		{ id: 'min_damage', param: 'dmg', kind: 'number', label: 'Damage per round at least', min: 0, max: 99999 },
		...abilityDefs(ctx),
		{
			id: 'combat',
			param: 'combat',
			kind: 'toggle',
			label: 'Calculate combat values',
			group: 'Combat',
			pill: (_value, values) => {
				const attack = ATTACKS.find((a) => a.value === values.attack);
				return attack ? `Combat values: ${attack.label.toLowerCase()}` : 'Combat values';
			}
		},
		{
			id: 'attack',
			param: 'atk',
			kind: 'select',
			label: 'Attack',
			group: 'Combat',
			options: ATTACKS,
			needs: 'combat',
			pillOf: 'combat'
		},
		...(
			[
				['vs_ac', 'ac', 'Against armour class'],
				['vs_dr', 'dr', 'Against damage resistance'],
				['vs_dodge', 'dodge', 'Against dodge']
			] as const
		).map(
			([id, param, label]): FilterDef => ({
				id,
				param,
				kind: 'number',
				label,
				group: 'Combat',
				min: 0,
				needs: 'combat',
				pillOf: 'combat'
			})
		),
		{
			id: 'slow',
			param: 'slow',
			kind: 'toggle',
			label: 'Speed at 85%',
			group: 'Combat',
			needs: 'combat',
			pillOf: 'combat'
		}
	];
}

function weaponOptions(values: FilterValues): EvalOptions {
	const defs = weaponDefs({ abilities: [] });
	const on = (id: string) => isActive(defs, values, id);
	const weapons: NonNullable<EvalOptions['weapons']> = {};
	if (on('type')) weapons.types = [...(values.type as string[])];
	if (on('no_limited')) weapons.include_limited = false;
	if (on('max_speed')) weapons.max_speed = values.max_speed as number;
	if (on('max_str')) weapons.max_str = values.max_str as number;
	if (on('min_damage')) weapons.min_damage = values.min_damage as number;
	if (on('magic')) weapons.magic_level = values.magic as number;
	if (on('non_magic')) weapons.non_magic = true;
	if (on('backstab')) weapons.backstab_only = true;
	const out: EvalOptions = { vs_worn: true, ...(Object.keys(weapons).length > 0 ? { weapons } : {}) };
	if (on('upgrades')) out.upgrades_only = true;
	if (on('combat')) {
		out.calc_combat = true;
		if (on('attack')) out.attack = Number(values.attack);
		if (on('vs_ac')) out.vs_ac = String(values.vs_ac);
		if (on('vs_dr')) out.vs_dr = String(values.vs_dr);
		if (on('vs_dodge')) out.vs_dodge = String(values.vs_dodge);
		if (on('slow')) out.slow_85 = true;
	}
	return { ...out, ...abilityOptions(defs, values) };
}

function armourDefs(ctx: SpecContext): FilterDef[] {
	const slots: [string, string][] = [
		['head', 'Head'],
		['ears', 'Ears'],
		['neck', 'Neck'],
		['back', 'Back'],
		['torso', 'Torso'],
		['arms', 'Arms'],
		['wrist', 'Wrist'],
		['hands', 'Hands'],
		['finger', 'Finger'],
		['waist', 'Waist'],
		['legs', 'Legs'],
		['feet', 'Feet'],
		['off_hand', 'Off-hand'],
		['worn', 'Worn'],
		['eyes', 'Eyes'],
		['face', 'Face'],
		['everywhere', 'Everywhere'],
		['nowhere', 'Not worn']
	];
	const kinds: [string, string][] = [
		['natural', 'Natural'],
		['silk', 'Silk'],
		['ninja', 'Ninja'],
		['leather', 'Leather'],
		['chainmail', 'Chainmail'],
		['scalemail', 'Scalemail'],
		['platemail', 'Platemail']
	];
	const opts = (list: [string, string][]) => list.map(([value, label]) => ({ value, label }));
	return [
		{ id: 'slot', param: 'slot', kind: 'facet', label: 'Slot', options: opts(slots) },
		{ id: 'kind', param: 'kind', kind: 'select', label: 'Armour type', options: opts(kinds) },
		{ id: 'no_limited', param: 'nolimit', kind: 'toggle', label: 'Hide limited items' },
		{ id: 'non_magic', param: 'nonmagic', kind: 'toggle', label: 'Non-magical only' },
		UPGRADES,
		...abilityDefs(ctx)
	];
}

function armourOptions(values: FilterValues): EvalOptions {
	const defs = armourDefs({ abilities: [] });
	const on = (id: string) => isActive(defs, values, id);
	const armour: NonNullable<EvalOptions['armour']> = {};
	if (on('slot')) armour.slot = values.slot as string;
	if (on('kind')) armour.types = [values.kind as string];
	if (on('no_limited')) armour.no_limit = true;
	if (on('non_magic')) armour.non_magic = true;
	return {
		vs_worn: true,
		...(on('upgrades') ? { upgrades_only: true } : {}),
		...(Object.keys(armour).length > 0 ? { armour } : {}),
		...abilityOptions(defs, values)
	};
}

export const LIST_FILTERS: Partial<Record<EvalTab, ListFilterSpec>> = {
	weapons: { usableBy: true, abilities: true, facets: { type: 'type' }, defs: weaponDefs, options: weaponOptions },
	armour: { usableBy: true, abilities: true, facets: { slot: 'slot' }, defs: armourDefs, options: armourOptions },
	// MME's sundry filter never applies the usable-by test, so the Items list has no pill for it.
	items: {
		usableBy: false,
		abilities: true,
		facets: {},
		defs: abilityDefs,
		options: (values) => abilityOptions(abilityDefs({ abilities: [] }), values)
	},
	spells: SPELL_FILTERS,
	monsters: MONSTER_FILTERS
};

export function listFiltersFor(tab: string): ListFilterSpec | undefined {
	return Object.hasOwn(LIST_FILTERS, tab) ? LIST_FILTERS[tab as EvalTab] : undefined;
}

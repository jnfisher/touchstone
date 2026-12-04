// The item view's words for the typed fields of an item pane (`pane.item`): tiles, tables, chips and
// actions for the detail framework, and the popover's summary. Every number and text is a field of
// the response, only formatted; nothing here parses the pane's text rows. The item popover in the
// layout imports this module, so it stays free of stores, components and the kind registry.
import type { ItemFacts, NamedRef, Pane, SourceGroup, Tone, WeaponDamage } from '$lib/detail';
import { chanceText, compareVerdict, signed, type Tile } from '$lib/components/detail/view';

export function fmt(n: number): string {
	return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** MME's type code for armour and for a container (the Items tab's chest button). */
const ARMOUR = 0;
const CONTAINER = 8;

/** The Magical ability: on a weapon, its magic level, the most a monster may need for it to hit. */
export const MAGICAL = 28;

export function magicOf(it: ItemFacts): number {
	let magic = 0;
	for (const a of it.abilities) if (a.ability === MAGICAL) magic = a.value;
	return magic;
}

/** A weapon's magic level leads its tiles: it decides which monsters the weapon can hit at all. */
export function magicTile(it: ItemFacts): Tile {
	const magic = magicOf(it);
	return magic > 0
		? {
				id: 'magic',
				label: 'Magic level',
				value: `+${magic}`,
				sub: `hits monsters needing up to +${magic}`,
				hint: `Hits a monster whose Magical is ${magic} or less (with your Hit Magical added)`,
				tone: 'positive'
			}
		: { id: 'magic', label: 'Magic level', value: 'None', sub: 'misses magical monsters' };
}

/** The numbers that define the item for its kind, at most six. */
export function itemTiles(it: ItemFacts): Tile[] {
	const tiles: Tile[] = [];
	const defence: Tile = { id: 'defence', label: 'AC / DR', value: `${it.ac} / ${it.dr}` };
	const weight: Tile = { id: 'weight', label: 'Weight', value: String(it.weight) };
	const w = it.weapon;
	const d = it.damage;
	if (w) {
		tiles.push(magicTile(it));
		if (d) {
			tiles.push({
				id: 'damage',
				label: 'Damage / round',
				value: fmt(d.per_round),
				sub: `${d.swings} swings, ${d.hit_chance}% to hit`
			});
		}
		tiles.push({ id: 'hit', label: 'Hit', value: `${w.min}-${w.max}`, ...(d ? { sub: `average ${d.avg_hit}` } : {}) });
		tiles.push({ id: 'speed', label: 'Speed', value: String(w.speed) });
		if (it.accuracy !== 0 || w.bs_accuracy !== 0) {
			tiles.push({
				id: 'accuracy',
				label: 'Accuracy',
				value: String(it.accuracy),
				...(w.bs_accuracy > 0 ? { sub: `Backstab ${w.bs_accuracy}` } : {})
			});
		}
		if (it.ac !== 0 || it.dr !== 0) tiles.push(defence);
		tiles.push(weight);
	} else if (it.type.code === ARMOUR) {
		tiles.push(defence);
		if (it.accuracy !== 0) tiles.push({ id: 'accuracy', label: 'Accuracy', value: String(it.accuracy) });
		tiles.push(weight);
		if (it.level_req > 0) tiles.push({ id: 'level', label: 'Level', value: String(it.level_req) });
		if (it.limit > 0) tiles.push({ id: 'limit', label: 'Limit', value: String(it.limit) });
	} else {
		if (it.uses) {
			tiles.push({
				id: 'uses',
				label: 'Uses',
				value: String(it.uses.count),
				sub: it.uses.retained ? 'kept when used up' : 'destroyed when used up'
			});
		}
		tiles.push(weight);
		if (it.price.amount > 0) {
			tiles.push({ id: 'price', label: 'Price', value: `${fmt(it.price.amount)} ${it.price.coin.label}` });
		}
	}
	return tiles.slice(0, 6);
}

export interface ValueRow {
	id: string;
	label: string;
	value: string;
}

export function damageRows(d: WeaponDamage): ValueRow[] {
	const rows: ValueRow[] = [
		{ id: 'round', label: 'Per round', value: fmt(d.per_round) },
		{ id: 'swings', label: 'Swings', value: String(d.swings) },
		{ id: 'chance', label: 'Chance to hit', value: `${d.hit_chance}%` },
		{ id: 'hit', label: 'Hit', value: `${d.min_hit}-${d.max_hit}, average ${d.avg_hit}` }
	];
	if (d.crit) {
		const c = d.crit;
		rows.push({ id: 'crit', label: 'Critical hit', value: `${c.chance}%, average ${c.avg}, at most ${c.max}` });
		if (c.quick_and_deadly > 0) rows.push({ id: 'qnd', label: 'Quick and deadly', value: `+${c.quick_and_deadly}%` });
	}
	if (d.extra) {
		const e = d.extra;
		const value = e.avg_hit === e.avg_swing ? `${e.avg_hit} a hit` : `${e.avg_hit} a hit, ${e.avg_swing} a swing`;
		rows.push({ id: 'extra', label: 'Extra damage', value });
	}
	if (d.first_round) {
		rows.push({
			id: 'first',
			label: 'First round',
			value: `${d.first_round.damage} with ${d.first_round.swings} swings`
		});
	}
	if (d.forced_stealth) rows.push({ id: 'stealth', label: 'Stealth', value: 'assumed for this figure' });
	return rows;
}

export function damageHeading(d: WeaponDamage): string {
	return d.at_level === null ? d.attack.label : `${d.attack.label} at level ${d.at_level}`;
}

export function castRows(it: ItemFacts): { spell: NamedRef; chance: string; effect: string }[] {
	return it.casts.map((c) => ({ spell: c.spell, chance: chanceText(c.chance), effect: c.effect }));
}

export function propertyRows(it: ItemFacts): { label: string; value: string }[] {
	const rows: { label: string; value: string }[] = [];
	const add = (label: string, value: string) => rows.push({ label, value });
	add('Type', it.type.label);
	if (it.slot) add('Worn on', it.slot.label);
	if (it.armour_type) add('Armour type', it.armour_type.label);
	if (it.weapon) {
		add('Weapon type', it.weapon.type.label);
		add('Hands', it.weapon.hands === 2 ? 'Two' : 'One');
		if (it.weapon.str_req > 0) add('Strength needed', String(it.weapon.str_req));
	}
	if (it.level_req > 0) add('Level needed', String(it.level_req));
	add('Weight', String(it.weight));
	if (it.limit > 0) add('Limit', `${it.limit} in the realm`);
	if (it.price.amount > 0) add('Price', `${fmt(it.price.amount)} ${it.price.coin.label}`);
	if (it.uses) add('Uses', it.uses.retained ? `${it.uses.count}` : `${it.uses.count}, destroyed when used up`);
	if (!it.in_game) add('In the game', 'No');
	return rows;
}

export function flagChips(it: ItemFacts): string[] {
	const out: string[] = [];
	if (it.flags.not_getable) out.push('Cannot be picked up');
	if (it.flags.not_droppable) out.push('Cannot be dropped');
	if (it.flags.destroys_on_death) out.push('Destroyed on death');
	return out;
}

export function usableNote(it: ItemFacts): { label: string; tone: Tone } | undefined {
	if (it.usable === true) {
		// MME's rule for "usable" (ItemIsUsableByChar) leaves strength out and reports it in a notice of its
		// own, so the verdict can be yes beside an unmet strength row; the note then says both.
		const weak = it.requirements.some((r) => r.id === 'strength' && r.met === false);
		return weak
			? { label: 'You can use this, but lack the strength', tone: 'warning' }
			: { label: 'You can use this', tone: 'positive' };
	}
	if (it.usable === false) return { label: 'You cannot use this', tone: 'destructive' };
	return undefined;
}

/** An item's sources: its monsters drop it and its items are the chests it comes in. */
export const ITEM_SOURCE_TITLES: Record<SourceGroup, string> = {
	monsters: 'Drops',
	items: 'Chests',
	shops: 'Shops',
	scripts: 'Quests',
	rooms: 'Rooms',
	spells: 'Spells',
	other: 'More'
};

export interface ItemActionSpec {
	id: 'equip' | 'backstab' | 'chest';
	label: string;
	primary?: boolean;
	pressed?: boolean;
}

/** MME's single "Equip / Unequip Item" entry: one button whose word follows what is worn. */
export function itemActionList(it: ItemFacts, worn: boolean): ItemActionSpec[] {
	const out: ItemActionSpec[] = [];
	if (it.weapon || it.slot) {
		out.push(worn ? { id: 'equip', label: 'Unequip', pressed: true } : { id: 'equip', label: 'Equip', primary: true });
	}
	if (it.weapon) out.push({ id: 'backstab', label: 'Set as backstab weapon' });
	if (it.type.code === CONTAINER) out.push({ id: 'chest', label: 'Chest contents' });
	return out;
}

export interface HoverSummary {
	damage: string;
	abilities: string[];
	unmet: string[];
	compare: { name: string; rows: { label: string; value: string; verdict: 'better' | 'worse' | 'same' }[] }[];
}

const KIND_LABEL = { weapon_type: 'Type', armour_type: 'Type', slot: 'Slot' } as const;

/** The popover lists only what changes; the panel has the full comparison. */
export function hoverSummary(p: Pane): HoverSummary {
	const it = p.item;
	if (!it) return { damage: '', abilities: [], unmet: [], compare: [] };
	return {
		damage: it.damage ? `${fmt(it.damage.per_round)} a round` : '',
		abilities: [...it.abilities.map((a) => a.text), ...it.casts.map((c) => `Casts ${c.spell.name}`)],
		unmet: it.requirements.filter((r) => r.met === false).map((r) => `${r.label}: ${r.need}`),
		// A worn item that differs only in abilities has no row here; it gets no "vs" heading over nothing.
		compare: it.compare.map((b) => ({
			name: b.against.name,
			rows: [
				...b.stats
					.filter((s) => s.diff !== 0)
					.map((s) => ({ label: s.label, value: signed(s.diff), verdict: compareVerdict(s.id, s.diff) })),
				...b.kinds.map((k) => ({
					label: KIND_LABEL[k.id],
					value: `${k.before} to ${k.after}`,
					verdict: 'same' as const
				}))
			]
		})).filter((c) => c.rows.length > 0)
	};
}

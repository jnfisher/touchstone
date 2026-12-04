// What the monster view shows, worked out from the server's typed fields. Every number and word comes
// from the response unchanged; nothing here reads a line's text.
import type { MonsterFacts, NamedRef, PaneLine, RefTarget, SourceGroup, SpellRef, Tone } from '$lib/detail';
import type { VsMob } from '$lib/handoff.svelte';
import { chanceText, type Tile } from '$lib/components/detail/view';

/** The view's own number format (the item view keeps its own beside it). */
export function fmt(n: number): string {
	return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

const DODGE = 34;
/** The Magical ability: on a monster, the magic level a weapon needs to hit it. */
export const MAGICAL = 28;

/** The magic level a weapon needs to hit the monster, 0 when any weapon does (the last slot counts). */
export function magicOf(m: MonsterFacts): number {
	let magic = 0;
	for (const a of m.abilities) if (a.ability === MAGICAL) magic = a.value;
	return magic;
}

/** The first tile: whether the reader's weapon can touch the monster at all comes before how hard it is. */
export function magicTile(m: MonsterFacts): Tile {
	const magic = magicOf(m);
	return magic > 0
		? {
				id: 'magic',
				label: 'Magic to hit',
				value: `+${magic}`,
				sub: `needs a +${magic} weapon`,
				hint: `A weapon of magic level ${magic} or better hits it (your own Hit Magical counts toward it); fists and feet do nothing`,
				tone: 'warning'
			}
		: { id: 'magic', label: 'Magic to hit', value: 'None', sub: 'any weapon hits' };
}

/** The Monsters list's Dodge cell reads the last dodge slot the same way. */
export function dodgeOf(m: MonsterFacts): number {
	let dodge = 0;
	for (const a of m.abilities) if (a.ability === DODGE) dodge = a.value;
	return dodge;
}

type Damage = MonsterFacts['damage'][number];

const DAMAGE_TILE_SUB: Record<Damage['versus'], string> = {
	character: 'against you',
	party: 'against your party',
	none: 'before defences'
};

/** The figure that means most to the reader: against them, else their party, else the stored one. */
function headlineDamage(m: MonsterFacts): Damage | undefined {
	for (const versus of ['character', 'party', 'none'] as const) {
		const d = m.damage.find((x) => x.versus === versus);
		if (d) return d;
	}
	return undefined;
}

export function monsterTiles(m: MonsterFacts): Tile[] {
	// six tiles at most: the regen time rides on the experience it paces
	const tiles: Tile[] = [
		magicTile(m),
		{ id: 'exp', label: 'Exp', value: fmt(m.exp), ...(m.regen_hours > 0 ? { sub: `respawns every ${m.regen_hours} h` } : {}) }
	];
	tiles.push({
		id: 'hp',
		label: 'Hit points',
		value: fmt(m.hp),
		...(m.hp_regen > 0 ? { sub: `+${m.hp_regen} every 18 rounds` } : {})
	});
	const dodge = dodgeOf(m);
	tiles.push({
		id: 'defence',
		label: 'AC / DR',
		value: `${m.ac} / ${m.dr}`,
		...(dodge > 0 ? { sub: `Dodge ${dodge}` } : {})
	});
	tiles.push({
		id: 'mr',
		label: 'Magic res',
		value: String(m.mr),
		...(m.bs_defense > 0 ? { sub: `Backstab defence ${m.bs_defense}` } : {})
	});
	const d = headlineDamage(m);
	if (d) {
		const max = d.max === null ? '' : `, max ${fmt(d.max)}`;
		tiles.push({
			id: 'damage',
			label: 'Damage / round',
			value: fmt(d.avg),
			sub: `${DAMAGE_TILE_SUB[d.versus]}${max}`,
			hint: d.note,
			...(d.versus === 'none' ? {} : { tone: 'violet' as const })
		});
	}
	return tiles;
}

export interface AttackRow {
	name: string;
	kind: 'physical' | 'rob' | 'spell';
	chance: string;
	damage: string;
	accuracy: string;
	energy: string;
	spell: NamedRef | null;
	level: number | null;
	effect: string;
	hitSpell: SpellRef | null;
}

/** An attack row's energy text as the amount and the "up to n a round" note, which the table sets on two lines. */
export function energyParts(energy: string): { amount: string; note: string } {
	const at = energy.indexOf(' (');
	if (at < 0) return { amount: energy, note: '' };
	return { amount: energy.slice(0, at), note: energy.slice(at + 2).replace(/\)$/, '') };
}

export function attackRows(m: MonsterFacts): AttackRow[] {
	return m.attacks.map((a) => {
		const cast = a.spell;
		const perRound = a.max_per_round === null ? '' : ` (up to ${a.max_per_round} a round)`;
		return {
			name: a.name,
			kind: a.kind,
			chance: chanceText(a.chance),
			damage: a.kind === 'spell' ? '' : `${a.min}-${a.max}`,
			accuracy: a.kind === 'spell' ? (cast ? `${cast.success}% success` : '') : String(a.accuracy),
			energy: `${a.energy}${perRound}`,
			spell: cast?.spell ?? null,
			level: cast?.level ?? null,
			effect: cast?.effect ?? '',
			hitSpell: a.hit_spell
		};
	});
}

export interface BetweenRow {
	chance: string;
	spell: NamedRef;
	level: number;
	effect: string;
}

export function betweenRows(m: MonsterFacts): BetweenRow[] {
	return m.between_rounds.map((b) => ({ chance: chanceText(b.chance), spell: b.spell, level: b.level, effect: b.effect }));
}

export interface DamageRow {
	versus: Damage['versus'];
	label: string;
	avg: string;
	max: string;
	note: string;
	tone?: Tone;
}

const DAMAGE_LABEL: Record<Damage['versus'], string> = {
	none: 'Before defences',
	character: 'Against you',
	party: 'Against your party'
};

export function damageRows(m: MonsterFacts): DamageRow[] {
	return m.damage.map((d) => ({
		versus: d.versus,
		label: DAMAGE_LABEL[d.versus],
		avg: fmt(d.avg),
		max: d.max === null ? '' : fmt(d.max),
		note: d.note,
		...(d.versus === 'none' ? {} : { tone: 'violet' as const })
	}));
}

export interface MonsterFact {
	id: string;
	label: string;
	value: string;
	numeric?: boolean;
}

const HOSTILE: Record<MonsterFacts['hostile'], string> = {
	yes: 'Yes',
	no: 'No',
	not_to_evil: 'Not to evil characters'
};

export function monsterFacts(m: MonsterFacts): MonsterFact[] {
	const facts: MonsterFact[] = [
		{ id: 'hostile', label: 'Hostile', value: HOSTILE[m.hostile] },
		{ id: 'follow', label: 'Follows', value: `${m.follow_pct}%`, numeric: true },
		{ id: 'charm', label: 'Charm level', value: String(m.charm_level), numeric: true }
	];
	if (m.game_limit > 0) facts.push({ id: 'limit', label: 'Game limit', value: String(m.game_limit), numeric: true });
	if (m.attacks.length > 0) facts.push({ id: 'energy', label: 'Energy / round', value: String(m.energy), numeric: true });
	if (m.cash !== null) facts.push({ id: 'cash', label: 'Cash, up to', value: m.cash.text });
	return facts;
}

/**
 * The typed item refs carry no list section, but the pane's lines name the same items with targets
 * that do; reading them keeps the view from loading the items table to build a link.
 */
export function itemTargets(lines: PaneLine[]): Map<number, RefTarget> {
	const map = new Map<number, RefTarget>();
	for (const l of lines) if (l.target?.table === 'items') map.set(l.target.number, l.target);
	return map;
}

export function itemTarget(map: Map<number, RefTarget>, n: number): RefTarget {
	return map.get(n) ?? { table: 'items', number: n };
}

export function spellTarget(n: number): RefTarget {
	return { table: 'spells', number: n, section: 'spells' };
}

export function monsterTarget(n: number): RefTarget {
	return { table: 'monsters', number: n, section: 'monsters' };
}

/** The monster's own numbers, not a lair's averages: the view has no list row to average over. */
export function vsMobOf(name: string, m: MonsterFacts): VsMob {
	return { name, ac: String(m.ac), dr: String(m.dr), dodge: String(dodgeOf(m)), mr: String(m.mr) };
}

/** MME works these out deep in its code; the server keeps them as lines, so the view does too. */
export const CALC_SECTIONS: NonNullable<PaneLine['section']>[] = ['damage', 'scripting', 'lair', 'reach'];

/** `index` is each line's place in the input, which is how the context menu names a line. */
export function calcLines(lines: PaneLine[]): { lines: PaneLine[]; index: number[] } {
	const out: PaneLine[] = [];
	const index: number[] = [];
	lines.forEach((l, i) => {
		if (l.section && CALC_SECTIONS.includes(l.section)) {
			out.push(l);
			index.push(i);
		}
	});
	return { lines: out, index };
}

export const MONSTER_SOURCE_TITLES: Partial<Record<SourceGroup, string>> = {
	rooms: 'Rooms and lairs',
	monsters: 'Summoned by',
	scripts: 'Scripts'
};

export type MonsterActionId = 'hit-calc' | 'vs-weapons' | 'vs-spells';

/** Without the typed fields there are no numbers to hand the weapon and spell lists. */
export function monsterActionList(hasFacts: boolean): { id: MonsterActionId; label: string }[] {
	const list: { id: MonsterActionId; label: string }[] = [{ id: 'hit-calc', label: 'Hit calculator' }];
	if (hasFacts) {
		list.push({ id: 'vs-weapons', label: 'Weapons against it' }, { id: 'vs-spells', label: 'Spells against it' });
	}
	return list;
}

// The explorers' detail panes as the server builds them (`POST /api/detail/{kind}/{n}`): MME's
// `PullItemDetail`, `PullSpellDetail`, `PullShopDetail`, `PullClassDetail` and `PullRaceDetail`
// with the reference list ordered as MME's ListView leaves it. Nothing is computed here; this module
// shapes the request, groups the rows for display and resolves reference links.
import type { CharacterDoc } from './character';
import type { EvalOptions } from './evaluate';
import { characterReady, wireFilter, type GlobalFilter, type WireFilter } from './globalfilter';
import type { SectionSlug } from './sections';

export type PaneKind = 'items' | 'spells' | 'shops' | 'classes' | 'races' | 'monsters';

/** The explorer tabs that have a server pane, and the pane each uses. */
const PANE_OF: Partial<Record<SectionSlug, PaneKind>> = {
	weapons: 'items',
	armour: 'items',
	items: 'items',
	spells: 'spells',
	shops: 'shops',
	classes: 'classes',
	races: 'races',
	monsters: 'monsters'
};

export function paneKind(slug: string): PaneKind | undefined {
	return PANE_OF[slug as SectionSlug];
}

export interface PaneRow {
	label: string;
	value: string;
	kind: string;
}
export interface RefCell {
	text: string;
	tag: string | null;
}
export interface RefTarget {
	table: 'items' | 'monsters' | 'spells' | 'shops' | 'rooms';
	number: number;
	/** A room's "map/room" key. */
	key?: string;
	/** The list the record is shown in: its URL is /<section>/<number> (rooms: /rooms/<key>). */
	section?: 'weapons' | 'armour' | 'items' | 'monsters' | 'spells' | 'shops' | 'rooms';
}
export interface RefRow {
	kind: string;
	text: string;
	tag: string | null;
	cells: RefCell[];
	target: RefTarget | null;
}
/** A sub-item of a monster pane line (MME's `ListSubItems`). */
export interface LineCell {
	text: string;
	tag?: string;
	/** The VB `ForeColor` MME gave the cell. */
	color?: number;
	bold?: boolean;
	/** What the colour means, for the theme to colour. */
	tone?: Tone;
}
/** A line of the monster pane: MME's `lvMonsterDetail` item. */
export interface PaneLine {
	label: string;
	/** The ListItem's tag, lower case: `item`, `spell`, `monster`, `room`, `greet_text`, `plain`, ... */
	kind: string;
	color?: number;
	bold?: boolean;
	cells: LineCell[];
	/** The record the line stands for, to link to. */
	target: RefTarget | null;
	/** The part of the monster pane the line belongs to. */
	section?: 'attributes' | 'drops' | 'attacks' | 'damage' | 'scripting' | 'lair' | 'reach' | 'spawns';
	tone?: Tone;
}
export interface Compare {
	label: string;
	text: string;
}
export interface Pane {
	kind: PaneKind;
	number: number;
	text: string;
	rows: PaneRow[];
	references: RefRow[];
	/** Monsters: the pane's list, line by line. */
	lines?: PaneLine[];
	compare: Compare[];
	/** Items: the look text of a live source. */
	description?: string;
	charm?: number;
	charm_label?: string;
	errors: number[];
	header: DetailHeader;
	/** `references` row by row as typed fields. */
	sources: Source[];
	/** The typed fields of the record, by pane kind. */
	item?: ItemFacts;
	monster?: MonsterFacts;
	spell?: SpellFacts;
	shop?: ShopFacts;
	class?: ClassFacts;
	race?: RaceFacts;
}

// ---------- typed fields ----------
// The server sends these beside MME's text (`text`, `rows`, `references`, `lines`), which stays for
// "Copy details". Every key of a typed object is always present (`null` where it does not apply);
// only the per-kind objects on `Pane` are optional.

/** A semantic colour; the theme tokens decide what it looks like. */
export type Tone = 'positive' | 'destructive' | 'info' | 'warning' | 'violet' | 'muted';
/** A database code and MME's word for it ("Unknown (n)" for a code MME does not name). */
export interface CodeLabel {
	code: number;
	label: string;
}
/** A record: its number and its own name without the number ('' when the record is missing). */
export interface NamedRef {
	number: number;
	name: string;
}
export interface Badge {
	id: string;
	label: string;
	tone?: Tone;
}
export interface DetailHeader {
	name: string;
	number: number;
	badges: Badge[];
}
/** One ability slot as GetAbilityStats words it. */
export interface AbilityFact {
	ability: number;
	value: number;
	name: string;
	text: string;
}

export type SourceGroup = 'monsters' | 'items' | 'shops' | 'scripts' | 'rooms' | 'spells' | 'other';
/**
 * sources[i] describes references[i]: same length, same order. A monster has no references: its
 * sources describe the lines of section `spawns` after the heading line, in order.
 */
export interface Source {
	/** What the row is; the page titles the group per kind (an item's `monsters` are its drops). */
	group: SourceGroup;
	relation: 'learn' | 'casts' | 'buys_only' | 'no_restock' | null;
	/** What the row names, without MME's "Monster: " prefix, the chance and the value. */
	label: string;
	/** The left cell of a two-column row ("Lair 3 (50%) - 5m"); null otherwise. */
	note: string | null;
	/** Percent. */
	chance: number | null;
	/** An item's shop rows: the prices as MME words them. */
	buy: string | null;
	sell: string | null;
	/** The chest a monster's drop comes in. */
	via: string | null;
	target: RefTarget | null;
}

export interface Requirement {
	id: 'level' | 'max_level' | 'strength' | 'class' | 'race' | 'alignment';
	/** 'Level', 'Level at most', 'Strength', 'Class', 'Race', 'Alignment'. */
	label: string;
	need: string;
	/** The character's value; null when there is none to judge by. */
	have: string | null;
	/** null when it cannot be judged. */
	met: boolean | null;
}
/** The weapon-damage row as numbers. */
export interface WeaponDamage {
	/** 1 punch, 2 kick, 3 jumpkick, 4 backstab, 5 normal, 6 bash, 7 smash. */
	attack: CodeLabel;
	/** The "(@lvl N)" of the row label; null with a character. */
	at_level: number | null;
	per_round: number;
	swings: number;
	hit_chance: number;
	avg_hit: number;
	min_hit: number;
	max_hit: number;
	crit: { chance: number; avg: number; max: number; quick_and_deadly: number } | null;
	extra: { avg_hit: number; avg_swing: number } | null;
	first_round: { damage: number; swings: number } | null;
	forced_stealth: boolean;
}
/** A "Compared to" block as a table: `before` is the worn item, `after` the item shown. */
export interface CompareBlock {
	against: NamedRef;
	/** Index into the character's equipped slots, 0..19. */
	slot: number;
	stats: { id: string; label: string; before: number; after: number; diff: number }[];
	kinds: { id: 'weapon_type' | 'armour_type' | 'slot'; before: string; after: string }[];
	changes: { label: string; text: string }[];
	/** The same string as compare[i].text. */
	text: string;
}
export interface ItemFacts {
	type: CodeLabel;
	/** Armour worn somewhere. */
	slot: CodeLabel | null;
	armour_type: CodeLabel | null;
	weapon: {
		type: CodeLabel;
		hands: 1 | 2;
		min: number;
		max: number;
		speed: number;
		str_req: number;
		bs_accuracy: number;
	} | null;
	/** In points (2.5, not 25). */
	ac: number;
	dr: number;
	accuracy: number;
	weight: number;
	/** 0: not limited. */
	limit: number;
	/** 0: none. */
	level_req: number;
	price: { amount: number; coin: CodeLabel };
	uses: { count: number; retained: boolean } | null;
	flags: { not_getable: boolean; not_droppable: boolean; destroys_on_death: boolean };
	in_game: boolean;
	abilities: AbilityFact[];
	casts: { spell: NamedRef; effect: string; chance: number | null }[];
	class_ok: NamedRef[];
	classes: NamedRef[];
	races: NamedRef[];
	negates: NamedRef[];
	requirements: Requirement[];
	usable: boolean | null;
	damage: WeaponDamage | null;
	compare: CompareBlock[];
}

export interface SpellRef {
	spell: NamedRef;
	effect: string;
}
export interface MonsterAttackFact {
	name: string;
	kind: 'physical' | 'rob' | 'spell';
	chance: number;
	/** Physical and rob attacks. */
	min: number | null;
	max: number | null;
	accuracy: number | null;
	spell: { spell: NamedRef; effect: string; level: number; success: number } | null;
	energy: number;
	max_per_round: number | null;
	hit_spell: SpellRef | null;
}
export interface MonsterFacts {
	exp: number;
	hp: number;
	hp_regen: number;
	ac: number;
	dr: number;
	mr: number;
	type: CodeLabel;
	alignment: CodeLabel;
	hostile: 'yes' | 'no' | 'not_to_evil';
	undead: boolean;
	regen_hours: number;
	game_limit: number;
	follow_pct: number;
	charm_level: number;
	bs_defense: number;
	/** Per round; 1000 when the record has none. */
	energy: number;
	cash: { copper: number; text: string } | null;
	weapon: NamedRef | null;
	create_spell: SpellRef | null;
	death_spell: SpellRef | null;
	greet_textblock: number | null;
	abilities: AbilityFact[];
	guards: NamedRef[];
	drops: { item: NamedRef; chance: number }[];
	between_rounds: { spell: NamedRef; effect: string; level: number; chance: number }[];
	attacks: MonsterAttackFact[];
	damage: { versus: 'none' | 'character' | 'party'; avg: number; max: number | null; note: string }[];
}
export interface SpellFacts {
	short: string;
	req_level: number;
	/** 0: none. */
	cap: number;
	mana: number;
	energy: number;
	difficulty: number;
	magery: CodeLabel;
	magery_level: number;
	target: CodeLabel;
	attack_type: CodeLabel;
	resist: { code: number; label: string; chance: number | null } | null;
	learnable: boolean;
	effect: string;
	cast: {
		level: number;
		min: number;
		avg: number;
		max: number;
		casts: number;
		duration: number;
		mana_cost: number;
		chance: number;
		oom_rounds: number;
		does_damage: boolean;
		does_heal: boolean;
		round_damage: number;
		round_heal: number;
		uses_character: boolean;
	} | null;
	abilities: AbilityFact[];
	classes: NamedRef[];
	removes: string;
	usable: boolean | null;
}
export interface ShopFacts {
	type: CodeLabel;
	min_level: number;
	max_level: number;
	markup_pct: number;
	class: NamedRef | null;
	charm: number;
	charm_label: string;
	show_sell: boolean;
	stock: {
		item: NamedRef;
		max: number;
		regen: { minutes: number; pct: number; amount: number } | null;
		regen_text: string;
		copper: number;
		price: string;
	}[];
	training: { level: number; copper: number; price: string }[];
}
export interface ClassFacts {
	exp_pct: number;
	combat: number;
	hp_min: number;
	hp_max: number;
	weapon: CodeLabel;
	armour: CodeLabel;
	magery: CodeLabel;
	magery_level: number;
	abilities: AbilityFact[];
}
export interface RaceFacts {
	exp_pct: number;
	hp_bonus: number;
	cp: number;
	stats: { id: 'str' | 'int' | 'wil' | 'agl' | 'hea' | 'chm'; label: string; min: number; max: number }[];
	abilities: AbilityFact[];
}

export interface PaneRequest {
	character?: CharacterDoc;
	global_filter: WireFilter;
	options: EvalOptions;
	charm?: number;
	show_charm?: boolean;
	show_sell?: boolean;
	/** Items: Options > Show shops first in item references (`mnuShopsFirst.Checked`). */
	shops_first?: boolean;
}

/**
 * The request body: the same character and bar as the lists, plus the shop pane's boxes and, for a
 * monster, the lair/party boxes. `keepCharacter` sends a complete character the bar does not mirror
 * (its attack choice still decides the monster pane's damage lines).
 */
export function paneBody(
	doc: CharacterDoc | undefined,
	filter: GlobalFilter,
	extra: {
		charm?: number;
		showCharm?: boolean;
		showSell?: boolean;
		shopsFirst?: boolean;
		options?: EvalOptions;
		keepCharacter?: boolean;
	} = {}
): PaneRequest {
	const global_filter = wireFilter(filter, doc);
	const body: PaneRequest = { global_filter, options: extra.options ?? {} };
	if (doc && (global_filter.use_character || (extra.keepCharacter && characterReady(doc)))) body.character = doc;
	if (extra.charm !== undefined) body.charm = extra.charm;
	if (extra.showCharm) body.show_charm = true;
	if (extra.showSell) body.show_sell = true;
	if (extra.shopsFirst) body.shops_first = true;
	return body;
}

export interface PaneGroup {
	title: string;
	rows: PaneRow[];
}

const TITLES: Record<string, string> = {
	summary: 'Summary',
	weapon_damage: 'Damage',
	notice: 'Notice',
	flags: 'Flags',
	uses: 'Uses',
	abilities: 'Abilities',
	casts: 'Casts',
	class_ok: 'Class OK',
	classes: 'Classes',
	races: 'Races',
	negates: 'Negates',
	ability: 'Abilities',
	shop_line: 'Stock',
	fact: 'Details',
	cost: 'Cost',
	reference: 'References',
	message: ''
};

/** Rows grouped by kind, in the order each kind first appears. */
export function groupRows(rows: PaneRow[]): PaneGroup[] {
	const groups: PaneGroup[] = [];
	for (const r of rows) {
		const title = TITLES[r.kind] ?? r.kind;
		let g = groups.find((x) => x.title === title);
		if (!g) groups.push((g = { title, rows: [] }));
		g.rows.push(r);
	}
	return groups;
}

/** The tab an item belongs to: MME lists weapons, worn armour and everything else apart. */
export function itemSlug(it: { item_type: number; worn: number }): 'weapons' | 'armour' | 'items' {
	if (it.item_type === 1) return 'weapons';
	if (it.item_type === 0 && it.worn !== 0) return 'armour';
	return 'items';
}

/** Where a reference row links to: a tab and the row id that tab selects. */
export function linkFor(
	t: RefTarget,
	items?: ReadonlyMap<number, { item_type: number; worn: number }>
): { slug: SectionSlug; id: string | number } | undefined {
	switch (t.table) {
		case 'monsters':
		case 'spells':
		case 'shops':
			return { slug: t.table, id: t.number };
		case 'rooms':
			return t.key ? { slug: 'rooms', id: t.key } : undefined;
		case 'items': {
			const it = items?.get(t.number);
			return it ? { slug: itemSlug(it), id: t.number } : undefined;
		}
	}
}

/** The columns of the reference table: the ListItem text first, then each sub-item. */
export function refColumns(rows: RefRow[]): number {
	return 1 + rows.reduce((n, r) => Math.max(n, r.cells.length), 0);
}

export function refCells(r: RefRow, columns: number): string[] {
	const out = [r.text, ...r.cells.map((c) => c.text)];
	while (out.length < columns) out.push('');
	return out;
}

export class PaneError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
		this.name = 'PaneError';
	}
}

type FetchFn = typeof fetch;

export function createPaneClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
	return {
		async pane(kind: PaneKind, n: number, body: PaneRequest, signal?: AbortSignal): Promise<Pane> {
			const res = await fetchFn(`/api/detail/${kind}/${n}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body),
				signal
			});
			if (!res.ok) {
				const reason = (await res.text().catch(() => '')).trim();
				throw new PaneError(res.status, reason || `HTTP ${res.status}`);
			}
			return (await res.json()) as Pane;
		}
	};
}

export const paneClient = createPaneClient();

/**
 * The monster pane lines MME opens a route from on a double-click (`lvMonsterDetail_DblClick`, tags `reach_route` and
 * `reach_route_alt`): the "Reachable" line, and the alternate-route line under the route rows.
 */
export function routeLine(kind: string): { alt: boolean } | undefined {
	if (kind === 'reach_route') return { alt: false };
	if (kind === 'reach_route_alt') return { alt: true };
	return undefined;
}

/** The "Reachable" row that has not been computed (`reach_compute`): MME computes it on a double-click. */
export function isReachCompute(kind: string): boolean {
	return kind === 'reach_compute';
}

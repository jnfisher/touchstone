// The shared vocabulary of the detail view: what a kind hands the view (tiles, actions, titles) and
// the pure helpers the parts use. This file loads no kind: a kind's logic module imports helpers
// from here, so a kind loaded from here would run before these constants exist (registry.ts loads
// the kinds instead).
import type {
	PaneKind,
	PaneLine,
	RefRow,
	RefTarget,
	Pane,
	Requirement,
	Source,
	SourceGroup,
	Tone
} from '$lib/detail';
import type { SectionSlug } from '$lib/sections';

export interface Tile {
	id: string;
	label: string;
	value: string;
	/** After the value, muted ("/ round"). */
	unit?: string;
	/** A second, smaller line under the value. */
	sub?: string;
	/** Tooltip. */
	hint?: string;
	tone?: Tone;
}

export interface DetailAction {
	id: string;
	label: string;
	/** A link; without it the action runs `run`. */
	href?: string;
	/** A returned string is shown beside the buttons as a status. */
	run?: () => Promise<string | void> | string | void;
	pressed?: boolean;
	primary?: boolean;
	/** Shown but off; the text says why. */
	disabled?: string;
}

export interface DetailContext {
	kind: PaneKind;
	slug: SectionSlug;
	number: number;
	mode: 'panel' | 'page';
	/** The request carried a character: met/unmet and "vs worn" are its. */
	hasCharacter: boolean;
	/** The "hide record numbers" setting. */
	hideNumbers: boolean;
	/** For a target with no URL (a room list); `from` is the reference row it was on. */
	onLink?: (t: RefTarget, from?: { label: string; chance: string }) => void;
	onMenu?: (e: { part: 'line' | 'shopLine' | 'ref'; index: number }) => void;
	onRoute?: (alt: boolean) => void;
	onReachCompute?: () => void;
}

export interface KindLogic {
	tiles?(pane: Pane, ctx: DetailContext): Tile[];
	actions?(pane: Pane, ctx: DetailContext): DetailAction[];
	sourceTitles?: Partial<Record<SourceGroup, string>>;
	sourcesHeading?: string;
}

/**
 * What the old pane handed a link's handler: the Rooms list builds MME's caption for a list of rooms
 * from this text, so it is the reference row's own words, not the typed source.
 */
export function linkFrom(ref: RefRow | undefined): { label: string; chance: string } | undefined {
	if (!ref) return undefined;
	if (ref.cells.length) return { label: ref.cells[0].text, chance: ref.text.trim() };
	return { label: ref.text, chance: '' };
}

export const SOURCE_ORDER: SourceGroup[] = ['monsters', 'items', 'shops', 'scripts', 'rooms', 'spells', 'other'];

export const DEFAULT_SOURCE_TITLES: Record<SourceGroup, string> = {
	monsters: 'Monsters',
	items: 'Items',
	shops: 'Shops',
	scripts: 'Scripts',
	rooms: 'Rooms',
	spells: 'Spells',
	other: 'More'
};

export interface SourceRow {
	source: Source;
	/** The position in the input, which is also the row of `pane.references`. */
	index: number;
}

export function groupSources(sources: Source[]): { group: SourceGroup; rows: SourceRow[] }[] {
	return SOURCE_ORDER.map((group) => ({
		group,
		rows: sources.flatMap((source, index) => (source.group === group ? [{ source, index }] : []))
	})).filter((g) => g.rows.length > 0);
}

export const RELATION_LABEL: Record<NonNullable<Source['relation']>, string> = {
	learn: 'teaches it',
	casts: 'cast by it',
	buys_only: 'buys only',
	no_restock: 'does not restock'
};

export function chanceText(n: number | null): string {
	return n === null ? '' : `${n}%`;
}

export type LineSection = NonNullable<PaneLine['section']>;

export const LINE_SECTIONS: LineSection[] = [
	'attributes',
	'drops',
	'attacks',
	'damage',
	'scripting',
	'lair',
	'reach',
	'spawns'
];

export const LINE_SECTION_TITLE: Record<LineSection, string> = {
	attributes: 'Attributes',
	drops: 'Drops',
	attacks: 'Attacks',
	damage: 'Damage',
	scripting: 'Scripting',
	lair: 'Lair',
	reach: 'Reachability',
	spawns: 'Spawns'
};

export interface LineRow {
	line: PaneLine;
	/** The position in the input: the context menu names a line by it. */
	index: number;
}

/** MME separates the blocks of its list with blank lines; the sections do that here. */
function isBlank(line: PaneLine): boolean {
	return !line.label && !line.cells.some((c) => c.text);
}

export function groupLines(lines: PaneLine[]): { section: LineSection; rows: LineRow[] }[] {
	const groups: { section: LineSection; rows: LineRow[] }[] = [];
	lines.forEach((line, index) => {
		if (isBlank(line)) return;
		const section = line.section ?? 'attributes';
		const last = groups[groups.length - 1];
		if (last && last.section === section) last.rows.push({ line, index });
		else groups.push({ section, rows: [{ line, index }] });
	});
	return groups;
}

const TONE_CLASS: Record<Tone, string> = {
	positive: 'text-positive',
	destructive: 'text-destructive',
	info: 'text-info',
	warning: 'text-warning',
	violet: 'text-violet',
	muted: 'text-muted-foreground'
};

export function toneClass(tone: Tone | undefined): string {
	return tone ? TONE_CLASS[tone] : '';
}

/**
 * For a link-styled `Button` that sits in a line of text: the button's own height, padding, border,
 * size and weight would make the line taller and the words larger and heavier than their neighbours,
 * so it takes them from the text around it (which also lets a bold cell stay bold).
 */
export const INLINE_LINK_CLASS =
	'h-auto border-0 p-0 text-left text-[length:inherit] font-[weight:inherit] whitespace-normal';

export type ToneBadgeVariant = 'default' | 'outline' | 'positive' | 'destructive' | 'info' | 'warning';

export function badgeVariant(tone: Tone | undefined): ToneBadgeVariant {
	switch (tone) {
		case 'muted':
			return 'outline';
		case 'positive':
		case 'destructive':
		case 'info':
		case 'warning':
			return tone;
		default:
			return 'default';
	}
}

const HIGHER_BETTER = new Set(['min', 'max', 'accuracy', 'ac', 'dr']);
const LOWER_BETTER = new Set(['speed', 'weight', 'str_req']);

/** Which way a change of a compared stat goes; a stat not listed (such as `limit`) is neutral. */
export function compareVerdict(id: string, diff: number): 'better' | 'worse' | 'same' {
	if (diff === 0) return 'same';
	if (HIGHER_BETTER.has(id)) return diff > 0 ? 'better' : 'worse';
	if (LOWER_BETTER.has(id)) return diff < 0 ? 'better' : 'worse';
	return 'same';
}

export function signed(n: number): string {
	return n > 0 ? `+${n}` : `${n}`;
}

export function metState(r: Requirement): 'met' | 'unmet' | 'unknown' {
	if (r.met === null) return 'unknown';
	return r.met ? 'met' : 'unmet';
}

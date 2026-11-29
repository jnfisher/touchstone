// The explorer lists as the server builds them (`POST /api/evaluate/{tab}`): MME's own columns and
// cells for the current character. Nothing is computed here; this module only shapes the request,
// maps the payload to grid columns and turns MME's cell colours into theme classes.
import type { ColDef, ColGroupDef } from 'ag-grid-community';
import type { CharacterDoc } from './character';
import { characterReady, wireFilter, type GlobalFilter, type WireFilter } from './globalfilter';
import type { MonsterControls } from './monsters';
import type { DamagePrompt } from './monsterdamage';
import type { SpellFilterBoxes } from './spelltools';
import type { SortSpec } from './urlstate';
import { columnWording, COLUMN_WORDS } from './wording';

export type EvalTab = 'weapons' | 'armour' | 'spells' | 'monsters' | 'items' | 'races' | 'classes' | 'shops';

export interface EvalColumn {
	id: string;
	header: string;
	numeric: boolean;
}
export interface EvalCell {
	text: string;
	/** A number for numeric columns, the text otherwise. */
	sort: number | string;
	/** The VB ForeColor MME assigned to the cell. */
	color?: number;
}
export interface EvalRow {
	/** The record number (0 for the weapon list's surprise punch). */
	number: number;
	/** One cell per column, the `#` column first. */
	cells: EvalCell[];
	/** Listed only because of levels ahead: the level the character can use it from. */
	unlock_level?: number;
	/** With `vs_worn`: the row against the item worn in its slot. */
	vs_worn?: { slot: number; worn: number; deltas: number[]; upgrade: boolean };
}
export interface EvalTable {
	columns: EvalColumn[];
	rows: EvalRow[];
	/** Monsters, Spells: some record was filtered out, so MME's caption reads "*Monsters*" or "*Spells*". */
	filtered?: boolean;
	/**
	 * Monsters in lair mode: MME would ask whether to calculate the monster damage first and stopped there, so
	 * there are no rows. Ask, act on the answer, and ask for the list again.
	 */
	prompt?: DamagePrompt;
	/** Weapons (`type`), Armour (`slot`): rows per value of that filter, the other filters as they are. */
	facets?: Record<string, Record<string, number>>;
	/** With `vs_worn` and a character in use: the compared columns and the worn items' values. */
	vs_worn?: {
		columns: { id: string; header: string; of: string; better: 'higher' | 'lower' }[];
		worn: { slot: number; slot_name: string; number: number; name: string; values: number[] }[];
	};
}

/** The view toggles of the tabs; MME's defaults when absent. */
export interface EvalOptions {
	calc_combat?: boolean;
	slow_85?: boolean;
	attack?: number;
	vs_ac?: string;
	vs_dr?: string;
	vs_dodge?: string;
	ability?: number;
	ability_op?: 'le' | 'ge';
	ability_value?: string;
	level?: number;
	anti_magic?: boolean;
	vs_mr?: string;
	/** The Compare page's lists and the character sheet's spell list: show exactly these records, no filter. */
	numbers?: number[];
	/** The Spells tab's filter boxes. */
	spells?: SpellFilterBoxes;
	/** The Monsters tab's filter boxes, lair/party mode and extra filters. */
	monsters?: MonsterControls;
	/** The Weapons list's filter boxes; a field left out filters nothing. */
	weapons?: {
		types?: string[];
		include_limited?: boolean;
		max_speed?: number;
		max_str?: number;
		min_damage?: number;
		magic_level?: number;
		non_magic?: boolean;
		backstab_only?: boolean;
	};
	/** The Armour list's filter boxes. */
	armour?: { slot?: string; types?: string[]; no_limit?: boolean; non_magic?: boolean };
	vs_worn?: boolean;
	upgrades_only?: boolean;
}

export const EVAL_TABS: readonly EvalTab[] = ['weapons', 'armour', 'spells', 'monsters', 'items', 'races', 'classes', 'shops'];

export function isEvalTab(s: string): s is EvalTab {
	return (EVAL_TABS as readonly string[]).includes(s);
}

export interface EvalRequest {
	/** Sent only while the filter mirrors it. */
	character?: CharacterDoc;
	global_filter: WireFilter;
	options: EvalOptions;
}

/**
 * The request body. The global filter goes along as it stands; the character goes along only
 * when the bar mirrors it, which needs class and race picked (otherwise the bar's own values
 * apply). The server's `global_filter` then also stands for MME's `chkGlobalFilter`.
 *
 * `keepCharacter` sends a complete character even when the bar does not mirror it: MME keeps its
 * attack choice (and the exp/hr block) whatever the global filter says, and the Monsters list and
 * pane show damage by it.
 *
 * `levelAhead` widens the level test of a mirrored character only; the server refuses nothing else, but
 * the field means nothing without a character, so it is left out rather than sent as a no-op.
 */
export function evaluateBody(
	doc: CharacterDoc | undefined,
	filter: GlobalFilter,
	options: EvalOptions = {},
	keepCharacter = false,
	levelAhead = 0
): EvalRequest {
	const wire = wireFilter(filter, doc);
	const global_filter: WireFilter = wire.use_character && levelAhead > 0 ? { ...wire, level_ahead: levelAhead } : wire;
	if (doc && (global_filter.use_character || (keepCharacter && characterReady(doc)))) {
		return { character: doc, global_filter, options };
	}
	return { global_filter, options };
}

// MME's ForeColor values (BGR integers): a race stat range well below / above the average, a monster
// cell calculated against this character or party, and a monster row that does not match the filter.
const BELOW_AVERAGE = 0x80;
const ABOVE_AVERAGE = 0x8000;
const CALCULATED = 193 + 232 * 65536;
const NOT_MATCHING = 192 + 192 * 256 + 192 * 65536;

/** Theme class for a cell colour; colours MME does not use for lists are left to the grid. */
export function colorClass(color: number | undefined): string | undefined {
	if (color === BELOW_AVERAGE) return 'ts-cell-below';
	if (color === ABOVE_AVERAGE) return 'ts-cell-above';
	if (color === CALCULATED) return 'ts-cell-calc';
	if (color === NOT_MATCHING) return 'ts-cell-nomatch';
	return undefined;
}

/**
 * Every class of a cell. A column's own `cellClass` replaces the one AG Grid's `rightAligned` type
 * sets, so the alignment class has to be named here or numbers sit left under right-aligned headers.
 */
export function cellClasses(numeric: boolean, color: number | undefined, id: string): string[] {
	const out: string[] = [];
	if (numeric) out.push('ag-right-aligned-cell');
	// record numbers are reference, not data
	if (id === 'num') out.push('ts-cell-muted');
	const tint = colorClass(color);
	if (tint) out.push(tint);
	return out;
}

const upper = (v: unknown) => String(v ?? '').toUpperCase();

/** The badge text of a row that levels ahead brought in. */
export function unlockText(row: EvalRow): string {
	return row.unlock_level === undefined ? '' : `at ${row.unlock_level}`;
}

/**
 * The Unlocks column's order. AG Grid reverses a comparator's result for a descending sort, so a row
 * without a level is pushed back against that too: in both directions the rows that unlock come first, and
 * one click on the header puts the soonest on top.
 */
export function unlockOrder(a: number | null, b: number | null, descending: boolean): number {
	if (a === null && b === null) return 0;
	if (a === null) return descending ? -1 : 1;
	if (b === null) return descending ? 1 : -1;
	return a - b;
}

function unlockColumn(): ColDef<EvalRow> {
	return {
		colId: 'unlock',
		headerName: 'Unlocks at',
		type: 'rightAligned',
		filter: 'agNumberColumnFilter',
		valueGetter: (p) => p.data?.unlock_level ?? null,
		valueFormatter: (p) => (p.data ? unlockText(p.data) : ''),
		// the quick search matches MME's cells, not this page's additions
		getQuickFilterText: () => '',
		comparator: (a, b, _na, _nb, descending) => unlockOrder(a ?? null, b ?? null, descending),
		cellRenderer: (p: { data?: EvalRow }) => {
			if (!p.data || p.data.unlock_level === undefined) return '';
			// a whole number only, so the markup needs no escaping
			return `<span class="ts-badge">${unlockText(p.data)}</span>`;
		}
	};
}

/** A change as the "vs worn" columns word it: signed, at most two decimals, a true minus sign. */
export function deltaText(n: number): string {
	if (n === 0) return '0';
	const body = String(Math.round(Math.abs(n) * 100) / 100);
	return `${n > 0 ? '+' : '\u2212'}${body}`;
}

/**
 * Green for a change the better way, red for the other, muted for none. The alignment class is named for
 * the reason `cellClasses` gives.
 */
export function deltaClasses(n: number, better: 'higher' | 'lower'): string[] {
	if (n === 0) return ['ag-right-aligned-cell', 'ts-cell-muted'];
	const good = better === 'higher' ? n > 0 : n < 0;
	return ['ag-right-aligned-cell', good ? 'ts-cell-positive' : 'ts-cell-negative'];
}

/** Header words for the comparison ids the server sends; an unlisted id keeps the server's header. */
export const VS_WORN_WORDS: Record<string, { label: string; hint: string }> = {
	ac: { label: 'AC', hint: 'Armour class' },
	dr: { label: 'DR', hint: 'Damage resistance' },
	enc: { label: 'Weight', hint: 'Weight carried (encumbrance)' },
	acc: { label: 'Accuracy', hint: 'Accuracy' },
	crits: { label: 'Crits', hint: 'Critical hit chance' },
	dmg_rnd: { label: 'Damage per round', hint: 'Damage per round for this character' },
	speed: { label: 'Speed', hint: 'Attack speed (lower is faster)' }
};

/**
 * Whether a sort from the address names a column this table shows: one of its own, the "Unlocks at" column
 * that levels ahead adds, or a vs worn difference. A sort on anything else (an old link, a column an option
 * took away) is dropped, so the list keeps its default order instead of none.
 */
export function hasSortColumn(table: EvalTable, col: string): boolean {
	if (table.columns.some((c) => c.id === col)) return true;
	if (col === 'unlock') return table.rows.some((r) => r.unlock_level !== undefined);
	return showsVsWorn(table) && (table.vs_worn?.columns.some((c) => `vs_${c.id}` === col) ?? false);
}

/**
 * Whether the vs worn group has anything to show: the server compared, and at least one listed row has a
 * worn item to stand against. With nothing worn in any listed slot the group would be empty columns.
 */
export function showsVsWorn(table: EvalTable | undefined): boolean {
	return (table?.vs_worn?.columns.length ?? 0) > 0 && (table?.rows.some((r) => r.vs_worn !== undefined) ?? false);
}

/** The row is the item the character wears in its slot. */
export function isWornRow(row: EvalRow): boolean {
	return row.vs_worn !== undefined && row.vs_worn.worn === row.number;
}

function vsWornGroup(
	tab: EvalTab,
	vs: NonNullable<EvalTable['vs_worn']>,
	sorted: (def: ColDef<EvalRow>) => ColDef<EvalRow>
): ColGroupDef<EvalRow> {
	const children = vs.columns.map((c, k) => {
		const words = Object.hasOwn(VS_WORN_WORDS, c.id) ? VS_WORN_WORDS[c.id] : undefined;
		// one column, one name: a compared column the list itself shows is labelled as the list labels it
		const own = Object.hasOwn(COLUMN_WORDS[tab], c.id) ? COLUMN_WORDS[tab][c.id].label : undefined;
		const delta = (row: EvalRow | undefined) => row?.vs_worn?.deltas[k] ?? null;
		const def: ColDef<EvalRow> = {
			colId: `vs_${c.id}`,
			headerName: own ?? words?.label ?? c.header,
			type: 'rightAligned',
			filter: 'agNumberColumnFilter',
			valueGetter: (p) => delta(p.data),
			valueFormatter: (p) => {
				if (!p.data) return '';
				if (isWornRow(p.data)) return k === 0 ? 'worn' : '';
				const d = delta(p.data);
				return d === null ? '' : deltaText(d);
			},
			cellClass: (p) => {
				const d = p.data && !isWornRow(p.data) ? delta(p.data) : null;
				return d === null ? ['ag-right-aligned-cell'] : deltaClasses(d, c.better);
			},
			// the quick search matches MME's cells, not this page's additions
			getQuickFilterText: () => ''
		};
		if (words) def.headerTooltip = `${words.hint}, compared with what is worn in that slot`;
		if (k === 0) {
			def.minWidth = 64;
			def.cellRenderer = (p: { data?: EvalRow; valueFormatted?: string | null }) =>
				p.data && isWornRow(p.data) ? '<span class="ts-badge">worn</span>' : (p.valueFormatted ?? '');
		}
		return sorted(def);
	});
	return { groupId: 'vs_worn', headerName: 'vs worn', children };
}

/**
 * Grid columns for a payload: sort and filter by `sort`, show `text`. Every column's sort is named, the
 * unsorted ones as none, so applying the definitions again leaves exactly the sort they name: the grid
 * keeps a sort that a definition is silent about.
 */
export function toColDefs(
	tab: EvalTab,
	columns: EvalColumn[],
	sort?: SortSpec | readonly SortSpec[],
	opts: { hideNumbers?: boolean; table?: EvalTable } = {}
): (ColDef<EvalRow> | ColGroupDef<EvalRow>)[] {
	const sorts: readonly SortSpec[] = sort === undefined ? [] : 'col' in sort ? [sort] : sort;
	const sorted = (def: ColDef<EvalRow>) => {
		const at = sorts.findIndex((s) => s.col === def.colId);
		def.sort = at < 0 ? null : sorts[at].dir;
		def.sortIndex = at < 0 ? null : at;
		return def;
	};
	const defs: (ColDef<EvalRow> | ColGroupDef<EvalRow>)[] = columns.map((c, i) => {
		const words = columnWording(tab, c);
		const def: ColDef<EvalRow> = {
			colId: c.id,
			headerName: words.label,
			// the copied header line stays MME's own
			context: { mmeHeader: c.header },
			valueGetter: (p) => p.data?.cells[i]?.sort,
			valueFormatter: (p) => p.data?.cells[i]?.text ?? '',
			getQuickFilterText: (p) => p.data?.cells[i]?.text ?? '',
			cellClass: (p) => cellClasses(c.numeric, p.data?.cells[i]?.color, c.id)
		};
		if (words.hint) def.headerTooltip = words.hint;
		if (opts.hideNumbers && c.id === 'num') def.hide = true;
		if (c.numeric) {
			def.filter = 'agNumberColumnFilter';
			def.type = 'rightAligned';
		} else {
			// MME sorts text with UCase
			def.comparator = (a, b) => (upper(a) < upper(b) ? -1 : upper(a) > upper(b) ? 1 : 0);
		}
		return sorted(def);
	});
	if (opts.table?.rows.some((r) => r.unlock_level !== undefined)) {
		const name = columns.findIndex((c) => c.id === 'name');
		defs.splice(name + 1, 0, sorted(unlockColumn()));
	}
	const vs = opts.table?.vs_worn;
	if (vs && showsVsWorn(opts.table)) {
		const after = defs.some((d) => 'colId' in d && d.colId === 'unlock') ? 'unlock' : 'name';
		const at = defs.findIndex((d) => 'colId' in d && d.colId === after);
		defs.splice(at + 1, 0, vsWornGroup(tab, vs, sorted));
	}
	return defs;
}

type FetchFn = typeof fetch;

export class EvaluateError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
		this.name = 'EvaluateError';
	}
}

export function createEvaluateClient(fetchFn: FetchFn = (...a) => fetch(...a)) {
	return {
		async evaluate(tab: EvalTab, body: EvalRequest, signal?: AbortSignal): Promise<EvalTable> {
			const res = await fetchFn(`/api/evaluate/${tab}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body),
				signal
			});
			if (!res.ok) {
				const reason = (await res.text().catch(() => '')).trim();
				throw new EvaluateError(res.status, reason || `HTTP ${res.status}`);
			}
			return (await res.json()) as EvalTable;
		}
	};
}

export const evaluateClient = createEvaluateClient();

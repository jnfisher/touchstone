// The Compare page's table: the pinned records of one kind turned on their side. Every cell is the
// server's cell for that record; the only arithmetic is the difference between two numbers the server sent.
import type { CompareKind, CompareLists } from './compare';
import { COMPARE_KINDS } from './compare';
import type { EvalCell, EvalTable } from './evaluate';
import { columnWording } from './wording';

export type Better = 'high' | 'low';

// Only columns whose direction is not in doubt are marked; level, strength, limit and every monster
// column stay unmarked.
export const BETTER: Record<CompareKind, Record<string, Better>> = {
	weapons: {
		min: 'high',
		max: 'high',
		ac: 'high',
		acc: 'high',
		bs: 'high',
		crits: 'high',
		dmg_spd: 'high',
		swings: 'high',
		dmg_rnd: 'high',
		dmg_1st: 'high',
		speed: 'low',
		enc: 'low'
	},
	armour: { acc: 'high', crits: 'high', ac_enc: 'high', enc: 'low' },
	spells: { dmg: 'high', dmg_m: 'high', heal: 'high', heal_m: 'high', mana: 'low' },
	monsters: {}
};

/**
 * The number a cell shows, when its text is that number. A cell such as "12/3" sorts by a number its text
 * does not show, and a blank cell sorts as 0: neither takes part in arithmetic or in "best".
 */
export function plainNumber(c: EvalCell): number | undefined {
	if (typeof c.sort !== 'number' || c.text.trim() === '') return undefined;
	return Number(c.text.replace(/,/g, '')) === c.sort ? c.sort : undefined;
}

/**
 * Columns whose cells sort by a figure they do not show: a weapon's first-round damage sorts by a tie-breaker
 * built from the round's damage, and its AC cell reads "AC/DR". Their best mark goes by the number the cell
 * starts with, which is the one a reader compares.
 */
const SHOWN_LEAD: Record<CompareKind, readonly string[]> = {
	weapons: ['ac', 'dmg_1st'],
	armour: [],
	spells: [],
	monsters: []
};

/** The number a cell's text starts with ("12/3" is 12, "1,000" is 1000). */
export function leadNumber(text: string): number | undefined {
	const m = /^\s*(-?\d[\d,]*(?:\.\d+)?)/.exec(text);
	if (!m) return undefined;
	const v = Number(m[1].replace(/,/g, ''));
	return Number.isFinite(v) ? v : undefined;
}

/** The figure a cell is compared by, and whether its text is that figure alone (only then is a difference shown). */
function figure(kind: CompareKind, col: string, c: EvalCell): { value: number; whole: boolean } | undefined {
	const plain = plainNumber(c);
	if (plain !== undefined) return { value: plain, whole: true };
	if (!SHOWN_LEAD[kind].includes(col)) return undefined;
	const lead = leadNumber(c.text);
	if (lead === undefined) return undefined;
	return { value: lead, whole: Number(c.text.trim().replace(/,/g, '')) === lead };
}

export function diffText(d: number): string {
	if (d === 0) return '';
	const v = Number(d.toFixed(2));
	if (v === 0) return '';
	return `${v > 0 ? '+' : ''}${v}`;
}

export interface SideColumn {
	number: number;
	name: string;
	missing: boolean;
}
export interface SideCell {
	text: string;
	diff: string;
	best: boolean;
}
export interface SideRow {
	id: string;
	label: string;
	numeric: boolean;
	same: boolean;
	cells: SideCell[];
}
export interface SideTable {
	columns: SideColumn[];
	rows: SideRow[];
}

export function sideBySide(kind: CompareKind, pins: readonly number[], table: EvalTable): SideTable {
	const nameAt = table.columns.findIndex((c) => c.id === 'name');
	const records = pins.map((n) => table.rows.find((r) => r.number === n));
	const columns = pins.map((number, i): SideColumn => {
		const rec = records[i];
		return rec
			? { number, name: rec.cells[nameAt]?.text ?? `#${number}`, missing: false }
			: { number, name: `#${number}`, missing: true };
	});
	const better = BETTER[kind];
	const rows: SideRow[] = [];
	table.columns.forEach((col, ci) => {
		if (col.id === 'num' || col.id === 'name') return;
		const cells = records.map((rec): EvalCell | undefined => rec?.cells[ci]);
		const figs = cells.map((c) => (c ? figure(kind, col.id, c) : undefined));
		const nums = figs.map((f) => f?.value);
		const wholes = figs.map((f) => (f?.whole ? f.value : undefined));
		const base = wholes[0];
		const present = cells.filter((c): c is EvalCell => c !== undefined);
		const same = present.length >= 2 && present.every((c) => c.text === present[0].text);
		const dir = better[col.id];
		const have = nums.filter((n): n is number => n !== undefined);
		const marks =
			dir !== undefined && have.length >= 2 && have.some((n) => n !== have[0])
				? dir === 'high'
					? Math.max(...have)
					: Math.min(...have)
				: undefined;
		rows.push({
			id: col.id,
			label: columnWording(kind, col).label,
			numeric: col.numeric,
			same,
			cells: cells.map((c, i): SideCell => {
				if (!c) return { text: '', diff: '', best: false };
				const w = wholes[i];
				return {
					text: c.text,
					diff: i > 0 && w !== undefined && base !== undefined ? diffText(w - base) : '',
					best: marks !== undefined && nums[i] === marks
				};
			})
		});
	});
	return { columns, rows };
}

export function kindFromQuery(value: string | null, lists: CompareLists): CompareKind {
	const hit = COMPARE_KINDS.find((k) => k === value);
	return hit ?? COMPARE_KINDS.find((k) => lists[k].length > 0) ?? 'weapons';
}

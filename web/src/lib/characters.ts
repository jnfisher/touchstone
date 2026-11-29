// The Characters page's one list: the Sandbox's characters and the realm's together, the address of a
// sheet, and the list's filters and columns. Pure: the page feeds it the stores' state.
import type { ColDef } from 'ag-grid-community';
import type { ActiveChoice } from './character.svelte';
import type { CharacterDoc, CharacterSummary } from './character';
import type { FilterDef, FilterValues } from './components/filter/model';
import { fullName, lastOnText, type RealmSummary } from './realm';

/** The address of a sheet: the Sandbox's, or one realm character's. */
export function characterPath(c: ActiveChoice): string {
	return c.kind === 'realm' ? `/character/realm/${c.id}` : '/character/sandbox';
}

/** The sheet an address names; undefined for `/character` (which follows the active character) and for junk. */
export function parseSheetPath(kind: string | undefined, id: string | undefined): ActiveChoice | undefined {
	if (kind === 'sandbox') return { kind: 'sandbox' };
	if (kind === 'realm' && id !== undefined && /^[1-9]\d{0,8}$/.test(id)) return { kind: 'realm', id: Number(id) };
	return undefined;
}

/**
 * Runs jobs one at a time, in the order given: each starts when the one before it has finished or failed.
 * The page opens Sandbox characters through it, since two of the store's loads must not overlap.
 */
export function turns(): (job: () => void | Promise<void>) => Promise<void> {
	let last: Promise<void> = Promise.resolve();
	return (job) => {
		const mine = last.then(job);
		// a job that failed is its caller's to hear of; the next one still gets its turn
		last = mine.catch(() => undefined);
		return mine;
	};
}

export interface CharacterRow {
	/** 'sandbox', 'saved:<name>' or 'realm:<id>'. */
	key: string;
	kind: 'sandbox' | 'realm';
	/** Names; '' when not picked. */
	name: string;
	race: string;
	class: string;
	raceId: number | null;
	classId: number | null;
	level: number;
	/** Sandbox: the name it is saved under. */
	saved?: string;
	/** Sandbox: the character open in the editor. */
	open: boolean;
	/** The app's active character. */
	active: boolean;
	/** Realm rows. */
	realm?: RealmSummary;
}

export function characterRows(i: {
	doc: Pick<CharacterDoc, 'name' | 'race' | 'class' | 'level'>;
	storedName: string | undefined;
	saved: readonly CharacterSummary[];
	realm: readonly RealmSummary[];
	active: ActiveChoice;
	className: (n: number | null) => string;
	raceName: (n: number | null) => string;
}): CharacterRow[] {
	const sandboxActive = i.active.kind === 'sandbox';
	const sandboxRow = (key: string, name: string, c: Pick<CharacterDoc, 'race' | 'class' | 'level'>, saved: string | undefined, open: boolean): CharacterRow => ({
		key,
		kind: 'sandbox',
		name,
		race: i.raceName(c.race),
		class: i.className(c.class),
		raceId: c.race,
		classId: c.class,
		level: c.level,
		saved,
		open,
		active: sandboxActive && open
	});
	const rows: CharacterRow[] = [];
	if (i.storedName === undefined) rows.push(sandboxRow('sandbox', i.doc.name || 'Unsaved character', i.doc, undefined, true));
	for (const s of i.saved) {
		const open = s.name === i.storedName;
		// the open one is edited live, so its row follows the document rather than the stored summary
		rows.push(sandboxRow(`saved:${s.name}`, s.name, open ? i.doc : s, s.name, open));
	}
	for (const r of i.realm) {
		rows.push({
			key: `realm:${r.id}`,
			kind: 'realm',
			name: fullName(r),
			race: r.race_name,
			class: r.class_name,
			raceId: r.race,
			classId: r.class,
			level: r.level,
			open: false,
			active: i.active.kind === 'realm' && i.active.id === r.id,
			realm: r
		});
	}
	return rows;
}

/** The key of the row the sheet on screen belongs to. */
export function selectedKey(rows: readonly CharacterRow[], shown: ActiveChoice): string | undefined {
	return shown.kind === 'realm' ? `realm:${shown.id}` : rows.find((r) => r.open)?.key;
}

function choices(rows: readonly CharacterRow[], id: (r: CharacterRow) => number | null, name: (r: CharacterRow) => string) {
	const seen = new Map<string, string>();
	for (const r of rows) {
		const n = id(r);
		if (n !== null) seen.set(String(n), name(r));
	}
	return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

export function characterFilterDefs(rows: readonly CharacterRow[]): FilterDef[] {
	return [
		{
			id: 'kind',
			param: 'kind',
			kind: 'facet',
			label: 'Kind',
			options: [
				{ value: 'sandbox', label: 'Sandbox' },
				{ value: 'realm', label: 'Realm' }
			]
		},
		{ id: 'race', param: 'race', kind: 'select', label: 'Race', options: choices(rows, (r) => r.raceId, (r) => r.race) },
		{ id: 'class', param: 'class', kind: 'select', label: 'Class', options: choices(rows, (r) => r.classId, (r) => r.class) },
		{ id: 'level_min', param: 'lmin', kind: 'number', label: 'Level at least', min: 1, max: 999 },
		{ id: 'level_max', param: 'lmax', kind: 'number', label: 'Level at most', min: 1, max: 999 }
	];
}

const bound = (v: FilterValues[string]) => (typeof v === 'number' ? v : undefined);

export function filterCharacters(rows: readonly CharacterRow[], values: FilterValues, search: string): CharacterRow[] {
	const kind = values.kind;
	const race = values.race;
	const cls = values.class;
	const lo = bound(values.level_min);
	const hi = bound(values.level_max);
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);
	return rows.filter((r) => {
		if (typeof kind === 'string' && kind !== '' && r.kind !== kind) return false;
		if (typeof race === 'string' && race !== '' && String(r.raceId) !== race) return false;
		if (typeof cls === 'string' && cls !== '' && String(r.classId) !== cls) return false;
		if (lo !== undefined && r.level < lo) return false;
		if (hi !== undefined && r.level > hi) return false;
		if (!words.length) return true;
		const text = `${r.name} ${r.race} ${r.class} ${r.level} ${r.realm?.gang ?? ''}`.toLowerCase();
		return words.every((w) => text.includes(w));
	});
}

export function kindCounts(rows: readonly CharacterRow[]): Record<string, number> {
	return { sandbox: rows.filter((r) => r.kind === 'sandbox').length, realm: rows.filter((r) => r.kind === 'realm').length };
}

export function characterColumns(): ColDef<CharacterRow>[] {
	return [
		{
			colId: 'name',
			headerName: 'Name',
			field: 'name',
			flex: 1,
			minWidth: 140,
			cellClass: (p) => (p.data?.active ? 'font-semibold' : undefined)
		},
		{ colId: 'kind', headerName: 'Kind', valueGetter: (p) => (p.data?.kind === 'realm' ? 'Realm' : 'Sandbox'), width: 90 },
		{ colId: 'race', headerName: 'Race', field: 'race', width: 90 },
		{ colId: 'class', headerName: 'Class', field: 'class', width: 95 },
		{ colId: 'level', headerName: 'Level', field: 'level', type: 'rightAligned', filter: 'agNumberColumnFilter', width: 75 },
		{
			colId: 'exp',
			headerName: 'Exp',
			valueGetter: (p) => p.data?.realm?.exp,
			type: 'rightAligned',
			filter: 'agNumberColumnFilter',
			width: 135,
			valueFormatter: (p) => (typeof p.value === 'number' ? p.value.toLocaleString('en-US') : '')
		},
		{ colId: 'gang', headerName: 'Gang', valueGetter: (p) => p.data?.realm?.gang ?? '', width: 100 },
		{
			colId: 'laston',
			headerName: 'Last on',
			valueGetter: (p) => p.data?.realm?.last_on,
			valueFormatter: (p) => (p.data?.realm ? lastOnText(p.data.realm) : ''),
			width: 140
		},
		{ colId: 'lives', headerName: 'Lives', valueGetter: (p) => p.data?.realm?.lives, type: 'rightAligned', filter: false, width: 70 },
		{
			colId: 'differs',
			headerName: 'Differs',
			valueGetter: (p) => p.data?.realm?.differs,
			type: 'rightAligned',
			filter: 'agNumberColumnFilter',
			width: 80,
			tooltipValueGetter: () => "Stored values touchstone's calculation disagrees with"
		}
	];
}

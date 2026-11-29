// What a list shows, as its address says it: the quick search, the sort and the selected row are query
// parameters, so a reload, a bookmark and the browser's Back and Forward bring the same list back. The
// reading and writing of a query string is here, free of the router, so every page spells a parameter the
// same way; `urlstate.svelte.ts` does the navigating.

export type QueryValue = string | number | boolean | null | undefined;
export type QueryChange = Record<string, QueryValue>;

/** The parameters every list shares. Other cards add their own names beside these. */
export const PARAM = { search: 'q', sort: 'sort', selected: 'sel' } as const;

/**
 * The query string after `change`, as `''` or `'?...'`. `null`, `undefined`, `''` and `false` remove a
 * key, so a filter at its default leaves no trace in the address.
 */
export function applyQuery(search: string | URLSearchParams, change: QueryChange): string {
	const p = new URLSearchParams(search);
	for (const [key, value] of Object.entries(change)) {
		if (value === null || value === undefined || value === '' || value === false) p.delete(key);
		else p.set(key, value === true ? '1' : String(value));
	}
	// a comma needs no escape in a query string, and the lists and sorts read better with it: `sort=-dmg,name`
	const text = p.toString().replaceAll('%2C', ',');
	return text ? `?${text}` : '';
}

/** An address as `applyQuery` spells it, so two spellings of the same query compare equal. */
export function addressKey(path: string, search: string): string {
	return path + applyQuery(search, {});
}

/** `''` when absent. */
export function readText(p: URLSearchParams, key: string): string {
	return p.get(key) ?? '';
}

/** A whole number of 1 to 9 digits, short enough to stay exact; anything else reads as absent. */
export function readInt(p: URLSearchParams, key: string): number | undefined {
	const text = p.get(key);
	return text !== null && /^\d{1,9}$/.test(text) ? Number(text) : undefined;
}

/** On when the value is `1`, which is what `applyQuery` writes for `true`. */
export function readFlag(p: URLSearchParams, key: string): boolean {
	return p.get(key) === '1';
}

/** A comma separated list, without its empty parts. */
export function readList(p: URLSearchParams, key: string): string[] {
	return readText(p, key)
		.split(',')
		.map((s) => s.trim())
		.filter((s) => s !== '');
}

/** The inverse of `readList`; `null` (no parameter) for an empty list. */
export function formatList(values: readonly (string | number)[]): string | null {
	return values.length ? values.join(',') : null;
}

export interface SortSpec {
	col: string;
	dir: 'asc' | 'desc';
}

/** The most columns an address sorts by: a Ctrl-click sort of two or three survives, a longer one is noise. */
const MAX_SORTS = 3;
// a column id as the lists write them; anything else in an address is not one and is not passed to the grid
const COLUMN_ID = /^[a-z0-9_]+$/i;

/** `-dmg,name` is damage descending, then name ascending. A repeated column keeps its first use. */
export function parseSorts(text: string): SortSpec[] {
	const out: SortSpec[] = [];
	for (const part of text.split(',')) {
		const desc = part.startsWith('-');
		const col = desc ? part.slice(1) : part;
		if (!COLUMN_ID.test(col) || out.some((s) => s.col === col)) continue;
		out.push({ col, dir: desc ? 'desc' : 'asc' });
		if (out.length === MAX_SORTS) break;
	}
	return out;
}

/**
 * The inverse of `parseSorts`. `null` (no parameter) for no sort and for the list's own default sort alone,
 * so the default never shows in the address.
 */
export function formatSorts(sorts: readonly SortSpec[], fallback?: SortSpec): string | null {
	// through the reader's own rules, so what is written is what will be read back
	const kept = parseSorts(sorts.map((s) => (s.dir === 'desc' ? `-${s.col}` : s.col)).join(','));
	if (kept.length === 0) return null;
	if (fallback && kept.length === 1 && kept[0].col === fallback.col && kept[0].dir === fallback.dir) return null;
	return kept.map((s) => (s.dir === 'desc' ? `-${s.col}` : s.col)).join(',');
}

/** AG Grid's column state as sort specs: the sorted columns in sort order, one without an index last. */
export function sortsOf(
	state: readonly { colId: string; sort?: 'asc' | 'desc' | null; sortIndex?: number | null }[]
): SortSpec[] {
	const sorted: { col: string; dir: 'asc' | 'desc'; at: number }[] = [];
	for (const c of state) {
		if (c.sort === 'asc' || c.sort === 'desc') sorted.push({ col: c.colId, dir: c.sort, at: c.sortIndex ?? Infinity });
	}
	// a stable sort: columns without an index keep the grid's column order
	sorted.sort((a, b) => (a.at === b.at ? 0 : a.at < b.at ? -1 : 1));
	return sorted.map(({ col, dir }) => ({ col, dir }));
}

// Search over every record the lists hold, the rooms the server finds, and the app's pages. Pure: the store
// (search.svelte.ts) fetches, this file ranks.
import type { ClassRec, Item, Monster, Race, Shop, Spell } from './api';
import { itemSlug } from './detail';
import { explorerFor, listRows, type AnyExplorer } from './explorers';
import { recordPath, roomPath } from './recordurl';
import { parseRoomKey } from './rooms';

export const SEARCH_KINDS = ['page', 'weapons', 'armour', 'items', 'spells', 'monsters', 'shops', 'classes', 'races', 'rooms'] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export const KIND_LABEL: Record<SearchKind, string> = {
	page: 'Go to',
	weapons: 'Weapons',
	armour: 'Armour',
	items: 'Items',
	spells: 'Spells',
	monsters: 'Monsters',
	shops: 'Shops',
	classes: 'Classes',
	races: 'Races',
	rooms: 'Rooms'
};

export interface SearchEntry {
	kind: SearchKind;
	id: string;
	number?: number;
	name: string;
	/** `fold(name)`, kept so a keystroke does not fold every name again. */
	folded: string;
	href: string;
}

export interface SearchGroup {
	kind: SearchKind;
	label: string;
	entries: SearchEntry[];
	/** Matches left out of `entries`. */
	more: number;
}

export interface SearchTables {
	items: Item[];
	monsters: Monster[];
	spells: Spell[];
	shops: Shop[];
	classes: ClassRec[];
	races: Race[];
}

/** Rooms are asked from the server, so a one- or two-letter query would match too much to be worth the request. */
export const ROOM_QUERY_MIN = 3;
export const ROOM_LIMIT = 8;

export function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const entry = (kind: SearchKind, id: string, name: string, href: string, number?: number): SearchEntry => ({
	kind,
	id,
	...(number === undefined ? {} : { number }),
	name,
	folded: fold(name),
	href
});

export function buildIndex(
	tables: SearchTables,
	nmr: number,
	pages: readonly { id: string; label: string; href: string }[]
): SearchEntry[] {
	const out: SearchEntry[] = pages.map((p) => entry('page', p.id, p.label, p.href));
	const add = (slug: Exclude<SearchKind, 'page' | 'rooms'>, table: unknown[], keep?: (r: never) => boolean) => {
		const ex = explorerFor(slug) as AnyExplorer;
		for (const rec of listRows(ex, table as never[], { nmr })) {
			if (keep && !keep(rec as never)) continue;
			const number = Number(ex.rowId(rec as never));
			out.push(entry(slug, String(number), ex.title(rec as never), recordPath(slug, number), number));
		}
	};
	// an item two tabs accept is indexed once, under the tab every other link to it opens
	for (const slug of ['weapons', 'armour', 'items'] as const) add(slug, tables.items, (it: Item) => itemSlug(it) === slug);
	add('spells', tables.spells);
	add('monsters', tables.monsters);
	add('shops', tables.shops);
	add('classes', tables.classes);
	add('races', tables.races);
	return out;
}

function rank(e: SearchEntry, q: string, digits: boolean): number {
	if (digits && e.number !== undefined && String(e.number) === q) return 0;
	const f = e.folded;
	if (f === q) return 1;
	if (f.startsWith(q)) return 2;
	let at = f.indexOf(q);
	if (at < 0) return -1;
	while (at >= 0) {
		if (at > 0 && /[ \-'(]/.test(f[at - 1])) return 3;
		at = f.indexOf(q, at + 1);
	}
	return 4;
}

export function searchIndex(index: readonly SearchEntry[], query: string, perKind = 6): SearchGroup[] {
	const q = fold(query);
	const group = (kind: SearchKind, entries: SearchEntry[]): SearchGroup => ({
		kind,
		label: KIND_LABEL[kind],
		entries: entries.slice(0, perKind),
		more: Math.max(0, entries.length - perKind)
	});
	if (q === '') {
		// with nothing typed the palette is the app's menu, so every page is listed, not the first few
		const pages = index.filter((e) => e.kind === 'page');
		return pages.length ? [{ kind: 'page', label: KIND_LABEL.page, entries: pages, more: 0 }] : [];
	}
	const digits = /^\d+$/.test(q);
	const byKind = new Map<SearchKind, { e: SearchEntry; r: number }[]>();
	for (const e of index) {
		const r = rank(e, q, digits);
		if (r < 0) continue;
		const list = byKind.get(e.kind);
		if (list) list.push({ e, r });
		else byKind.set(e.kind, [{ e, r }]);
	}
	const out: SearchGroup[] = [];
	for (const kind of SEARCH_KINDS) {
		const list = byKind.get(kind);
		if (!list) continue;
		list.sort(
			(a, b) =>
				a.r - b.r ||
				a.e.name.length - b.e.name.length ||
				(a.e.name < b.e.name ? -1 : a.e.name > b.e.name ? 1 : 0) ||
				(a.e.number ?? 0) - (b.e.number ?? 0)
		);
		out.push(group(kind, list.map((x) => x.e)));
	}
	return out;
}

export function directRoom(query: string): SearchEntry | undefined {
	const at = parseRoomKey(query);
	if (!at) return undefined;
	const id = `${at.map}/${at.room}`;
	return entry('rooms', id, `Room ${id}`, roomPath(at.map, at.room));
}

export function roomEntries(matches: readonly { map: number; room: number; name: string }[]): SearchEntry[] {
	return matches.map((m) => entry('rooms', `${m.map}/${m.room}`, m.name || '(no name)', roomPath(m.map, m.room)));
}

export function withRooms(groups: SearchGroup[], rooms: readonly SearchEntry[]): SearchGroup[] {
	if (rooms.length === 0) return groups;
	return [...groups, { kind: 'rooms', label: KIND_LABEL.rooms, entries: [...rooms], more: 0 }];
}

// The address of every list and record. Links are built here and nowhere else, so an address that
// changes shape changes in one place.
import { parseRoomKey } from './rooms';
import type { SectionSlug } from './sections';

/** The sections whose records have a page of their own at `/<section>/<number>`. */
export const RECORD_SECTIONS = ['weapons', 'armour', 'items', 'spells', 'monsters', 'shops', 'classes', 'races'] as const;
export type RecordSection = (typeof RECORD_SECTIONS)[number];

export function hasRecordPage(slug: string): slug is RecordSection {
	return (RECORD_SECTIONS as readonly string[]).includes(slug);
}

export function roomPath(map: number, room: number): string {
	return `/rooms/${map}/${room}`;
}

/** A list, with `sel` the row it opens on. */
export function listPath(slug: SectionSlug, sel?: string | number): string {
	return sel === undefined ? `/${slug}` : `/${slug}?sel=${encodeURIComponent(sel)}`;
}

/**
 * Where a record is shown. A room's id is its "map/room" key; a key that stands for several rooms has no
 * address, and neither has anything on the Character and Compare pages, so those lead to the page itself.
 * A chest or a boss is a row of its list.
 */
export function recordPath(slug: SectionSlug, id: string | number): string {
	if (hasRecordPage(slug)) return `/${slug}/${id}`;
	if (slug === 'rooms') {
		const at = parseRoomKey(String(id));
		return at ? roomPath(at.map, at.room) : '/rooms';
	}
	if (slug === 'chests' || slug === 'bosses') return listPath(slug, id);
	return `/${slug}`;
}

/** A record number as an address writes it: digits only, above 0, short enough to stay an exact integer. */
export function parseRecordId(text: string | undefined): number | undefined {
	if (text === undefined || !/^\d{1,9}$/.test(text)) return undefined;
	const n = Number(text);
	return n > 0 ? n : undefined;
}

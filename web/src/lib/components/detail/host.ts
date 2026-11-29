// What the hosts of a detail view (the list panel, the record page) hand it: the actions they add to
// its row and where its links lead. Pure, so the choices are tested without a component.
import { writeClipboard, type ClipRow } from '$lib/clipboard';
import { menuKind, type MenuList } from '$lib/contextmenu';
import type { PaneLine, RefTarget } from '$lib/detail';
import { isRoomList } from '$lib/rooms';
import type { SectionSlug } from '$lib/sections';
import { recordHref } from './links';
import type { DetailAction } from './view';

/** "Open page" leads to the record's page, except on that page itself. */
export function openHrefFor(pathname: string, slug: SectionSlug, id: number | string): string | undefined {
	const href = recordHref(slug, id);
	return href === pathname ? undefined : href;
}

/** The right-click copy item of the list's menu: MME's items and spell menus say "Details", the others "Detail". */
export function copyActionId(list: MenuList): 'copyDetail' | 'copyDetails' {
	return menuKind(list) === 'aux' ? 'copyDetail' : 'copyDetails';
}

export function compareAction(on: boolean, run: () => unknown): DetailAction {
	return {
		id: 'compare',
		label: on ? 'Remove from compare' : 'Add to compare',
		pressed: on,
		// the row shows a returned string as a status; the compare toggle has none to show
		run: () => {
			void run();
		}
	};
}

export function copyAction(run: () => Promise<string | void> | string | void): DetailAction {
	return { id: 'copy', label: 'Copy details', run };
}

/**
 * A link to a list of rooms has no address: the Rooms tab opens it from its list state. MME builds that
 * list's caption from the reference row's text and percent, which `from` carries.
 */
export function roomListOf(
	t: RefTarget,
	from?: { label: string; chance: string }
): { key: string; rowText: string; percent: string } | undefined {
	if (t.table !== 'rooms' || !t.key || !isRoomList(t.key)) return undefined;
	return { key: t.key, rowText: from?.label ?? '', percent: from?.chance ?? '' };
}

/** Copies a pane's MME text; resolves to the status the action row shows. */
export async function copyPaneText(text: string, write: (t: string) => Promise<boolean> = writeClipboard): Promise<string> {
	if (!text) return 'Nothing to copy';
	return (await write(text)) ? 'Copied to the clipboard' : 'Copy blocked by the browser';
}

/**
 * The monster pane's lines as the copy reads them. A blank line has no cell, but MME's list still has
 * the column and CopyMonsterToClipboard reads `SubItems(1)` there as empty text; sent without one, the
 * copy stops at the first blank line with VB error 35600.
 */
export function clipLines(lines: PaneLine[]): ClipRow[] {
	return lines.map((l) => ({ text: l.label, subs: l.cells.length ? l.cells.map((c) => c.text) : [''] }));
}

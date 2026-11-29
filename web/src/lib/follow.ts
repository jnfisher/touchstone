// From a reference (a row of a pane, a drop, a worn item) to the address of the record it names. An item's
// address depends on which list holds it, which only the items table says, so that table is read once here
// instead of in every component that shows a link.
import { api } from './api';
import { linkFor, type RefTarget } from './detail';
import { recordPath } from './recordurl';

type ItemKind = { number: number; item_type: number; worn: number };

export function createTargetPaths(loadItems: () => Promise<readonly ItemKind[]>) {
	let items: Promise<ReadonlyMap<number, ItemKind>> | undefined;

	function itemMap(): Promise<ReadonlyMap<number, ItemKind>> {
		if (!items) {
			const mine = loadItems().then((rows) => new Map(rows.map((i) => [i.number, i])));
			items = mine;
			// a failed read is not kept, or every later item link would fail with it
			mine.catch(() => {
				if (items === mine) items = undefined;
			});
		}
		return items;
	}

	return {
		/** The record's address; undefined for an item that is not in the data and a room without a key. */
		async pathFor(t: RefTarget): Promise<string | undefined> {
			const to = t.table === 'items' ? linkFor(t, await itemMap()) : linkFor(t);
			return to ? recordPath(to.slug, to.id) : undefined;
		}
	};
}

export const pathForTarget = createTargetPaths(() => api.table('items')).pathFor;

// The item kind: weapons, armour and the Items tab share one pane kind.
import { api } from '$lib/api';
import { getCharacterStore } from '$lib/character.svelte';
import { dialogs } from '$lib/dialogs.svelte';
import { ITEM_SOURCE_TITLES, itemActionList, itemTiles } from '$lib/itemdetail';
import { createMenuActions } from '$lib/menuactions.svelte';
import { chestRows } from '$lib/spelltools';
import type { DetailAction, KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.item ? itemTiles(pane.item) : []),
	sourceTitles: ITEM_SOURCE_TITLES,
	sourcesHeading: 'Where to get it',
	actions(pane) {
		const it = pane.item;
		if (!it) return [];
		const n = pane.number;
		const worn = getCharacterStore().doc.equipped.includes(n);
		return itemActionList(it, worn).map((a): DetailAction => {
			switch (a.id) {
				case 'equip':
					return { ...a, run: () => createMenuActions().run('equip', { list: it.weapon ? 'weapons' : 'armour', number: n }) };
				case 'backstab':
					return { ...a, run: () => createMenuActions().run('setBackstabWeapon', { list: 'weapons', number: n }) };
				case 'chest':
					// The Items tab's chest button (cmdSundryChests): the contents open as a dialog.
					return {
						...a,
						run: async () => {
							const out = await api.itemChest(n);
							if (out.message) return out.message;
							if (out.rows.length === 0) return 'Nothing.';
							dialogs.showResults({
								title: `Chest contents: ${pane.header.name} (${n})`,
								columns: ['Chance', 'Item'],
								rows: chestRows(out)
							});
						}
					};
			}
		});
	}
};

export default logic;

// The class kind: tiles from the typed class, and the two buttons of MME's Build view.
import { api } from '$lib/api';
import { spellbookNote } from '$lib/builder';
import { classActionList, classTiles } from '$lib/classracedetail';
import { spellBook } from '$lib/spellbook.svelte';
import { bookSeed } from '$lib/spelltools';
import { useForCharacter } from '../classrace/use';
import type { DetailAction, KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.class ? classTiles(pane.class) : []),
	actions(pane, ctx) {
		if (!pane.class) return [];
		return classActionList(true).map((a): DetailAction => {
			if (a.id === 'use') return { ...a, run: () => useForCharacter(ctx.number, 0) };
			return {
				...a,
				run: async () => {
					const sb = await api.builderSpellbook(ctx.number);
					const seed = bookSeed(sb);
					if (seed) spellBook.show(seed);
					return spellbookNote(sb, pane.header.name);
				}
			};
		});
	}
};

export default logic;

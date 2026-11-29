// The spell kind.
import { getCharacterStore } from '$lib/character.svelte';
import { createMenuActions } from '$lib/menuactions.svelte';
import { spellActionList, spellTiles } from '$lib/spelldetail';
import type { KindLogic } from '../view';

const MENU_ID = {
	learn: 'learn',
	combat: 'setCombatSpell',
	bless: 'setBless',
	casts: 'whatCasts',
	counters: 'findCounters'
} as const;

const logic: KindLogic = {
	tiles: (pane) => (pane.spell ? spellTiles(pane.spell) : []),
	sourcesHeading: 'Where it comes from',
	actions(pane, ctx) {
		if (!pane.spell) return [];
		const learned = getCharacterStore().doc.learned_spells.includes(ctx.number);
		return spellActionList(learned).map((a) => ({
			...a,
			run: () => createMenuActions().run(MENU_ID[a.id], { list: 'spells', number: ctx.number })
		}));
	}
};

export default logic;

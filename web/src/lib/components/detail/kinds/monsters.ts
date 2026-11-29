// The monster kind: its tiles, its source titles and the actions the right-click menu used to hold.
import { goto } from '$app/navigation';
import { vsMob } from '$lib/handoff.svelte';
import { createMenuActions } from '$lib/menuactions.svelte';
import { MONSTER_SOURCE_TITLES, monsterActionList, monsterTiles, vsMobOf, type MonsterActionId } from '$lib/monsterdetail';
import type { DetailAction, KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.monster ? monsterTiles(pane.monster) : []),
	sourcesHeading: 'Where it spawns',
	sourceTitles: MONSTER_SOURCE_TITLES,
	actions(pane, ctx): DetailAction[] {
		const m = pane.monster;
		const runs: Record<MonsterActionId, () => Promise<string | void>> = {
			'hit-calc': () => createMenuActions().run('hitCalc', { list: 'monsters', number: ctx.number }),
			// as the menu's "Set Weapon/Spell Combat Calc. to Mob", with the monster's own numbers
			'vs-weapons': async () => {
				if (!m) return;
				vsMob.setWeapons(vsMobOf(pane.header.name, m));
				await goto('/weapons');
			},
			'vs-spells': async () => {
				if (!m) return;
				vsMob.setSpells(vsMobOf(pane.header.name, m));
				await goto('/spells');
			}
		};
		return monsterActionList(!!m).map((a) => ({ ...a, run: runs[a.id] }));
	}
};

export default logic;

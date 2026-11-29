// The race kind: tiles from the typed race, and "Use for my character".
import { raceActionList, raceTiles } from '$lib/classracedetail';
import { useForCharacter } from '../classrace/use';
import type { KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.race ? raceTiles(pane.race) : []),
	actions(pane, ctx) {
		if (!pane.race) return [];
		return raceActionList().map((a) => ({ ...a, run: () => useForCharacter(0, ctx.number) }));
	}
};

export default logic;

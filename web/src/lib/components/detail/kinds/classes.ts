// The class kind: tiles from the typed class and the "use for character" action of MME's Build view.
import { classActionList, classTiles } from '$lib/classracedetail';
import { useForCharacter } from '../classrace/use';
import type { DetailAction, KindLogic } from '../view';

const logic: KindLogic = {
	tiles: (pane) => (pane.class ? classTiles(pane.class) : []),
	actions(pane, ctx) {
		if (!pane.class) return [];
		return classActionList(false).map((a): DetailAction => ({ ...a, run: () => useForCharacter(ctx.number, 0) }));
	}
};

export default logic;

// Where a detail part links to. Addresses come from $lib/recordurl so the app has one builder of
// them; `recordHref` is its `recordPath` under the name the detail parts and kind cards use.
import type { RefTarget } from '$lib/detail';
import { recordPath, roomPath } from '$lib/recordurl';

export { recordPath as recordHref } from '$lib/recordurl';

const ROOM_KEY = /^(\d+)\/(\d+)$/;

/** A target's address; a room list (a key with `|` or `-`) and an item of unknown tab have none. */
export function targetHref(t: RefTarget | null): string | undefined {
	if (!t) return undefined;
	if (t.table === 'rooms') {
		const m = t.key ? ROOM_KEY.exec(t.key) : null;
		return m ? roomPath(Number(m[1]), Number(m[2])) : undefined;
	}
	return t.section ? recordPath(t.section, t.number) : undefined;
}

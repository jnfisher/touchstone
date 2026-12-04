// The Bosses page's state: the list, fetched once and kept for the session (it changes only when the data is
// reloaded, which the Try again button and a reload of the page pick up).
import { bossesClient, type BossesClient, type BossList } from './bosses';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function createBossesStore(client: BossesClient = bossesClient) {
	let list = $state.raw<BossList>();
	let error = $state<string>();
	let ticket = 0;
	return {
		get list() {
			return list;
		},
		get error() {
			return error;
		},
		/** The first load; `again` fetches anew (the Try again button). */
		async load(again = false) {
			if (list && !again) return;
			const mine = ++ticket;
			try {
				const l = await client.list();
				if (mine !== ticket) return;
				list = l;
				error = undefined;
			} catch (e) {
				if (mine !== ticket) return;
				error = message(e);
			}
		}
	};
}

export type BossesStore = ReturnType<typeof createBossesStore>;

let shared: BossesStore | undefined;
/** One store for the page, so leaving the page and coming back does not fetch the list again. */
export function getBossesStore(): BossesStore {
	return (shared ??= createBossesStore());
}

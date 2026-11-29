import { api, type TableName } from './api';
import { parseNmr } from './explorers';
import { NAV_GROUPS } from './nav';
import { roomsClient } from './rooms';
import {
	ROOM_LIMIT,
	ROOM_QUERY_MIN,
	buildIndex,
	directRoom,
	fold,
	roomEntries,
	searchIndex,
	withRooms,
	type SearchEntry,
	type SearchGroup,
	type SearchTables
} from './search';

export interface SearchDeps {
	tables(fresh: boolean): Promise<SearchTables>;
	nmr(): Promise<number>;
	rooms(q: string, limit: number, signal: AbortSignal): Promise<{ matches: { map: number; room: number; name: string }[] }>;
	pages: readonly { id: string; label: string; href: string }[];
	/** Pause after the last keystroke before rooms are asked for. */
	debounceMs?: number;
}

type Status = 'idle' | 'loading' | 'ready' | 'error';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// The tables go through `api` (cached for the page, ETag-revalidated on a refresh), rooms through `roomsClient`;
// the 26,694-row rooms table is never downloaded for the search.
const defaultDeps = (): SearchDeps => ({
	async tables(fresh) {
		const t = <N extends TableName>(n: N) => (fresh ? api.revalidate(n) : api.table(n));
		const [items, monsters, spells, shops, classes, races] = await Promise.all([
			t('items'),
			t('monsters'),
			t('spells'),
			t('shops'),
			t('classes'),
			t('races')
		]);
		return { items, monsters, spells, shops, classes, races } as SearchTables;
	},
	nmr: async () => parseNmr((await api.info()).version.nmr_version),
	rooms: (q, limit, signal) => roomsClient.findText(q, limit, signal),
	pages: NAV_GROUPS.flatMap((g) => g.items)
});

export function createSearchStore(deps: SearchDeps = defaultDeps()) {
	const debounceMs = deps.debounceMs ?? 250;
	let open = $state(false);
	let query = $state('');
	let status = $state<Status>('idle');
	let error = $state<string>();
	let index = $state.raw<SearchEntry[]>([]);
	let rooms = $state.raw<SearchEntry[]>([]);
	let roomsBusy = $state(false);
	let building: Promise<void> | undefined;
	let fresh = false;
	// counts refreshes: a build that was running when the index was dropped read the tables of the old database,
	// so its answer must not come back as the index
	let gen = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let ctl: AbortController | undefined;
	// counts requests so an answer for an older query is dropped even if its abort lost the race
	let seq = 0;

	function cancelRooms() {
		if (timer !== undefined) clearTimeout(timer);
		timer = undefined;
		ctl?.abort();
		ctl = undefined;
		seq++;
		roomsBusy = false;
	}

	async function build() {
		const mine = gen;
		status = 'loading';
		error = undefined;
		try {
			const [tables, nmr] = await Promise.all([deps.tables(fresh), deps.nmr()]);
			if (mine !== gen) return;
			index = buildIndex(tables, nmr, deps.pages);
			fresh = false;
			status = 'ready';
		} catch (e) {
			if (mine !== gen) return;
			error = message(e);
			status = 'error';
		} finally {
			if (mine === gen) building = undefined;
		}
	}

	const groups = $derived.by((): SearchGroup[] => {
		const direct = directRoom(query);
		return withRooms(searchIndex(index, query), direct ? [direct] : rooms);
	});

	return {
		get open() {
			return open;
		},
		get query() {
			return query;
		},
		get status() {
			return status;
		},
		get error() {
			return error;
		},
		get groups() {
			return groups;
		},
		get roomsBusy() {
			return roomsBusy;
		},
		async show() {
			open = true;
			if (status === 'ready') return;
			if (!building) building = build();
			await building;
		},
		hide() {
			open = false;
			query = '';
			rooms = [];
			cancelRooms();
		},
		refresh() {
			index = [];
			status = 'idle';
			error = undefined;
			fresh = true;
			gen++;
			building = undefined;
		},
		setQuery(text: string) {
			query = text;
			cancelRooms();
			rooms = [];
			const q = text.trim();
			if (directRoom(q) || fold(q).length < ROOM_QUERY_MIN) return;
			const mine = seq;
			roomsBusy = true;
			timer = setTimeout(async () => {
				timer = undefined;
				const c = new AbortController();
				ctl = c;
				try {
					const res = await deps.rooms(q, ROOM_LIMIT, c.signal);
					if (mine === seq) rooms = roomEntries(res.matches);
				} catch {
					// a failed or aborted room search leaves the record results as they are
				} finally {
					if (mine === seq) {
						roomsBusy = false;
						ctl = undefined;
					}
				}
			}, debounceMs);
		}
	};
}

let shared: ReturnType<typeof createSearchStore> | undefined;
export function getSearchStore() {
	return (shared ??= createSearchStore());
}

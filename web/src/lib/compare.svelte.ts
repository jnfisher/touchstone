// The Compare tab's pins as the page holds them: kept in this browser (not in a character file, so a
// read-only realm character can pin too) and written back after every change.
import {
	emptyLists,
	pinToggle,
	readPins,
	toFront,
	withEquipped,
	withoutAt,
	writePins,
	COMPARE_KINDS,
	type CompareKind,
	type CompareLists
} from './compare';

export function createCompareStore(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
	/** The sub-tab the Compare tab shows (MME's cmdCompareNav 0..3). */
	let active = $state<CompareKind>('weapons');
	let lists = $state<CompareLists>(readPins(storage));

	function put(next: CompareLists) {
		lists = next;
		writePins(storage, $state.snapshot(next));
	}

	return {
		get active() {
			return active;
		},
		setActive(k: CompareKind) {
			active = k;
		},
		get lists(): CompareLists {
			return lists;
		},
		get total() {
			return COMPARE_KINDS.reduce((sum, k) => sum + lists[k].length, 0);
		},
		count(k: CompareKind) {
			return lists[k].length;
		},
		has(k: CompareKind, n: number) {
			return lists[k].includes(n);
		},
		/** Pinned means unpinned, otherwise pinned at the end; a full kind refuses. */
		toggle(k: CompareKind, n: number) {
			const r = pinToggle(lists[k], n);
			if (r.result !== 'full') put({ ...lists, [k]: r.list });
			return r.result;
		},
		/** The selected entry leaves the list. */
		removeAt(k: CompareKind, index: number) {
			put({ ...lists, [k]: withoutAt(lists[k], index) });
		},
		remove(k: CompareKind, n: number) {
			put({ ...lists, [k]: lists[k].filter((x) => x !== n) });
		},
		clear(k: CompareKind) {
			put({ ...lists, [k]: [] });
		},
		clearAll() {
			put(emptyLists());
		},
		makeFirst(k: CompareKind, n: number) {
			put({ ...lists, [k]: toFront(lists[k], n) });
		},
		/** "Pin what is worn": adds the equipped weapons and armour, never removes. */
		pinEquipped(equipped: readonly number[], items: ReadonlyMap<number, { item_type: number }>) {
			put(withEquipped($state.snapshot(lists), equipped, items));
		}
	};
}

export type CompareStore = ReturnType<typeof createCompareStore>;

let shared: CompareStore | undefined;

export function getCompareStore(): CompareStore {
	return (shared ??= createCompareStore(browserStorage()));
}

function browserStorage(): Storage | undefined {
	try {
		return typeof localStorage === 'undefined' ? undefined : localStorage;
	} catch {
		return undefined;
	}
}

// The Compare tab's pins (MME's four saved lists, kept per browser instead of in a character file).
// A pin is a record number; a kind's pins are in the order they were added, and their rows are the
// explorer's rows for those records (`POST /api/evaluate/{tab}` with `options.numbers`). Everything
// here is list bookkeeping; no game rule is computed.

export const COMPARE_KINDS = ['weapons', 'armour', 'spells', 'monsters'] as const;
export type CompareKind = (typeof COMPARE_KINDS)[number];
export type CompareLists = Record<CompareKind, number[]>;

export const COMPARE_LABEL: Record<CompareKind, string> = {
	weapons: 'Weapons',
	armour: 'Armour',
	spells: 'Spells',
	monsters: 'Monsters'
};

export function emptyLists(): CompareLists {
	return { weapons: [], armour: [], spells: [], monsters: [] };
}

export const PINS_KEY = 'touchstone.pins';
/** Per kind: more columns than this do not fit the side-by-side table. */
export const MAX_PINS = 12;

/** What storage holds, repaired: a kind's positive whole numbers, no repeats, the first `MAX_PINS`. */
export function sanitizePins(v: unknown): CompareLists {
	const out = emptyLists();
	if (typeof v !== 'object' || v === null) return out;
	for (const k of COMPARE_KINDS) {
		const raw = (v as Record<string, unknown>)[k];
		if (!Array.isArray(raw)) continue;
		const seen = new Set<number>();
		for (const n of raw) {
			if (typeof n === 'number' && Number.isInteger(n) && n > 0 && !seen.has(n)) seen.add(n);
		}
		out[k] = [...seen].slice(0, MAX_PINS);
	}
	return out;
}

/** Blocked or broken storage reads as no pins, so the page still works and pins last for the page. */
export function readPins(storage: Pick<Storage, 'getItem'> | undefined): CompareLists {
	try {
		const text = storage?.getItem(PINS_KEY);
		return sanitizePins(text ? JSON.parse(text) : undefined);
	} catch {
		return emptyLists();
	}
}

export function writePins(storage: Pick<Storage, 'setItem'> | undefined, lists: CompareLists): void {
	try {
		storage?.setItem(PINS_KEY, JSON.stringify(lists));
	} catch {
		// pins last for the page only
	}
}

export type PinResult = 'pinned' | 'unpinned' | 'full';

/** A pin on the list comes off; otherwise it goes on the end unless the kind is full. */
export function pinToggle(list: readonly number[], n: number): { list: number[]; result: PinResult } {
	if (!(n > 0)) return { list: [...list], result: 'unpinned' };
	if (list.includes(n)) return { list: list.filter((x) => x !== n), result: 'unpinned' };
	if (list.length >= MAX_PINS) return { list: [...list], result: 'full' };
	return { list: [...list, n], result: 'pinned' };
}

/** `n` first and the rest in order; unchanged when `n` is not on the list. */
export function toFront(list: readonly number[], n: number): number[] {
	if (!list.includes(n)) return [...list];
	return [n, ...list.filter((x) => x !== n)];
}

/** The list `CompareAddItem` put an item on: weapons are item type 1, armour 0, the rest have none. */
export function pinKindOfItem(it: { item_type: number }): 'weapons' | 'armour' | undefined {
	return it.item_type === 1 ? 'weapons' : it.item_type === 0 ? 'armour' : undefined;
}

/** Pins what is worn, in slot order. It only adds: a second press leaves the same pins. */
export function withEquipped(
	lists: CompareLists,
	equipped: readonly number[],
	items: ReadonlyMap<number, { item_type: number }>
): CompareLists {
	const out: CompareLists = { ...lists };
	for (const n of equipped) {
		if (!(n > 0)) continue;
		const it = items.get(n);
		const kind = it && pinKindOfItem(it);
		if (!kind || out[kind].includes(n) || out[kind].length >= MAX_PINS) continue;
		out[kind] = [...out[kind], n];
	}
	return out;
}

export function fullMessage(kind: CompareKind): string {
	return `Compare holds ${MAX_PINS} ${COMPARE_LABEL[kind].toLowerCase()} at most. Unpin one first.`;
}

/** What a pin toggle says. A pin shows itself on Compare; taking one off was easy to miss, so it is said. */
export function pinMessage(kind: CompareKind, result: PinResult): string | undefined {
	if (result === 'full') return fullMessage(kind);
	if (result === 'unpinned') return 'Unpinned from Compare: it was pinned already.';
	return undefined;
}

/** The worn items "Pin what is worn" could not pin because their kind was full, in slot order. */
export function leftOutOfCompare(
	lists: CompareLists,
	equipped: readonly number[],
	items: ReadonlyMap<number, { item_type: number }>
): { kind: CompareKind; number: number }[] {
	const out: { kind: CompareKind; number: number }[] = [];
	for (const n of equipped) {
		const it = n > 0 ? items.get(n) : undefined;
		const kind = it && pinKindOfItem(it);
		if (kind && !lists[kind].includes(n) && !out.some((o) => o.number === n)) out.push({ kind, number: n });
	}
	return out;
}

/** The line under "Pin what is worn" when a kind was full; nothing when everything worn is pinned. */
export function leftOutMessage(left: readonly { kind: CompareKind; number: number }[], name: (n: number) => string): string | undefined {
	if (!left.length) return undefined;
	const kinds = [...new Set(left.map((l) => COMPARE_LABEL[l.kind].toLowerCase()))].join(' and ');
	return `Compare holds ${MAX_PINS} ${kinds} at most, so these were left out: ${left.map((l) => name(l.number)).join(', ')}.`;
}

import { describe, expect, it } from 'vitest';
import {
	COMPARE_KINDS,
	emptyLists,
	fullMessage,
	MAX_PINS,
	PINS_KEY,
	pinKindOfItem,
	pinToggle,
	readPins,
	sanitizePins,
	toFront,
	withEquipped,
	leftOutOfCompare,
	leftOutMessage,
	pinMessage,
	writePins
} from './compare';

function fakeStorage() {
	const m = new Map<string, string>();
	return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('pins', () => {
	it('repairs what storage holds', () => {
		expect(sanitizePins('nope')).toEqual(emptyLists());
		expect(sanitizePins({ weapons: [3, 3, -1, 2.5, '4', 7] })).toEqual({ ...emptyLists(), weapons: [3, 7] });
		const many = Array.from({ length: 13 }, (_, i) => i + 1);
		expect(sanitizePins({ armour: many }).armour).toHaveLength(MAX_PINS);
	});

	it('reads and writes the pins', () => {
		const s = fakeStorage();
		const lists = { ...emptyLists(), spells: [5, 6], monsters: [1] };
		writePins(s, lists);
		expect(s.getItem(PINS_KEY)).not.toBeNull();
		expect(readPins(s)).toEqual(lists);
		const broken = {
			getItem: () => {
				throw new Error('blocked');
			},
			setItem: () => {
				throw new Error('blocked');
			}
		};
		expect(readPins(broken)).toEqual(emptyLists());
		expect(() => writePins(broken, lists)).not.toThrow();
		expect(readPins(undefined)).toEqual(emptyLists());
		expect(COMPARE_KINDS).toHaveLength(4);
	});

	it('pins up to twelve a kind', () => {
		expect(pinToggle([1], 2)).toEqual({ list: [1, 2], result: 'pinned' });
		expect(pinToggle([1, 2], 1)).toEqual({ list: [2], result: 'unpinned' });
		expect(pinToggle([1], 0)).toEqual({ list: [1], result: 'unpinned' });
		const full = Array.from({ length: MAX_PINS }, (_, i) => i + 1);
		expect(pinToggle(full, 99)).toEqual({ list: full, result: 'full' });
		expect(pinToggle(full, 3).result).toBe('unpinned');
		expect(fullMessage('weapons')).toBe('Compare holds 12 weapons at most. Unpin one first.');
	});

	it('moves a pin to the front', () => {
		expect(toFront([1, 2, 3], 3)).toEqual([3, 1, 2]);
		expect(toFront([1, 2, 3], 9)).toEqual([1, 2, 3]);
	});

	it('tells a weapon from armour by item type', () => {
		expect(pinKindOfItem({ item_type: 1 })).toBe('weapons');
		expect(pinKindOfItem({ item_type: 0 })).toBe('armour');
		expect(pinKindOfItem({ item_type: 8 })).toBeUndefined();
	});

	it('pins what is worn and unpins nothing', () => {
		// cmdEquipButtons case 3 calls CompareAddItem for each equipped slot with an item
		const items = new Map([
			[10, { item_type: 0 }],
			[11, { item_type: 0 }],
			[20, { item_type: 1 }],
			[30, { item_type: 8 }]
		]);
		const start = { ...emptyLists(), armour: [11] };
		const gear = [10, 0, 20, 30, 999, 11];
		const once = withEquipped(start, gear, items);
		expect(once).toEqual({ ...emptyLists(), weapons: [20], armour: [11, 10] });
		expect(withEquipped(once, gear, items)).toEqual(once);
		expect(start.armour).toEqual([11]);
		// a full kind takes no more, and the other kind still does
		const full = Array.from({ length: MAX_PINS }, (_, i) => i + 100);
		expect(withEquipped({ ...emptyLists(), armour: full }, gear, items)).toEqual({
			...emptyLists(),
			weapons: [20],
			armour: full
		});
		const after = withEquipped({ ...emptyLists(), armour: full }, gear, items);
		expect(leftOutOfCompare(after, gear, items)).toEqual([
			{ kind: 'armour', number: 10 },
			{ kind: 'armour', number: 11 }
		]);
		expect(leftOutOfCompare(once, gear, items)).toEqual([]);
		const names = new Map([[10, 'padded gloves'], [11, 'silvery skullcap']]);
		expect(leftOutMessage(leftOutOfCompare(after, gear, items), (n) => names.get(n) ?? '')).toBe(
			`Compare holds ${MAX_PINS} armour at most, so these were left out: padded gloves, silvery skullcap.`
		);
		expect(leftOutMessage([], String)).toBeUndefined();
	});

	it('says when a toggle took a pin off or found the kind full', () => {
		expect(pinMessage('monsters', 'pinned')).toBeUndefined();
		expect(pinMessage('monsters', 'unpinned')).toBe('Unpinned from Compare: it was pinned already.');
		expect(pinMessage('monsters', 'full')).toBe(fullMessage('monsters'));
	});
});

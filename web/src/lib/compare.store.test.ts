import { describe, expect, it } from 'vitest';
import { emptyLists, MAX_PINS } from './compare';
import { createCompareStore } from './compare.svelte';

function fakeStorage() {
	const m = new Map<string, string>();
	return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('compare store', () => {
	it('keeps the pins in the browser', () => {
		const s = fakeStorage();
		const cmp = createCompareStore(s);
		cmp.toggle('weapons', 310);
		cmp.toggle('weapons', 311);
		cmp.toggle('monsters', 7);
		cmp.toggle('weapons', 310); // already there: off
		expect(cmp.lists).toEqual({ ...emptyLists(), weapons: [311], monsters: [7] });
		expect(cmp.count('weapons')).toBe(1);
		expect(cmp.has('monsters', 7)).toBe(true);
		expect(cmp.total).toBe(2);
		expect(createCompareStore(s).lists).toEqual({ ...emptyLists(), weapons: [311], monsters: [7] });
	});

	it('unpins one, clears a kind or everything', () => {
		const cmp = createCompareStore(fakeStorage());
		for (const n of [1, 2, 3]) cmp.toggle('spells', n);
		cmp.toggle('armour', 9);
		cmp.removeAt('spells', 1);
		expect(cmp.lists.spells).toEqual([1, 3]);
		cmp.remove('spells', 3);
		expect(cmp.lists.spells).toEqual([1]);
		cmp.clear('spells');
		expect(cmp.lists).toEqual({ ...emptyLists(), armour: [9] });
		cmp.toggle('monsters', 4);
		cmp.clearAll();
		expect(cmp.lists).toEqual(emptyLists());
	});

	it('reports a full kind', () => {
		const cmp = createCompareStore(fakeStorage());
		for (let n = 1; n <= MAX_PINS; n++) expect(cmp.toggle('weapons', n)).toBe('pinned');
		expect(cmp.toggle('weapons', 99)).toBe('full');
		expect(cmp.count('weapons')).toBe(MAX_PINS);
		expect(cmp.toggle('weapons', 1)).toBe('unpinned');
	});

	it('makes a pin the first', () => {
		const cmp = createCompareStore(fakeStorage());
		for (const n of [1, 2, 3]) cmp.toggle('monsters', n);
		cmp.makeFirst('monsters', 3);
		expect(cmp.lists.monsters).toEqual([3, 1, 2]);
	});

	it('pins what is worn', () => {
		const cmp = createCompareStore(fakeStorage());
		const items = new Map([
			[10, { item_type: 0 }],
			[20, { item_type: 1 }]
		]);
		cmp.pinEquipped([10, 0, 20], items);
		cmp.pinEquipped([10, 0, 20], items);
		expect(cmp.lists).toEqual({ ...emptyLists(), weapons: [20], armour: [10] });
	});

	it('works without storage', () => {
		const cmp = createCompareStore(undefined);
		cmp.toggle('armour', 5);
		expect(cmp.has('armour', 5)).toBe(true);
	});

	it('tells which sub-tab is showing', () => {
		const cmp = createCompareStore(fakeStorage());
		expect(cmp.active).toBe('weapons');
		cmp.setActive('monsters');
		expect(cmp.active).toBe('monsters');
	});
});

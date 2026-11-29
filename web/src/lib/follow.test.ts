import { describe, expect, it, vi } from 'vitest';
import { createTargetPaths } from './follow';

// item_type 1 is a weapon, 0 with a worn slot is armour, anything else is on the Items list (itemSlug)
const ITEMS = [
	{ number: 10, item_type: 1, worn: 0 },
	{ number: 20, item_type: 0, worn: 2 },
	{ number: 30, item_type: 8, worn: 0 }
];

describe('reference addresses', () => {
	it('sends an item to the tab that lists it', async () => {
		const { pathFor } = createTargetPaths(async () => ITEMS);
		expect(await pathFor({ table: 'items', number: 10 })).toBe('/weapons/10');
		expect(await pathFor({ table: 'items', number: 20 })).toBe('/armour/20');
		expect(await pathFor({ table: 'items', number: 30 })).toBe('/items/30');
		expect(await pathFor({ table: 'items', number: 99 })).toBeUndefined();
	});

	it('asks for the items once', async () => {
		const load = vi.fn(async () => ITEMS);
		const { pathFor } = createTargetPaths(load);
		const paths = await Promise.all([10, 20, 30].map((number) => pathFor({ table: 'items', number })));
		expect(paths).toEqual(['/weapons/10', '/armour/20', '/items/30']);
		expect(await pathFor({ table: 'items', number: 10 })).toBe('/weapons/10');
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('asks again after a failed read', async () => {
		const load = vi
			.fn<() => Promise<typeof ITEMS>>()
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValue(ITEMS);
		const { pathFor } = createTargetPaths(load);
		await expect(pathFor({ table: 'items', number: 10 })).rejects.toThrow('offline');
		expect(await pathFor({ table: 'items', number: 10 })).toBe('/weapons/10');
		expect(load).toHaveBeenCalledTimes(2);
	});

	it('does not load items for other tables', async () => {
		const load = vi.fn(async () => ITEMS);
		const { pathFor } = createTargetPaths(load);
		expect(await pathFor({ table: 'monsters', number: 21 })).toBe('/monsters/21');
		expect(await pathFor({ table: 'spells', number: 7 })).toBe('/spells/7');
		expect(await pathFor({ table: 'shops', number: 3 })).toBe('/shops/3');
		expect(await pathFor({ table: 'rooms', number: 0, key: '1/224' })).toBe('/rooms/1/224');
		expect(await pathFor({ table: 'rooms', number: 0 })).toBeUndefined();
		expect(load).not.toHaveBeenCalled();
	});

	it('a list of rooms has no page of its own', async () => {
		const { pathFor } = createTargetPaths(async () => ITEMS);
		expect(await pathFor({ table: 'rooms', number: 0, key: '17/278|17/2073-2096' })).toBe('/rooms');
	});
});

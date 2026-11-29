import { describe, expect, it } from 'vitest';
import { recordHref, targetHref } from './links';

describe('recordHref', () => {
	it('is the record page', () => {
		expect(recordHref('weapons', 12)).toBe('/weapons/12');
	});
});

describe('targetHref', () => {
	it('links a record by its section', () => {
		expect(targetHref({ table: 'items', number: 7, section: 'armour' })).toBe('/armour/7');
		expect(targetHref({ table: 'monsters', number: 9201, section: 'monsters' })).toBe('/monsters/9201');
	});

	it('links one room by its key', () => {
		expect(targetHref({ table: 'rooms', number: 0, key: '1/405', section: 'rooms' })).toBe('/rooms/1/405');
		expect(targetHref({ table: 'rooms', number: 0, key: '1/405' })).toBe('/rooms/1/405');
	});

	it('has no address for a room list, an item of unknown tab or nothing', () => {
		expect(targetHref({ table: 'rooms', number: 0, key: '1/405|1/406', section: 'rooms' })).toBeUndefined();
		expect(targetHref({ table: 'items', number: 7 })).toBeUndefined();
		expect(targetHref(null)).toBeUndefined();
	});
});

import { describe, expect, it } from 'vitest';
import { hasRecordPage, listPath, parseRecordId, recordPath, roomPath } from './recordurl';

describe('record addresses', () => {
	it('builds record addresses', () => {
		expect(recordPath('weapons', 12)).toBe('/weapons/12');
		expect(recordPath('monsters', '21')).toBe('/monsters/21');
		expect(recordPath('rooms', '1/224')).toBe('/rooms/1/224');
		expect(roomPath(1, 224)).toBe('/rooms/1/224');
		// a room-command key stands for several rooms: there is no one room to name
		expect(recordPath('rooms', '17/278|17/2073-2096')).toBe('/rooms');
		expect(recordPath('rooms', 224)).toBe('/rooms');
		expect(recordPath('chests', 40)).toBe('/chests?sel=40');
		expect(recordPath('bosses', 174)).toBe('/bosses?sel=174');
		expect(recordPath('character', 1)).toBe('/character');
		expect(recordPath('compare', 1)).toBe('/compare');
	});

	it('builds list addresses', () => {
		expect(listPath('spells')).toBe('/spells');
		expect(listPath('spells', 7)).toBe('/spells?sel=7');
	});

	it('knows which sections have a record page', () => {
		expect(hasRecordPage('items')).toBe(true);
		expect(hasRecordPage('races')).toBe(true);
		for (const slug of ['rooms', 'chests', 'bosses', 'compare', 'character', 'tools']) {
			expect(hasRecordPage(slug), slug).toBe(false);
		}
	});

	it('reads a record number', () => {
		expect(parseRecordId('12')).toBe(12);
		expect(parseRecordId('999999999')).toBe(999999999);
		for (const text of ['0', '-1', '1.5', '12a', '', ' 12', '1234567890', undefined]) {
			expect(parseRecordId(text), String(text)).toBeUndefined();
		}
	});
});

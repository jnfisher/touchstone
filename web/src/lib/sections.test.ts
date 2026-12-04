import { describe, expect, it } from 'vitest';
import { isSection, SECTIONS } from './sections';

describe('sections', () => {
	it('lists the thirteen sections, Bosses beside Monsters and Chests beside Items', () => {
		const slugs = SECTIONS.map((s) => s.slug);
		expect(slugs).toHaveLength(13);
		expect(slugs.indexOf('bosses')).toBe(slugs.indexOf('monsters') + 1);
		expect(slugs.indexOf('chests')).toBe(slugs.indexOf('items') + 1);
	});
	it('recognises slugs', () => {
		expect(isSection('rooms')).toBe(true);
		expect(isSection('nope')).toBe(false);
	});
});

import { describe, expect, it } from 'vitest';
import { isSection, SECTIONS } from './sections';

describe('sections', () => {
	it('lists the twelve sections, Chests beside Items', () => {
		const slugs = SECTIONS.map((s) => s.slug);
		expect(slugs).toHaveLength(12);
		expect(slugs.indexOf('chests')).toBe(slugs.indexOf('items') + 1);
	});
	it('recognises slugs', () => {
		expect(isSection('rooms')).toBe(true);
		expect(isSection('nope')).toBe(false);
	});
});

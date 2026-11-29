import { describe, expect, it } from 'vitest';
import { isPhone, PHONE_BELOW, RAIL_FROM, SIDE_BY_SIDE_FROM, splitMode } from './layout';

describe('layout widths', () => {
	it('three ways to lay out a list and its detail', () => {
		expect(splitMode(390)).toBe('sheet');
		expect(splitMode(767)).toBe('sheet');
		expect(splitMode(768)).toBe('stacked');
		expect(splitMode(1099)).toBe('stacked');
		expect(splitMode(1100)).toBe('side');
		expect(splitMode(1920)).toBe('side');
		expect(splitMode(950, 900)).toBe('side');
	});

	it('a phone is under 768 px', () => {
		expect(isPhone(767)).toBe(true);
		expect(isPhone(768)).toBe(false);
		expect(PHONE_BELOW).toBe(768);
		expect(SIDE_BY_SIDE_FROM).toBe(1100);
	});

	it('the rail starts where the bottom bar ends', () => {
		// Tailwind's `lg` breakpoint, where the layout swaps the bottom bar for the rail.
		expect(RAIL_FROM).toBe(1024);
	});
});

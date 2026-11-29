import { describe, expect, it } from 'vitest';
import { isEditable, LIST_FILTER_ATTR, shortcutFor, type KeyLike } from './shortcuts';

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({
	key: k,
	ctrlKey: false,
	metaKey: false,
	altKey: false,
	...mods
});

describe('shortcuts', () => {
	it('Ctrl+K and Meta+K open the search, also from a text field', () => {
		expect(shortcutFor(key('k', { ctrlKey: true }), false)).toBe('search');
		expect(shortcutFor(key('k', { metaKey: true }), false)).toBe('search');
		expect(shortcutFor(key('K', { ctrlKey: true }), false)).toBe('search');
		expect(shortcutFor(key('k', { ctrlKey: true }), true)).toBe('search');
		expect(shortcutFor(key('k', { metaKey: true }), true)).toBe('search');
	});
	it('k alone, with Alt or with both Ctrl and Meta is not the search', () => {
		expect(shortcutFor(key('k', { ctrlKey: true, altKey: true }), false)).toBeUndefined();
		expect(shortcutFor(key('k', { ctrlKey: true, metaKey: true }), false)).toBeUndefined();
		expect(shortcutFor(key('k'), false)).toBeUndefined();
	});
	it('/ focuses the list filter, unless it is being typed or is part of a chord', () => {
		expect(shortcutFor(key('/'), false)).toBe('filter');
		expect(shortcutFor(key('/'), true)).toBeUndefined();
		expect(shortcutFor(key('/', { ctrlKey: true }), false)).toBeUndefined();
		expect(shortcutFor(key('/', { metaKey: true }), false)).toBeUndefined();
		expect(shortcutFor(key('/', { altKey: true }), false)).toBeUndefined();
	});
	it('leaves the F keys to the browser', () => {
		expect(shortcutFor(key('F5'), false)).toBeUndefined();
		expect(shortcutFor(key('F11'), false)).toBeUndefined();
		expect(shortcutFor(key('F1'), false)).toBeUndefined();
	});
	it('knows where typing writes text', () => {
		expect(isEditable({ tagName: 'INPUT' })).toBe(true);
		expect(isEditable({ tagName: 'TEXTAREA' })).toBe(true);
		expect(isEditable({ tagName: 'SELECT' })).toBe(true);
		expect(isEditable({ tagName: 'DIV', isContentEditable: true })).toBe(true);
		expect(isEditable({ tagName: 'DIV' })).toBe(false);
		expect(isEditable(null)).toBe(false);
		expect(isEditable(undefined)).toBe(false);
	});
	it('names the attribute the list filter carries', () => {
		expect(LIST_FILTER_ATTR).toBe('data-list-filter');
	});
});

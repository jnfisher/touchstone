import { describe, expect, it, vi } from 'vitest';
import { clipLines, compareAction, copyAction, copyActionId, copyPaneText, openHrefFor, roomListOf } from './host';

describe('detail hosts', () => {
	it('offer the record page except on it', () => {
		expect(openHrefFor('/weapons', 'weapons', 12)).toBe('/weapons/12');
		expect(openHrefFor('/weapons/12', 'weapons', 12)).toBeUndefined();
	});

	// the copy item of each list's menu (contextmenu.ts: the items and spells menus, and the aux one)
	it('copy as the list menu copies', () => {
		expect(copyActionId('weapons')).toBe('copyDetails');
		expect(copyActionId('shops')).toBe('copyDetail');
		expect(copyActionId('monsters')).toBe('copyDetail');
	});

	it('toggle compare and copy from the action row', () => {
		const on = compareAction(true, () => 'x');
		expect(on.pressed).toBe(true);
		expect(on.label).toBe('Pinned');
		const f = vi.fn(() => 'full');
		const off = compareAction(false, f);
		expect(off.label).toBe('Pin to compare');
		expect(off.pressed).toBe(false);
		// the row shows a returned string, so the callback's answer must come through
		expect(off.run?.()).toBe('full');
		expect(f).toHaveBeenCalledOnce();
		expect(copyAction(() => undefined).id).toBe('copy');
	});

	it('say what a copy of the pane text did', async () => {
		expect(await copyPaneText('', async () => true)).toBe('Nothing to copy');
		expect(await copyPaneText('t', async () => true)).toBe('Copied to the clipboard');
		expect(await copyPaneText('t', async () => false)).toBe('Copy blocked by the browser');
	});

	// GotoLocation -> ShowRoomCmdRoomList builds its caption from the row's text and percent
	it('open a list of rooms from its reference row', () => {
		const t = { table: 'rooms' as const, number: 0, key: '1/405|1/406' };
		expect(roomListOf(t, { label: 'Room: two rooms', chance: '10%' })).toEqual({
			key: '1/405|1/406',
			rowText: 'Room: two rooms',
			percent: '10%'
		});
		expect(roomListOf(t)).toEqual({ key: '1/405|1/406', rowText: '', percent: '' });
		expect(roomListOf({ table: 'rooms', number: 0, key: '1/405' })).toBeUndefined();
		expect(roomListOf({ table: 'items', number: 7 })).toBeUndefined();
	});

	// CopyMonsterToClipboard reads SubItems(1) of every line: empty on a blank one, not an error
	it('give a blank monster line an empty cell for the copy', () => {
		const line = (label: string, ...cells: string[]) => ({
			label,
			kind: 'plain',
			cells: cells.map((text) => ({ text })),
			target: null
		});
		expect(clipLines([line('Name', 'giant rat (1)'), line(''), line('Attack', '50%', 'bite')])).toEqual([
			{ text: 'Name', subs: ['giant rat (1)'] },
			{ text: '', subs: [''] },
			{ text: 'Attack', subs: ['50%', 'bite'] }
		]);
	});
});

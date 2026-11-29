import { describe, expect, it } from 'vitest';
import { CALCULATORS } from './calc';
import { activeGroup, activeItem, NAV_GROUPS, showsGlobalFilter } from './nav';
import { SECTIONS } from './sections';

const hrefs = (id: string) => NAV_GROUPS.find((g) => g.id === id)?.items.map((i) => i.href);

describe('navigation', () => {
	// docs/ui-overhaul.md, "Navigation": the group table
	it('groups the sections as the brief does', () => {
		expect(NAV_GROUPS.map((g) => g.id)).toEqual(['gear', 'world', 'lore', 'you', 'tools']);
		expect(hrefs('gear')).toEqual(['/weapons', '/armour', '/items', '/chests']);
		expect(hrefs('world')).toEqual(['/monsters', '/shops', '/rooms']);
		expect(hrefs('lore')).toEqual(['/spells', '/classes', '/races']);
		expect(hrefs('you')).toEqual(['/character', '/compare']);
	});
	it('every section is in the rail once', () => {
		const ids = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));
		for (const s of SECTIONS) expect(ids.filter((id) => id === s.slug), s.slug).toHaveLength(1);
		expect(new Set(ids).size).toBe(ids.length);
	});
	it('lists a link per calculator', () => {
		expect(hrefs('tools')).toEqual(CALCULATORS.map((c) => `/calc/${c.slug}`));
		expect(NAV_GROUPS.find((g) => g.id === 'tools')?.items.map((i) => i.label)).toEqual(CALCULATORS.map((c) => c.label));
	});
	it('marks the item a path belongs to', () => {
		expect(activeItem('/weapons')?.id).toBe('weapons');
		expect(activeItem('/weapons/12')?.id).toBe('weapons');
		expect(activeItem('/rooms/1/224')?.id).toBe('rooms');
		expect(activeItem('/calc/hit')?.id).toBe('tool-hit');
		expect(activeGroup('/calc/hit')?.id).toBe('tools');
		expect(activeGroup('/rooms/1/224')?.id).toBe('world');
		expect(activeItem('/')).toBeUndefined();
		expect(activeGroup('/')).toBeUndefined();
		// a path that only starts with a section's name is not under it
		expect(activeItem('/weaponsmith')).toBeUndefined();
	});
	it('shows the global filter on the lists only', () => {
		for (const p of ['/weapons', '/monsters/5', '/compare']) expect(showsGlobalFilter(p), p).toBe(true);
		for (const p of ['/character', '/rooms', '/chests', '/calc/hit', '/']) expect(showsGlobalFilter(p), p).toBe(false);
	});
});

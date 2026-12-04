import { describe, expect, it } from 'vitest';
import { activeGroup, activeItem, isActive, NAV_GROUPS } from './nav';
import { SECTIONS } from './sections';
import { TOOLS, toolHref } from './tools';

const hrefs = (id: string) => NAV_GROUPS.find((g) => g.id === id)?.items.map((i) => i.href);

describe('navigation', () => {
	// docs/ui-overhaul.md, "Navigation": the group table
	it('groups the sections as the brief does', () => {
		expect(NAV_GROUPS.map((g) => g.id)).toEqual(['gear', 'world', 'lore', 'you', 'tools']);
		expect(hrefs('gear')).toEqual(['/weapons', '/armour', '/items', '/chests']);
		expect(hrefs('world')).toEqual(['/monsters', '/bosses', '/shops', '/rooms']);
		expect(hrefs('lore')).toEqual(['/spells', '/classes', '/races']);
		expect(hrefs('you')).toEqual(['/character', '/compare']);
	});
	it('every section is in the rail once', () => {
		const ids = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));
		for (const s of SECTIONS) expect(ids.filter((id) => id === s.slug), s.slug).toHaveLength(1);
		expect(new Set(ids).size).toBe(ids.length);
	});
	it('lists the hub and a link per tool', () => {
		const items = NAV_GROUPS.find((g) => g.id === 'tools')?.items ?? [];
		expect(hrefs('tools')).toEqual(['/tools', ...TOOLS.map((t) => toolHref(t.slug))]);
		expect(items[0].exact).toBe(true);
		expect(items.slice(1).map((i) => i.label)).toEqual(TOOLS.map((t) => t.label));
	});
	it('marks the item a path belongs to', () => {
		expect(activeItem('/weapons')?.id).toBe('weapons');
		expect(activeItem('/weapons/12')?.id).toBe('weapons');
		expect(activeItem('/rooms/1/224')?.id).toBe('rooms');
		expect(activeItem('/map')?.id).toBe('rooms');
		expect(activeItem('/map/')?.id).toBe('rooms');
		expect(activeGroup('/map')?.id).toBe('world');
		expect(activeItem('/maps')).toBeUndefined();
		expect(activeItem('/tools/hit')?.id).toBe('tool-hit');
		expect(activeItem('/tools')?.id).toBe('tools');
		expect(activeGroup('/tools/hit')?.id).toBe('tools');
		expect(activeGroup('/tools')?.id).toBe('tools');
		const hub = NAV_GROUPS.find((g) => g.id === 'tools')!.items[0];
		expect(isActive(hub, '/tools/hit')).toBe(false);
		expect(isActive(hub, '/tools/')).toBe(true);
		expect(activeGroup('/rooms/1/224')?.id).toBe('world');
		expect(activeItem('/')).toBeUndefined();
		expect(activeGroup('/')).toBeUndefined();
		// a path that only starts with a section's name is not under it
		expect(activeItem('/weaponsmith')).toBeUndefined();
	});
});

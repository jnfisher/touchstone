// The app's navigation as data: the rail and the bottom bar both draw these groups, so a section can never be in
// one and missing from the other.
import { SECTIONS, type SectionSlug } from './sections';
import { TOOLS, toolHref } from './tools';

export type NavGroupId = 'gear' | 'world' | 'lore' | 'you' | 'tools';

export interface NavItem {
	id: string;
	label: string;
	href: string;
	/** Active only on its own path, not under it: the hub would otherwise mark with every tool. */
	exact?: boolean;
}

export interface NavGroup {
	id: NavGroupId;
	label: string;
	items: readonly NavItem[];
}

/** A section's link; the label is the section's own unless the navigation words it differently. */
function section(slug: SectionSlug, label?: string): NavItem {
	return { id: slug, label: label ?? SECTIONS.find((s) => s.slug === slug)?.label ?? slug, href: `/${slug}` };
}

export const NAV_GROUPS: readonly NavGroup[] = [
	{ id: 'gear', label: 'Gear', items: [section('weapons'), section('armour'), section('items'), section('chests')] },
	{ id: 'world', label: 'World', items: [section('monsters'), section('bosses'), section('shops'), section('rooms', 'Rooms and map')] },
	{ id: 'lore', label: 'Lore', items: [section('spells'), section('classes'), section('races')] },
	{ id: 'you', label: 'You', items: [section('character', 'Characters'), section('compare')] },
	{
		id: 'tools',
		label: 'Tools',
		// the `tool-` prefix keeps a tool's id apart from a section's
		items: [
			{ id: 'tools', label: 'All tools', href: '/tools', exact: true },
			...TOOLS.map((t) => ({ id: `tool-${t.slug}`, label: t.label, href: toolHref(t.slug) }))
		]
	}
];

/** The item's own page, or a page under it (a record, a room); an `exact` item only its own. */
export function isActive(item: NavItem, pathname: string): boolean {
	if (item.exact) return pathname.replace(/\/+$/, '') === item.href;
	// the large map is the rooms page's map at full size, so the rail keeps Rooms and map marked there
	if (item.id === 'rooms' && pathname.replace(/\/+$/, '') === '/map') return true;
	return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function activeItem(pathname: string): NavItem | undefined {
	for (const g of NAV_GROUPS) {
		const item = g.items.find((i) => isActive(i, pathname));
		if (item) return item;
	}
	return undefined;
}

export function activeGroup(pathname: string): NavGroup | undefined {
	return NAV_GROUPS.find((g) => g.items.some((i) => isActive(i, pathname)));
}

// The app's navigation as data: the rail and the bottom bar both draw these groups, so a section can never be in
// one and missing from the other.
import { CALCULATORS } from './calc';
import { SECTIONS, type SectionSlug } from './sections';

export type NavGroupId = 'gear' | 'world' | 'lore' | 'you' | 'tools';

export interface NavItem {
	id: string;
	label: string;
	href: string;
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
	{ id: 'world', label: 'World', items: [section('monsters'), section('shops'), section('rooms', 'Rooms and map')] },
	{ id: 'lore', label: 'Lore', items: [section('spells'), section('classes'), section('races')] },
	{ id: 'you', label: 'You', items: [section('character', 'Characters'), section('compare')] },
	{
		id: 'tools',
		label: 'Tools',
		// the `tool-` prefix keeps a calculator's id apart from a section's
		items: CALCULATORS.map((c) => ({ id: `tool-${c.slug}`, label: c.label, href: `/calc/${c.slug}` }))
	}
];

/** The item's own page, or a page under it (a record, a room). */
export function isActive(item: NavItem, pathname: string): boolean {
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

/** The sections whose list or panel reads the global filter. */
const GLOBAL_FILTER_SECTIONS: readonly string[] = [
	'weapons',
	'armour',
	'items',
	'spells',
	'monsters',
	'shops',
	'classes',
	'races',
	'compare'
] satisfies readonly SectionSlug[];

/** Whether the page at `pathname` shows the global filter bar: only where it does something. */
export function showsGlobalFilter(pathname: string): boolean {
	return GLOBAL_FILTER_SECTIONS.includes(pathname.split('/')[1] ?? '');
}

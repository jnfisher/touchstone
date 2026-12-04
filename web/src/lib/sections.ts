/** The MME tabs, in order, with Bosses and Chests (touchstone's own) beside Monsters and Items. */
export const SECTIONS = [
	{ slug: 'weapons', label: 'Weapons' },
	{ slug: 'armour', label: 'Armour' },
	{ slug: 'spells', label: 'Spells' },
	{ slug: 'monsters', label: 'Monsters' },
	{ slug: 'bosses', label: 'Bosses' },
	{ slug: 'shops', label: 'Shops' },
	{ slug: 'items', label: 'Items' },
	{ slug: 'chests', label: 'Chests' },
	{ slug: 'races', label: 'Races' },
	{ slug: 'classes', label: 'Classes' },
	{ slug: 'rooms', label: 'Rooms' },
	{ slug: 'character', label: 'Character' },
	{ slug: 'compare', label: 'Compare' }
] as const;

export type SectionSlug = (typeof SECTIONS)[number]['slug'];

export function isSection(s: string): s is SectionSlug {
	return SECTIONS.some((x) => x.slug === s);
}

import type { Component } from 'svelte';
import BookOpenIcon from '@lucide/svelte/icons/book-open';
import MapIcon from '@lucide/svelte/icons/map';
import SwordIcon from '@lucide/svelte/icons/sword';
import UserIcon from '@lucide/svelte/icons/user';
import WrenchIcon from '@lucide/svelte/icons/wrench';
import type { NavGroupId } from '$lib/nav';

/** One icon per group: the bottom bar has no room for words alone. */
export const GROUP_ICON: Record<NavGroupId, Component> = {
	gear: SwordIcon,
	world: MapIcon,
	lore: BookOpenIcon,
	you: UserIcon,
	tools: WrenchIcon
};

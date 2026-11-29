import { isSection } from '$lib/sections';

// Rooms and Characters have routes of their own (`/rooms/<map>/<room>`, `/character/<kind>/<id>`), so
// `/rooms` and `/character` must not match here as well.
export const match = (param: string): boolean => isSection(param) && param !== 'rooms' && param !== 'character';

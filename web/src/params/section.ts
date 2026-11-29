import { isSection } from '$lib/sections';

// Rooms has a route of its own (`/rooms/<map>/<room>`), so `/rooms` must not match here as well.
export const match = (param: string): boolean => isSection(param) && param !== 'rooms';

// The wording of empty, loading and failed states, in one place so every list says the same thing.

export interface StateText {
	title: string;
	text: string;
}

export function article(noun: string): 'a' | 'an' {
	return /^[aeiou]/i.test(noun) ? 'an' : 'a';
}

/** `noun` is the plural in lower case ("weapons"). */
export function listEmpty(noun: string, filtered: boolean): StateText {
	return filtered
		? { title: `No ${noun} match`, text: 'Remove a filter or clear the search.' }
		: { title: `No ${noun}`, text: 'This database has none.' };
}

/** `noun` is the singular ("weapon"). */
export function pickOne(noun: string): StateText {
	return { title: 'Nothing selected', text: `Pick ${article(noun)} ${noun} to see its details.` };
}

export function loadFailed(what: string): string {
	return `Could not load ${what}.`;
}

export function notFound(kind: string, id: string): StateText {
	return { title: `No ${kind} ${id}`, text: 'It is not in this database.' };
}

export const PAGE_NOT_FOUND: StateText = { title: 'Page not found', text: 'Nothing lives at this address.' };

export const UNREACHABLE: StateText = {
	title: 'The server is not answering',
	text: 'touchstone keeps trying. Check that the service is running.'
};

/** The singular noun of a section's records, for "No weapon 12". */
export const RECORD_NOUN: Record<string, string> = {
	weapons: 'weapon',
	armour: 'armour item',
	spells: 'spell',
	monsters: 'monster',
	bosses: 'boss',
	shops: 'shop',
	items: 'item',
	chests: 'chest',
	races: 'race',
	classes: 'class',
	rooms: 'room'
};

export function buildFailed(what: string): string {
	return `Could not build ${what}.`;
}

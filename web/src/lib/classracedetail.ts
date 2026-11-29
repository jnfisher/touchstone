// The class and race views' words for the typed fields of a class or race pane: tiles and the
// actions' list. Every number and text is a field of the response, only arranged.
import type { ClassFacts, RaceFacts } from '$lib/detail';
import type { Tile } from '$lib/components/detail/view';

export function classTiles(c: ClassFacts): Tile[] {
	// exp_pct, hp_* and combat are the Classes list's figures (the server applies MME's offsets).
	const magery: Tile = { id: 'magery', label: 'Magic', value: c.magery.label };
	if (c.magery.code !== 0) magery.unit = `level ${c.magery_level}`;
	return [
		{ id: 'exp', label: 'Exp table', value: String(c.exp_pct), unit: '%' },
		{ id: 'hp', label: 'HP per level', value: `${c.hp_min}-${c.hp_max}` },
		{ id: 'combat', label: 'Combat', value: String(c.combat) },
		magery
	];
}

export function raceTiles(r: RaceFacts): Tile[] {
	return [
		{ id: 'exp', label: 'Exp table', value: String(r.exp_pct), unit: '%' },
		{ id: 'hp', label: 'HP bonus per level', value: String(r.hp_bonus) },
		{ id: 'cp', label: 'CP', value: String(r.cp) }
	];
}

export function classActionList(spellBook: boolean): { id: 'use' | 'spellbook'; label: string }[] {
	const use = { id: 'use' as const, label: 'Use for my character' };
	return spellBook ? [use, { id: 'spellbook' as const, label: 'Spell book' }] : [use];
}

export function raceActionList(): { id: 'use'; label: string }[] {
	return [{ id: 'use', label: 'Use for my character' }];
}

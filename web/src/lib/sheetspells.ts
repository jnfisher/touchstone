// The request the character sheet's Spells section sends: the Spell Book list as asked for the
// sheet's own character. The server decides the list; nothing is worked out here.
import type { ClassRec, SpellBookClass, SpellBookRequest } from './api';
import type { CharacterDoc } from './character';
import { recordPath } from './recordurl';

export interface LearnedSpell {
	number: number;
	name?: string;
}

/** Does some learned spell come without a name (the Sandbox stores numbers only)? */
export function needsSpellNames(learned: readonly LearnedSpell[]): boolean {
	return learned.some((s) => !s.name);
}

/** The learned spells as links. A blank name counts as missing, so a chip is never empty. */
export function learnedChips(
	learned: readonly LearnedSpell[],
	names: ReadonlyMap<number, string>
): { label: string; href: string }[] {
	return learned.map((s) => ({
		label: s.name || names.get(s.number) || `Spell ${s.number}`,
		href: recordPath('spells', s.number)
	}));
}

export function sheetBookRequest(
	doc: Pick<CharacterDoc, 'class' | 'level' | 'alignment'>,
	cls: Pick<ClassRec, 'magery_type' | 'magery_lvl'> | undefined,
	boxes: SpellBookClass | undefined,
	everyLevel: boolean
): SpellBookRequest | undefined {
	if (doc.class === null) return undefined;
	return {
		class: doc.class,
		level: everyLevel ? '999' : String(doc.level),
		alignment: doc.alignment,
		// what picking the class sets in MME's two magery boxes (`cmbClass_Click`)
		magery: boxes?.magery ?? 0,
		magery_level: boxes?.magery_level ?? 0,
		// the sheet is the character, so the global filter always mirrors it
		filter_on: true,
		global_level: String(doc.level),
		global_class: doc.class,
		char_magery: cls?.magery_type ?? 0,
		char_magery_level: Math.min(cls?.magery_lvl ?? 0, 3)
	};
}

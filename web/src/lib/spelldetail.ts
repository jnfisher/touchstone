// The spell view's words for the typed fields of a spell pane (`pane.spell`): tiles, facts and
// actions for the detail framework. Every number and text is a field of the response, only
// formatted; nothing here parses the pane's text rows.
import type { SpellFacts, Tone } from '$lib/detail';
import type { Tile } from '$lib/components/detail/view';
import { fmt } from '$lib/itemdetail';

export function rangeText(r: { min: number; max: number }): string {
	return r.min === r.max ? String(r.min) : `${r.min} - ${r.max}`;
}

export function durationText(rounds: number): string {
	if (rounds === 1) return '1 round';
	return rounds > 0 ? `${rounds} rounds` : 'Instant';
}

// The type lives in detail.ts; the field is read here so a server without it still gives a tile.
type CastFacts = NonNullable<SpellFacts['cast']> & { base_duration?: number };

function durationTile(c: CastFacts): Tile {
	// MME's cast calculation (CalculateSpellCast) raises a duration below 1 to 1, so `duration` alone
	// cannot tell a spell that lasts one round from an instant one; `base_duration` is the value
	// before that floor. Without it only a duration above 1 is known to last.
	const rounds = c.base_duration ?? (c.duration > 1 ? c.duration : 0);
	if (rounds < 1) return { id: 'duration', label: 'Duration', value: 'Instant' };
	return { id: 'duration', label: 'Duration', value: String(rounds), unit: rounds === 1 ? 'round' : 'rounds' };
}

export function spellTiles(s: SpellFacts): Tile[] {
	const c = s.cast;
	const tiles: Tile[] = [{ id: 'level', label: 'Level', value: String(s.req_level) }];
	// A spell cast more than once a round shows the round's total, as the Spells list does.
	if (c && c.casts > 1 && c.mana_cost > 0) {
		tiles.push({ id: 'mana', label: 'Mana', value: String(c.mana_cost), sub: `${s.mana} each` });
	} else {
		tiles.push({ id: 'mana', label: 'Mana', value: String(s.mana) });
	}
	if (s.energy > 0) tiles.push({ id: 'energy', label: 'Energy', value: String(s.energy) });
	if (c) {
		if (c.does_damage || c.does_heal) {
			tiles.push({
				id: 'amount',
				label: c.does_damage ? 'Damage' : 'Heal',
				value: rangeText({ min: c.min, max: c.max }),
				sub: `average ${fmt(c.avg)} at level ${c.level}`
			});
		}
		const round = c.round_damage > 0 ? c.round_damage : c.round_heal;
		if (round > 0) tiles.push({ id: 'round', label: 'Per round', value: fmt(round) });
		tiles.push(durationTile(c));
	}
	return tiles;
}

export function spellFacts(s: SpellFacts): { id: string; label: string; value: string }[] {
	const rows: { id: string; label: string; value: string }[] = [];
	const add = (id: string, label: string, value: string) => rows.push({ id, label, value });
	const c = s.cast;
	if (s.effect) add('effect', 'Effect', s.effect);
	add('target', 'Target', s.target.label);
	add('attack', 'Attack type', s.attack_type.label);
	if (s.resist) add('resist', 'Resistance', s.resist.label);
	// MME does not print the values from 200 up: they mean "cannot fail".
	if (s.difficulty !== 0 && s.difficulty < 200) add('difficulty', 'Difficulty', String(s.difficulty));
	if (s.cap > 0) add('cap', 'Level cap', String(s.cap));
	if (c && c.casts > 1) add('casts', 'Casts per round', fmt(c.casts));
	if (c?.uses_character && c.chance > 0) add('chance', 'Chance to cast', `${c.chance}%`);
	if (c?.uses_character && c.oom_rounds > 0) add('oom', 'Out of mana after', `${c.oom_rounds} rounds`);
	if (s.short) add('short', 'Short name', s.short);
	if (s.removes) add('removes', 'Removes', s.removes);
	if (s.learnable) add('learnable', 'Can be learned', 'Yes');
	return rows;
}

export function usableNote(s: SpellFacts): { label: string; tone: Tone } | undefined {
	if (s.usable === true) return { label: 'You can cast this', tone: 'positive' };
	if (s.usable === false) return { label: 'You cannot cast this', tone: 'destructive' };
	return undefined;
}

export function startLevel(s: SpellFacts): number {
	return s.cast?.uses_character ? s.cast.level : s.req_level;
}

export function validLevel(l: number | null): boolean {
	return l !== null && Number.isInteger(l) && l >= 0 && l <= 32767;
}

export function spellActionList(
	learned: boolean
): { id: 'learn' | 'combat' | 'bless' | 'casts' | 'counters'; label: string; pressed?: boolean }[] {
	return [
		learned ? { id: 'learn', label: 'Learned', pressed: true } : { id: 'learn', label: 'Mark as learned' },
		{ id: 'combat', label: 'Set as combat spell' },
		{ id: 'bless', label: 'Set as bless spell' },
		{ id: 'casts', label: 'What casts it' },
		{ id: 'counters', label: 'Find counters' }
	];
}

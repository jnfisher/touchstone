import { describe, expect, it } from 'vitest';
import { kindLogic } from './components/detail/registry';
import type { SpellFacts } from './detail';
import { SAMPLE_SPELL_PANE } from './detail.samples';
import {
	durationText,
	rangeText,
	spellActionList,
	spellFacts,
	spellTiles,
	startLevel,
	usableNote,
	validLevel
} from './spelldetail';

const base = SAMPLE_SPELL_PANE.spell!;
const cast = base.cast!;
const withCast = (o: Partial<NonNullable<SpellFacts['cast']>>): SpellFacts => ({ ...base, cast: { ...cast, ...o } });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('spell detail', () => {
	it('writes a range', () => {
		expect(rangeText({ min: 5, max: 5 })).toBe('5');
		expect(rangeText({ min: 5, max: 9 })).toBe('5 - 9');
	});

	it('writes a duration', () => {
		// the level picker's duration is the unraised one, so 0 is an instant spell and 1 is one round
		expect(durationText(0)).toBe('Instant');
		expect(durationText(1)).toBe('1 round');
		expect(durationText(6)).toBe('6 rounds');
	});

	it('builds the tiles in order', () => {
		expect(ids(spellTiles(base))).toEqual(['level', 'mana', 'energy', 'amount', 'round', 'duration']);
		const heal = spellTiles(withCast({ does_damage: false, does_heal: true, round_damage: 0, round_heal: 7 }));
		expect(heal.find((t) => t.id === 'amount')?.label).toBe('Heal');
		expect(heal.find((t) => t.id === 'round')?.value).toBe('7');
		expect(ids(spellTiles({ ...base, cast: null }))).toEqual(['level', 'mana', 'energy']);
		expect(ids(spellTiles({ ...base, cast: null, energy: 0 }))).toEqual(['level', 'mana']);
		expect(spellTiles(base).find((t) => t.id === 'amount')?.sub).toBe('average 4 at level 20');
	});

	it('an instant spell has no unit', () => {
		const instant = spellTiles(base).find((t) => t.id === 'duration')!;
		expect(instant.value).toBe('Instant');
		expect(instant.unit).toBeUndefined();
		// CalculateSpellCast never leaves a duration below 1: 1 is what the pane sends for an instant spell
		const floored = spellTiles(withCast({ duration: 1 })).find((t) => t.id === 'duration')!;
		expect(floored.value).toBe('Instant');
		expect(floored.unit).toBeUndefined();
		const timed = spellTiles(withCast({ duration: 6 })).find((t) => t.id === 'duration')!;
		expect(timed.value).toBe('6');
		expect(timed.unit).toBe('rounds');
	});

	it('the duration before the floor tells one round from instant', () => {
		const tile = (o: { duration: number; base_duration: number }) =>
			spellTiles(withCast(o)).find((t) => t.id === 'duration')!;
		// bin/touchstone structured/spell.rs: base_duration is the cast level's duration before
		// CalculateSpellCast raises it to 1
		expect(tile({ duration: 1, base_duration: 1 })).toMatchObject({ value: '1', unit: 'round' });
		expect(tile({ duration: 1, base_duration: 0 })).toMatchObject({ value: 'Instant' });
		expect(tile({ duration: 1, base_duration: 0 }).unit).toBeUndefined();
		expect(tile({ duration: 6, base_duration: 6 })).toMatchObject({ value: '6', unit: 'rounds' });
	});

	it("the mana tile is the round's total for a spell cast more than once", () => {
		const multi = spellTiles({ ...withCast({ casts: 3, mana_cost: 15 }), mana: 5 }).find((t) => t.id === 'mana')!;
		expect(multi.value).toBe('15');
		expect(multi.sub).toBe('5 each');
		for (const s of [{ ...withCast({ casts: 1, mana_cost: 5 }), mana: 5 }, { ...base, cast: null, mana: 5 }]) {
			const t = spellTiles(s).find((x) => x.id === 'mana')!;
			expect(t.value).toBe('5');
			expect(t.sub).toBeUndefined();
		}
	});

	it('lists the facts that apply', () => {
		expect(ids(spellFacts(base))).toEqual(['effect', 'target', 'attack', 'resist', 'difficulty', 'cap', 'short', 'learnable']);
		const bare = spellFacts({ ...base, resist: null, cap: 0, removes: '', effect: '', short: '', learnable: false });
		expect(ids(bare)).toEqual(['target', 'attack', 'difficulty']);
		expect(ids(spellFacts({ ...base, removes: 'Poison' }))).toContain('removes');
		expect(ids(spellFacts({ ...base, difficulty: 40 }))).toContain('difficulty');
		expect(ids(spellFacts({ ...base, difficulty: 0 }))).not.toContain('difficulty');
		expect(ids(spellFacts({ ...base, difficulty: 200 }))).not.toContain('difficulty');
		const mine = spellFacts(withCast({ uses_character: true, chance: 80, oom_rounds: 4, casts: 2 }));
		expect(ids(mine)).toEqual(expect.arrayContaining(['casts', 'chance', 'oom']));
		expect(mine.find((f) => f.id === 'chance')?.value).toBe('80%');
		const other = spellFacts(withCast({ uses_character: false, chance: 80, oom_rounds: 4 }));
		expect(ids(other)).not.toContain('chance');
		expect(ids(other)).not.toContain('oom');
	});

	it('says whether the character can cast it', () => {
		expect(usableNote({ ...base, usable: true })).toEqual({ label: 'You can cast this', tone: 'positive' });
		expect(usableNote({ ...base, usable: false })).toEqual({ label: 'You cannot cast this', tone: 'destructive' });
		expect(usableNote({ ...base, usable: null })).toBeUndefined();
	});

	it("starts the level picker at the character's level, else at the required level", () => {
		expect(startLevel(withCast({ uses_character: true, level: 33 }))).toBe(33);
		expect(startLevel(withCast({ uses_character: false, level: 33 }))).toBe(base.req_level);
		expect(startLevel({ ...base, cast: null })).toBe(base.req_level);
	});

	it('validLevel', () => {
		expect(validLevel(0)).toBe(true);
		expect(validLevel(32767)).toBe(true);
		expect(validLevel(32768)).toBe(false);
		expect(validLevel(1.5)).toBe(false);
		expect(validLevel(null)).toBe(false);
	});

	it('offers the five actions', () => {
		expect(ids(spellActionList(false))).toEqual(['learn', 'combat', 'bless', 'casts', 'counters']);
		expect(spellActionList(false)[0]).toEqual({ id: 'learn', label: 'Mark as learned' });
		expect(spellActionList(true)[0]).toEqual({ id: 'learn', label: 'Learned', pressed: true });
	});

	it('registers the kind', () => {
		const logic = kindLogic('spells');
		expect(logic.tiles).toBeTypeOf('function');
		expect(logic.actions).toBeTypeOf('function');
	});
});

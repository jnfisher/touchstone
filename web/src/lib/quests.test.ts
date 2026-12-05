import { describe, expect, it } from 'vitest';
import { ABILITY_QUESTS, abilityQuestRows, alignmentReward, QUEST_ABILITIES, QUEST_LINES, questRows } from './quests';

describe('quest progress', () => {
	it('covers the ten Quest type abilities once each', () => {
		// the Quest type one..ten ability codes (125-134) of the stock 1.11p ability table
		expect([...QUEST_ABILITIES].sort((a, b) => a - b)).toEqual([125, 126, 127, 128, 129, 130, 131, 132, 133, 134]);
	});

	it('lists each line in stage order with a note for the stage that finishes it', () => {
		for (const q of QUEST_LINES) {
			const stages = q.stages.map((s) => s.stage);
			expect(stages).toEqual([...stages].sort((a, b) => a - b));
			expect(new Set(stages).size).toBe(stages.length);
			expect(stages).toContain(q.done);
			if (q.end !== undefined) expect(stages).toContain(q.end);
		}
	});

	it('reads the stage from the abilities and says what it means', () => {
		const rows = questRows([
			{ ability: 125, value: 2 },
			{ ability: 126, value: 5 },
			{ ability: 126, value: 3 },
			{ ability: 2, value: 1 }
		]);
		const of = (a: number) => rows.find((r) => r.line.ability === a)!;
		expect(of(125)).toMatchObject({ state: 'done', rewarded: true });
		expect(of(126)).toMatchObject({ stage: 5, state: 'in progress', rewarded: false });
		expect(of(126).current).toContain('locked wooden box');
		expect(of(127)).toMatchObject({ stage: 0, state: 'not started', current: 'Not started.' });
		// the reconciled end stage is past the line's finish
		expect(questRows([{ ability: 128, value: 31 }]).find((r) => r.line.ability === 128)!.state).toBe('done');
	});

	it('says so for a stage no script gives', () => {
		const row = questRows([{ ability: 126, value: 9 }]).find((r) => r.line.ability === 126)!;
		expect(row).toMatchObject({ state: 'in progress', rewarded: true });
		expect(row.current).toMatch(/no stock script/);
	});

	it('gives the 2nd alignment reward by class', () => {
		// Quicksilver's entry rules: classes 1, 2, 3 and 15 get +1 max damage
		expect(alignmentReward(1)).toBe('+1 max damage');
		expect(alignmentReward(8)).toContain('+10 backstab');
		expect(alignmentReward(99)).toBeUndefined();
	});

	it('covers Smash, Perfect Stealth and Meditate', () => {
		// ABL_SMASH 32, ABL_PERFECTSTEALTH 186, ABL_MEDITATE 187 in the stock 1.11p ability table
		expect(ABILITY_QUESTS.map((q) => q.ability)).toEqual([32, 186, 187]);
	});

	it('marks an ability quest learned from the ability alone, value 0 included', () => {
		// stock text block 9029 gives Perfect Stealth with a value of 0; a Ninja (7) may hold it from level 20
		const rows = abilityQuestRows([{ ability: 186, value: 0 }], 7, 30);
		const of = (a: number) => rows.find((r) => r.quest.ability === a)!;
		expect(of(186)).toMatchObject({ state: 'learned', gate: 20, note: 'Learned.' });
		expect(of(32).state).toBe('not for this class');
		expect(of(187).state).toBe('not for this class');
	});

	it('says when the class may learn it', () => {
		// stock text block 2942: a Warrior (1) gets Smash from level 22
		const of = (level: number) => abilityQuestRows([], 1, level).find((r) => r.quest.ability === 32)!;
		expect(of(21)).toMatchObject({ state: 'not yet', gate: 22 });
		expect(of(22)).toMatchObject({ state: 'can learn now', gate: 22 });
	});

	it('warns about handing the rune in too early', () => {
		// stock text block 9046: Dhelvanen takes the rune at level 20 but a Paladin (3) learns Meditate at 27
		const row = abilityQuestRows([], 3, 20).find((r) => r.quest.ability === 187)!;
		expect(row.state).toBe('not yet');
		expect(row.note).toMatch(/spends it without teaching Meditate/);
	});

	it('notes an ability the class may not keep at its level', () => {
		const row = abilityQuestRows([{ ability: 32, value: 1 }], 12, 40).find((r) => r.quest.ability === 32)!;
		expect(row.state).toBe('learned');
		expect(row.note).toMatch(/removes it/);
	});
});

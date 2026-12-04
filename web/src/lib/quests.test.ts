import { describe, expect, it } from 'vitest';
import { alignmentReward, flagCells, QUEST_ABILITIES, QUEST_LINES, questRows } from './quests';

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

	it('lays out all 64 flags, marking the set ones', () => {
		const cells = flagCells([1, 39, 64]);
		expect(cells).toHaveLength(64);
		expect(cells.filter((c) => c.set).map((c) => c.flag)).toEqual([1, 39, 64]);
		expect(flagCells(undefined).some((c) => c.set)).toBe(false);
	});
});

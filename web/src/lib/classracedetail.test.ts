import { describe, expect, it } from 'vitest';
import { classActionList, classTiles, raceActionList, raceTiles } from './classracedetail';
import { SAMPLE_CLASS_PANE, SAMPLE_RACE_PANE } from './detail.samples';
import { kindLogic } from './components/detail/registry';

describe('class and race tiles', () => {
	it('shows a class as sent, with the magic level only for a caster', () => {
		const c = SAMPLE_CLASS_PANE.class!;
		const tiles = classTiles(c);
		expect(tiles.map((t) => t.id)).toEqual(['exp', 'hp', 'combat', 'magery']);
		expect(tiles[0]).toMatchObject({ value: '120', unit: '%' });
		expect(tiles[1].value).toBe('4-8');
		expect(tiles[3]).toMatchObject({ value: 'Mage', unit: 'level 1' });
		const none = classTiles({ ...c, magery: { code: 0, label: 'None' } });
		expect(none[3].unit).toBeUndefined();
	});

	it('shows a race', () => {
		const tiles = raceTiles(SAMPLE_RACE_PANE.race!);
		expect(tiles.map((t) => t.id)).toEqual(['exp', 'hp', 'cp']);
		expect(tiles[1].value).toBe('1');
	});

	it('offers the actions', () => {
		expect(classActionList(true).map((a) => a.id)).toEqual(['use', 'spellbook']);
		expect(classActionList(false).map((a) => a.id)).toEqual(['use']);
		expect(raceActionList().map((a) => a.id)).toEqual(['use']);
	});

	it('registers the kinds', () => {
		for (const kind of ['classes', 'races'] as const) {
			const logic = kindLogic(kind);
			expect(logic.tiles).toBeTypeOf('function');
			expect(logic.actions).toBeTypeOf('function');
		}
	});
});

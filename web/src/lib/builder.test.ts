import { describe, expect, it } from 'vitest';
import type { BuildStep, ClassRaceBuild } from './api';
import { buildView, otherOptions, pairFor, spellbookNote, validMarkup } from './builder';

describe('builder helpers', () => {
	it('pairs the selected row with the picked one', () => {
		expect(pairFor('race', 4, 9)).toEqual({ race: 4, class: 9 });
		expect(pairFor('class', 9, 4)).toEqual({ race: 4, class: 9 });
		expect(pairFor('class', 9, undefined)).toEqual({ race: 0, class: 9 });
	});

	it('words the Spellbook button like MME', () => {
		const none = { class: null, level: null, magery: null, magery_level: null };
		expect(spellbookNote({ action: 'nothing', ...none }, 'Bard')).toBe('');
		expect(spellbookNote({ action: 'no_magic', ...none }, 'Warrior')).toBe('No Magic');
		expect(
			spellbookNote({ action: 'open', class: 9, level: 999, magery: 4, magery_level: 2 }, 'Bard')
		).toBe('Spell book for Bard: level 999, Bard magery, magery level 2');
	});

	const empty: BuildStep = {
		level: 1,
		exp: null,
		health: null,
		hp_min: null,
		hp_max: null,
		agility: null,
		swings: null,
		damage: null,
		weapon_speed: null,
		weapon_damage: null
	};
	const build = (steps: BuildStep[], over: Partial<ClassRaceBuild> = {}): ClassRaceBuild => ({
		class: 1,
		race: 2,
		text: '',
		lines: [],
		levels: [1, 1, 10, 25, 50],
		error: null,
		exp_chart: null,
		hp_roll: null,
		steps,
		...over
	});

	it('turns the build numbers into table rows', () => {
		const steps = [1, 10, 25, 50].map((level, k): BuildStep => ({
			level,
			exp: 12345 * (k + 1),
			health: 40 + k,
			hp_min: 55,
			hp_max: 80,
			agility: 50,
			swings: 2.33,
			damage: 46,
			weapon_speed: 2000 + 1000 * k,
			weapon_damage: 10
		}));
		const v = buildView(build(steps, { exp_chart: 250, hp_roll: { min: 4, max: 9 } }));
		expect(v.expChart).toBe('250%');
		expect(v.hpRoll).toBe('4-9');
		expect(v.show).toEqual({ exp: true, hp: true, speed: true });
		expect(v.rows).toHaveLength(4);
		expect(v.rows[0]).toEqual({
			level: 1,
			exp: '12,345',
			health: '40',
			hp: '55-80',
			weapon: '2000/10',
			agility: '50',
			swings: '2.33',
			damage: '46'
		});
	});

	it('hides the column groups a pair has no numbers for', () => {
		const v = buildView(build([empty, empty, empty, empty]));
		expect(v.show).toEqual({ exp: false, hp: false, speed: false });
		expect([v.expChart, v.hpRoll]).toEqual(['', '']);
		expect(v.rows[0]).toEqual({ level: 1, exp: '', health: '', hp: '', weapon: '', agility: '', swings: '', damage: '' });
	});

	it('takes a whole markup of up to three digits', () => {
		expect([0, 5, 999].every(validMarkup)).toBe(true);
		// an emptied box, a half-typed fraction, a sign and a fourth digit
		expect([null, 1.5, -1, 1000, Number.NaN].some(validMarkup)).toBe(false);
	});

	it('lists the named rows as options', () => {
		expect(
			otherOptions([
				{ number: 1, name: 'Warrior' },
				{ number: 2, name: '' },
				{ number: 3, name: 'Mage' }
			])
		).toEqual([
			{ value: '1', label: 'Warrior' },
			{ value: '3', label: 'Mage' }
		]);
	});
});

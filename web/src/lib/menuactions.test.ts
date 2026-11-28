import { describe, expect, it, vi } from 'vitest';
import { createMenuActions } from './menuactions.svelte';
import { dialogs } from './dialogs.svelte';
import { calcPrefill, combatPrefill, vsMob } from './handoff.svelte';

function deps() {
	const toggles: [string, number][] = [];
	const removed: [string, number][] = [];
	const lists = { weapons: [5], armour: [], spells: [], monsters: [7] };
	const cmp = {
		lists,
		toggle: (k: string, n: number) => toggles.push([k, n]),
		removeAt: (k: string, i: number) => removed.push([k, i])
	};
	const doc = { bless: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], learned_spells: [3], equipped: [] as number[] };
	const chars = { doc, options: {}, edit: (f: (d: typeof doc) => void) => f(doc) };
	const go = vi.fn();
	return { toggles, removed, doc, go, d: { chars, cmp, go } as never };
}

describe('menu actions', () => {
	it('adds a record to its compare list, and removes the selected entry from a compare list', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('saveList', { list: 'weapons', number: 9 });
		expect(x.toggles).toEqual([['weapons', 9]]);
		await a.run('saveList', { list: 'weaponCompare', number: 5 });
		expect(x.removed).toEqual([['weapons', 0]]);
		await a.run('monsterList', { list: 'monsters', number: 4 });
		expect(x.toggles.at(-1)).toEqual(['monsters', 4]);
	});

	it('opens the Compare tab after an add, not a removal, when Jump to Equip/Lists on Add is checked', async () => {
		const x = deps();
		const setActive = vi.fn();
		const d = { ...(x.d as object), jump: () => true } as never;
		(d as { cmp: { setActive: unknown } }).cmp.setActive = setActive;
		const a = createMenuActions(d);
		await a.run('saveList', { list: 'weapons', number: 9 });
		expect(setActive).toHaveBeenCalledWith('weapons');
		expect(x.go).toHaveBeenLastCalledWith('/compare');
		x.go.mockClear();
		// weapon 5 is already on the list, so this removes it
		await a.run('saveList', { list: 'weapons', number: 5 });
		expect(x.go).not.toHaveBeenCalled();
		// unchecked: stay where you are
		const off = createMenuActions({ ...(x.d as object), jump: () => false } as never);
		await off.run('saveList', { list: 'weapons', number: 10 });
		expect(x.go).not.toHaveBeenCalled();
	});

	it('opens the combat setup with what MME passes it', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('setBackstabWeapon', { list: 'weapons', number: 14 });
		expect(combatPrefill.take()).toEqual({ backstab: 14 });
		await a.run('setCombatSpell', { list: 'spells', number: 15 });
		expect(x.go).toHaveBeenLastCalledWith('/character');
		expect(combatPrefill.take()).toEqual({ spell: 15 });
	});

	it('opens the hit calculator with the monster and the side that was answered', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		// mnuAuxPopUpItem_Click "Hit Calc vs Mob": MME asks "attacker [yes] or defender [no]" first
		const ran = a.run('hitCalc', { list: 'monsters', number: 7 });
		expect(dialogs.question?.choices.map((c) => c.value)).toEqual(['attacker', 'defender']);
		dialogs.question?.resolve('defender');
		await ran;
		expect(x.go).toHaveBeenLastCalledWith('/calc/hit');
		// the page takes the hand-off once
		expect(calcPrefill.take('hit')).toEqual({ monster: 7, side: 'defender' });
		expect(calcPrefill.take('hit')).toBeUndefined();
		// Cancel opens nothing and hands nothing over
		x.go.mockClear();
		const cancelled = a.run('hitCalc', { list: 'monsters', number: 7 });
		dialogs.question?.resolve(undefined);
		await cancelled;
		expect(x.go).not.toHaveBeenCalled();
		expect(calcPrefill.take('hit')).toBeUndefined();
	});

	it('marks a spell learned or not, and takes the first open bless slot once', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('learn', { list: 'spells', number: 3 });
		expect(x.doc.learned_spells).toEqual([]);
		await a.run('learn', { list: 'spells', number: 3 });
		expect(x.doc.learned_spells).toEqual([3]);
		await a.run('setBless', { list: 'spells', number: 40 });
		expect(x.doc.bless[0]).toBe(40);
		expect(await a.run('setBless', { list: 'spells', number: 40 })).toBe('Already a bless spell');
	});

	it('sets the weapon calc from the monster row (AC/DR, dodge) and the spell calc from its MR', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		const cells = ['8', 'cave worm', '', '', '', '14/3', '9', '43'];
		await a.run('setWeaponCalc', { list: 'monsters', number: 8, cells });
		expect(vsMob.weapons).toMatchObject({ ac: '14', dr: '3', dodge: '9', name: 'cave worm' });
		expect(x.go).toHaveBeenLastCalledWith('/weapons');
		await a.run('setSpellCalc', { list: 'monsters', number: 8, cells });
		expect(vsMob.spells?.mr).toBe('43');
	});

	it('uses the lair averages of the pane for a lair-only group', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('setWeaponCalc', {
			list: 'monsters',
			number: 8,
			cells: ['8', 'orc lair', '', '', '', '1/1', '1', '1'],
			lairStats: true,
			lines: [
				{ text: 'AVG AC/DR', subs: ['20/5'] },
				{ text: 'AVG Dodge', subs: ['12'] }
			]
		});
		expect(vsMob.weapons).toMatchObject({ ac: '20', dr: '5', dodge: '12' });
	});

	it('goes to the Monsters tab for the summoning lookup', async () => {
		const x = deps();
		await createMenuActions(x.d).run('lookUpMonster', { list: 'monsters', number: 21 });
		expect(x.go).toHaveBeenLastCalledWith('/monsters');
	});
});

import { describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { fullMessage, pinMessage } from './compare';
import { createMenuActions } from './menuactions.svelte';
import { dialogs } from './dialogs.svelte';
import { calcPrefill, combatPrefill, vsMob } from './handoff.svelte';

function deps() {
	const toggles: [string, number][] = [];
	const lists = { weapons: [5], armour: [], spells: [], monsters: [7] };
	const cmp = {
		lists,
		toggle: (k: string, n: number) => {
			toggles.push([k, n]);
			return 'pinned';
		}
	};
	const doc = { bless: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], learned_spells: [3], equipped: [] as number[] };
	const chars = { doc, options: {}, edit: (f: (d: typeof doc) => void) => f(doc) };
	const go = vi.fn();
	return { toggles, doc, go, d: { chars, cmp, go } as never };
}

describe('menu actions', () => {
	it('pins a record from its list', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('saveList', { list: 'weapons', number: 9 });
		expect(x.toggles).toEqual([['weapons', 9]]);
		await a.run('monsterList', { list: 'monsters', number: 4 });
		expect(x.toggles.at(-1)).toEqual(['monsters', 4]);
	});

	it('says so when a kind is full', async () => {
		const x = deps();
		const full = { ...(x.d as { cmp: object }).cmp, toggle: () => 'full' };
		const a = createMenuActions({ ...(x.d as object), cmp: full } as never);
		expect(await a.run('saveList', { list: 'weapons', number: 9 })).toBe(fullMessage('weapons'));
	});

	it("says so when a monster line's pin took a pin off", async () => {
		const x = deps();
		const off = { ...(x.d as { cmp: object }).cmp, toggle: () => 'unpinned' };
		const a = createMenuActions({ ...(x.d as object), cmp: off } as never);
		const line = { list: 'monsterDetail' as const, number: 7, line: { kind: 'monster', number: 4 } };
		expect(await a.run('monsterList', line)).toBe(pinMessage('monsters', 'unpinned'));
		// the pane's button shows the pin by its pressed state, so it says nothing; a full kind is still said
		expect(await a.addToCompare('monsters', 4, true)).toBeUndefined();
		const full = createMenuActions({ ...(x.d as object), cmp: { ...off, toggle: () => 'full' } } as never);
		expect(await full.addToCompare('monsters', 4, true)).toBe(fullMessage('monsters'));
	});

	it('pins a pane line by what it stands for, an item by its type in the items table', async () => {
		const x = deps();
		const table = vi
			.spyOn(api, 'table')
			.mockResolvedValue([{ number: 20, item_type: 1 }, { number: 21, item_type: 0 }, { number: 22, item_type: 8 }] as never);
		const a = createMenuActions(x.d);
		const line = (kind: string, number: number) => ({ list: 'monsterDetail' as const, number: 7, line: { kind, number } });
		await a.run('monsterList', line('item', 20));
		await a.run('monsterList', line('item', 21));
		// CompareAddItem has no list for a key or a scroll; a record the table lacks adds nothing either
		expect(await a.run('monsterList', line('item', 22))).toBeUndefined();
		expect(await a.run('monsterList', line('item', 99))).toBeUndefined();
		await a.run('monsterList', line('spell', 3));
		await a.run('monsterList', line('monster', 4));
		expect(x.toggles).toEqual([['weapons', 20], ['armour', 21], ['spells', 3], ['monsters', 4]]);
		expect(table).toHaveBeenCalledWith('items');
		table.mockRestore();
	});

	it('opens the combat setup with what MME passes it', async () => {
		const x = deps();
		const a = createMenuActions(x.d);
		await a.run('setBackstabWeapon', { list: 'weapons', number: 14 });
		expect(combatPrefill.take()).toEqual({ backstab: 14 });
		await a.run('setCombatSpell', { list: 'spells', number: 15 });
		expect(x.go).toHaveBeenLastCalledWith('/character/sandbox');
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
		expect(x.go).toHaveBeenLastCalledWith('/tools/hit');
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

	it('opens the monster for the summoning lookup', async () => {
		const x = deps();
		await createMenuActions(x.d).run('lookUpMonster', { list: 'monsters', number: 21 });
		expect(x.go).toHaveBeenLastCalledWith('/monsters/21');
	});
});

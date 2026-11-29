import { describe, expect, it } from 'vitest';
import { newCharacter, type EvalState } from './character';
import type { EvalRow, EvalTable } from './evaluate';
import { candidates, carriedRows, sheetTiles, SLOT_FILTER, SLOT_ORDER, slotRequest, wornSlots } from './sheet';

const doc = { ...newCharacter('Tess'), class: 3, race: 2, level: 12 };

const cell = (text: string) => ({ text, sort: text });
const row = (number: number, name: string, vs_worn?: EvalRow['vs_worn']): EvalRow => ({ number, cells: [cell(String(number)), cell(name)], vs_worn });

describe('sheet', () => {
	it('orders the twenty slots, weapon first', () => {
		expect([...SLOT_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i));
		expect(SLOT_ORDER.slice(0, 2)).toEqual([16, 15]);
	});

	it('maps each slot to the list filter', () => {
		// the slot keys of the Armour list's slot filter (U-020a)
		expect(SLOT_FILTER).toEqual({
			0: 'head',
			1: 'ears',
			2: 'neck',
			3: 'back',
			4: 'torso',
			5: 'arms',
			6: 'wrist',
			7: 'wrist',
			8: 'hands',
			9: 'finger',
			10: 'finger',
			11: 'waist',
			12: 'legs',
			13: 'feet',
			14: 'worn',
			15: 'off_hand',
			16: null,
			17: 'eyes',
			18: 'face',
			19: 'everywhere'
		});
		expect(Object.values(SLOT_FILTER)).not.toContain('nowhere');
	});

	it('asks the list for the slot, compared with what is worn', () => {
		const head = slotRequest(0, doc);
		expect(head.tab).toBe('armour');
		expect(head.body.options).toEqual({ armour: { slot: 'head' }, vs_worn: true });
		expect(head.body.global_filter.use_character).toBe(true);
		expect(head.body.global_filter.min_item_level).toBe(0);
		expect(head.body.character).toBe(doc);
		const weapon = slotRequest(16, doc);
		expect(weapon.tab).toBe('weapons');
		expect(weapon.body.options).toEqual({ vs_worn: true });
		expect(slotRequest(9, doc)).toEqual(slotRequest(10, doc));
		expect(slotRequest(0, doc, 15).body.global_filter.min_item_level).toBe(15);
	});

	it('lists what is carried, then what is stashed', () => {
		const names: Record<number, string> = { 10: 'Rope', 11: 'Torch' };
		const rows = carriedRows(
			{ carried: [{ item: 10, qty: 1 }, { item: 99, qty: 3 }], stash: [{ item: 11, qty: 2 }] },
			(n) => names[n]
		);
		expect(rows).toEqual([
			{ where: 'carried', item: 10, name: 'Rope', qty: 1 },
			{ where: 'carried', item: 99, name: 'Item 99', qty: 3 },
			{ where: 'stash', item: 11, name: 'Torch', qty: 2 }
		]);
		expect(carriedRows({}, () => 'x')).toEqual([]);
	});

	it('reads the candidates from the answer', () => {
		const table: EvalTable = {
			columns: [
				{ id: 'num', header: '#', numeric: true },
				{ id: 'name', header: 'Name', numeric: false }
			],
			rows: [
				row(0, 'Nothing here'),
				row(7, 'Iron cap', { slot: 0, worn: 5, deltas: [1, 0, 2], upgrade: false }),
				row(6, 'Gold helm', { slot: 0, worn: 5, deltas: [3, 1, -1], upgrade: true }),
				row(5, 'Leather cap', { slot: 0, worn: 5, deltas: [0, 0, 0], upgrade: false }),
				row(8, 'Plain hood')
			],
			vs_worn: {
				columns: [
					{ id: 'ac', header: 'AC', of: 'ac', better: 'higher' },
					{ id: 'dr', header: 'DR', of: 'dr', better: 'higher' },
					{ id: 'enc', header: 'Enc', of: 'enc', better: 'lower' }
				],
				worn: [{ slot: 0, slot_name: 'Head', number: 5, name: 'Leather cap', values: [1, 0, 5] }]
			}
		};
		const out = candidates(table, 5);
		expect(out.against).toBe('Leather cap');
		expect(out.rows.map((r) => r.number)).toEqual([5, 6, 7, 8]);
		expect(out.rows[0]).toMatchObject({ worn: true, deltas: [] });
		expect(out.rows[1]).toEqual({
			number: 6,
			name: 'Gold helm',
			worn: false,
			upgrade: true,
			deltas: [
				{ id: 'ac', label: 'AC', text: '+3', verdict: 'better' },
				{ id: 'dr', label: 'DR', text: '+1', verdict: 'better' },
				{ id: 'enc', label: 'Weight', text: '−1', verdict: 'better' }
			]
		});
		expect(out.rows[2].deltas).toEqual([
			{ id: 'ac', label: 'AC', text: '+1', verdict: 'better' },
			{ id: 'enc', label: 'Weight', text: '+2', verdict: 'worse' }
		]);
		expect(out.rows[3]).toMatchObject({ name: 'Plain hood', upgrade: false, deltas: [] });
		expect(candidates({ ...table, vs_worn: { ...table.vs_worn!, worn: [] } }, 5).against).toBe('nothing');
	});

	it('names the item the unworn rows are compared with', () => {
		const table: EvalTable = {
			columns: [{ id: 'name', header: 'Name', numeric: false }],
			rows: [
				{ number: 20, cells: [cell('Ring B')], vs_worn: { slot: 10, worn: 20, deltas: [0], upgrade: false } },
				{ number: 21, cells: [cell('Ring A')], vs_worn: { slot: 9, worn: 21, deltas: [0], upgrade: false } },
				{ number: 22, cells: [cell('Ring C')], vs_worn: { slot: 9, worn: 21, deltas: [1], upgrade: true } }
			],
			vs_worn: {
				columns: [{ id: 'ac', header: 'AC', of: 'ac', better: 'higher' }],
				worn: [
					{ slot: 9, slot_name: 'Finger 1', number: 21, name: 'Ring A', values: [0] },
					{ slot: 10, slot_name: 'Finger 2', number: 20, name: 'Ring B', values: [0] }
				]
			}
		};
		expect(candidates(table, 20).against).toBe('Ring A');
		// only the two worn rings listed: each stands against itself, so the first of them is named
		expect(candidates({ ...table, rows: table.rows.slice(0, 2) }, 20).against).toBe('Ring B');
		// no row was compared at all
		const bare = { ...table, rows: table.rows.map((r) => ({ number: r.number, cells: r.cells })) };
		expect(candidates(bare, 20).against).toBe('nothing');
	});

	it('orders each group by the first compared column, the better way first, then by name', () => {
		const table = (better: 'higher' | 'lower'): EvalTable => ({
			columns: [{ id: 'name', header: 'Name', numeric: false }],
			rows: [
				{ number: 1, cells: [cell('Delta')], vs_worn: { slot: 0, worn: 9, deltas: [-2], upgrade: false } },
				{ number: 2, cells: [cell('Charlie')], vs_worn: { slot: 0, worn: 9, deltas: [1], upgrade: true } },
				{ number: 3, cells: [cell('Bravo')], vs_worn: { slot: 0, worn: 9, deltas: [3], upgrade: true } },
				{ number: 4, cells: [cell('Alpha')], vs_worn: { slot: 0, worn: 9, deltas: [1], upgrade: true } },
				{ number: 5, cells: [cell('Echo')] }
			],
			vs_worn: { columns: [{ id: 'x', header: 'X', of: 'x', better }], worn: [] }
		});
		// upgrades by the larger gain, a tie by name; then the rest, an uncompared row counting as no change
		expect(candidates(table('higher'), 0).rows.map((r) => r.name)).toEqual(['Bravo', 'Alpha', 'Charlie', 'Echo', 'Delta']);
		expect(candidates(table('lower'), 0).rows.map((r) => r.name)).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta', 'Echo']);
		// a column the client has no word for keeps the server's header
		expect(candidates(table('higher'), 0).rows[0].deltas).toEqual([{ id: 'x', label: 'X', text: '+3', verdict: 'better' }]);
	});

	it('tiles show totals, never a bonus under a total\'s name', () => {
		const stats = Array.from({ length: 47 }, (_, i) => `s${i}`);
		const ev = {
			stats,
			hp: { average: 320, min: 250, max: 390 },
			mana: { max_mana: 6 },
			dodge: -20,
			encum: { current: '120', max: '300', word: null, caption: null, tag: 'Light' }
		} as unknown as EvalState;
		const tiles = sheetTiles(ev);
		expect(tiles.map((t) => t.id)).toEqual(['hp', 'mana', 'defence', 'accuracy', 'dodge', 'encum']);
		// the character's hit points and mana, not lblInvenCharStat(5) and (6), which are the gear and bless bonus
		expect(tiles[0]).toMatchObject({ value: '320', sub: '250 to 390' });
		expect(tiles[1].value).toBe('6');
		expect(tiles.map((t) => t.value).join(' ')).not.toMatch(/s5|s6|s11|s30/);
		expect(tiles[2].value).toBe('s2 / s3');
		expect(tiles[3].value).toBe('s10');
		expect(tiles[4].value).toBe('-20');
		expect(tiles[5]).toMatchObject({ value: '120 / 300', sub: 'Light' });
		// before a class and race are picked there is nothing to total
		const blank = sheetTiles({ ...ev, hp: { average: null, min: null, max: null }, mana: { max_mana: null } } as unknown as EvalState);
		expect(blank[0]).toMatchObject({ value: '\u2014', sub: undefined });
		expect(blank[1].value).toBe('\u2014');
	});

	it('lays worn gear on the twenty slots', () => {
		const worn = (item: number, mme_slot: number) => ({ item, name: `I${item}`, slot: 0, mme_slot, mme_slot_name: '', uses: 0 });
		const slots = wornSlots({ worn: [worn(1, 0), worn(2, 13), worn(3, 25)], weapon: { item: 9, name: 'Sword', mme_slot: 16, mapped: true } });
		expect(slots).toHaveLength(20);
		expect(slots[0]).toEqual({ item: 1, name: 'I1' });
		expect(slots[13]).toEqual({ item: 2, name: 'I2' });
		expect(slots[16]).toEqual({ item: 9, name: 'Sword' });
		expect(slots.filter((s) => s.item !== 0)).toHaveLength(3);
		const unarmed = wornSlots({ worn: [], weapon: { item: 9, name: 'Sword', mme_slot: 16, mapped: false } });
		expect(unarmed[16]).toEqual({ item: 0, name: '' });
	});
});

import { describe, expect, it } from 'vitest';
// Loaded before the registry, as the layout does: an import cycle would fail here.
import {
	castRows,
	damageHeading,
	damageRows,
	flagChips,
	hoverSummary,
	itemActionList,
	itemTiles,
	propertyRows,
	usableNote
} from './itemdetail';
import { kindLogic } from './components/detail/registry';
import type { DetailContext } from './components/detail/view';
import type { ItemFacts, Pane, WeaponDamage } from './detail';
import { SAMPLE_ARMOUR_PANE, SAMPLE_WEAPON_PANE } from './detail.samples';

const BLADE = SAMPLE_WEAPON_PANE.item!;
const HELM = SAMPLE_ARMOUR_PANE.item!;
const blade = (o: Partial<ItemFacts>): ItemFacts => ({ ...BLADE, ...o });
const helm = (o: Partial<ItemFacts>): ItemFacts => ({ ...HELM, ...o });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('item tiles', () => {
	it("a weapon's tiles", () => {
		const tiles = itemTiles(BLADE);
		expect(ids(tiles)).toEqual(['magic', 'damage', 'hit', 'speed', 'accuracy', 'weight']);
		expect(tiles[0]).toMatchObject({ label: 'Magic level', value: 'None', sub: 'misses magical monsters' });
		expect(tiles.find((t) => t.id === 'damage')).toMatchObject({ value: '24', sub: '3.5 swings, 80% to hit' });
		expect(tiles.find((t) => t.id === 'hit')).toMatchObject({ value: '4-12', sub: 'average 8' });
		expect(tiles.find((t) => t.id === 'accuracy')?.sub).toBeUndefined();

		const all = itemTiles(blade({ ac: 1, weapon: { ...BLADE.weapon!, bs_accuracy: 7 } }));
		// six at most: the weight gives way (it is in the properties too)
		expect(ids(all)).toEqual(['magic', 'damage', 'hit', 'speed', 'accuracy', 'defence']);
		expect(all.length).toBeLessThanOrEqual(6);
		expect(all.find((t) => t.id === 'accuracy')?.sub).toBe('Backstab 7');

		const bare = itemTiles(blade({ damage: null, accuracy: 0 }));
		expect(ids(bare)).toEqual(['magic', 'hit', 'speed', 'weight']);

		const magical = itemTiles(blade({ abilities: [{ ability: 28, value: 2, name: 'Magical', text: 'Magical: 2' }] }));
		expect(magical[0]).toMatchObject({ id: 'magic', value: '+2', sub: 'hits monsters needing up to +2', tone: 'positive' });
		expect(bare.find((t) => t.id === 'hit')?.sub).toBeUndefined();
	});

	it("an armour's tiles", () => {
		const tiles = itemTiles(HELM);
		expect(ids(tiles)).toEqual(['defence', 'weight', 'limit']);
		expect(tiles[0].value).toBe('2.5 / 0.5');
		expect(ids(itemTiles(helm({ limit: 0, level_req: 5, accuracy: 2 })))).toEqual(['defence', 'accuracy', 'weight', 'level']);
	});

	it("another item's tiles", () => {
		const key = blade({
			type: { code: 8, label: 'Container' },
			weapon: null,
			damage: null,
			uses: { count: 3, retained: false },
			price: { amount: 1250, coin: { code: 1, label: 'Silver' } }
		});
		const tiles = itemTiles(key);
		expect(ids(tiles)).toEqual(['uses', 'weight', 'price']);
		expect(tiles[0].sub).toBe('destroyed when used up');
		expect(tiles[2].value).toBe('1,250 Silver');
	});
});

describe('damage', () => {
	const D = BLADE.damage!;
	const dmg = (o: Partial<WeaponDamage>): WeaponDamage => ({ ...D, ...o });

	it('words the damage table', () => {
		expect(ids(damageRows(D))).toEqual(['round', 'swings', 'chance', 'hit', 'crit', 'first']);
		expect(ids(damageRows(dmg({ crit: null, first_round: null })))).toEqual(['round', 'swings', 'chance', 'hit']);
		const full = dmg({
			crit: { chance: 10, avg: 20, max: 36, quick_and_deadly: 4 },
			extra: { avg_hit: 3, avg_swing: 3 },
			forced_stealth: true
		});
		expect(ids(damageRows(full))).toEqual(['round', 'swings', 'chance', 'hit', 'crit', 'qnd', 'extra', 'first', 'stealth']);
		expect(damageRows(full).find((r) => r.id === 'extra')?.value).toBe('3 a hit');
		expect(damageRows(dmg({ extra: { avg_hit: 3, avg_swing: 2.5 } })).find((r) => r.id === 'extra')?.value).toBe(
			'3 a hit, 2.5 a swing'
		);
		expect(damageRows(D).find((r) => r.id === 'hit')?.value).toBe('4-12, average 8');
		expect(damageRows(D).find((r) => r.id === 'crit')?.value).toBe('10%, average 20, at most 36');
		expect(damageRows(D).find((r) => r.id === 'first')?.value).toBe('21 with 3 swings');
	});

	it('heads the damage with the attack and level', () => {
		expect(damageHeading(D)).toBe('Damage');
		expect(damageHeading(dmg({ attack: { code: 4, label: 'Backstab' }, at_level: 30 }))).toBe('Backstab at level 30');
	});
});

describe('casts', () => {
	it('rows the casts, the chance blank when there is none', () => {
		expect(castRows(BLADE)).toEqual([{ spell: { number: 9101, name: 'test spark' }, chance: '10%', effect: 'Damage 2 to 6' }]);
		const always = blade({ casts: [{ spell: { number: 9102, name: 'test mend' }, effect: 'Heals 1 to 3', chance: null }] });
		expect(castRows(always)).toEqual([{ spell: { number: 9102, name: 'test mend' }, chance: '', effect: 'Heals 1 to 3' }]);
		expect(castRows(HELM)).toEqual([]);
	});
});

describe('facts', () => {
	it('lists the properties that apply', () => {
		expect(propertyRows(BLADE)).toEqual([
			{ label: 'Type', value: 'Weapon' },
			{ label: 'Weapon type', value: '1H Sharp' },
			{ label: 'Hands', value: 'One' },
			{ label: 'Strength needed', value: '40' },
			{ label: 'Level needed', value: '10' },
			{ label: 'Weight', value: '60' },
			{ label: 'Price', value: '25 Gold' }
		]);
		expect(propertyRows(helm({ in_game: false, uses: { count: 2, retained: false } }))).toEqual([
			{ label: 'Type', value: 'Armour' },
			{ label: 'Worn on', value: 'Head' },
			{ label: 'Armour type', value: 'Chainmail' },
			{ label: 'Weight', value: '45' },
			{ label: 'Limit', value: '1 in the realm' },
			{ label: 'Price', value: '8 Gold' },
			{ label: 'Uses', value: '2, destroyed when used up' },
			{ label: 'In the game', value: 'No' }
		]);
	});

	it('names the flags', () => {
		expect(flagChips(BLADE)).toEqual([]);
		expect(flagChips(HELM)).toEqual(['Cannot be dropped']);
		expect(flagChips(blade({ flags: { not_getable: true, not_droppable: true, destroys_on_death: true } }))).toEqual([
			'Cannot be picked up',
			'Cannot be dropped',
			'Destroyed on death'
		]);
	});

	it('says whether the character can use it', () => {
		expect(usableNote(blade({ usable: true, requirements: [] }))).toEqual({ label: 'You can use this', tone: 'positive' });
		expect(usableNote(blade({ usable: false }))).toEqual({ label: 'You cannot use this', tone: 'destructive' });
		expect(usableNote(blade({ usable: null }))).toBeUndefined();
		const weak: ItemFacts['requirements'][number] = { id: 'strength', label: 'Strength', need: '70', have: '50', met: false };
		expect(usableNote(blade({ usable: true, requirements: [weak] }))).toEqual({
			label: 'You can use this, but lack the strength',
			tone: 'warning'
		});
		expect(usableNote(blade({ usable: true, requirements: [{ ...weak, have: '70', met: true }] }))?.tone).toBe('positive');
	});
});

describe('actions', () => {
	it('offers the actions that fit', () => {
		expect(itemActionList(BLADE, false)).toEqual([
			{ id: 'equip', label: 'Equip', primary: true },
			{ id: 'backstab', label: 'Set as backstab weapon' }
		]);
		expect(itemActionList(BLADE, true)[0]).toEqual({ id: 'equip', label: 'Unequip', pressed: true });
		expect(ids(itemActionList(HELM, false))).toEqual(['equip']);
		const plain = helm({ type: { code: 9, label: 'Key' }, slot: null, armour_type: null });
		expect(ids(itemActionList({ ...plain, type: { code: 8, label: 'Container' } }, false))).toEqual(['chest']);
		expect(itemActionList(plain, false)).toEqual([]);
	});
});

describe('popover', () => {
	it('summarises for the popover', () => {
		const s = hoverSummary(SAMPLE_WEAPON_PANE);
		expect(s.damage).toBe('24 a round');
		expect(s.abilities).toEqual(['MinLevel 10', 'Accuracy +5', 'Casts test spark']);
		expect(s.unmet).toEqual(['Strength: 40', 'Class: Sample Class']);
		expect(s.compare).toEqual([
			{
				name: 'Practice Sword',
				rows: [
					{ label: 'Minimum hit', value: '+1', verdict: 'better' },
					{ label: 'Maximum hit', value: '+2', verdict: 'better' },
					{ label: 'Speed', value: '-200', verdict: 'better' },
					{ label: 'Weight', value: '+10', verdict: 'worse' },
					{ label: 'Strength', value: '+10', verdict: 'worse' },
					{ label: 'Type', value: '1H Blunt to 1H Sharp', verdict: 'same' }
				]
			}
		]);
		expect(hoverSummary(SAMPLE_ARMOUR_PANE).damage).toBe('');
		// against an item that differs only in its abilities
		const it = SAMPLE_WEAPON_PANE.item!;
		const same = it.compare.map((b) => ({ ...b, stats: b.stats.map((s) => ({ ...s, after: s.before, diff: 0 })), kinds: [] }));
		expect(hoverSummary({ ...SAMPLE_WEAPON_PANE, item: { ...it, compare: same } }).compare).toEqual([]);
		const { item: _, ...bare } = SAMPLE_WEAPON_PANE;
		expect(hoverSummary(bare as Pane)).toEqual({ damage: '', abilities: [], unmet: [], compare: [] });
	});
});

describe('registry', () => {
	it('registers the kind', () => {
		const logic = kindLogic('items');
		expect(logic.tiles).toBeTypeOf('function');
		expect(logic.actions).toBeTypeOf('function');
		expect(logic.sourceTitles).toBeDefined();
		const ctx: DetailContext = {
			kind: 'items',
			slug: 'weapons',
			number: SAMPLE_WEAPON_PANE.number,
			mode: 'panel',
			hasCharacter: true,
			hideNumbers: false
		};
		expect(ids(logic.tiles!(SAMPLE_WEAPON_PANE, ctx))).toEqual(ids(itemTiles(BLADE)));
		// nothing is worn by the character a fresh store starts with
		const actions = logic.actions!(SAMPLE_WEAPON_PANE, ctx);
		expect(actions.map((a) => [a.id, a.label, a.primary ?? false])).toEqual([
			['equip', 'Equip', true],
			['backstab', 'Set as backstab weapon', false]
		]);
		expect(actions.every((a) => typeof a.run === 'function')).toBe(true);
		const { item: _, ...bare } = SAMPLE_WEAPON_PANE;
		expect(logic.actions!(bare as Pane, ctx)).toEqual([]);
		expect(logic.tiles!(bare as Pane, ctx)).toEqual([]);
	});
});

import { describe, expect, it } from 'vitest';
import { kindLogic } from './components/detail/registry';
import type { MonsterAttackFact, MonsterFacts, PaneLine } from './detail';
import { SAMPLE_MONSTER_PANE } from './detail.samples';
import {
	CALC_SECTIONS,
	attackRows,
	calcLines,
	dodgeOf,
	itemTarget,
	itemTargets,
	monsterActionList,
	monsterFacts,
	monsterTiles,
	vsMobOf
} from './monsterdetail';

const base = SAMPLE_MONSTER_PANE.monster as MonsterFacts;
const monster = (over: Partial<MonsterFacts>): MonsterFacts => ({ ...base, ...over });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

const NONE = { versus: 'none' as const, avg: 6.5, max: 18, note: 'stored' };
const CHAR = { versus: 'character' as const, avg: 4.25, max: null, note: 'vs you' };
const PARTY = { versus: 'party' as const, avg: 12, max: 30, note: 'vs party' };

function plainLine(section: PaneLine['section'], target: PaneLine['target'] = null): PaneLine {
	return { label: String(section), kind: 'plain', cells: [{ text: 'x' }], target, section };
}

describe('monster detail', () => {
	it('builds at most six tiles in order', () => {
		const tiles = monsterTiles(monster({ regen_hours: 2, damage: [NONE] }));
		expect(ids(tiles)).toEqual(['exp', 'hp', 'defence', 'mr', 'damage', 'regen']);
		const regen = tiles.find((t) => t.id === 'regen');
		expect(regen).toMatchObject({ label: 'Regen time', value: '2', unit: 'h' });
		const hp = tiles.find((t) => t.id === 'hp');
		expect(hp).toMatchObject({ value: '120', sub: '+10 every 18 rounds' });
		const exp = monsterTiles(monster({ exp: 1250 })).find((t) => t.id === 'exp');
		expect(exp?.value).toBe('1,250');
	});

	it('the damage tile prefers the figure against the character', () => {
		const all = monsterTiles(monster({ damage: [NONE, PARTY, CHAR] })).find((t) => t.id === 'damage');
		expect(all).toMatchObject({ value: '4.25', sub: 'against you', hint: 'vs you', tone: 'violet' });
		const party = monsterTiles(monster({ damage: [NONE, PARTY] })).find((t) => t.id === 'damage');
		expect(party).toMatchObject({ value: '12', sub: 'against your party, max 30', tone: 'violet' });
		const none = monsterTiles(monster({ damage: [NONE] })).find((t) => t.id === 'damage');
		expect(none?.sub).toBe('before defences, max 18');
		expect(none?.tone).toBeUndefined();
		expect(ids(monsterTiles(monster({ damage: [] })))).not.toContain('damage');
	});

	it('leaves the regen tile out when the monster has no regen time', () => {
		expect(ids(monsterTiles(monster({ regen_hours: 0 })))).not.toContain('regen');
	});

	it('words a physical and a spell attack', () => {
		const physical: MonsterAttackFact = {
			name: 'bites',
			kind: 'physical',
			chance: 70,
			min: 2,
			max: 9,
			accuracy: 60,
			spell: null,
			energy: 500,
			max_per_round: 2,
			hit_spell: { spell: { number: 9105, name: 'venom' }, effect: 'Poison 3' }
		};
		const spell: MonsterAttackFact = {
			name: 'zaps',
			kind: 'spell',
			chance: 30,
			min: null,
			max: null,
			accuracy: null,
			spell: { spell: { number: 9101, name: 'spark' }, effect: 'Damage 2 to 6', level: 8, success: 90 },
			energy: 1000,
			max_per_round: null,
			hit_spell: null
		};
		const [p, s] = attackRows(monster({ attacks: [physical, spell] }));
		expect(p).toEqual({
			name: 'bites',
			kind: 'physical',
			chance: '70%',
			damage: '2-9',
			accuracy: '60',
			energy: '500 (up to 2 a round)',
			spell: null,
			level: null,
			effect: '',
			hitSpell: { spell: { number: 9105, name: 'venom' }, effect: 'Poison 3' }
		});
		expect(s).toEqual({
			name: 'zaps',
			kind: 'spell',
			chance: '30%',
			damage: '',
			accuracy: '90% success',
			energy: '1000',
			spell: { number: 9101, name: 'spark' },
			level: 8,
			effect: 'Damage 2 to 6',
			hitSpell: null
		});
	});

	it('lists the facts that apply', () => {
		const bare = monster({ game_limit: 0, attacks: [], cash: null, hostile: 'yes', follow_pct: 5, charm_level: 12 });
		expect(monsterFacts(bare)).toEqual([
			{ id: 'hostile', label: 'Hostile', value: 'Yes' },
			{ id: 'follow', label: 'Follows', value: '5%', numeric: true },
			{ id: 'charm', label: 'Charm level', value: '12', numeric: true }
		]);
		const full = monster({
			game_limit: 3,
			energy: 1000,
			attacks: base.attacks,
			cash: { copper: 250, text: '2.5 Gold' },
			hostile: 'no'
		});
		const facts = monsterFacts(full);
		expect(ids(facts)).toEqual(['hostile', 'follow', 'charm', 'limit', 'energy', 'cash']);
		expect(facts[0].value).toBe('No');
		expect(facts[3]).toEqual({ id: 'limit', label: 'Game limit', value: '3', numeric: true });
		expect(facts[4]).toEqual({ id: 'energy', label: 'Energy / round', value: '1000', numeric: true });
		expect(facts[5]).toEqual({ id: 'cash', label: 'Cash, up to', value: '2.5 Gold' });
		expect(monsterFacts(monster({ hostile: 'not_to_evil' }))[0].value).toBe('Not to evil characters');
	});

	it('reads dodge from ability 34', () => {
		expect(dodgeOf(monster({ abilities: [] }))).toBe(0);
		const two = monster({
			abilities: [
				{ ability: 34, value: 10, name: 'Dodge', text: 'Dodge +10' },
				{ ability: 5, value: 3, name: 'Other', text: 'Other 3' },
				{ ability: 34, value: 15, name: 'Dodge', text: 'Dodge +15' }
			]
		});
		expect(dodgeOf(two)).toBe(15);
		expect(vsMobOf('dummy', monster({ ac: 20, dr: 2, mr: 40, abilities: two.abilities }))).toEqual({
			name: 'dummy',
			ac: '20',
			dr: '2',
			dodge: '15',
			mr: '40'
		});
	});

	it('links items through the line targets', () => {
		const lines: PaneLine[] = [
			plainLine('drops', { table: 'items', number: 7, section: 'weapons' }),
			plainLine('attacks', { table: 'spells', number: 3, section: 'spells' }),
			plainLine('attributes', null)
		];
		const map = itemTargets(lines);
		expect(map.size).toBe(1);
		expect(itemTarget(map, 7).section).toBe('weapons');
		expect(itemTarget(map, 8)).toEqual({ table: 'items', number: 8 });
	});

	it('keeps the calculated lines and their positions', () => {
		const order: NonNullable<PaneLine['section']>[] = [
			'attributes',
			'drops',
			'attacks',
			'damage',
			'scripting',
			'lair',
			'reach',
			'spawns'
		];
		const out = calcLines(order.map((s) => plainLine(s)));
		expect(out.lines.map((l) => l.section)).toEqual(CALC_SECTIONS);
		expect(out.index).toEqual([3, 4, 5, 6]);
	});

	it('offers the actions that fit', () => {
		expect(ids(monsterActionList(true))).toEqual(['hit-calc', 'vs-weapons', 'vs-spells']);
		expect(ids(monsterActionList(false))).toEqual(['hit-calc']);
	});

	it('registers the kind', () => {
		const logic = kindLogic('monsters');
		expect(logic.tiles).toBeTypeOf('function');
		expect(logic.actions).toBeTypeOf('function');
		expect(logic.sourcesHeading).toBe('Where it spawns');
		const ctx = {
			kind: 'monsters' as const,
			slug: 'monsters' as const,
			number: 9201,
			mode: 'panel' as const,
			hasCharacter: false,
			hideNumbers: false
		};
		expect(ids(logic.tiles?.(SAMPLE_MONSTER_PANE, ctx) ?? [])).toEqual(ids(monsterTiles(base)));
		expect(ids(logic.actions?.(SAMPLE_MONSTER_PANE, ctx) ?? [])).toEqual(['hit-calc', 'vs-weapons', 'vs-spells']);
	});
});

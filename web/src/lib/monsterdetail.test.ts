import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import DetailView from './components/detail/DetailView.svelte';
import { kindLogic } from './components/detail/registry';
import type { MonsterAttackFact, MonsterFacts, Pane, PaneLine } from './detail';
import { SAMPLE_MONSTER_PANE } from './detail.samples';
import {
	CALC_SECTIONS,
	attackRows,
	betweenRows,
	calcLines,
	damageRows,
	dodgeOf,
	energyParts,
	itemTarget,
	itemTargets,
	monsterActionList,
	monsterFacts,
	monsterTarget,
	monsterTiles,
	spellTarget,
	vsMobOf
} from './monsterdetail';

const base = SAMPLE_MONSTER_PANE.monster as MonsterFacts;
const monster = (over: Partial<MonsterFacts>): MonsterFacts => ({ ...base, ...over });
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

const NONE = { versus: 'none' as const, avg: 6.5, max: 18, note: 'stored' };
const CHAR = { versus: 'character' as const, avg: 4.25, max: null, note: 'vs you' };
const PARTY = { versus: 'party' as const, avg: 12, max: 30, note: 'vs party' };

const PHYSICAL: MonsterAttackFact = {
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
const SPELL: MonsterAttackFact = {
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

function plainLine(section: PaneLine['section'], target: PaneLine['target'] = null): PaneLine {
	return { label: String(section), kind: 'plain', cells: [{ text: 'x' }], target, section };
}

describe('monster detail', () => {
	it('builds at most six tiles in order', () => {
		const tiles = monsterTiles(monster({ hp: 120, hp_regen: 10, regen_hours: 2, damage: [NONE] }));
		expect(ids(tiles)).toEqual(['magic', 'exp', 'hp', 'defence', 'mr', 'damage']);
		expect(tiles.find((t) => t.id === 'exp')).toMatchObject({ sub: 'respawns every 2 h' });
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

	it('leaves the respawn line out when the monster has no regen time', () => {
		expect(monsterTiles(monster({ regen_hours: 0 })).find((t) => t.id === 'exp')?.sub).toBeUndefined();
	});

	it('leads with the magic a weapon needs to hit it', () => {
		const magical = monster({ abilities: [{ ability: 28, value: 3, name: 'Magical', text: 'Magical: 3' }] });
		const [first] = monsterTiles(magical);
		expect(first).toMatchObject({ id: 'magic', label: 'Magic to hit', value: '+3', sub: 'needs a +3 weapon', tone: 'warning' });
		expect(monsterTiles(monster({ abilities: [] }))[0]).toMatchObject({ id: 'magic', value: 'None', sub: 'any weapon hits' });
	});

	it('words a physical and a spell attack', () => {
		const [p, s] = attackRows(monster({ attacks: [PHYSICAL, SPELL] }));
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

	it('words the damage it deals and its between-rounds spells', () => {
		expect(damageRows(monster({ damage: [NONE, CHAR] }))).toEqual([
			{ versus: 'none', label: 'Before defences', avg: '6.5', max: '18', note: 'stored' },
			{ versus: 'character', label: 'Against you', avg: '4.25', max: '', note: 'vs you', tone: 'violet' }
		]);
		expect(damageRows(monster({ damage: [PARTY] }))[0]).toMatchObject({ label: 'Against your party', tone: 'violet' });
		const mend = { spell: { number: 9102, name: 'mend' }, effect: 'Heal 5 to 10', level: 5, chance: 10 };
		expect(betweenRows(monster({ between_rounds: [mend] }))).toEqual([
			{ chance: '10%', spell: { number: 9102, name: 'mend' }, level: 5, effect: 'Heal 5 to 10' }
		]);
		const rob: MonsterAttackFact = { ...PHYSICAL, kind: 'rob', min: 1, max: 4, accuracy: 55, max_per_round: null };
		expect(attackRows(monster({ attacks: [rob] }))[0]).toMatchObject({ kind: 'rob', damage: '1-4', accuracy: '55', energy: '500' });
	});
	it('splits the energy text for the two lines of the attack table', () => {
		expect(energyParts('500 (up to 2 a round)')).toEqual({ amount: '500', note: 'up to 2 a round' });
		expect(energyParts('1000')).toEqual({ amount: '1000', note: '' });
	});
	it('puts a spell attack\'s effect on a row of its own, so the table keeps five columns', () => {
		const html = render(DetailView, { props: { kind: 'monsters', slug: 'monsters', number: SAMPLE_MONSTER_PANE.number, pane: SAMPLE_MONSTER_PANE, mode: 'page' } }).body;
		const table = html.slice(html.indexOf('data-testid="monster-attacks"'));
		const head = table.slice(0, table.indexOf('</thead>'));
		expect(head.match(/<th\b/g)?.length).toBe(5);
		expect(head).not.toContain('Effect');
		expect(table).toContain('data-testid="monster-attack-effect"');
		expect(table).toContain('colspan="5"');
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
			attacks: [PHYSICAL],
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

	// Vitest has no DOM: what the view shows is read off the server-rendered markup.
	const shown = (pane: Pane) =>
		render(DetailView, { props: { kind: 'monsters', slug: 'monsters', number: 9201, pane, mode: 'page' } }).body;
	const has = (html: string, id: string) => html.includes(`data-testid="${id}"`);
	const SECTIONS: NonNullable<PaneLine['section']>[] = [
		'attributes',
		'drops',
		'attacks',
		'damage',
		'scripting',
		'lair',
		'reach',
		'spawns'
	];

	it('shows the typed parts and only the calculated lines', () => {
		const lines = SECTIONS.map((s) =>
			plainLine(s, s === 'drops' ? { table: 'items', number: 7, section: 'weapons' } : null)
		);
		const html = shown({
			...SAMPLE_MONSTER_PANE,
			lines,
			monster: monster({
				attacks: [PHYSICAL, SPELL],
				between_rounds: [{ spell: { number: 9102, name: 'mend' }, effect: 'Heal 5 to 10', level: 5, chance: 10 }],
				damage: [NONE],
				weapon: { number: 7, name: 'fang' },
				create_spell: { spell: { number: 9103, name: 'howl' }, effect: 'Fear' },
				abilities: [{ ability: 34, value: 10, name: 'Dodge', text: 'Dodge +10' }],
				guards: [{ number: 9202, name: 'cub' }],
				drops: [
					{ item: { number: 7, name: 'fang' }, chance: 10 },
					{ item: { number: 8, name: 'pelt' }, chance: 5 }
				]
			})
		});
		for (const id of [
			'monster-detail',
			'monster-attacks-section',
			'monster-attacks',
			'monster-between-rounds',
			'monster-damage-in',
			'monster-facts',
			'monster-links',
			'monster-abilities',
			'monster-guards',
			'monster-drops',
			'monster-note',
			'lines-damage',
			'lines-scripting',
			'lines-lair',
			'lines-reach',
			'action-hit-calc',
			'action-vs-weapons',
			'action-vs-spells',
			'tile-exp',
			'tile-damage'
		]) {
			expect(has(html, id), id).toBe(true);
		}
		for (const id of ['lines-attributes', 'lines-drops', 'lines-attacks', 'lines-spawns']) {
			expect(has(html, id), id).toBe(false);
		}
		// one beside the attack's spell, its hit spell and the between-rounds spell; none beside the create spell
		expect(html.split('data-testid="monster-counters"').length - 1).toBe(3);
		// the weapon and the first drop take their list from the line's target; the item no line names has no address
		expect(html.split('href="/weapons/7"').length - 1).toBe(2);
		expect(html).not.toMatch(/href="[^"]*\/8"/);
		expect(html).toContain('href="/monsters/9202"');
		expect(html).toContain('href="/spells/9103"');
	});

	it('shows only the calculated lines without the typed fields', () => {
		const { monster: _typed, ...rest } = SAMPLE_MONSTER_PANE;
		const html = shown({ ...rest, lines: SECTIONS.map((s) => plainLine(s)) });
		expect(has(html, 'monster-detail')).toBe(true);
		expect(has(html, 'lines-reach')).toBe(true);
		for (const id of ['monster-attacks-section', 'monster-facts', 'monster-note', 'lines-attributes', 'action-vs-weapons']) {
			expect(has(html, id), id).toBe(false);
		}
		expect(has(html, 'action-hit-calc')).toBe(true);
	});

	it('names the spell and monster lists in its links', () => {
		expect(spellTarget(3)).toEqual({ table: 'spells', number: 3, section: 'spells' });
		expect(monsterTarget(4)).toEqual({ table: 'monsters', number: 4, section: 'monsters' });
	});
});

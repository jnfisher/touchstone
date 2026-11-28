import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTER } from './globalfilter';
import {
	createPaneClient,
	groupRows,
	itemSlug,
	linkFor,
	paneBody,
	paneKind,
	refCells,
	refColumns,
	routeLine,
	isReachCompute,
	type RefRow
} from './detail';
import {
	SAMPLE_ARMOUR_PANE,
	SAMPLE_CLASS_PANE,
	SAMPLE_MONSTER_PANE,
	SAMPLE_RACE_PANE,
	SAMPLE_SHOP_PANE,
	SAMPLE_SPELL_PANE,
	SAMPLE_TRAINER_PANE,
	SAMPLE_WEAPON_PANE
} from './detail.samples';

const ref = (o: Partial<RefRow>): RefRow => ({ kind: 'monster', text: '', tag: null, cells: [], target: null, ...o });

describe('detail panes', () => {
	it('maps tabs to panes', () => {
		expect(['weapons', 'armour', 'items'].map(paneKind)).toEqual(['items', 'items', 'items']);
		expect(paneKind('shops')).toBe('shops');
		expect(paneKind('monsters')).toBe('monsters');
		expect(paneKind('rooms')).toBeUndefined();
	});

	it('sends shops_first for the item pane only when Show shops first is on (mnuShopsFirst.Checked)', () => {
		expect(paneBody(undefined, DEFAULT_FILTER, { shopsFirst: true }).shops_first).toBe(true);
		expect(paneBody(undefined, DEFAULT_FILTER).shops_first).toBeUndefined();
	});

	it('sends the character only while the bar mirrors it', () => {
		const doc = { class: 1, race: 1 } as never;
		expect(paneBody(doc, DEFAULT_FILTER).character).toBe(doc);
		expect(paneBody(doc, { ...DEFAULT_FILTER, use_character: false }).character).toBeUndefined();
		expect(paneBody(undefined, DEFAULT_FILTER).character).toBeUndefined();
		// a complete character the bar does not mirror still goes along for the monster pane
		const off = { ...DEFAULT_FILTER, use_character: false };
		expect(paneBody(doc, off, { keepCharacter: true }).character).toBe(doc);
		expect(paneBody({ class: null, race: 1 } as never, off, { keepCharacter: true }).character).toBeUndefined();
		expect(paneBody(doc, off, { options: { attack: 5 } }).options).toEqual({ attack: 5 });
		const b = paneBody(undefined, DEFAULT_FILTER, { charm: 40, showSell: true });
		expect([b.charm, b.show_sell, b.show_charm]).toEqual([40, true, undefined]);
	});

	it('groups rows by kind in order of appearance', () => {
		const g = groupRows([
			{ label: 'a', value: '1', kind: 'flags' },
			{ label: 'b', value: '2', kind: 'abilities' },
			{ label: 'c', value: '3', kind: 'flags' }
		]);
		expect(g.map((x) => [x.title, x.rows.length])).toEqual([
			['Flags', 2],
			['Abilities', 1]
		]);
	});

	it('picks the item tab as MME lists it', () => {
		expect(itemSlug({ item_type: 1, worn: 0 })).toBe('weapons');
		expect(itemSlug({ item_type: 0, worn: 5 })).toBe('armour');
		expect(itemSlug({ item_type: 0, worn: 0 })).toBe('items');
		expect(itemSlug({ item_type: 8, worn: 0 })).toBe('items');
	});

	it('resolves reference links', () => {
		const items = new Map([[7, { item_type: 1, worn: 0 }]]);
		expect(linkFor({ table: 'monsters', number: 25 })).toEqual({ slug: 'monsters', id: 25 });
		expect(linkFor({ table: 'rooms', number: 0, key: '1/405' })).toEqual({ slug: 'rooms', id: '1/405' });
		expect(linkFor({ table: 'items', number: 7 }, items)).toEqual({ slug: 'weapons', id: 7 });
		expect(linkFor({ table: 'items', number: 8 }, items)).toBeUndefined();
	});

	it('lays reference rows out in as many columns as the widest row', () => {
		const rows = [
			ref({ text: '10%', cells: [{ text: 'Monster: x(1)', tag: '1' }] }),
			ref({ text: 'Room: y' })
		];
		const n = refColumns(rows);
		expect(n).toBe(2);
		expect(rows.map((r) => refCells(r, n))).toEqual([
			['10%', 'Monster: x(1)'],
			['Room: y', '']
		]);
	});

	it('posts the body and reports a failure with its reason', async () => {
		let seen: { url: string; body: string } | undefined;
		const ok = createPaneClient((async (url: string, init: RequestInit) => {
			seen = { url, body: String(init.body) };
			return new Response(
				JSON.stringify({
					kind: 'spells',
					number: 3,
					text: 't',
					rows: [],
					references: [],
					compare: [],
					errors: [],
					header: { name: 'a spell', number: 3, badges: [] },
					sources: []
				})
			);
		}) as never);
		const p = await ok.pane('spells', 3, paneBody(undefined, DEFAULT_FILTER));
		expect(p.text).toBe('t');
		expect(p.header.name).toBe('a spell');
		expect(p.sources).toEqual([]);
		expect(seen?.url).toBe('/api/detail/spells/3');
		const bad = createPaneClient((async () => new Response('no spell 9', { status: 404 })) as never);
		await expect(bad.pane('spells', 9, paneBody(undefined, DEFAULT_FILTER))).rejects.toThrow('no spell 9');
	});
});

describe('route lines of the monster pane', () => {
	it('opens a route from the Reachable line and the alternate line, and from nothing else', () => {
		expect(routeLine('reach_route')).toEqual({ alt: false });
		expect(routeLine('reach_route_alt')).toEqual({ alt: true });
		// the compute row and the room rows have their own handling
		expect(routeLine('reach_compute')).toBeUndefined();
		expect(isReachCompute('reach_compute')).toBe(true);
		expect(isReachCompute('reach_route')).toBe(false);
		expect(routeLine('room')).toBeUndefined();
		expect(routeLine('plain')).toBeUndefined();
	});
});

// The key lists are the server's: `item_keys_are_the_contract` and `kind_keys_are_the_contract` in
// bin/touchstone/tests/all/structured.rs assert the same ones on real responses.
describe('the structured contract', () => {
	const ITEM_KEYS = [
		'abilities',
		'ac',
		'accuracy',
		'armour_type',
		'casts',
		'class_ok',
		'classes',
		'compare',
		'damage',
		'dr',
		'flags',
		'in_game',
		'level_req',
		'limit',
		'negates',
		'price',
		'races',
		'requirements',
		'slot',
		'type',
		'usable',
		'uses',
		'weapon',
		'weight'
	];
	const SOURCE_KEYS = ['buy', 'chance', 'group', 'label', 'note', 'relation', 'sell', 'target', 'via'];
	const HEADER_KEYS = ['badges', 'name', 'number'];
	const MONSTER_KEYS = [
		'abilities',
		'ac',
		'alignment',
		'attacks',
		'between_rounds',
		'bs_defense',
		'cash',
		'charm_level',
		'create_spell',
		'damage',
		'death_spell',
		'dr',
		'drops',
		'energy',
		'exp',
		'follow_pct',
		'game_limit',
		'greet_textblock',
		'guards',
		'hostile',
		'hp',
		'hp_regen',
		'mr',
		'regen_hours',
		'type',
		'undead',
		'weapon'
	];
	const SPELL_KEYS = [
		'abilities',
		'attack_type',
		'cap',
		'cast',
		'classes',
		'difficulty',
		'effect',
		'energy',
		'learnable',
		'magery',
		'magery_level',
		'mana',
		'removes',
		'req_level',
		'resist',
		'short',
		'target',
		'usable'
	];
	const SHOP_KEYS = [
		'charm',
		'charm_label',
		'class',
		'markup_pct',
		'max_level',
		'min_level',
		'show_sell',
		'stock',
		'training',
		'type'
	];
	const CLASS_KEYS = [
		'abilities',
		'armour',
		'combat',
		'exp_pct',
		'hp_max',
		'hp_min',
		'magery',
		'magery_level',
		'weapon'
	];
	const RACE_KEYS = ['abilities', 'cp', 'exp_pct', 'hp_bonus', 'stats'];
	const keys = (o: object | undefined) => Object.keys(o ?? {}).sort();

	it('has the keys the server sends', () => {
		for (const pane of [SAMPLE_WEAPON_PANE, SAMPLE_ARMOUR_PANE]) {
			expect(keys(pane.item)).toEqual(ITEM_KEYS);
			expect(keys(pane.header)).toEqual(HEADER_KEYS);
		}
		expect(SAMPLE_WEAPON_PANE.sources).toHaveLength(4);
		for (const s of SAMPLE_WEAPON_PANE.sources) expect(keys(s)).toEqual(SOURCE_KEYS);
	});

	it('has the keys the server sends for the other five kinds', () => {
		expect(keys(SAMPLE_MONSTER_PANE.monster)).toEqual(MONSTER_KEYS);
		expect(keys(SAMPLE_SPELL_PANE.spell)).toEqual(SPELL_KEYS);
		expect(keys(SAMPLE_SHOP_PANE.shop)).toEqual(SHOP_KEYS);
		expect(keys(SAMPLE_TRAINER_PANE.shop)).toEqual(SHOP_KEYS);
		expect(keys(SAMPLE_CLASS_PANE.class)).toEqual(CLASS_KEYS);
		expect(keys(SAMPLE_RACE_PANE.race)).toEqual(RACE_KEYS);
		const others = [
			SAMPLE_MONSTER_PANE,
			SAMPLE_SPELL_PANE,
			SAMPLE_SHOP_PANE,
			SAMPLE_TRAINER_PANE,
			SAMPLE_CLASS_PANE,
			SAMPLE_RACE_PANE
		];
		for (const pane of others) {
			expect(keys(pane.header)).toEqual(HEADER_KEYS);
			for (const s of pane.sources) expect(keys(s)).toEqual(SOURCE_KEYS);
			// one typed object per pane, the one of its kind
			const typed = [pane.item, pane.monster, pane.spell, pane.shop, pane.class, pane.race];
			expect(typed.filter((o) => o !== undefined)).toHaveLength(1);
		}
	});

	it('keeps the monster sample in step with its own lines, as the server does', () => {
		const pane = SAMPLE_MONSTER_PANE;
		const m = pane.monster!;
		const lines = pane.lines!;
		const sections = new Set(lines.map((l) => l.section));
		for (const s of ['attributes', 'drops', 'attacks', 'damage', 'spawns']) expect(sections).toContain(s);
		// a source per line under the "Spawns via ..." heading, naming what the line names
		const spawns = lines.filter((l) => l.section === 'spawns').slice(1);
		expect(pane.sources).toHaveLength(2);
		expect(pane.sources.map((s) => [s.label, s.target])).toEqual(
			spawns.map((l) => [l.cells[0].text, l.target])
		);
		// each attack heads a line with its chance, each drop a numbered line, each damage figure a row
		const labels = lines.map((l) => l.label);
		for (const a of m.attacks) expect(labels).toContain(`(${a.chance}%) ${a.name}`);
		const cells = lines.flatMap((l) => l.cells.map((c) => c.text));
		m.drops.forEach((d, k) =>
			expect(cells).toContain(`${k + 1}. ${d.item.name}(${d.item.number}) (${d.chance}%)`)
		);
		expect(cells.filter((c) => c.startsWith('AVG: '))).toEqual(
			m.damage.map((d) => expect.stringContaining(`AVG: ${d.avg}`))
		);
		const between = m.between_rounds[0];
		expect(cells).toContain(`(${between.chance}%) [test mend(9102), ${between.effect}]`);
		// a toned line or cell has the colour the tone stands for
		for (const part of [...lines, ...lines.flatMap((l) => l.cells)]) {
			expect(part.tone === undefined).toBe(part.color === undefined);
		}
	});

	it('keeps the shop samples in step with their own rows', () => {
		for (const pane of [SAMPLE_SHOP_PANE, SAMPLE_TRAINER_PANE]) {
			const shop = pane.shop!;
			const listed = pane.rows.filter((r) => r.kind === 'shop_line').map((r) => r.value);
			expect([...shop.stock, ...shop.training].map((e) => e.price)).toEqual(listed);
			expect(pane.sources).toHaveLength(pane.references.length);
		}
		expect(SAMPLE_SHOP_PANE.shop!.stock).toHaveLength(3);
		expect(SAMPLE_TRAINER_PANE.shop!.stock).toEqual([]);
		for (const pane of [SAMPLE_CLASS_PANE, SAMPLE_RACE_PANE]) {
			const abilities = (pane.class ?? pane.race)!.abilities;
			expect(abilities.map((a) => a.text).join(', ')).toBe(pane.text);
		}
	});

	it('keeps the samples in step with their own text, as the server does', () => {
		const pane = SAMPLE_WEAPON_PANE;
		const item = pane.item!;
		const value = (kind: string) => pane.rows.find((r) => r.kind === kind)?.value;
		// one source per reference row, describing it
		expect(pane.sources).toHaveLength(pane.references.length);
		pane.sources.forEach((s, i) => {
			const row = pane.references[i];
			expect(row.cells[0].text).toContain(s.label);
			expect(s.target).toEqual(row.target);
			if (s.chance !== null) expect(`${s.chance}%`).toBe(row.text);
		});
		expect(item.abilities.map((a) => a.text).join(', ')).toBe(value('abilities'));
		expect(value('casts')).toContain(`, ${item.casts[0].effect}, ${item.casts[0].chance}%]`);
		const d = item.damage!;
		expect(value('weapon_damage')).toContain(`${d.per_round}/round @ ${d.swings} swings w/${d.hit_chance}% hit chance`);
		expect(item.compare[0].text).toBe(pane.compare[0].text);
		expect(pane.compare[0].label).toBe(`Compared to ${item.compare[0].against.name}`);
		for (const s of item.compare[0].stats) expect(s.after - s.before).toBe(s.diff);
		// the armour sample has no weapon parts
		expect([SAMPLE_ARMOUR_PANE.item?.weapon, SAMPLE_ARMOUR_PANE.item?.damage]).toEqual([null, null]);
	});
});

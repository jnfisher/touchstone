// Sample detail panes with the typed fields the server sends beside MME's text. The records are
// invented (no game data): they exist so components and tests have a complete pane to render before
// a server is there, and so the web's idea of the contract is checked against the server's key lists.
import type { ItemFacts, LineCell, Pane, PaneLine, RefTarget, Source } from './detail';

const source = (s: Partial<Source> & Pick<Source, 'group' | 'label'>): Source => ({
	relation: null,
	note: null,
	chance: null,
	buy: null,
	sell: null,
	via: null,
	target: null,
	...s
});

const DUMMY: RefTarget = { table: 'monsters', number: 9201, section: 'monsters' };
const OGRE: RefTarget = { table: 'monsters', number: 9202, section: 'monsters' };
const SMITHY: RefTarget = { table: 'shops', number: 9301, section: 'shops' };
const HALL: RefTarget = { table: 'rooms', number: 0, key: '9/2', section: 'rooms' };

const BLADE_SUMMARY = 'Min/Max Hit: 4/12, Speed: 1000, LVL Req: 10, STR Req: 40, Accy: 5, BS: No';
const BLADE_DAMAGE =
	'24/round @ 3.5 swings w/80% hit chance - Avg Hit: 8, Avg/Max Crit: 20/36 (10%) - 1st Round: 21 dmg @ 3 swings';
const BLADE_NOTICE = 'Notice: Character Strength (35) < Strength Requirement (40)';
const BLADE_ABILITIES = 'MinLevel 10, Accuracy +5';
const BLADE_CASTS = '[test spark(9101), Damage 2 to 6, 10%]';
const BLADE_COMPARE =
	'1H Blunt -> 1H Sharp, Damage: +2, Speed: -200, Weight: +10, StrReq: +10 (40), ' +
	'Abilities: MinLevel +10 (10), Accuracy +5 -- Casts: +[test spark(9101), Damage 2 to 6, 10%]';

const BLADE: ItemFacts = {
	type: { code: 1, label: 'Weapon' },
	slot: null,
	armour_type: null,
	weapon: { type: { code: 2, label: '1H Sharp' }, hands: 1, min: 4, max: 12, speed: 1000, str_req: 40, bs_accuracy: 0 },
	ac: 0,
	dr: 0,
	accuracy: 5,
	weight: 60,
	limit: 0,
	level_req: 10,
	price: { amount: 25, coin: { code: 2, label: 'Gold' } },
	uses: null,
	flags: { not_getable: false, not_droppable: false, destroys_on_death: false },
	in_game: true,
	abilities: [
		{ ability: 135, value: 10, name: 'MinLevel', text: 'MinLevel 10' },
		{ ability: 22, value: 5, name: 'Accuracy', text: 'Accuracy +5' }
	],
	casts: [{ spell: { number: 9101, name: 'test spark' }, effect: 'Damage 2 to 6', chance: 10 }],
	class_ok: [],
	classes: [{ number: 91, name: 'Sample Class' }],
	races: [],
	negates: [],
	requirements: [
		{ id: 'level', label: 'Level', need: '10', have: '20', met: true },
		{ id: 'strength', label: 'Strength', need: '40', have: '35', met: false },
		{ id: 'class', label: 'Class', need: 'Sample Class', have: 'Other Class', met: false }
	],
	usable: false,
	damage: {
		attack: { code: 5, label: 'Damage' },
		at_level: null,
		per_round: 24,
		swings: 3.5,
		hit_chance: 80,
		avg_hit: 8,
		min_hit: 4,
		max_hit: 12,
		crit: { chance: 10, avg: 20, max: 36, quick_and_deadly: 0 },
		extra: null,
		first_round: { damage: 21, swings: 3 },
		forced_stealth: false
	},
	compare: [
		{
			against: { number: 9002, name: 'Practice Sword' },
			slot: 16,
			stats: [
				{ id: 'min', label: 'Minimum hit', before: 3, after: 4, diff: 1 },
				{ id: 'max', label: 'Maximum hit', before: 10, after: 12, diff: 2 },
				{ id: 'speed', label: 'Speed', before: 1200, after: 1000, diff: -200 },
				{ id: 'weight', label: 'Weight', before: 50, after: 60, diff: 10 },
				{ id: 'accuracy', label: 'Accuracy', before: 0, after: 0, diff: 0 },
				{ id: 'ac', label: 'AC', before: 0, after: 0, diff: 0 },
				{ id: 'dr', label: 'DR', before: 0, after: 0, diff: 0 },
				{ id: 'str_req', label: 'Strength', before: 30, after: 40, diff: 10 },
				{ id: 'limit', label: 'Limit', before: 0, after: 0, diff: 0 }
			],
			kinds: [{ id: 'weapon_type', before: '1H Blunt', after: '1H Sharp' }],
			changes: [
				{ label: 'Abilities', text: 'MinLevel +10 (10), Accuracy +5' },
				{ label: 'Casts', text: '+[test spark(9101), Damage 2 to 6, 10%]' }
			],
			text: BLADE_COMPARE
		}
	]
};

/** A made-up weapon with every part of an item pane filled in. */
export const SAMPLE_WEAPON_PANE: Pane = {
	kind: 'items',
	number: 9001,
	text:
		`${BLADE_SUMMARY}\r\nDamage: ${BLADE_DAMAGE}\r\n${BLADE_NOTICE}\r\n\r\n` +
		`Abilities: ${BLADE_ABILITIES} -- Casts: ${BLADE_CASTS} -- Classes: Sample Class` +
		`\r\n\r\nCompared to Practice Sword: ${BLADE_COMPARE}`,
	rows: [
		{ label: '', value: BLADE_SUMMARY, kind: 'summary' },
		{ label: 'Damage', value: BLADE_DAMAGE, kind: 'weapon_damage' },
		{ label: '', value: BLADE_NOTICE, kind: 'notice' },
		{ label: 'Abilities', value: BLADE_ABILITIES, kind: 'abilities' },
		{ label: 'Casts', value: BLADE_CASTS, kind: 'casts' },
		{ label: 'Classes', value: 'Sample Class', kind: 'classes' }
	],
	references: [
		{
			kind: 'monster',
			text: '10%',
			tag: '10',
			cells: [{ text: 'Monster: practice dummy(9201)', tag: '9201' }],
			target: DUMMY
		},
		{
			kind: 'monster',
			text: '3%',
			tag: '3',
			cells: [{ text: 'Monster: sample ogre(9202) -> sample chest ', tag: '9202' }],
			target: OGRE
		},
		{
			kind: 'room',
			text: '25%',
			tag: '25',
			cells: [{ text: 'Shop: Example Smithy (9/1) - Value: 25G/6G', tag: '9301' }],
			target: SMITHY
		},
		{ kind: 'room', text: '', tag: '0', cells: [{ text: 'Room: Trial Hall (9/2)', tag: '9/2' }], target: HALL }
	],
	compare: [{ label: 'Compared to Practice Sword', text: BLADE_COMPARE }],
	errors: [],
	header: {
		name: 'Test Blade',
		number: 9001,
		badges: [
			{ id: 'type', label: 'Weapon' },
			{ id: 'weapon_type', label: '1H Sharp' }
		]
	},
	sources: [
		source({ group: 'monsters', label: 'practice dummy(9201)', chance: 10, target: DUMMY }),
		source({ group: 'monsters', label: 'sample ogre(9202)', chance: 3, via: 'sample chest', target: OGRE }),
		source({ group: 'shops', label: 'Example Smithy (9/1)', chance: 25, buy: '25G', sell: '6G', target: SMITHY }),
		source({ group: 'rooms', label: 'Trial Hall (9/2)', target: HALL })
	],
	item: BLADE
};

const HELM_SUMMARY = 'Armour Type: Chainmail, AC/DR: 3/0.5, Limit: 1';

/** A made-up helm: armour has no weapon block and no damage. */
export const SAMPLE_ARMOUR_PANE: Pane = {
	kind: 'items',
	number: 9003,
	text: `${HELM_SUMMARY}\r\n\r\nNot Droppable -- Abilities: DR +1`,
	rows: [
		{ label: '', value: HELM_SUMMARY, kind: 'summary' },
		{ label: '', value: 'Not Droppable', kind: 'flags' },
		{ label: 'Abilities', value: 'DR +1', kind: 'abilities' }
	],
	references: [],
	compare: [],
	errors: [],
	header: {
		name: 'Test Helm',
		number: 9003,
		badges: [
			{ id: 'type', label: 'Armour' },
			{ id: 'slot', label: 'Head' },
			{ id: 'armour_type', label: 'Chainmail' },
			{ id: 'limited', label: 'Limit 1' }
		]
	},
	sources: [],
	item: {
		type: { code: 0, label: 'Armour' },
		slot: { code: 2, label: 'Head' },
		armour_type: { code: 7, label: 'Chainmail' },
		weapon: null,
		ac: 2.5,
		dr: 0.5,
		accuracy: 0,
		weight: 45,
		limit: 1,
		level_req: 0,
		price: { amount: 8, coin: { code: 2, label: 'Gold' } },
		uses: null,
		flags: { not_getable: false, not_droppable: true, destroys_on_death: false },
		in_game: true,
		abilities: [{ ability: 7, value: 1, name: 'DR', text: 'DR +1' }],
		casts: [],
		class_ok: [],
		classes: [],
		races: [],
		negates: [],
		requirements: [],
		usable: null,
		damage: null,
		compare: []
	}
};

// ---------- the other five kinds ----------

const BLADE_LINK: RefTarget = { table: 'items', number: 9001, section: 'weapons' };
const HELM_LINK: RefTarget = { table: 'items', number: 9003, section: 'armour' };
const SPARK: RefTarget = { table: 'spells', number: 9101, section: 'spells' };
const MEND: RefTarget = { table: 'spells', number: 9102, section: 'spells' };
const YARD: RefTarget = { table: 'rooms', number: 0, key: '9/3', section: 'rooms' };

/** A monster pane line as the server sends it: a label, one value cell, and where it belongs. */
const line = (
	section: NonNullable<PaneLine['section']>,
	label: string,
	text?: string,
	more: Partial<PaneLine> & { cell?: Partial<LineCell> } = {}
): PaneLine => {
	const { cell, ...rest } = more;
	return {
		label,
		kind: 'plain',
		cells: text === undefined ? [] : [{ text, ...cell }],
		target: null,
		section,
		...rest
	};
};

const DUMMY_STORED = 'AVG: 6.5, Max: 18   * before character defenses, calculated when DB created';
const DUMMY_VS_CHAR = 'AVG: 4.2   * versus current character defenses, 500 round sim';
const DUMMY_LAIR = 'Trial Hall (9/2), Exp: 2500, Dmg In: 13';
const VS_CHARACTER = 144 + 4 * 256 + 214 * 65536;

/** A made-up monster: every block of the pane, with the facts its lines word. */
export const SAMPLE_MONSTER_PANE: Pane = {
	kind: 'monsters',
	number: 9201,
	text: '',
	rows: [],
	references: [],
	lines: [
		line('attributes', 'Name', 'practice dummy (9201)', { bold: true, cell: { bold: true } }),
		line('attributes', 'Experience', '1,250'),
		line('attributes', 'Type', 'Solo'),
		line('attributes', 'Alignment', 'Neutral [Not-Hostile]'),
		line('attributes', 'HPs', '120 (Regens: 10 HPs every 90 seconds [18 rounds])'),
		line('attributes', 'AC/DR', '20/2'),
		line('attributes', 'MR', '40'),
		line('attributes', 'Follow %', '0'),
		line('attributes', 'Charm LVL', '12'),
		line('attributes', 'Cash (up to)', '2.5 Gold (2G/5S)'),
		line('attributes', 'Abilities: ', 'Dodge +10', {
			color: 0xcc6600,
			tone: 'info',
			cell: { color: 0xcc6600, tone: 'info' }
		}),
		line('attributes', ''),
		line('drops', 'Item Drops', '1. Test Blade(9001) (10%)', {
			kind: 'item',
			bold: true,
			target: BLADE_LINK,
			cell: { tag: '9001' }
		}),
		line('drops', '', '2. Test Helm(9003) (5%)', { kind: 'item', target: HELM_LINK, cell: { tag: '9003' } }),
		line('drops', ''),
		line('attacks', "Mob's Attacks", '1000 energy/round', { bold: true }),
		line('attacks', ''),
		line('attacks', 'Dmg/Round *', DUMMY_STORED, {
			color: 204,
			tone: 'destructive',
			cell: { color: 204, tone: 'destructive' }
		}),
		line('attacks', 'Dmg/Round *', DUMMY_VS_CHAR, {
			color: VS_CHARACTER,
			tone: 'violet',
			cell: { color: VS_CHARACTER, tone: 'violet' }
		}),
		line('attacks', ''),
		line('attacks', 'Between Rounds', '(10%) [test mend(9102), Heal 5 to 10]', {
			kind: 'spell',
			target: MEND,
			cell: { tag: '9102@5' }
		}),
		line('attacks', ''),
		line('attacks', '(70%) swings at you', 'Min-Max: 2-9'),
		line('attacks', '', 'Accuracy: 60'),
		line('attacks', '', 'Energy: 500 (Max 2x/round)'),
		line('attacks', ''),
		line('attacks', '(30%) test spark', 'Spell: [test spark(9101), Damage 2 to 6]', {
			kind: 'spell',
			target: SPARK,
			cell: { tag: '9101@8' }
		}),
		line('attacks', '', 'Success %: 90'),
		line('attacks', '', 'Energy: 1000 (Max 1x/round)'),
		line('attacks', ''),
		line('damage', 'Damage vs Mob', '14/round (Punch)', { bold: true }),
		line('damage', '', '9 RTK vs 28.6 RTD - 97% chance of success', { cell: { color: 0x8000, tone: 'positive' } }),
		line('damage', ''),
		line('spawns', 'Spawns via ...', undefined, { bold: true }),
		line('spawns', 'Lair 2 (50%) - 3m', DUMMY_LAIR, { kind: 'room', target: HALL, cell: { tag: '9/2' } }),
		line('spawns', 'Room: ', 'Sample Yard (9/3)', { kind: 'room', target: YARD, cell: { tag: '9/3' } })
	],
	compare: [],
	errors: [],
	header: {
		name: 'practice dummy',
		number: 9201,
		badges: [
			{ id: 'type', label: 'Solo' },
			{ id: 'alignment', label: 'Neutral' }
		]
	},
	sources: [
		source({ group: 'rooms', label: DUMMY_LAIR, note: 'Lair 2 (50%) - 3m', target: HALL }),
		source({ group: 'rooms', label: 'Sample Yard (9/3)', note: 'Room', target: YARD })
	],
	monster: {
		exp: 1250,
		hp: 120,
		hp_regen: 10,
		ac: 20,
		dr: 2,
		mr: 40,
		type: { code: 0, label: 'Solo' },
		alignment: { code: 3, label: 'Neutral' },
		hostile: 'no',
		undead: false,
		regen_hours: 0,
		game_limit: 0,
		follow_pct: 0,
		charm_level: 12,
		bs_defense: 0,
		energy: 1000,
		cash: { copper: 250, text: '2.5 Gold (2G/5S)' },
		weapon: null,
		create_spell: null,
		death_spell: null,
		greet_textblock: null,
		abilities: [{ ability: 34, value: 10, name: 'Dodge', text: 'Dodge +10' }],
		guards: [],
		drops: [
			{ item: { number: 9001, name: 'Test Blade' }, chance: 10 },
			{ item: { number: 9003, name: 'Test Helm' }, chance: 5 }
		],
		between_rounds: [{ spell: { number: 9102, name: 'test mend' }, effect: 'Heal 5 to 10', level: 5, chance: 10 }],
		attacks: [
			{
				name: 'swings at you',
				kind: 'physical',
				chance: 70,
				min: 2,
				max: 9,
				accuracy: 60,
				spell: null,
				energy: 500,
				max_per_round: 2,
				hit_spell: null
			},
			{
				name: 'test spark',
				kind: 'spell',
				chance: 30,
				min: null,
				max: null,
				accuracy: null,
				spell: { spell: { number: 9101, name: 'test spark' }, effect: 'Damage 2 to 6', level: 8, success: 90 },
				energy: 1000,
				max_per_round: 1,
				hit_spell: null
			}
		],
		damage: [
			{ versus: 'none', avg: 6.5, max: 18, note: 'before character defenses, calculated when DB created' },
			{ versus: 'character', avg: 4.2, max: null, note: 'versus current character defenses, 500 round sim' }
		]
	}
};

const SPARK_RANGE = 'Min/Avg/Max Cast (@lvl 20): 2/4/6';
const SPARK_EFFECT = 'LVL Cap: 20 (@lvl 20): Damage 2 to 6';
const SPARK_RESIST = 'Fully-Resistable by Anti-Magic Only';

/** A made-up damage spell, as the pane shows it with no character. */
export const SAMPLE_SPELL_PANE: Pane = {
	kind: 'spells',
	number: 9101,
	text:
		`${SPARK_RANGE}\r\n\r\n${SPARK_EFFECT}\r\n\r\n` +
		`Target: Monster or User, Difficulty: 10, Attack Type: Fire, ${SPARK_RESIST}` +
		'\r\nClass Restricted (via learning method): Sample Class',
	rows: [
		{ label: 'Min/Avg/Max', value: SPARK_RANGE, kind: 'cost' },
		{ label: 'Effect', value: SPARK_EFFECT, kind: 'fact' },
		{ label: 'Target', value: 'Monster or User', kind: 'fact' },
		{ label: 'Difficulty', value: '10', kind: 'fact' },
		{ label: 'Attack Type', value: 'Fire', kind: 'fact' },
		{ label: 'Resist', value: SPARK_RESIST, kind: 'fact' },
		{ label: 'Classes', value: 'Sample Class', kind: 'fact' }
	],
	references: [
		{ kind: 'item', text: 'Item: (learn) Test Blade(9001)', tag: '9001', cells: [], target: BLADE_LINK },
		{ kind: 'monster', text: 'Monster: practice dummy(9201)', tag: '9201', cells: [], target: DUMMY }
	],
	compare: [],
	errors: [],
	header: { name: 'test spark', number: 9101, badges: [{ id: 'magery', label: 'Mage 1' }] },
	sources: [
		source({ group: 'items', relation: 'learn', label: 'Test Blade(9001)', target: BLADE_LINK }),
		source({ group: 'monsters', label: 'practice dummy(9201)', target: DUMMY })
	],
	spell: {
		short: 'tspk',
		req_level: 5,
		cap: 20,
		mana: 4,
		energy: 1000,
		difficulty: 10,
		magery: { code: 1, label: 'Mage' },
		magery_level: 1,
		target: { code: 8, label: 'Monster or User' },
		attack_type: { code: 1, label: 'Fire' },
		resist: { code: 1, label: SPARK_RESIST, chance: null },
		learnable: true,
		effect: SPARK_EFFECT,
		cast: {
			level: 20,
			min: 2,
			avg: 4,
			max: 6,
			casts: 1,
			duration: 0,
			mana_cost: 4,
			chance: 100,
			oom_rounds: 0,
			does_damage: true,
			does_heal: false,
			round_damage: 4,
			round_heal: 0,
			uses_character: false
		},
		abilities: [{ ability: 1, value: 0, name: 'Damage', text: 'Damage' }],
		classes: [{ number: 91, name: 'Sample Class' }],
		removes: '',
		usable: null
	}
};

/** A made-up shop with three stocked items: one restocks, one does not, one is no longer in the data. */
export const SAMPLE_SHOP_PANE: Pane = {
	kind: 'shops',
	number: 9301,
	text: 'Levels: 0 to 0 -- Markup: 150% -- Class: Sample Class',
	rows: [
		{ label: 'Test Blade', value: '37 gold, 5 silver', kind: 'shop_line' },
		{ label: 'Test Helm', value: '12 gold', kind: 'shop_line' },
		{ label: '9004', value: 'Free', kind: 'shop_line' },
		{ label: 'Charm', value: 'Retail Value', kind: 'cost' },
		{ label: 'Shop', value: 'Levels: 0 to 0 -- Markup: 150% -- Class: Sample Class', kind: 'fact' }
	],
	references: [
		{ kind: 'room', text: 'Room: Trial Hall (9/2)', tag: '9/2', cells: [], target: HALL },
		{ kind: 'monster', text: 'Monster: sample ogre(9202)', tag: '9202', cells: [], target: OGRE }
	],
	compare: [],
	charm: 50,
	charm_label: 'Retail Value',
	errors: [],
	header: { name: 'Example Smithy', number: 9301, badges: [{ id: 'type', label: 'Weapons' }] },
	sources: [
		source({ group: 'rooms', label: 'Trial Hall (9/2)', target: HALL }),
		source({ group: 'monsters', label: 'sample ogre(9202)', target: OGRE })
	],
	shop: {
		type: { code: 1, label: 'Weapons' },
		min_level: 0,
		max_level: 0,
		markup_pct: 150,
		class: { number: 91, name: 'Sample Class' },
		charm: 50,
		charm_label: 'Retail Value',
		show_sell: false,
		stock: [
			{
				item: { number: 9001, name: 'Test Blade' },
				max: 5,
				regen: { minutes: 90, pct: 50, amount: 1 },
				regen_text: '50% for 1 per 1h30m',
				copper: 3750,
				price: '37 gold, 5 silver'
			},
			{
				item: { number: 9003, name: 'Test Helm' },
				max: 1,
				regen: null,
				regen_text: 'no regen',
				copper: 1200,
				price: '12 gold'
			},
			{ item: { number: 9004, name: '' }, max: 0, regen: null, regen_text: 'no regen', copper: 0, price: 'Free' }
		],
		training: []
	}
};

const TRAINER_SUMMARY = 'Levels: 2 to 4 -- Markup: 100%';

/** A made-up trainer: a shop of type 8 lists what each level costs instead of stock. */
export const SAMPLE_TRAINER_PANE: Pane = {
	kind: 'shops',
	number: 9302,
	text: TRAINER_SUMMARY,
	rows: [
		{ label: 'Level 2', value: 'Free', kind: 'shop_line' },
		{ label: 'Level 3', value: '60 Copper', kind: 'shop_line' },
		{ label: 'Level 4', value: '250 copper (25 Silver)', kind: 'shop_line' },
		{ label: 'Shop', value: TRAINER_SUMMARY, kind: 'fact' }
	],
	references: [],
	compare: [],
	charm: 0,
	charm_label: '',
	errors: [],
	header: { name: 'Example Trainer', number: 9302, badges: [{ id: 'type', label: 'Training' }] },
	sources: [],
	shop: {
		type: { code: 8, label: 'Training' },
		min_level: 2,
		max_level: 4,
		markup_pct: 100,
		class: null,
		charm: 0,
		charm_label: '',
		show_sell: false,
		stock: [],
		training: [
			{ level: 2, copper: 0, price: 'Free' },
			{ level: 3, copper: 60, price: '60 Copper' },
			{ level: 4, copper: 250, price: '250 copper (25 Silver)' }
		]
	}
};

/** A made-up class. */
export const SAMPLE_CLASS_PANE: Pane = {
	kind: 'classes',
	number: 91,
	text: 'Accuracy +5, Dodge +10',
	rows: [
		{ label: 'Ability', value: 'Accuracy +5', kind: 'ability' },
		{ label: 'Ability', value: 'Dodge +10', kind: 'ability' }
	],
	references: [],
	compare: [],
	errors: [],
	header: { name: 'Sample Class', number: 91, badges: [] },
	sources: [],
	class: {
		exp_pct: 120,
		combat: 3,
		hp_min: 4,
		hp_max: 8,
		weapon: { code: 8, label: 'Any Weapon' },
		armour: { code: 7, label: 'Chainmail' },
		magery: { code: 1, label: 'Mage' },
		magery_level: 1,
		abilities: [
			{ ability: 22, value: 5, name: 'Accuracy', text: 'Accuracy +5' },
			{ ability: 34, value: 10, name: 'Dodge', text: 'Dodge +10' }
		]
	}
};

/** A made-up race. */
export const SAMPLE_RACE_PANE: Pane = {
	kind: 'races',
	number: 92,
	text: 'Perception +10',
	rows: [{ label: 'Ability', value: 'Perception +10', kind: 'ability' }],
	references: [],
	compare: [],
	errors: [],
	header: { name: 'Sample Race', number: 92, badges: [] },
	sources: [],
	race: {
		exp_pct: 20,
		hp_bonus: 1,
		cp: 100,
		stats: [
			{ id: 'str', label: 'Strength', min: 40, max: 100 },
			{ id: 'int', label: 'Intellect', min: 40, max: 110 },
			{ id: 'wil', label: 'Willpower', min: 40, max: 100 },
			{ id: 'agl', label: 'Agility', min: 50, max: 120 },
			{ id: 'hea', label: 'Health', min: 30, max: 90 },
			{ id: 'chm', label: 'Charm', min: 40, max: 100 }
		],
		abilities: [{ ability: 77, value: 10, name: 'Perception', text: 'Perception +10' }]
	}
};

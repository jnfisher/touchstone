// Sample detail panes with the typed fields the server sends beside MME's text. The records are
// invented (no game data): they exist so components and tests have a complete pane to render before
// a server is there, and so the web's idea of the contract is checked against the server's key lists.
import type { ItemFacts, Pane, RefTarget, Source } from './detail';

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

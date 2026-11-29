// Words for the lists' columns and the monster pane's calculated lines. The server's headers and labels
// are MME's own text, which fixtures pin (and "Copy details" copies), so the words live here.
import type { PaneLine } from './detail';
import type { EvalTab } from './evaluate';

export interface Wording {
	label: string;
	hint?: string;
}

const w = (label: string, hint?: string): Wording => (hint === undefined ? { label } : { label, hint });

const NUM = w('No.', 'Record number');
const NAME = w('Name');
const WEIGHT = w('Weight', 'Encumbrance');
const LIMIT = w('Limit', 'How many can exist in the realm; 0 is no limit');
const CRITS = w('Crits', 'Critical hit bonus');
const AC_DR = w('AC / DR', 'Armour class and damage resistance');

export const COLUMN_WORDS: Record<EvalTab, Record<string, Wording>> = {
	weapons: {
		num: NUM,
		name: NAME,
		type: w('Type'),
		min: w('Min', 'Lowest damage of one swing'),
		max: w('Max', 'Highest damage of one swing'),
		speed: w('Speed', 'Weapon speed; lower swings more often'),
		lvl: w('Level', 'Level needed to use it'),
		str: w('Strength', 'Strength needed to use it'),
		enc: WEIGHT,
		ac: w('AC', 'Armour class it adds'),
		acc: w('Accuracy'),
		bs: w('Backstab', 'Backstab accuracy'),
		crits: CRITS,
		limit: LIMIT,
		dmg_spd: w('Damage per speed', 'Damage of one swing for each point of weapon speed, times 1,000'),
		swings: w('Swings', 'Swings a round'),
		xswings: w('Swing damage', 'Damage a round from the swings themselves (the average hit for a backstab)'),
		extra: w('Extra damage', 'Damage a round that the weapon adds on a hit'),
		dmg_rnd: w('Damage per round'),
		dmg_1st: w('First round', 'Damage in the first round'),
		ability: w('Ability')
	},
	armour: {
		num: NUM,
		name: NAME,
		worn: w('Slot', 'Where it is worn'),
		type: w('Armour type'),
		level: w('Level', 'Level needed to wear it'),
		enc: WEIGHT,
		ac_dr: AC_DR,
		acc: w('Accuracy'),
		crits: CRITS,
		limit: LIMIT,
		ac_enc: w('AC per weight', 'Armour class for each point of encumbrance'),
		ability: w('Ability')
	},
	spells: {
		num: NUM,
		name: NAME,
		short: w('Command', 'What you type to cast it'),
		magery: w('Magery', 'The kind and level of magic it needs'),
		lvl: w('Level', 'Level needed to learn it'),
		mana: w('Mana'),
		diff: w('Difficulty'),
		dmg: w('Damage'),
		dmg_m: w('Damage per mana'),
		heal: w('Heal'),
		heal_m: w('Heal per mana'),
		detail: w('Detail')
	},
	monsters: {
		num: NUM,
		name: NAME,
		rgn: w('Regen', 'Regeneration time'),
		exp: w('Exp', 'Experience for a kill'),
		hp: w('HP', 'Hit points'),
		ac_dr: AC_DR,
		dodge: w('Dodge'),
		mr: w('MR', 'Magic resistance'),
		acc: w('Accuracy', 'Accuracy of its attacks: the most common value, then the highest when they differ'),
		damage: w('Damage', 'Damage it deals a round'),
		exp_dmg_hp: w('Exp value', 'Exp divided by its damage plus hit points'),
		lair_exp: w('Lair exp', 'Exp of its average lair'),
		lairs: w('Lairs', 'Lairs it spawns in'),
		mobs: w('Mobs', 'Monsters in its average lair, with the spawn chance where the data has it'),
		magic: w('Magic level', 'Magic level a weapon needs to hit it'),
		bs_def: w('Backstab defence'),
		undead: w('Undead'),
		spell_atk: w('Spell attacks')
	},
	items: { num: NUM, name: NAME, type: w('Type'), enc: WEIGHT, limit: LIMIT },
	races: {
		num: NUM,
		name: NAME,
		exp: w('Exp', 'Experience adjustment'),
		hp: w('HP', 'Hit point bonus'),
		str: w('Str', 'Strength range'),
		int: w('Int', 'Intellect range'),
		wis: w('Wil', 'Willpower range'),
		agi: w('Agi', 'Agility range'),
		hea: w('Hea', 'Health range'),
		cha: w('Cha', 'Charm range'),
		abilities: w('Abilities')
	},
	classes: {
		num: NUM,
		name: NAME,
		exp: w('Exp', 'Experience adjustment'),
		weapon: w('Weapons', 'Weapons the class can use'),
		armour: w('Armour', 'Armour the class can wear'),
		magic: w('Magic'),
		cmbt: w('Combat', 'Combat level'),
		hp: w('HP', 'Hit points gained a level'),
		abilities: w('Abilities')
	},
	shops: { num: NUM, name: NAME, type: w('Type') }
};

/** Headers the server swaps in for a column, keyed `<tab>:<header>`. */
export const HEADER_WORDS: Record<string, Wording> = {
	'spells:Cast': w('Cast %', 'Your chance to cast it'),
	'monsters:Exp/Hour': w('Exp per hour'),
	'monsters:Resting %': w('Resting %', 'Share of the time spent resting'),
	'monsters:Script Value': w('Script value'),
	'monsters:#Mobs': w('Mobs', 'Monsters in its average lair'),
	'monsters:Mobs/Spwn': w('Mobs', 'Monsters in its average lair, with the spawn chance where the data has it')
};

export function columnWording(tab: EvalTab, col: { id: string; header: string }): Wording {
	const swapped = HEADER_WORDS[`${tab}:${col.header}`];
	if (swapped) return swapped;
	// an id is the server's text: one that names an inherited property ("constructor") has no words
	return Object.hasOwn(COLUMN_WORDS[tab], col.id) ? COLUMN_WORDS[tab][col.id] : { label: col.header };
}

/** The header line of copied list text: MME's own, carried on the column as `context.mmeHeader`. */
export function copyHeader(def: { headerName?: string; colId?: string; context?: unknown }): string {
	const ctx = def.context;
	if (typeof ctx === 'object' && ctx !== null && 'mmeHeader' in ctx && typeof ctx.mmeHeader === 'string') {
		return ctx.mmeHeader;
	}
	return def.headerName ?? def.colId ?? '';
}

export type CalcSection = 'damage' | 'scripting' | 'lair' | 'reach';

/**
 * The monster pane's calculated lines, keyed by section and the server's exact label (PullMonsterDetail's
 * and AddMonsterReachRows' `ListItems.Add` text). fixtures/data/monster_line_labels.json lists the labels
 * the stock database shows; the labels only old databases show are here too.
 */
export const LINE_WORDS: Record<CalcSection, Record<string, Wording>> = {
	damage: {
		'Damage vs Mob': w('Damage to it', 'Damage a round your attack deals to this monster alone, and the rounds to kill it'),
		'Damage vs Lair': w('Damage to its lair', 'Damage a round your attack deals to its average lair, and the rounds to clear it')
	},
	scripting: {
		// the heading of a monster that has lairs and also respawns alone or in a set room; with no regen time
		// of its own the estimate under it is still the lairs' (PullMonsterDetail picks the two separately)
		'Scripting vs MOB': w(
			'Scripting this monster',
			'Exp an hour from killing it each time it respawns; with no regen time of its own, from clearing its lairs'
		),
		'Scripting vs Lair': w('Scripting its lairs', 'Exp an hour from clearing the lairs it spawns in'),
		'Scripting Estimate': w('Exp per hour', "Estimated exp an hour; in a party, each member's share follows"),
		// old databases (before 1.83) only
		'Exp/((Dmg*2)+HP)': w('Exp value', 'Exp divided by its damage times two plus hit points, times 100'),
		'Script Value': w('Script value', 'Exp value adjusted for the size of its lairs and how many there are')
	},
	lair: {
		'Lair Stats': w('Lair averages', 'Averages over the lairs it spawns in'),
		'Total Lairs': w('Lairs', 'Lairs it spawns in'),
		'AVG # Mobs/Lair': w('Monsters per lair', 'Average monsters in a lair, with its chance to spawn in one where the data has it'),
		'Avg # Mobs / Lair': w('Monsters per lair', 'Average monsters in a lair'),
		'Avg Spawn Chance': w('Spawn chance', 'Its chance to spawn in a lair'),
		'AVG DMG/mob': w('Damage per monster', 'Average damage one monster of a lair deals a round'),
		'AVG Rounds': w('Rounds', 'Average rounds to kill one monster (RTK) and to clear a lair (RTC)'),
		'AVG DMG/clear': w('Damage per clear', 'Average damage taken a round while clearing a lair, and over the whole clear'),
		'AVG Regen': w('Regen time', 'Average time a lair takes to respawn, and how many lairs that leaves time to clear'),
		'AVG Walk': w('Walk', 'Average rooms walked from one lair to the next'),
		'AVG Exp': w('Exp per lair', 'Average exp of a lair, and of one monster in it'),
		'ACC Maj/Max': w('Attack accuracy', "Accuracy of the lairs' attacks: the most common value, then the highest"),
		'AVG HP': w('Hit points per lair', 'Average hit points of a lair, and of one monster in it'),
		'AVG AC/DR': w('AC / DR', 'Average armour class and damage resistance'),
		'AVG Dodge': w('Dodge', 'Average dodge; with a character, its chance to dodge at your accuracy'),
		'AVG BS Defense': w('Backstab defence', 'Average backstab defence'),
		'AVG MR': w('Magic resistance', 'Average magic resistance'),
		'AVG Anti-Magic': w('Anti-magic', "Share of the lairs' monsters with anti-magic"),
		'AVG EL. Resist': w('Elemental resistance', 'Average resistance to cold, fire, stone, lightning and water'),
		'Effective MagicLVL': w('Magic level', "Magic level a weapon needs to hit the lairs' monsters, and the highest in them"),
		'Effective SpellImmu': w('Spell immunity', "Spells below this level do not affect the lairs' monsters; the highest in them follows"),
		'Effective Undead': w('Undead', "Share of the lairs' monsters that are undead"),
		'Effective Living': w('Living', "Share of the lairs' monsters that are living"),
		'Effective Animals': w('Animals', "Share of the lairs' monsters that are animals"),
		'Other Lair Mobs': w('Other monsters in its lairs')
	},
	reach: {
		Reachable: w('Reachable', 'Whether a walk from the Bank of Godfrey gets there at your level')
	}
};

/**
 * Cell texts of the calculated sections that name MME's controls, by the server's exact text. A cell with
 * a figure in it is never reworded: that is a calculated value.
 */
export const CELL_WORDS: Record<string, string> = {
	'(global filter inactive. default stats used.)': 'No character is in use, so default stats were used.',
	'(double-click to compute)': 'Calculate',
	// reachable with no route to show: the line opens nothing here
	'Yes - Double-Click for Detail': 'Yes',
	'Old or base damage utilized where missing. Calculate from options menu.':
		'Old or base damage is used where it is missing. Calculate it from the Calculate menu of the Monsters list.',
	'Old or base damage utilized where missing. Recalculate from the from options menu.':
		'Old or base damage is used where it is missing. Recalculate it from the Calculate menu of the Monsters list.',
	'Monster damage vs Party defense sims may be incomplete. Calculate from options menu.':
		'Monster damage against the party may be incomplete. Calculate it from the Calculate menu of the Monsters list.',
	'Calculated damage vs character defenses not utilized because global filter is disabled':
		'No character is in use, so damage against your defences was not used.'
};

function isCalcSection(section: PaneLine['section']): section is CalcSection {
	return section === 'damage' || section === 'scripting' || section === 'lair' || section === 'reach';
}

/** The words for a line's label; a label (or a section) with none comes back as the server sent it. */
export function lineWording(section: PaneLine['section'], label: string): Wording {
	if (!isCalcSection(section)) return { label };
	const table = LINE_WORDS[section];
	// a label is the server's text: one that names an inherited property has no words
	return Object.hasOwn(table, label) ? table[label] : { label };
}

/** A cell's text as the calculated sections show it. */
export function cellWording(section: PaneLine['section'], text: string): string {
	return isCalcSection(section) && Object.hasOwn(CELL_WORDS, text) ? CELL_WORDS[text] : text;
}

/** MME shorthand that must not appear in visible text, with the words to use. */
export const BANNED_TERMS: { pattern: RegExp; use: string }[] = [
	{ pattern: /\bRgn\b/, use: 'Regen' },
	{ pattern: /\bArmr\b/, use: 'Armour' },
	{ pattern: /\bBSAccu\b/, use: 'Backstab accuracy' },
	{ pattern: /\bBS\b/, use: 'Backstab' },
	{ pattern: /\bAccy\b/, use: 'Accuracy' },
	{ pattern: /\bCalc\./, use: 'Calculate' },
	{ pattern: /\bDmg\b/, use: 'Damage' },
	{ pattern: /\bDMG\b/, use: 'Damage' },
	{ pattern: /\bLVL\b/, use: 'Level' },
	{ pattern: /\bLvl\b/, use: 'Level' },
	{ pattern: /\bEnc\b/, use: 'Weight, or Encumbrance in a sentence' },
	{ pattern: /\bCmbt\b/, use: 'Combat' },
	{ pattern: /\bMag\./, use: 'Magic' },
	{ pattern: /\bQTY\b/, use: 'Quantity' },
	{ pattern: /\bChar\./, use: 'Character' },
	{ pattern: /\bMME\b/, use: 'what the thing does ("MMUD Explorer" in full is allowed where the app credits it)' },
	{ pattern: /works as in/, use: 'what the control does' },
	{ pattern: /ability number/i, use: 'the ability by name' },
	{ pattern: /\*[A-Z][a-z]+\*/, use: 'the filter pills and count, not a starred title' }
];

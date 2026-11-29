// Words for the lists' columns. The server's headers are MME's `ColumnHeaders.Add` text, which
// fixtures pin, so the words live here, keyed by tab and column id.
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

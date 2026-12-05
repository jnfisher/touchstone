// Quest progress of a realm character. MajorMUD 1.11p keeps a quest's progress in the "Quest type
// one" to "Quest type ten" abilities (codes 125 to 134): the value is the stage reached, which the
// stock text-block scripts raise one step at a time and test before the next step. The stage notes
// below are written from those scripts (stock 1.11p data) and from Quicksilver's entry rules, which
// rebuild the finished quests' rewards each time a character enters the realm.
//
// Three more quests leave no stage behind: they teach an ability (Smash, Perfect Stealth, Meditate), so
// having the ability is the only mark that the quest was done. The record's 64 numbered quest flags
// (`qflags`, `qflags2`) are not shown: nothing in 1.11p sets or reads them.

export interface QuestStage {
	stage: number;
	/** What the character did to reach this stage. */
	text: string;
}

export interface QuestLine {
	/** Ability code the game keeps the stage in. */
	ability: number;
	/** The ability's name, as the Abilities list shows it. */
	abilityName: string;
	title: string;
	/** The Sandbox's quest box (MME's quest list) this line matches, when it has one. */
	box?: string;
	summary: string;
	/** The stage that earns the quest's reward (the box MME ticks); a higher stage keeps it. */
	done: number;
	/** The stage that ends the line, when it goes on past the reward. */
	end?: number;
	stages: readonly QuestStage[];
}

/** The 2nd alignment quest's reward for each class number, as the game rebuilds it on entry. */
export function alignmentReward(cls: number): string | undefined {
	if ([1, 2, 3, 15].includes(cls)) return '+1 max damage';
	if ([4, 11].includes(cls)) return '+1 AC, +6 mana';
	if ([5, 12, 13].includes(cls)) return '+1 spellcasting, +10 mana';
	if ([6, 9, 10].includes(cls)) return '+6 backstab min and max, +1 stealth, +4 mana';
	if ([7, 8, 14].includes(cls)) return '+10 backstab min and max, +2 stealth';
	return undefined;
}

const OLD_RECORD = 'Carried over from a character older than 1.11. Doing the quest again finishes it, for the experience only.';

// The late stages the three alignment lines share.
const EPIC_END: readonly QuestStage[] = [
	{ stage: 28, text: 'Entered the bone portal in the Bone Cavern.' },
	{ stage: 29, text: 'Killed Zanthus the Lich: 50,000,000 exp.' },
	{ stage: 30, text: 'Ready to reconcile with the alignment leader. No stock script gives this stage.' },
	{ stage: 31, text: 'Reconciled: 158,010,000 exp.' }
];

const PLEDGE =
	'The Pledging Room (1/163) moves a character between the three alignment lines at their ring stage (good 6, neutral 7, evil 3), swapping the ring.';

export const QUEST_LINES: readonly QuestLine[] = [
	{
		ability: 125,
		abilityName: 'Quest type one',
		title: 'The Tower throne',
		box: 'Ice Sorceress (+1 AC)',
		summary: 'Sit on the throne in the Tower, Open Chamber (10/245) with no monsters there, at level 15 or more.',
		done: 2,
		stages: [
			{ stage: 1, text: OLD_RECORD },
			{ stage: 2, text: 'Sat on the throne: +1 AC and 750,000 exp.' }
		]
	},
	{
		ability: 129,
		abilityName: 'Quest type five',
		title: 'The black gem',
		box: 'High Druid (+1 SC)',
		summary: 'Touch the black gem on the stone altar in the Large Clearing (7/142) at level 15 or more.',
		done: 2,
		stages: [
			{ stage: 1, text: OLD_RECORD },
			{ stage: 2, text: 'Touched the gem: +1 spellcasting and 750,000 exp.' }
		]
	},
	{
		ability: 130,
		abilityName: 'Quest type six',
		title: "The bishop's chalice",
		box: 'Bishop (+3 ACC)',
		summary: 'Give the golden chalice to the bishop at level 15 or more.',
		done: 2,
		stages: [
			{ stage: 1, text: OLD_RECORD },
			{ stage: 2, text: 'Gave the chalice: jade amulet, white satin gloves, +3 accuracy and 750,000 exp.' }
		]
	},
	{
		ability: 131,
		abilityName: 'Quest type seven',
		title: 'The volcano ruby',
		box: 'ARD (+1 Crit, +2 SC)',
		summary: 'Take the ruby in the Volcanic Chamber (7/1358) with no monsters there, at level 35 or more.',
		done: 3,
		stages: [
			{ stage: 1, text: OLD_RECORD },
			{
				stage: 2,
				text: "The old red dragon ruby reward. Entering the realm takes it back: 35,000,000 exp (and the levels it paid for) and this mark."
			},
			{ stage: 3, text: 'Took the ruby: +1 critical, +2 spellcasting and 35,000,000 exp.' },
			{
				stage: 4,
				text: "Lets the character ask for Lord Morukai's tome (a grey leather-bound tome) in room 1/157, which uses up the mark. No stock script gives this stage."
			}
		]
	},
	{
		ability: 132,
		abilityName: 'Quest type eight',
		title: 'The arcane apparatus',
		box: 'Apparatus (+1 Dodge)',
		summary: 'Destroy the apparatus in the Arcane Laboratory (8/955) with no monsters there, at level 25 or more.',
		done: 2,
		stages: [
			{ stage: 1, text: OLD_RECORD },
			{ stage: 2, text: 'Destroyed the apparatus: +1 dodge and 5,000,000 exp.' }
		]
	},
	{
		ability: 126,
		abilityName: 'Quest type two',
		title: 'The good alignment line',
		box: '2nd alignment quest',
		summary: `For good characters, through Chancellor Annora. Stage 8 is the 2nd alignment quest. ${PLEDGE}`,
		done: 8,
		end: 31,
		stages: [
			{ stage: 1, text: "Took the wounded messenger's errand." },
			{ stage: 2, text: 'Reported to the Guildmaster.' },
			{ stage: 3, text: 'Went back to the wounded messenger.' },
			{ stage: 4, text: 'Met Chancellor Annora (level 10 or more).' },
			{ stage: 5, text: 'Commander Markus handed over a locked wooden box.' },
			{ stage: 6, text: 'Delivered the box to Annora: white gold ring and 150,000 exp (or pledged good).' },
			{ stage: 7, text: 'Annora sent the character after Goru-Nezar (level 20 or more).' },
			{ stage: 8, text: "Brought Annora the head of Goru-Nezar: the 2nd alignment quest's class reward and 2,000,000 exp." },
			{ stage: 10, text: "Took King Kulgar's task (level 30 or more)." },
			{ stage: 11, text: 'Spoke with Loremaster Thulgraf.' },
			{ stage: 12, text: 'Master Smith Martok made the gleaming shard into a gleaming dagger.' },
			{ stage: 13, text: 'The gnome enchantress enchanted the dagger.' },
			{ stage: 14, text: 'Killed the spectral knight: the dagger became the Spirit Dagger of Goijar.' },
			{ stage: 15, text: 'Killed Gulgulthra, spending the Spirit Dagger.' },
			{ stage: 16, text: 'King Kulgar gave a golden chest.' },
			{ stage: 17, text: 'Back to Annora: 7,500,000 exp.' },
			{ stage: 18, text: 'Killed the dark phoenix (level 40 or more): 30,000,000 exp.' },
			{ stage: 19, text: "Annora gave the class's reward item (a hero's tabard for a Warrior)." },
			{ stage: 20, text: 'Spoke with Pastor Lander.' },
			{ stage: 21, text: 'Spoke with the Ghost of Justice Darkbane.' },
			{ stage: 22, text: 'Showed Pastor Lander the massive black gem.' },
			{ stage: 24, text: 'The old hermit took the gem for a jagged bone key.' },
			{ stage: 25, text: 'Spoke with the old man.' },
			{ stage: 26, text: 'Killed the Dark Mage: 175,000,000 exp.' },
			...EPIC_END
		]
	},
	{
		ability: 127,
		abilityName: 'Quest type three',
		title: 'The neutral alignment line',
		box: '2nd alignment quest',
		summary: `For neutral characters, through the Grey Lord. Stage 8 is the 2nd alignment quest. ${PLEDGE}`,
		done: 8,
		end: 31,
		stages: [
			{ stage: 1, text: "Took the hooded traveller's errand." },
			{ stage: 2, text: 'Spoke with Jorah.' },
			{ stage: 3, text: 'The Grey Lord sent the character on.' },
			{ stage: 4, text: 'Commander Markus handed over a locked wooden box.' },
			{ stage: 5, text: 'Showed the box to the Grey Lord.' },
			{ stage: 6, text: 'Delivered the box to Chancellor Annora.' },
			{ stage: 7, text: 'The Grey Lord gave a black and white serpent ring and 150,000 exp (or pledged neutral).' },
			{ stage: 8, text: "Brought the Grey Lord the eye of the beholder (level 20 or more): the 2nd alignment quest's class reward and 2,000,000 exp." },
			{ stage: 9, text: 'Prayed at the Overgrown Shrine (6/3109, level 30 or more).' },
			{ stage: 10, text: 'Summoned the avatar at the shrine with the Ice Tear, Eternal Fire, Heartstone and Storm Spirit.' },
			{ stage: 11, text: 'The Grey Lord gave an adamantite chest and 7,500,000 exp.' },
			{ stage: 12, text: 'Killed the dark phoenix (level 40 or more): 30,000,000 exp.' },
			{ stage: 13, text: "The Grey Lord gave the class's reward item." },
			{ stage: 14, text: 'Spoke with the ancient gypsy woman.' },
			{ stage: 15, text: 'Gave her a pile of spectral webbing.' },
			{ stage: 16, text: 'Showed her the ancient blackwood heart.' },
			{ stage: 18, text: 'The old hermit took the heart for a jagged bone key.' },
			{ stage: 19, text: 'Spoke with the old man.' },
			{ stage: 20, text: 'Killed the Dark Mage: 175,000,000 exp.' },
			...EPIC_END
		]
	},
	{
		ability: 128,
		abilityName: 'Quest type four',
		title: 'The evil alignment line',
		box: '2nd alignment quest',
		summary: `For evil characters, through Balthazar. Stage 4 is the 2nd alignment quest. ${PLEDGE}`,
		done: 4,
		end: 31,
		stages: [
			{ stage: 1, text: 'Paid the nasty-looking man 10,000 to be put in touch.' },
			{ stage: 2, text: 'Met Balthazar.' },
			{ stage: 3, text: "Brought Balthazar Markus's head and the locked wooden box: ruby-eyed skull ring and 150,000 exp (or pledged evil)." },
			{ stage: 4, text: "Brought Balthazar ten elf heads and the head of the woodelf lord (level 20 or more): the 2nd alignment quest's class reward and 2,000,000 exp." },
			{ stage: 5, text: 'Killed the kobold king.' },
			{ stage: 6, text: 'The shifty dwarf took the iron crown for a small cloth pouch.' },
			{ stage: 7, text: 'Harvested small black mushrooms in the Mushroom Cave (6/1102).' },
			{ stage: 8, text: 'Gave the duergar lord the mushrooms and black retchweed.' },
			{ stage: 9, text: 'Killed the huge obsidian golem.' },
			{ stage: 10, text: 'Poisoned the food in the Royal Kitchen (6/1397).' },
			{ stage: 11, text: 'Reported back to the duergar lord.' },
			{ stage: 12, text: 'Balthazar gave a black iron chest and 7,500,000 exp.' },
			{ stage: 13, text: 'Killed the dark phoenix (level 40 or more): 30,000,000 exp.' },
			{ stage: 14, text: "Balthazar gave the class's reward item." },
			{ stage: 15, text: 'Spoke with the Enigma Lord.' },
			{ stage: 16, text: 'Desecrated the altar of the Arlysian Temple (17/2418).' },
			{ stage: 17, text: 'Back to the Enigma Lord.' },
			{ stage: 18, text: 'Gave the Enigma Lord the red parchment.' },
			{ stage: 19, text: 'Killed the Enigma Lord, holding the long golden chain.' },
			{ stage: 20, text: 'The old hermit took the chain for a jagged bone key.' },
			{ stage: 21, text: 'Spoke with the old man.' },
			{ stage: 22, text: 'Killed the Dark Mage: 175,000,000 exp.' },
			...EPIC_END
		]
	},
	{
		ability: 133,
		abilityName: 'Quest type nine',
		title: "Morukai's phoenix feather",
		summary: 'Started by an old man at level 15 or more; ends at the Lake of Fire.',
		done: 9,
		stages: [
			{ stage: 1, text: 'An old man started the quest.' },
			{ stage: 2, text: 'Killed the dread mystic: a yellowed note.' },
			{ stage: 3, text: 'Killed the smuggler boss: a smudged paper.' },
			{ stage: 4, text: 'Spoke with Orfeo Talespinner.' },
			{ stage: 5, text: 'Found Morukai.' },
			{ stage: 6, text: 'Brought Morukai an acid gland, unfertilized eggs, double-terminated quartz and cave roots.' },
			{ stage: 7, text: 'Morukai gave a magical quartz rod.' },
			{ stage: 8, text: 'Morukai gave a basalt key for the golden egg.' },
			{ stage: 9, text: 'Threw the golden egg into the Lake of Fire (9/1427): a phoenix feather and 750,000 exp.' }
		]
	},
	{
		ability: 134,
		abilityName: 'Quest type ten',
		title: 'The sunstone wristband',
		summary: 'Started by the nekojin elder; ends with Orfeo Talespinner.',
		done: 12,
		stages: [
			{ stage: 1, text: 'The nekojin elder started the quest.' },
			{ stage: 2, text: 'Gave the guard sergeant the saracen head.' },
			{ stage: 3, text: 'Gave Meia the heavy box.' },
			{ stage: 4, text: 'Spoke with Master Trader Tolgard.' },
			{ stage: 5, text: 'Spoke with the seeress.' },
			{ stage: 6, text: "Read the blue book in the Golden Spire's secret library (12/2248)." },
			{ stage: 7, text: 'Read the red book there.' },
			{ stage: 8, text: 'Back to the seeress.' },
			{ stage: 9, text: 'Gave the withered old man dwarven ale.' },
			{ stage: 10, text: 'Killed Pharaoh Rastep.' },
			{ stage: 11, text: 'Killed the Dao Lord: 2,000,000 exp.' },
			{ stage: 12, text: 'Orfeo Talespinner gave the sunstone wristband.' }
		]
	}
];

/** Ability codes that hold quest stages. */
export const QUEST_ABILITIES: ReadonlySet<number> = new Set(QUEST_LINES.map((q) => q.ability));

export type QuestState = 'not started' | 'in progress' | 'done';

export interface QuestRow {
	line: QuestLine;
	/** The stage the character holds, 0 for none. */
	stage: number;
	state: QuestState;
	/** The stage earns the reward, though the line may go on. */
	rewarded: boolean;
	/** The note for the stage the character holds, or why there is none. */
	current: string;
}

/**
 * Each quest line with the character's stage in it. A character's ability list can hold the same
 * quest ability twice (an edited record); the highest value is the one the scripts test.
 */
export function questRows(abilities: readonly { ability: number; value: number }[]): QuestRow[] {
	return QUEST_LINES.map((line) => {
		const stage = abilities.filter((a) => a.ability === line.ability).reduce((m, a) => Math.max(m, a.value), 0);
		const note = line.stages.find((s) => s.stage === stage);
		const state: QuestState = stage <= 0 ? 'not started' : stage >= (line.end ?? line.done) ? 'done' : 'in progress';
		const current =
			stage <= 0 ? 'Not started.' : (note?.text ?? `Stage ${stage}, which no stock script gives or tests (an edited record or an edited realm).`);
		return { line, stage, state, rewarded: stage >= line.done, current };
	});
}

/** A quest whose reward is an ability; holding the ability is the record of having done it. */
export interface AbilityQuest {
	/** Ability code the quest gives. */
	ability: number;
	title: string;
	summary: string;
	/** Class number to the lowest level that class may learn and keep the ability at. */
	gates: Readonly<Record<number, number>>;
	/** A caution for a class that cannot learn it yet, when the quest has a trap. */
	warning?: string;
}

// From the stock 1.11p text blocks of Aldreth, the dying master assassin and Dhelvanen. The class gates
// are the scripts' own; the game also strips each ability on login and save from a class below its gate.
export const ABILITY_QUESTS: readonly AbilityQuest[] = [
	{
		ability: 32,
		title: 'Smash',
		summary:
			'Aldreth, Darkwood Tree, Small House (1/2305): ask about HEADS with 50 orc-heads for a quest token, then ask about RETURN with the token.',
		gates: { 1: 22, 2: 20, 3: 25, 4: 27, 11: 27, 14: 22 }
	},
	{
		ability: 186,
		title: 'Perfect Stealth',
		summary:
			'Kill the master assassin in the Darkened Tunnels, Throne Room (15/416); she becomes a dying master assassin. Ask her about SECRET.',
		gates: { 6: 25, 7: 20, 8: 20, 9: 25, 10: 25, 14: 20, 15: 27 }
	},
	{
		ability: 187,
		title: 'Meditate',
		summary:
			'Dhelvanen, Luxurious Room (7/1008): ask about REWARD with 50 black diamonds for a magical rune, then, at level 20 or more, ask about RETURN with the rune.',
		gates: { 3: 27, 4: 23, 5: 20, 6: 23, 9: 27, 10: 23, 11: 23, 12: 20, 13: 20, 14: 27 },
		warning: "Dhelvanen takes the rune from level 20 for any class, so handing it in before this class's level spends it without teaching Meditate."
	}
];

export type AbilityQuestState = 'learned' | 'can learn now' | 'not yet' | 'not for this class';

export interface AbilityQuestRow {
	quest: AbilityQuest;
	state: AbilityQuestState;
	/** The level this character's class may learn it from; undefined when the class never can. */
	gate?: number;
	note: string;
}

/** Each ability quest with whether this character has learned it, or when its class may. */
export function abilityQuestRows(abilities: readonly { ability: number; value: number }[], cls: number, level: number): AbilityQuestRow[] {
	return ABILITY_QUESTS.map((quest): AbilityQuestRow => {
		const gate = quest.gates[cls];
		// Perfect Stealth is given with a value of 0, so only the code counts
		if (abilities.some((a) => a.ability === quest.ability)) {
			const kept = gate !== undefined && level >= gate;
			const note = kept ? 'Learned.' : 'Learned, though the game removes it at the next login or save for this class and level.';
			return { quest, state: 'learned', gate, note };
		}
		if (gate === undefined) return { quest, state: 'not for this class', gate, note: 'This class cannot learn it.' };
		const when = `Not learned; this class can from level ${gate}.`;
		if (level >= gate) return { quest, state: 'can learn now', gate, note: when };
		return { quest, state: 'not yet', gate, note: quest.warning ? `${when} ${quest.warning}` : when };
	});
}

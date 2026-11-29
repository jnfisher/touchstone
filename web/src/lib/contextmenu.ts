// MME's right-click menus as data: which items a list's menu shows, in which order and under which
// caption (frmMain `PopUpItemsMenu`, `PopUpSpellsMenu`, `PopUpAuxMenu`). Captions are the menu items'
// design-time ones plus the ones those procedures assign at run time. Nothing here touches the page;
// `menuactions.svelte.ts` runs the chosen item.

/** MME's list names, by the menu each opens. */
export type MenuList =
	| 'weapons'
	| 'armour'
	| 'spells'
	| 'spellBook'
	| 'monsters'
	| 'monsterDetail'
	| 'shopDetail'
	| 'otherItems'
	| 'shops'
	| 'classes'
	| 'races'
	| 'weaponLoc'
	| 'armourLoc'
	| 'spellLoc'
	| 'shopLoc'
	| 'mapLoc'
	| 'otherItemLoc';

/** The `lv...` name MME gives each list (`CopyLVLinetoClipboard` reads it). */
export const LV_NAME: Record<MenuList, string> = {
	weapons: 'lvWeapons',
	armour: 'lvArmour',
	spells: 'lvSpells',
	spellBook: 'lvSpellBook',
	monsters: 'lvMonsters',
	monsterDetail: 'lvMonsterDetail',
	shopDetail: 'lvShopDetail',
	otherItems: 'lvOtherItems',
	shops: 'lvShops',
	classes: 'lvClasses',
	races: 'lvRaces',
	weaponLoc: 'lvWeaponLoc',
	armourLoc: 'lvArmourLoc',
	spellLoc: 'lvSpellLoc',
	shopLoc: 'lvShopLoc',
	mapLoc: 'lvMapLoc',
	otherItemLoc: 'lvOtherItemLoc'
};

export type MenuKind = 'items' | 'spells' | 'aux';

const ITEMS_LISTS: readonly MenuList[] = ['weapons', 'armour'];
const SPELL_LISTS: readonly MenuList[] = ['spells', 'spellBook'];

/** Which of MME's three menus a list opens (`lvWeapons_MouseUp` and the others). */
export function menuKind(list: MenuList): MenuKind {
	if ((ITEMS_LISTS as readonly string[]).includes(list)) return 'items';
	if ((SPELL_LISTS as readonly string[]).includes(list)) return 'spells';
	return 'aux';
}

export type ActionId =
	// the items menu
	| 'equip'
	| 'saveList'
	| 'copyNames'
	| 'copyDetails'
	| 'setBackstabWeapon'
	// the spells menu
	| 'whatCasts'
	| 'learn'
	| 'findCounters'
	| 'setCombatSpell'
	| 'setBless'
	// the aux menu
	| 'copyDetail'
	| 'copyName'
	| 'lookUpMonster'
	| 'monsterList'
	| 'copyChest'
	| 'recalcDamage'
	| 'hitCalc'
	| 'setWeaponCalc'
	| 'setSpellCalc';

export interface MenuItem {
	id: ActionId;
	label: string;
	/** Present when the item is shown but cannot run yet: the tooltip says why. */
	disabled?: string;
}

/** What the menu depends on besides the list. */
export interface MenuContext {
	list: MenuList;
	/** Monsters: the row is a lair-only group (NMR 1.83+, lair mode, no regen, some lairs), so MME says "LAIR Stats". */
	lairStats?: boolean;
	/** `bAutoCalcMonDamage`: touchstone always calculates, so the re-calculate item stays hidden. */
	autoCalcDamage?: boolean;
	/** The Sundry tab's chest button is enabled (the selected item is a chest). */
	chestsEnabled?: boolean;
}

export const NO_CHEST_HERE = 'There is nothing to copy for a row of the chest list.';

function itemsMenu(list: MenuList): MenuItem[] {
	const weapon = list === 'weapons';
	const out: MenuItem[] = [
		{ id: 'equip', label: 'Equip / Unequip Item' },
		{ id: 'saveList', label: 'Pin or unpin for compare' },
		{ id: 'copyNames', label: 'Copy Name(s) to Clipboard' },
		{ id: 'copyDetails', label: 'Copy Details to Clipboard' }
	];
	if (weapon) out.push({ id: 'setBackstabWeapon', label: 'Set Combat Backstab Weapon' });
	return out;
}

function spellsMenu(list: MenuList): MenuItem[] {
	return [
		{ id: 'saveList', label: 'Pin or unpin for compare' },
		{ id: 'copyDetails', label: 'Copy Details to Clipboard' },
		{ id: 'copyNames', label: 'Copy Name(s) to Clipboard' },
		{ id: 'whatCasts', label: 'What casts this spell?' },
		{ id: 'learn', label: 'Mark/Unmark Spell as Learned' },
		{ id: 'findCounters', label: 'Find counters (negates/dispells)' },
		{ id: 'setCombatSpell', label: 'Set as Combat Attack/Heal Spell' },
		{ id: 'setBless', label: 'Set as Bless Spell' }
	];
}

const LOC_LISTS: readonly MenuList[] = [
	'mapLoc',
	'weaponLoc',
	'armourLoc',
	'spellLoc',
	'shopLoc'
];

function auxMenu(c: MenuContext): MenuItem[] {
	const { list } = c;
	const detail = 'Copy Details to Clipboard';
	switch (list) {
		case 'monsters':
		case 'monsterDetail': {
			const rowList = list === 'monsters';
			const lair = c.lairStats ? "LAIR Stats" : 'Stats';
			const out: MenuItem[] = [
				{ id: 'copyDetail', label: detail },
				{ id: 'copyName', label: 'Copy Name to Clipboard' },
				{ id: 'lookUpMonster', label: 'Where/How is this Monster Summoned?' },
				{
					id: 'monsterList',
					label: list === 'monsters' ? 'Pin or unpin for compare' : 'Pin for compare'
				}
			];
			if (!rowList) {
				out.push({ id: 'findCounters', label: 'Find counters (negates/dispells)' });
			} else if (!c.autoCalcDamage) {
				out.push({ id: 'recalcDamage', label: 'Re-calculate damage based on current character stats' });
			}
			out.push(
				{ id: 'hitCalc', label: 'Hit Calc vs Mob' },
				{ id: 'setWeaponCalc', label: `Calc Weapons vs Mob's ${lair}` },
				{ id: 'setSpellCalc', label: `Calc Spells vs Mob's ${lair}` }
			);
			return out;
		}
		case 'otherItemLoc':
			return [
				{ id: 'copyName', label: 'Copy Name to Clipboard' },
				...(c.chestsEnabled ? [{ id: 'copyChest' as const, label: 'Copy Chest to Clipboard', disabled: NO_CHEST_HERE }] : [])
			];
		case 'otherItems':
			return [
				{ id: 'copyDetail', label: detail },
				{ id: 'copyName', label: 'Copy Name to Clipboard' },
				{ id: 'copyChest', label: 'Copy Chest to Clipboard' }
			];
		default:
			if ((LOC_LISTS as readonly string[]).includes(list)) {
				return [{ id: 'copyName', label: 'Copy Text to Clipboard' }];
			}
			// shops and their stock lines, classes, races: the plain pair
			return [
				{ id: 'copyDetail', label: detail },
				{ id: 'copyName', label: 'Copy Name to Clipboard' }
			];
	}
}

/** The items MME's menu shows for a list, in its order. */
export function buildMenu(c: MenuContext): MenuItem[] {
	switch (menuKind(c.list)) {
		case 'items':
			return itemsMenu(c.list);
		case 'spells':
			return spellsMenu(c.list);
		default:
			return auxMenu(c);
	}
}

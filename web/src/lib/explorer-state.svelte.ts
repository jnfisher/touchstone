import { DEFAULT_SPELL_FILTERS, type SpellFilterBoxes } from './spelltools';

/** The Shops tab's charm box and buy/sell checks. One value for every shop, as in MME (its charm
 * box mirrors the character's Charm); it starts at 0 and with "Show Buying" checked. */
export const shopView = $state({ charm: 0, buying: true, selling: false });

/** The Spells tab's option boxes (`chkSpellOptions`, `txtSpellOptions(0)`): Calc. Combat, the "vs MR" box and "vs Anti-Magic". */
export const spellBar = $state({ calcCombat: false, vsMr: '0', antiMagic: false });
/** The Spells tab's filter boxes (`cmbSpellMagery`, `cmbSpellMageryLevel`, `chkSpellOptions(1)`, `cmbSpellAttackType`, `cmbSpellTarget`, `cmbSpellContainsAbil`). */
export const spellFilters = $state<SpellFilterBoxes>({ ...DEFAULT_SPELL_FILTERS });
/** A room-command row followed from another tab (`ShowRoomCmdRoomList`): the Rooms tab lists its rooms. */
export const roomsView = $state<{ list?: { key: string; rowText: string; percent: string } }>({});

/**
 * A list's "Clear all" (MME's "Remove All Filters", `FilterAll(False)`) asks the list on screen to drop what its
 * filter bar cannot see: the grid's column filters, and the search and sort in its address. The view and its grid
 * watch the epoch.
 */
export const filterReset = $state({ epoch: 0 });

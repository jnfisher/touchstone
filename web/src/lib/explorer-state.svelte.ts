/** The Charm typed into the shop view, one value for every shop; `undefined` follows the active
 * character's Charm. */
export const shopView = $state<{ charm: number | undefined }>({ charm: undefined });

/** A room-command row followed from another tab (`ShowRoomCmdRoomList`): the Rooms tab lists its rooms. */
export const roomsView = $state<{ list?: { key: string; rowText: string; percent: string } }>({});

/**
 * A list's "Clear all" (MME's "Remove All Filters", `FilterAll(False)`) asks the list on screen to drop what its
 * filter bar cannot see: the grid's column filters, and the search and sort in its address. The view and its grid
 * watch the epoch.
 */
export const filterReset = $state({ epoch: 0 });

// What the Paste dialog leaves for the rest of the app: the party filter values Continue produced,
// which the monster filters read. Plain session state; nothing here is saved.
import type { PartyFilter } from "./paste";

export function createPasteStore() {
  let filter = $state.raw<PartyFilter | undefined>();
  return {
    get partyFilter() {
      return filter;
    },
    setPartyFilter(next: PartyFilter | undefined) {
      filter = next;
    },
  };
}

export type PasteStore = ReturnType<typeof createPasteStore>;

let shared: PasteStore | undefined;
export function getPasteStore(): PasteStore {
  return (shared ??= createPasteStore());
}

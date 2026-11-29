---
id: U-022
title: Search everything
model: sonnet
phase: 7
depends: [U-011b, U-020b]
touches:
  - web/src/lib/search.ts
  - web/src/lib/search.test.ts
  - web/src/lib/search.svelte.ts
  - web/src/lib/search.store.test.ts
  - web/src/lib/components/search/
  - web/src/lib/components/shell/TopBar.svelte
  - web/src/routes/+layout.svelte
  - docs/design.md
---

## Goal
One search field in the top bar, opened with Ctrl K, finds any record by name or number
(weapons, armour, items, spells, monsters, shops, classes, races), any room by name or by
`map/room`, and any page of the app, and goes to it. The index is built in the browser from the
tables the lists already fetch; rooms are asked from the room-name finder the server already
has, so there is no new endpoint. Closes the "search everything" part of F7 and F10 (one top
bar: search, character, status).

## Read
- `docs/ui-overhaul.md`: "Navigation" (the top bar, the shortcuts), "Mascot and brand" (Basil
  appears in the search palette).
- `web/src/lib/api.ts`: `createApi` (`table` caches a table for the life of the page,
  `revalidate` asks again with the ETag, `info`), `TableTypes`, `Item`, `Monster`, `Spell`,
  `Shop`, `ClassRec`, `Race`.
- `web/src/lib/explorers.ts`: `explorerFor`, `listRows`, `parseNmr`, `Explorer.title`,
  `Explorer.rowId` (each explorer's `include` says which records belong on its tab; note that
  an armour-type item with no slot passes both `armour.include` and `items.include`), and
  `web/src/lib/detail.ts` `itemSlug` (the one tab a link to an item opens).
- `web/src/lib/rooms.ts`: `roomsClient.findText(q, limit, signal)` (`GET
  /api/rooms/find-text?q=&limit=`, at most 1000, answers `{ matches: [{ map, room, name }],
  truncated, message }`), `parseRoomKey`.
- `web/src/lib/recordurl.ts` (U-011a: `recordPath`, `roomPath`), `web/src/lib/nav.ts`
  (`NAV_GROUPS`), `web/src/lib/shortcuts.ts` (`shortcutFor` gives `'search'` for Ctrl K and
  Cmd K), `web/src/lib/settings.svelte.ts` (`getSettingsStore().current.hide_record_numbers`).
- `web/src/lib/components/shell/TopBar.svelte` (the empty `data-testid="top-search"` slot) and
  `web/src/routes/+layout.svelte` as U-011b and U-020b left it (the capture-phase key handler,
  the `load_count` effect; the history effect and the global filter bar are gone).
- `web/src/lib/components/ui/command/` (U-001c: `Root`, `Input`, `List`, `Empty`, `Group`,
  `Item`, `Shortcut`), `ui/dialog/` (`Root`, `Content`, `Title`), `ui/button/`,
  `web/src/lib/components/brand/index.ts` (`Basil`).
- `web/node_modules/bits-ui/dist/bits/command/types.d.ts`: `shouldFilter`, `loop`, and
  `onSelect` on an item.
- `web/src/lib/monsterdamage.store.test.ts` as the model for a store test with fake timers.

## Do
Constraints that bite here: web only, no new endpoint and no server change; Svelte 5 runes,
TypeScript strict, shared controls only (the new files are checked by `controls.test.ts`),
colours from theme tokens. The rooms table (26,694 rows, several MB) is never downloaded for
the search. Nothing is fetched until the palette is first opened.

1. **`web/src/lib/search.ts`** (pure):
   ```ts
   export const SEARCH_KINDS = ['page', 'weapons', 'armour', 'items', 'spells', 'monsters', 'shops', 'classes', 'races', 'rooms'] as const;
   export type SearchKind = (typeof SEARCH_KINDS)[number];
   export const KIND_LABEL: Record<SearchKind, string>;   // 'Go to', 'Weapons', 'Armour', 'Items', 'Spells', 'Monsters', 'Shops', 'Classes', 'Races', 'Rooms'
   export interface SearchEntry { kind: SearchKind; id: string; number?: number; name: string; folded: string; href: string }
   export interface SearchGroup { kind: SearchKind; label: string; entries: SearchEntry[]; more: number }
   export interface SearchTables { items: Item[]; monsters: Monster[]; spells: Spell[]; shops: Shop[]; classes: ClassRec[]; races: Race[] }
   export const ROOM_QUERY_MIN = 3;
   export const ROOM_LIMIT = 8;
   export function fold(text: string): string;
   export function buildIndex(tables: SearchTables, nmr: number, pages: readonly { id: string; label: string; href: string }[]): SearchEntry[];
   export function searchIndex(index: readonly SearchEntry[], query: string, perKind?: number): SearchGroup[];
   export function directRoom(query: string): SearchEntry | undefined;
   export function roomEntries(matches: readonly { map: number; room: number; name: string }[]): SearchEntry[];
   export function withRooms(groups: SearchGroup[], rooms: readonly SearchEntry[]): SearchGroup[];
   ```
   - `fold`: Unicode NFD, combining marks removed, lower case, runs of white space to one
     space, trimmed.
   - `buildIndex`: the `page` entries first (one per `pages` item, `href` as given), then for
     each of the eight explorer slugs `listRows(explorerFor(slug)!, table, { nmr })`, so the
     index holds the records the tabs hold (in game, named); `name` is the explorer's `title`,
     `number` and `id` its `rowId`, `href` is `recordPath(slug, number)`. For the three item
     tabs keep a row only under the tab `itemSlug(item)` names, so an item is indexed once and
     under the tab every other link to it opens (an armour-type item with no slot is under
     Items, not also under Armour).
   - `searchIndex`: an empty (after `fold`) query gives one group, every `page` entry. Otherwise
     an entry matches with rank 0 when the query is all digits and equals its `number`, 1 when
     `folded` equals the query, 2 when it starts with it, 3 when a word of it starts with it
     (after a space, `-`, `'` or `(`), 4 when it contains it. Groups come in `SEARCH_KINDS`
     order, without the empty ones; inside a group entries are sorted by rank, then shorter
     name, then name, then number; a group holds the first `perKind` (default 6) and `more` is
     how many matches were left out.
   - `directRoom`: for a query `parseRoomKey` reads, `{ kind: 'rooms', id: '<map>/<room>',
     name: 'Room <map>/<room>', href: roomPath(map, room) }`.
   - `roomEntries`: one entry per match, `name` the room's name or "(no name)", `id`
     `<map>/<room>`. `withRooms` appends a `rooms` group when `rooms` is not empty.
2. **`web/src/lib/search.svelte.ts`**:
   ```ts
   export interface SearchDeps {
     tables(fresh: boolean): Promise<SearchTables>;
     nmr(): Promise<number>;
     rooms(q: string, limit: number, signal: AbortSignal): Promise<{ matches: { map: number; room: number; name: string }[] }>;
     pages: readonly { id: string; label: string; href: string }[];
     debounceMs?: number;   // 250
   }
   export function createSearchStore(deps?: SearchDeps);
   export function getSearchStore();
   ```
   The store exposes `open`, `query`, `status` (`'idle' | 'loading' | 'ready' | 'error'`),
   `error`, `groups` (`SearchGroup[]`), `roomsBusy`, and `show()`, `hide()`, `setQuery(text)`,
   `refresh()`.
   - `show()` opens and, on the first call (or the first after `refresh()`), builds the index:
     `status` goes `loading`, then `ready`, or `error` with the message; concurrent calls share
     one build.
   - `groups` is `searchIndex(index, query)` with the rooms group added by `withRooms`:
     `[directRoom(query)]` when the query is a `map/room`; otherwise, when `fold(query)` has
     at least `ROOM_QUERY_MIN` characters, the answer of `deps.rooms(query.trim(), ROOM_LIMIT,
     signal)` asked `debounceMs` after the last `setQuery`, with the earlier request aborted
     and a late answer for an older query ignored; a failed room request leaves the rooms group
     out. `roomsBusy` is true from the timer's start to the answer.
   - `hide()` closes, clears the query and aborts a room request. `refresh()` drops the index;
     the next `show()` builds it again with `tables(true)`.
   - The default deps: `tables(fresh)` reads the six tables with `api.revalidate` when `fresh`
     and `api.table` otherwise; `nmr` is `parseNmr((await api.info()).version.nmr_version)`;
     `rooms` is `roomsClient.findText`; `pages` is every item of `NAV_GROUPS`.
3. **`web/src/lib/components/search/SearchPalette.svelte`** (mounted once by the layout):
   `Dialog.Root` bound to the store (`bind:open={() => store.open, (v) => (v ? store.show() :
   store.hide())}`), `Dialog.Content class="top-[12%] translate-y-0 overflow-hidden p-0
   sm:max-w-xl" data-testid="search-palette"` with `Dialog.Title class="sr-only"` "Search" and
   `aria-describedby={undefined}`, and inside it `Command.Root shouldFilter={false} loop`:
   - `Command.Input` with `data-testid="search-input"`, the placeholder "Search records,
     rooms and pages", bound to the store (`bind:value={() => store.query, (v) =>
     store.setQuery(v)}`).
   - `Command.List data-testid="search-results"`:
     - `status === 'loading'`: a centred `<Basil pose="working" size={56} />` and "Reading the
       lists..." (`data-testid="search-loading"`);
     - `status === 'error'`: `<Basil pose="stumped" size={56} />`, "The lists could not be
       read: {error}" with `role="alert"`, and `Button variant="outline" size="sm"` "Try
       again" calling `store.refresh()` then `store.show()`;
     - otherwise one `Command.Group heading={g.label}` per group, each entry a
       `Command.Item value="{e.kind}:{e.id}" data-testid="search-item" data-kind={e.kind}
       onSelect={() => pick(e)}` showing the name and, for an entry with a `number` when
       `hide_record_numbers` is off, the number in a `Command.Shortcut` (`#12`); a room shows
       its `id` there. A group with `more > 0` ends with a muted, unselectable line "and
       {more} more: keep typing";
     - with a query and no group, and `roomsBusy` false: `<Basil pose="stumped" size={56} />`
       and "Nothing is called that." (`data-testid="search-empty"`).
   - A footer line (`border-t px-3 py-1.5 text-xs text-muted-foreground`,
     `data-testid="search-hint"`): `<Basil pose="assaying" size={20} />` and "A name or a
     record number. 1/224 opens a room." and, while `roomsBusy`, "Searching rooms...".
   - `pick(e)`: `store.hide()` then `void goto(e.href)`.
4. **`web/src/lib/components/search/SearchTrigger.svelte`**: `Button variant="outline"
   data-testid="search-open" aria-label="Search" aria-keyshortcuts="Control+K"
   onclick={() => store.show()}` with the `search` icon, the text "Search" in a span that is
   `hidden sm:inline`, and `<kbd class="num ml-auto hidden text-xs md:inline">Ctrl K</kbd>`.
   Classes: `text-muted-foreground size-8 p-0 sm:h-8 sm:w-full sm:max-w-md sm:justify-start
   sm:gap-2 sm:px-2.5` (an icon button on a phone, a field-like button from 640 px).
5. **Mount.** `TopBar.svelte`: put `<SearchTrigger />` inside the `top-search` div.
   `+layout.svelte`: mount `<SearchPalette />` beside the other dialogs; in the key handler,
   for `shortcutFor(...) === 'search'`: `preventDefault()`, `stopPropagation()`, then toggle the
   palette (`show()` when closed, `hide()` when open); in the effect that watches
   `infoStore.current?.load_count`, call `getSearchStore().refresh()` when the number changes
   (a reload of the live database changes the tables).
6. **Tests.**
   - New `search.test.ts` with small invented tables (two weapons, an armour, a sundry item, an
     item that is not in game, two monsters, a spell, a shop, a class, a race):
     'folds case, accents and spaces'; 'indexes what the lists show, each item under one tab'
     (the weapon is `weapons` with `/weapons/<n>`, the armour `armour`, the sundry `items`, the
     item not in game is absent; add an `item_type` 0, `worn` 0 item and expect exactly one
     entry for it, of kind `items`); 'an empty query lists the pages'; 'ranks an exact name over a
     prefix over a word start over a substring'; 'finds a record by its number' (the digits
     query puts that record first in its group); 'keeps six per kind and counts the rest'
     (eight matching monsters: six entries, `more` 2); 'groups in a fixed order' (pages before
     weapons before monsters before rooms); 'reads a map/room query' (`directRoom('1/224')`
     has `/rooms/1/224`; `directRoom('sword')` is undefined); 'names rooms' (`roomEntries` of a
     named and an unnamed match).
   - New `search.store.test.ts` (fake timers, fake deps): 'builds the index on the first open
     and not again' (`tables` called once over two `show()`s, with `false`); 'asks for rooms
     once typing pauses' (three `setQuery` calls inside 250 ms make one `rooms` call, with the
     last text and limit 8); 'does not ask for rooms under three letters'; 'drops a late
     answer' (the first request resolves after the second: only the second's rooms show, and
     the first signal is aborted); 'a map/room query needs no request'; 'a failed room search
     leaves the other results'; 'reports an index that could not be built' (`status` is
     `error`; after `refresh()` and `show()` it is `ready`); 'refresh rebuilds with fresh
     tables' (`tables` called with `true`); 'hide clears the query'.
7. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Search.**` paragraph U-010b
   left ("Not written yet (U-022).") and touch no other paragraph of the section. It says
   the search palette (Ctrl K, `search-open`) searches
   an index built in the browser from the six tables the lists cache (`web/src/lib/search.ts`),
   and asks `GET /api/rooms/find-text` for rooms; it is rebuilt after a reload of the live
   database.

Test ids. New: `search-open`, `search-palette`, `search-input`, `search-results`,
`search-item` (with `data-kind`), `search-loading`, `search-empty`, `search-hint`. Kept:
`top-search`, `top-bar`, and everything else. No `web/scripts/*.cjs` changes.

Decisions
- No new endpoint. The six record tables are the ones the lists already download and cache
  (a few thousand rows together, which a plain scan per keystroke handles without an index
  structure). Rooms would add 26,694 rows and several MB, so they are searched on the server
  with the existing room-name finder, limited to 8, after a 250 ms pause and from three
  letters.
- The index holds the records the tabs hold (each explorer's `include`, with `itemSlug`
  settling the one item that two tabs accept), not what a list shows at the moment: a list is
  built by the server for the current filters, and a search result must not depend on them.
- Results are plain items that navigate with `goto`, not link items: one code path for Enter
  and for a click.
- The room finder matches the room's name as MME's Find does; a room's number is reached by
  typing `map/room`.
- Characters are not searched: the top bar's character picker already does that.
- The palette is composed from `ui/dialog` and the command `Root` instead of U-001c's
  `Command.Dialog`, because the command root needs `shouldFilter={false}` (the store ranks and
  groups).
- This card waits for U-020b although they share no logic: both edit `+layout.svelte`
  (U-020b takes the global filter bar's import and element out; this card adds an import, the
  palette's mount, a key-handler branch and a line in the `load_count` effect). U-043, U-042
  and U-040d, which edit the same file, wait for this card in turn.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/search.test.ts src/lib/search.store.test.ts src/lib/controls.test.ts src/lib/shell.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/search/*.svelte` prints nothing.
- `grep -rn "api.table('rooms')\|table(\"rooms\")" web/src/lib/search.ts web/src/lib/search.svelte.ts web/src/lib/components/search` prints nothing.
- `grep -c "SearchTrigger" web/src/lib/components/shell/TopBar.svelte` prints at least `2`; `grep -c "SearchPalette" web/src/routes/+layout.svelte` prints at least `2`.
- `grep -c "shouldFilter={false}" web/src/lib/components/search/SearchPalette.svelte` prints `1`.
- `grep -c "Not written yet (U-022)" docs/design.md` prints `0`.
- `grep -rnE "fetch\(|/api/" web/src/lib/search.ts web/src/lib/search.svelte.ts web/src/lib/components/search` prints nothing
  (the search makes no request of its own: tables through `api`, rooms through `roomsClient`; a
  comment names those, not a path).

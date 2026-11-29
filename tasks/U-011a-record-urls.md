---
id: U-011a
title: Record URLs
model: opus
phase: 7
depends: [U-010b]
touches:
  - web/src/lib/recordurl.ts
  - web/src/lib/recordurl.test.ts
  - web/src/lib/follow.ts
  - web/src/lib/follow.test.ts
  - web/src/params/int.ts
  - web/src/params/section.ts
  - web/src/routes/[section=section]/
  - web/src/routes/rooms/
  - web/src/routes/map/+page.svelte
  - web/src/lib/components/RoomsTab.svelte
  - web/src/lib/components/RouteDialog.svelte
  - web/src/lib/components/ResultsDialog.svelte
  - web/src/lib/components/SpellBookDialog.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/chests/ChestsTab.svelte
  - web/src/lib/components/calc/GearPlanCalc.svelte
  - web/src/lib/components/calc/WeaponSimCalc.svelte
  - web/src/lib/components/map/MapView.svelte
  - web/src/lib/components/character/RealmSheet.svelte
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - bin/touchstone/src/web.rs
  - docs/design.md
---

## Goal
Every record has an address: `/<section>/<number>` for weapons, armour, items, spells, monsters,
shops, classes and races, and `/rooms/<map>/<room>` for a room. Each link that used to set a
selection in memory and switch tab now goes to that address, so it can be opened in a new tab,
bookmarked and shared, and the server answers such an address with the app. First half of U-011
(the query string and the end of the in-app history are U-011b); closes the "nothing is
linkable: routes stop at `/monsters`" part of F7. Opus, because U-020 to U-042 build on the
addresses fixed here.

## Read
- `docs/ui-overhaul.md`: "Navigation" (record URLs), "Detail views" (the record page).
- `web/src/routes/[section=section]/+page.svelte`, `web/src/params/section.ts`,
  `web/src/lib/sections.ts`, `web/svelte.config.js` (adapter-static with `fallback:
  'index.html'`: every route renders in the browser).
- `bin/touchstone/src/web.rs` whole: `disk::respond` and the embedded `serve` both answer an
  unknown path that is not under `/api/` with `index.html`.
- `web/src/lib/detail.ts`: `linkFor`, `itemSlug`, `RefTarget`, `paneKind`, `paneBody`,
  `paneClient`, `PaneError`, `Pane`.
- `web/src/lib/rooms.ts`: `parseRoomKey`, `isRoomList`.
- `web/src/lib/explorer-state.svelte.ts` (`selection`, `roomsView`).
- `web/src/lib/explorers.ts`: `explorerFor`, `Explorer` (`table`, `rowId`, `title`).
- `web/src/lib/components/ExplorerView.svelte`: `onMount`, the pane `$effect` (how the body is
  built), `follow`, `itemIndex`.
- `web/src/lib/components/RoomsTab.svelte` script part (`open`, `remember`, `onMount`, `follow`,
  `roomsMemory`), and `web/src/lib/components/DetailPane.svelte` props.
- Every call site, found with
  `grep -rn "selection\.set(\|selection\.get(\|goto(" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts"`.
  When this card was written: `RouteDialog.svelte` (`open`), `RoomsTab.svelte`, `ChestsTab.svelte`
  (`follow`), `GearPlanCalc.svelte` (`open`, `openItem`, `openSource`), `WeaponSimCalc.svelte`
  (`follow`, `openInWeapons`), `MapView.svelte` (`openLead`), `RealmSheet.svelte` (`openItem`,
  `openSpell`, `openRoom`), `SpellBookDialog.svelte` (`open`), `ResultsDialog.svelte` (`follow`),
  `ExplorerView.svelte` (`follow`), `menuactions.svelte.ts` (case `lookUpMonster`),
  `routes/map/+page.svelte` (`onNavigate`).
- `web/src/lib/nav.ts` (U-010b: `isActive` already treats a path under a section as that
  section).

## Do
Constraints that bite here: no API change and no change to any value or MME text; the one Rust
change is a test. Svelte 5 runes, TypeScript strict, colours from theme tokens; new files use
the shared controls (`controls.test.ts`). A link to a list of rooms (a room-command key holding
`|` or `-`) has no address and keeps going through `roomsView.list`. The list pages keep their
in-memory selection in this card: `selection` stays in `explorer-state.svelte.ts` for
`ExplorerView` (`selKey`), `ChestsTab` and the history store, and U-011b removes it. A list
opened as `/<slug>?sel=<n>` (step 3a) selects that row once, on arrival.

1. **`web/src/lib/recordurl.ts`** (pure):
   ```ts
   export const RECORD_SECTIONS = ['weapons', 'armour', 'items', 'spells', 'monsters', 'shops', 'classes', 'races'] as const;
   export type RecordSection = (typeof RECORD_SECTIONS)[number];
   export function hasRecordPage(slug: string): slug is RecordSection;
   export function roomPath(map: number, room: number): string;                 // /rooms/<map>/<room>
   export function listPath(slug: SectionSlug, sel?: string | number): string;  // /<slug> or /<slug>?sel=<sel>
   export function recordPath(slug: SectionSlug, id: string | number): string;
   export function parseRecordId(text: string | undefined): number | undefined; // 1 to 9 digits, above 0
   ```
   `recordPath`: a `RECORD_SECTIONS` slug gives `/<slug>/<id>`; `rooms` with an id that
   `parseRoomKey` reads gives `roomPath`, any other rooms id gives `/rooms`; `chests` gives
   `listPath('chests', id)`; `character` and `compare` give `/<slug>`.
2. **`web/src/lib/follow.ts`**: `export function createTargetPaths(loadItems: () =>
   Promise<readonly { number: number; item_type: number; worn: number }[]>)` returning
   `{ pathFor(t: RefTarget): Promise<string | undefined> }`: for `t.table === 'items'` it
   loads the items once (one shared promise, also for concurrent calls) into a `Map`, then
   `linkFor(t, map)`; other tables call `linkFor(t)` at once; the result is
   `recordPath(to.slug, to.id)` or `undefined`. Also
   `export const pathForTarget = createTargetPaths(() => api.table('items')).pathFor`.
3. **Routes.**
   - `web/src/params/int.ts`: `match = (p) => /^\d{1,9}$/.test(p)`.
   - `web/src/params/section.ts`: `isSection(param) && param !== 'rooms'` (Rooms has its own
     route, below).
   - `web/src/routes/rooms/[[map=int]]/[[room=int]]/+page.svelte`: reads `page.params.map` and
     `page.params.room` through `parseRecordId` and renders `<RoomsTab {map} {room} />`. One
     route file serves `/rooms` and `/rooms/<map>/<room>`, so moving between rooms does not
     remount the map.
   - `web/src/routes/[section=section]/+page.svelte`: drop the `rooms` branch and the
     `RoomsTab` import. Nothing else changes.
   - `web/src/routes/[section=section]/[id=int]/+page.ts`:
     `export const load = ({ params }) => { if (params.section === 'chests') redirect(307, listPath('chests', params.id)); };`
   - `web/src/routes/[section=section]/[id=int]/+page.svelte`: the record page, written in
     this file (no new component: U-030b replaces this markup with its `RecordView`). The
     router reuses this component when only the parameters change (`/weapons/12` to
     `/monsters/5`), so nothing is read once on mount except `openLastCharacter(store)`
     (`store` is `getCharacterStore()`; the layout loads the settings): `slug` and
     `number` (`parseRecordId(page.params.id)`) are `$derived` from `page.params`, the table is
     loaded in an `$effect` on the slug (`api.table(explorer.table)`, a stale answer for
     another slug dropped, an error shown as `ExplorerView` shows it), the record is the row
     whose `explorer.rowId` equals the number, and the pane is fetched in an `$effect` with
     `paneClient.pane(kind, number, paneBody($state.snapshot(store.doc),
     $state.snapshot(bar.filter), extra), signal)`, aborted on cleanup. `extra` is what the
     list's panel sends for the same record, so the page and the panel show the same values:
     `shopsFirst: kind === 'items' && settings.current.shops_first`, `keepCharacter: kind ===
     'monsters'`, `options: kind === 'monsters' ? { monsters:
     $state.snapshot(getMonsterFilterStore().controls) } : undefined`, and for a shop
     `charm: shopView.buying || shopView.selling ? shopView.charm : 0` and `showSell:
     shopView.selling` (`shopView` from `explorer-state.svelte.ts`; the page has no charm box,
     it reads what the Shops list last set). Markup: root `<div data-testid="record-page" class="mx-auto flex h-full
     max-w-3xl min-h-0 flex-col gap-2">`; a row with `Button variant="link" href={listPath(slug,
     number)} data-testid="record-list-link"` reading "Show in {section label}"; then
     `<DetailPane groups={[{ title: explorer.title(record), rows: [] }]} pane={...}
     error={...} onLink={(r) => void follow(r)} />` where `follow` is step 4's. When the table
     has loaded without that number, or the number is not one `parseRecordId` reads (`0`),
     or the pane request failed with a `PaneError` of status 404, or the slug has no record
     page (`character`, `compare`): `<p data-testid="not-found"
     class="text-muted-foreground">No {slug} record {page.params.id}.</p>`. While the table
     loads: `<p class="text-muted-foreground" data-testid="loading">Loading...</p>`.
3a. **`?sel=` on arrival**, so that "Show in Weapons" and the `/chests/<n>` redirect land on
   the row (U-011b replaces both lines with the query-string state). `page` is from
   `$app/state`.
   - `ExplorerView.svelte`, first in `onMount`: `const want = list ? undefined :
     parseRecordId(page.url.searchParams.get('sel') ?? undefined); if (want !== undefined)
     selection.set(selKey, want);`.
   - `ChestsTab.svelte`, in the `then` of its `onMount`: `const want =
     parseRecordId(page.url.searchParams.get('sel') ?? undefined) ?? selection.get('chests');`
     in place of `const want = selection.get('chests');`.
4. **One way to follow a link.** In `ExplorerView.svelte` `follow` keeps its room-list branch
   (set `roomsView.list`, then `void goto('/rooms')`, without `selection.set`) and otherwise
   does `const to = await pathForTarget(r.target); if (to) void goto(to);`. Delete `itemIndex`
   and the imports that become unused. The record page's `follow` is the same function body.
5. **`RoomsTab.svelte`** takes `{ map, room }: { map?: number; room?: number }` (the address).
   - The address wins over the remembered room. `info` starts as `mem.info` only when the
     props are unset or name that same room; with an address for another room it starts
     `undefined` and `mapText` / `roomText` start from the props. (Otherwise the options
     `$effect`, which reopens `info` on mount, would reopen the remembered room and rewrite
     the address that was asked for.) Compute the three starting values in one function
     called once, so the props are not read as reactive state there.
   - `open()`: in place of `selection.set('rooms', ...)`, when `page.url.pathname` is not
     `roomPath(map, room)` call `goto(roomPath(map, room), { replaceState: true, keepFocus:
     true, noScroll: true })` (`page` from `$app/state`): walking from room to room rewrites
     the address in place.
   - Replace the `selection.get('rooms')` part of `onMount` with an `$effect` whose only
     dependencies are the two props; the comparison with the room shown is untracked, or the
     effect would run again each time `open()` sets `info` and pull the page back to the
     address that has not caught up yet:
     ```ts
     $effect(() => {
       const m = map, r = room;
       untrack(() => {
         if (m !== undefined && r !== undefined && !(info && info.map === m && info.room === r)) void open(m, r);
       });
     });
     ```
     The `roomsView.list` branch of `onMount` stays first. With no props, no pending list
     and a remembered room (`mem.info`), `onMount` puts the address back with the same
     `goto(roomPath(...), { replaceState: true, ... })`.
   - `follow`: the whole `t.table === 'rooms'` branch stays as it is (a single room opens
     here, a room list does nothing, as today); the lines after it become `pathForTarget` and
     `goto`. Remove the `selection` import and the local `items` map.
6. **The other call sites** (each loses `selection.set` and, where it had one, its own items
   map and `linkFor` call):
   - `RouteDialog.svelte` `open`: `void goto(roomPath(r.map, r.room))` (the `onRoom` branch
     stays).
   - `ChestsTab.svelte` `follow`: room list as in step 4; otherwise `pathForTarget`.
   - `GearPlanCalc.svelte` `open(slug: SectionSlug, id)`: `void goto(recordPath(slug, id))`
     (`openItem` and `openSource` keep calling it).
   - `WeaponSimCalc.svelte`: `follow` uses `pathForTarget`; `openInWeapons(n)` is
     `void goto(recordPath('weapons', n))`.
   - `MapView.svelte` `openLead`: the room branch stays; the other is
     `void goto(recordPath(r.kind === 'Spell' ? 'spells' : 'monsters', Number(r.tag)))`.
   - `RealmSheet.svelte`: `openItem` uses `pathForTarget({ table: 'items', number: n })`;
     `openSpell(n)` is `void goto(recordPath('spells', n))`; `openRoom()` is
     `void goto(roomPath(id.map, id.room))`.
   - `SpellBookDialog.svelte` `open`: close the book, then
     `void goto(recordPath('spells', r.number))`.
   - `ResultsDialog.svelte` `follow`: `pathForTarget`, close the dialog, `goto`.
   - `menuactions.svelte.ts`, case `lookUpMonster`: `await go(recordPath('monsters', n))`.
   - `routes/map/+page.svelte`: delete `if (select) selection.set('rooms', ...)` and the
     import (a pop-out window's memory never reached the main window); `onNavigate` takes
     `(at)`.
7. **Server test.** In `bin/touchstone/src/web.rs`, inside `mod disk`, add
   `#[cfg(test)] mod tests` with one `#[tokio::test]`, `deep_links_fall_back_to_the_shell`,
   under the comment `// U-011a: a record address is not a file; the shell answers and the
   page's router takes over`. In a `tempfile::tempdir()` write `index.html` and `_app/x.js`;
   `respond(dir, path)` for `/weapons/12`, `/rooms/1/224`, `/tools/hit` and `/settings` is 200
   with `text/html; charset=utf-8` and the body of `index.html`; `/_app/x.js` is 200 with
   `text/javascript`; `/api/nope` and `/api` are 404; `/../index.html` is 404. Read bodies
   with `http_body_util::BodyExt::collect` (`tempfile` and `http-body-util` are already
   dev-dependencies). Nothing outside the new test module changes in `web.rs`; the module sits
   in `mod disk`, which is compiled without the `embed-web` feature, as `cargo test` runs it.
8. **Web tests.**
   - New `recordurl.test.ts`: 'builds record addresses' (`recordPath('weapons', 12)` is
     `/weapons/12`; `recordPath('rooms', '1/224')` is `/rooms/1/224`;
     `recordPath('rooms', '17/278|17/2073-2096')` is `/rooms`; `recordPath('chests', 40)` is
     `/chests?sel=40`; `recordPath('character', 1)` is `/character`); 'builds list addresses'
     (`listPath('spells')`, `listPath('spells', 7)`); 'knows which sections have a record page'
     (`hasRecordPage('items')` true; `'rooms'`, `'chests'`, `'compare'` false); 'reads a record
     number' (`'12'` is 12; `'0'`, `'-1'`, `'1.5'`, `'12a'`, `''`, a ten-digit text and
     `undefined` are undefined).
   - New `follow.test.ts`: 'sends an item to the tab that lists it' (a weapon, an armour and a
     sundry item give `/weapons/<n>`, `/armour/<n>`, `/items/<n>`; an unknown number gives
     undefined); 'asks for the items once' (three concurrent `pathFor` calls, one load);
     'does not load items for other tables' (`monsters`, `spells`, `shops` and a room key give
     their paths with the loader never called); 'a list of rooms has no page of its own' (a
     room-list key gives `/rooms`).
   - `menuactions.test.ts`: 'goes to the Monsters tab for the summoning lookup' is renamed
     'opens the monster for the summoning lookup' and expects `/monsters/21`.
9. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Addresses.**` paragraph
   U-010b left ("Not written yet (U-011a).") and touch no other paragraph of the section
   (cards in flight beside this one write theirs). It says the addresses (`/<section>` is a list,
   `/<section>/<number>` a record page for the eight sections of `RECORD_SECTIONS`,
   `/rooms/<map>/<room>` a room, `/chests/<number>` redirects to the list), that links are
   built by `web/src/lib/recordurl.ts`, and that the server answers any path outside `/api/`
   with the app.

Test ids. New: `record-page`, `record-list-link`, `not-found`, and `loading` on the record
page (the lists already use that id). Kept: `detail` and its `h3` on
the record page (through `DetailPane`), `rooms-tab` and every Rooms id, `popout`,
`popout-main`, `wsim-open-weapon`, `sheet-location`, `results-dialog`. None removed.
`web/scripts/*.cjs` need no change: they open lists by address and by the rail.

Decisions
- A record's address is a page of its own, not the list with a row selected: the brief gives
  the detail view two uses, the side panel and "the full page at the record's URL". The list's
  own selection goes into the query string in U-011b (`?sel=`), and "Show in <section>" on the
  record page leads there.
- The record page's markup lives in the route file on purpose, so that U-030b replaces it in
  place; it has no kind-specific extras (spell level picker, shop charm, builder).
- `recordPath` is the one builder of a record's address. U-030a depends on this card and its
  `recordHref` in `components/detail/links.ts` is `recordPath` under another name; `recordPath`
  also knows rooms, chests and the sections without a record page.
- An item link is resolved to Weapons, Armour or Items by one shared, cached read of the items
  table (`follow.ts`) instead of a map in each component. `/weapons/<n>` for a number that is
  an armour still shows that item; it is not redirected.
- Rooms is one optional-parameter route and is taken out of the `section` matcher, so `/rooms`
  cannot be claimed by two routes. Moving between rooms inside the Rooms page replaces the
  history entry; arriving from a link elsewhere pushes one. The page's own "Go back" list is
  U-042's.
- Characters, Compare and the tools get no record addresses here (U-040b, U-034b, U-041a).
- U-041a and U-030a start from this card: U-041a re-frames `GearPlanCalc.svelte` and
  `WeaponSimCalc.svelte` after the link changes of step 6, and edits another case of
  `menuactions.svelte.ts`.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass;
  `cargo test -p touchstone deep_links_fall_back_to_the_shell` passes.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/recordurl.test.ts src/lib/follow.test.ts src/lib/menuactions.test.ts src/lib/controls.test.ts src/lib/shell.test.ts)` passes.
- `grep -rn "selection\.set(" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts" | grep -vE "ExplorerView\.svelte|ChestsTab\.svelte|navhistory\.svelte\.ts|explorer-state\.svelte\.ts"` prints nothing.
- `grep -rnE "goto\(./\\\$\{(to\.)?slug\}.\)" web/src` prints nothing (the `.` stands for the
  template quote: no link stops at a section any more).
- `grep -rn "itemIndex" web/src` prints nothing.
- `grep -c "searchParams.get('sel')" web/src/lib/components/ExplorerView.svelte web/src/lib/components/chests/ChestsTab.svelte` prints `1` for each file.
- `test -f "web/src/routes/rooms/[[map=int]]/[[room=int]]/+page.svelte" && test -f "web/src/routes/[section=section]/[id=int]/+page.svelte" && test -f "web/src/routes/[section=section]/[id=int]/+page.ts" && test -f web/src/params/int.ts` succeeds.
- `grep -c "RoomsTab" "web/src/routes/[section=section]/+page.svelte"` prints `0`.
- `git diff --stat "$BASE" -- crates fixtures` is empty, and `git diff "$BASE" -- bin/touchstone/src/web.rs` adds only the test module.
- `grep -c "Not written yet (U-011a)" docs/design.md` prints `0` and `grep -c "^\*\*Addresses\.\*\* " docs/design.md` prints `1`.

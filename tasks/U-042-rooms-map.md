---
id: U-042
title: Rooms and map
model: sonnet
phase: 7
depends: [U-011b, U-030a, U-041a, U-043]
touches:
  - bin/touchstone/src/rooms.rs
  - bin/touchstone/src/panes.rs               # only: with_section becomes pub(crate)
  - bin/touchstone/tests/all/rooms.rs
  - web/src/lib/rooms.ts
  - web/src/lib/rooms.test.ts
  - web/src/lib/map.ts
  - web/src/lib/map.test.ts
  - web/src/lib/nav.ts
  - web/src/lib/nav.test.ts
  - web/src/lib/components/RoomsTab.svelte
  - web/src/lib/components/rooms/RoomPanel.svelte
  - web/src/lib/components/rooms/RoomFinder.svelte
  - web/src/lib/components/map/MapView.svelte
  - web/src/lib/components/map/MapGrid.svelte
  - web/src/lib/components/map/MapLegend.svelte
  - web/src/routes/map/+page.svelte
  - web/src/routes/+layout.svelte             # only the bare branch of /map
  - docs/design.md
  - docs/differences.md
---

## Goal
"Rooms and map" is one page with a structured room panel (name, actions, tiles, an exits table,
what is in the room grouped by kind, each row a link) beside the map, built on the shared
controls. The pop-out map window, Redraw, Show Blocks, Allow Dupes and Allow Overwrite are
gone; `/map` stays as an ordinary page inside the app with the large map sizes, reached by a
link. Closes the cut-list row for the map, and for rooms F5 (text to parse), F8 (actions) and
F11 (hand-written controls).

## Read
- `docs/ui-overhaul.md`: "What does not change", F5, "Navigation", "Detail views", "Cut list"
  (the map row).
- `web/src/lib/components/RoomsTab.svelte` whole, as U-011a left it (it takes `{ map, room }`,
  `open()` rewrites the address, `follow` uses `pathForTarget`).
- `web/src/lib/components/map/`: `MapView.svelte` whole; `MapGrid.svelte` (the `showBlocks`
  prop and the `blocks` loop); `MapLegend.svelte`; the props of `LeadsHereDialog.svelte` and
  `PresetEditDialog.svelte` (not edited).
- `web/src/routes/map/+page.svelte`; in `web/src/routes/+layout.svelte` the `bare` value and
  its branch (`popout-main`).
- `web/src/lib/map.ts`: `MapOptionsState`, `DEFAULT_MAP_OPTIONS`, `OPTION_BOXES`,
  `optionsList`, `optionsFromList`, `optionsParam`, `loadPrefs`, `popoutUrl`, `parsePopout`.
  `web/src/lib/map.test.ts` whole.
- `web/src/lib/rooms.ts`: `RoomRefRow`, `RoomInfo`, `RoomOptions`, `DEFAULT_ROOM_OPTIONS`,
  `roomQuery`, `parseRoomKey`; `web/src/lib/rooms.test.ts`;
  `web/src/lib/components/rooms-memory.svelte.ts`.
- `bin/touchstone/src/rooms.rs`: `ref_target`, `RefJson`, `RoomJson`, `room_route`.
  `bin/touchstone/src/panes.rs`: `Target` (its `section`, U-004a) and the private
  `fn with_section(world: &World, t: &mut Target)` beside `ref_json`.
  `bin/touchstone/tests/all/rooms.rs`: `fixture`, `world`, `router`, `call`, `query_of`,
  `room_references_and_tooltips_match_the_oracle`, `a_room_row_links_and_exits_are_listed`.
- `web/src/lib/nav.ts` (U-010b, U-041a): `NavItem`, `isActive`, `activeItem`, `activeGroup`,
  and `web/src/lib/nav.test.ts` ('marks the item a path belongs to').
- `docs/differences.md`: "Rooms tab (P4-13)" and "Web map view (M-002)".
- `web/src/lib/components/detail/index.ts` (U-030a): `DetailSection`, `StatTiles`,
  `RecordLink` (an `<a>` when the target has an address, else a link-styled button that calls
  `onLink`; after step 1 a monster, item, spell or shop row of a room carries its `section`
  and is an `<a>`, while a list of rooms has no address and calls `onLink`); `web/src/lib/recordurl.ts`: `roomPath`; `web/src/lib/clipboard.ts`:
  `writeClipboard`; `web/src/lib/character.svelte.ts`: `getCharacterStore` (`evaluated`).
- `web/src/lib/components/ui/`: `button`, `input`, `switch`, `chip`, `popover`, `select`
  (`SimpleSelect`), `radio-group`; `web/src/lib/controls.test.ts`.

## Do
Constraints that bite here: the server change is additive (two new fields on a room's reference
rows, pinned by a test to the text they mirror, and the `section` on their targets); `/api/map` is not edited and still accepts
every option name it accepts today; `crates/` is not edited. Room and map texts are shown as
the server sends them. Svelte 5 runes, TypeScript strict, shared controls only in the files
this card writes or rewrites (`RoomsTab`, `RoomPanel`, `RoomFinder`, `MapView`, `MapLegend`),
colours from theme tokens (the map keeps its `--map-*` tokens). Hard rules 1 to 3 of CLAUDE.md:
no MME data in the repository, tests use the existing fixtures or invented rows.

1. **Server: typed reference rows.** In `rooms.rs`, `RefJson` gains `group: &'static str` and
   `label: String`.
   - `group` is decided from the start of the row's text (`starts_with`, first match), beside
     `ref_target` and with its prefixes plus the two the fixture's rows also carry (`cmd`,
     and `Commands`, which `Command` already covers): `Monster`, `Summon`: `monsters`; `NPC`:
     `npcs`; `Item`: `items`; `Spell`, `Casts`: `spells`; `Shop`: `shops`; `Lair`: `lairs`;
     `Room`, `Group`, `Teleport`, `Action`: `rooms`; `Command`, `cmd`: `commands`;
     `Textblock`, `Execute`, `Greet`: `scripts`; anything else `other`.
   - `label` drops the leading word only where the group's heading already says it: when the
     text starts with exactly `Monster: `, `NPC: `, `Item: `, `Spell: `, `Shop: `, `Lair: ` or
     `Command: ` (the word, a colon, a space), `label` is the rest of the text; in every other
     case it is the whole text. So "Commands: ...", "cmd: ...", "Teleport: ...", "Action On:
     ...", "Greet: ..." and "Summon: ..." keep the word that says what the row is.
   `text` and `tag` are unchanged, and the finders' rows (`RowJson`) are not touched.
   - `target` gains its `section`: in `room_route`, where a ref's target is built with
     `ref_target(&x.text, &tag)`, pass a `Some` target through
     `crate::panes::with_section(world, &mut t)` (U-004a: an item gets `weapons`, `armour` or
     `items`; a monster, spell or shop its table's name). In `panes.rs` that function is
     private: make it `pub(crate)` and change nothing else in the file. `table`, `number` and `key` are as
     before; `ref_target` itself is not changed.
2. **Server test.** In `tests/all/rooms.rs` add `room_refs_carry_a_group_and_a_label`: for
   every room `room_references_and_tooltips_match_the_oracle` requests (same cases, same
   world, same query), and for each of its refs: take the first word of `text` (the letters
   before the first `:` or space); `group` equals what the test's own table gives for that
   word (`Monster`, `Summon`, `NPC`, `Item`, `Spell`, `Casts`, `Shop`, `Lair`, `Room`,
   `Group`, `Teleport`, `Action`, `Command`, `Commands`, `cmd`, `Textblock`, `Execute`,
   `Greet` mapped as in step 1; any other word `other`); `label` equals `text` with a
   leading `"<word>: "` removed when the word is one of the seven of step 1, and equals
   `text` otherwise; `text`, `tag` and `target` are still present, and a target whose
   `table` is `monsters`, `spells` or `shops` has that word as its `section`, one whose
   `table` is `items` has `weapons`, `armour` or `items`. In
   `a_room_row_links_and_exits_are_listed` add `assert_eq!(npc["target"]["section"],
   "monsters");` beside the two assertions on that target. Assert that at least 100
   refs were checked, that at least three different groups were seen, that some label is
   shorter than its text, and that a row whose first word is `Commands` or `cmd` was seen in
   group `commands` with `label == text`. The line above the test says the expected groups
   come from the reference texts of `fixtures/rules/rooms.json`.
3. **`rooms.ts`.**
   - `RoomRefRow` gains `group?: RefGroup` and `label?: string`; `export type RefGroup =
     'monsters' | 'npcs' | 'items' | 'spells' | 'shops' | 'lairs' | 'rooms' | 'commands' |
     'scripts' | 'other'`.
   - `REF_GROUP_ORDER: RefGroup[]` = `monsters, npcs, lairs, items, shops, spells, commands,
     scripts, rooms, other`; `REF_GROUP_TITLE`: "Monsters", "NPCs", "Lairs", "Items", "Shops",
     "Spells", "Commands", "Scripts", "Rooms", "More".
   - `groupRefs(refs: readonly RoomRefRow[]): { group: RefGroup; rows: RoomRefRow[] }[]`: in
     `REF_GROUP_ORDER`, empty groups left out, a row without `group` under `other`, rows in
     input order.
   - `illuminationOf(stats: readonly string[] | undefined): number`: the whole number at the
     start of `stats[23]` (the sheet's Illuminate line), 0 when there is none.
4. **`map.ts`.**
   - `MapOptionsState` and `DEFAULT_MAP_OPTIONS` lose `dupes` and `overwrite`.
   - `OPTION_BOXES` becomes `{ key; api: string | null; label: string }[]` with seven rows:
     `follow` "Follow map changes", `noHidden` "Don't follow hidden", `noLairs` "Don't mark
     lairs", `noNpcs` "Don't mark NPCs", `noCmds` "Don't mark commands", `noTips` (`api: null`)
     "Don't show tooltips", `noRestricted` "Don't follow restricted".
   - `popoutUrl` is renamed `mapPageUrl`, `parsePopout` `parseMapPage`, `PopoutParams`
     `MapPageParams`; their behaviour is unchanged. `optionsFromList` and `loadPrefs` already
     ignore a name or key that is not in `OPTION_BOXES`, so an old link or stored value with
     `dupes` still loads.
5. **`MapGrid.svelte`**: delete the `showBlocks` prop, `blocks` and the `map-block` loop.
6. **`MapView.svelte`.** Delete the `onPopout` prop, `showBlocks`, `redraw` and the three
   buttons `map-redraw`, `map-blocks`, `map-popout`. Rebuild the controls on shared ones, ids
   kept unless listed as removed:
   - toolbar: `SimpleSelect` for the size (`map-size`, `aria-label="Map size"`, the options'
     values are the `MapSize` strings); `Button variant="outline" size="sm"` "What leads
     here?" (`map-leads`); a `Popover` (its `open` bound to a `legendOpen` state) whose
     trigger is `Button variant="outline" size="sm" data-testid="map-legend-button"` "Legend"
     and whose content is `<MapLegend entries={legend} onclose={() => (legendOpen = false)}
     />` once `legend` is there: the entries are asked from `client.legend()` the first time
     the popover opens (`onOpenChange`) and kept; a failed read closes the popover and shows
     in `map-error`, as `toggleLegend` does today (`toggleLegend` and the `absolute` wrapper
     go); a `Popover` whose trigger is `Button variant="outline" size="sm"
     data-testid="map-options-button"` "Options" and whose content
     (`data-testid="map-options"`) is one `Switch` per `OPTION_BOXES` row with its `label`,
     then a `RadioGroup` "Also mark" over `ALSO_MARK`; then, only while a room is shown
     (`here` is set): in the `tab` variant `Button variant="link" data-testid="map-large"`
     "Large map" with `href={mapPageUrl(here, size, options)}`, in the `window` variant
     `Button variant="link" data-testid="map-to-room"` "Room details" with
     `href={roomPath(here.map, here.room)}`; the "Drawing..." note. Both popover triggers are
     written with the `child` snippet, as `components/filter/FilterBar.svelte` writes its
     "+ Filter" trigger. The `caption` helper goes (`OPTION_BOXES` has one `label` now).
   - the walk pad, the up/down question (`map-updown`), the preset pages, the edit toggle, the
     reset question and the preset buttons become `Button variant="outline" size="sm"`
     (`aria-pressed` where they have it), same ids and handlers.
   - `MapGrid` gets `maxHeight` `'calc(100dvh - 14rem)'` in the `window` variant and
     `'60dvh'` in the `tab` variant.
   Everything else (the draw effect without `redraw`, walking, hover tips, shift-right-click
   re-centre, leads, presets) stays. `MapLegend.svelte`: its Close becomes `Button
   variant="ghost" size="sm"`; nothing else changes. The `--map-block` token stays in
   `app.css` (`tokens.test.ts` lists it; neither file is this card's).
7. **`/map`.** `routes/map/+page.svelte`: root `<div data-testid="map-page" class="mx-auto
   flex h-full max-w-[1100px] flex-col gap-2 overflow-auto">` (the shell's `<main>` does not
   scroll, so the page scrolls itself), the missing-room note
   `data-testid="map-page-missing"` reading "Open the large map from a room, or add
   ?map=1&room=224 to the address." (`&amp;` in the markup); it uses `parseMapPage`, and its
   header comment no longer speaks of a window. In `+layout.svelte` delete `bare`, its
   comment and its branch (the `popout-main` `<main>`), so `/map` renders inside the shell
   like every page; nothing else in the file changes. In `nav.ts`, `isActive(item, pathname)`
   also answers true for the `rooms` item when the path is `/map` (a trailing slash
   ignored), so `activeItem('/map')` is the `rooms` item, `activeGroup('/map')` is `world`,
   and the rail and the bottom bar mark "Rooms and map" on the large map.
8. **`components/rooms/RoomFinder.svelte`** (new). Props `{ mapText: string; roomText: string;
   busy: boolean; hasRoom: boolean; onGo: () => void; onBack: () => void; onRoute: () => void;
   onFindName: (q: string) => void; onFindExits: (name: string, exact: boolean, dirs:
   ExitDir[]) => void }` (`mapText` and `roomText` bindable). One card, three rows:
   - "Go to": `Input numeric` "Map" (`go-map`) and "Room" (`go-room`), `Button` "Go"
     (`go-submit`), `Button variant="outline"` "Go back" (`back`) and "Route to this room"
     (`route-to-room`, disabled without `hasRoom`); Enter in either input goes.
   - "Find by name": `Input` (`find-name`) and `Button variant="outline"` "Find"
     (`find-name-submit`).
   - `Popover` with trigger `Button variant="outline" data-testid="find-exits-open"` "Find by
     exits": `Input` "Room name" (`find-exits-name`), `Switch` "Exact name" (`find-exact`),
     one `Chip` per `EXIT_DIRS` entry with `pressed` (`find-exit-{dir}`), `Button` "Search"
     (`find-exits-submit`).
9. **`components/rooms/RoomPanel.svelte`** (new). Props `{ info: RoomInfo; options: { hideNpc:
   boolean; hideLairs: boolean; hideCmds: boolean }; onOpen: (map: number, room: number) =>
   void; onFollow: (t: RefTarget) => void }` (`options` bindable). Root `data-testid="room"`:
   - header: `<h2 data-testid="room-title" class="font-display truncate text-base
     font-semibold">` with `info.name || '(no name)'` and `<span data-testid="room-number"
     class="text-muted-foreground num text-xs">{info.map}/{info.room}</span>`;
   - actions (`data-testid="room-actions"`): `Button variant="outline" size="sm"
     data-testid="room-copy"` "Copy details" (`writeClipboard(info.tooltip ?? '')`, then
     "Copied" or "Could not copy" for four seconds in `role="status"
     data-testid="room-copy-status"`), and three `Switch`es "Hide NPCs" (`room-hide-npc`),
     "Hide lairs" (`room-hide-lairs`), "Hide commands" (`room-hide-cmds`);
   - `StatTiles` with `light` "Light" (`String(info.light)`) and `exits` "Exits"
     (`String(info.exits.length)`);
   - `DetailSection title="Exits"` holding the table `data-testid="exits"`: direction,
     destination (`Button variant="link"` calling `onOpen` for an exit with a room, the
     exit's `text` otherwise) and the type column, as today;
   - a wrapper `data-testid="refs"` with one `DetailSection` per `groupRefs(info.refs)` entry
     (`testid="room-refs-{group}"`, `REF_GROUP_TITLE`, the row count): each row shows
     `r.label ?? r.text`: as `Button variant="link"` calling `onOpen(map, room)` when its
     target is one room (`r.target?.table === 'rooms'` and `parseRoomKey(r.target.key ?? '')`
     reads it; the server already gives a `Teleport` row that target, so the web tests no
     text prefix, and the move replaces the history entry like every move inside the page);
     as `RecordLink target={r.target} onLink={onFollow}` for any other target (a monster, an
     item, a spell, a shop, a list of rooms); else as plain text. With no refs: "Nothing is
     listed for this room."
10. **`RoomsTab.svelte`.** Script: `options` keeps only `hideNpc`, `hideLairs`, `hideCmds`
    as state; every room request sends `{ ...options, allExits: false, illu:
    illuminationOf(getCharacterStore().evaluated?.stats) }`, and the effect that asks again on
    an option change also follows that illumination. `popoutUrl` and the `onPopout` handler
    go. Markup: the left column is `<RoomFinder>`, the error and notice lines, the results
    grid (`results`) and `<RoomPanel>` or the `room-empty` text; the right column is the
    `map-panel` with `<MapView variant="tab" ...>` alone. The outer grid class and
    `data-testid="rooms-tab"` stay. No raw control is left in the file.
11. **Scripts.** No file under `web/scripts/` uses the pop-out or one of the removed ids
    (checked when this card was reviewed; the "Done when" grep over `web/scripts` proves it),
    so no script is edited here.
12. **Web tests.**
    - `map.test.ts`: delete 'outlines every block only when asked'. 'round-trip through the
      server list' uses `noRestricted: true` in place of `overwrite: true` and expects
      `'follow,no_lairs,no_restricted,mark_shops'`. 'carry the room and options to the pop-out
      and back' becomes 'carry the room and options to the map page and back' with
      `mapPageUrl` / `parseMapPage`, `{ noHidden: true, noTips: true }` and the address
      `/map?map=1&room=224&size=50x50&options=no_hidden%2Cno_tips`. Add 'ignores the options
      that were removed' (`optionsFromList('dupes,overwrite,follow')` equals the defaults with
      `follow` on; `loadPrefs` of a stored `{"size":"30x30","options":{"dupes":true,"follow":true}}`
      has `follow` true and no `dupes` key) and 'offers seven option boxes'.
    - `rooms.test.ts`: 'groups a room's references in a fixed order' (invented rows in mixed
      order, one without `group`; empty groups left out; input order kept inside a group) and
      'reads the illumination off the sheet' (`'25'`, `'-10 (dark)'`, `''`, `undefined`).
    - `nav.test.ts`, in 'marks the item a path belongs to': `activeItem('/map')?.id` is
      `rooms`, `activeGroup('/map')?.id` is `world`, and `activeItem('/maps')` is undefined.
13. **Docs.** `docs/design.md`: under "Server and API" add a bullet for `GET
    /api/rooms/{map}/{room}` (the file has none today) that names `refs[].group` and
    `refs[].label` and says they are read from the start of the row's text, and that
    `refs[].target` carries the `section` of the record it opens; put it directly after the
    `POST /api/party/{average,continue}` bullet (cards in flight beside this one add bullets
    elsewhere in the list: A-003a after the tables bullet, U-033b after the bless-spells
    bullet). Under "Web UI" replace the one-line `**Rooms and map.**` paragraph U-010b left
    ("Not written yet (U-042).") and touch no other paragraph of the section; it is
    a paragraph on the page (finder, structured room panel, map; `/map` is the large
    map as a page; the four removed map controls and the pop-out; the room request's
    illumination is the active character's).
    `docs/differences.md`: in "Web map view (M-002)" reword the opening sentence (`/map` is
    the large map as a page of the app, not a window), replace the "Pop-out and the Rooms
    tab" and "Caption wording" bullets with one bullet saying that since U-042 there is no
    second window and one caption per option, and add a bullet listing what is not offered:
    MME's Redraw, Show Blocks, Allow Dupes and Allow Overwrite (the server's `/api/map` still
    takes `dupes` and `overwrite`; the page never sends them). In "Rooms tab (P4-13)" add a
    bullet: the page shows a structured panel instead of the tooltip text ("Copy details"
    yields it), "All exits in summary" is not offered, and the illumination the text is
    built with is the active character's Illuminate value instead of a box. Edit only these
    two sections of `docs/differences.md`: U-034a, U-034b and U-040c may be in flight beside
    this card and write under "Options menu and shell (P4-31)" and "Find Best (P4-18)".

Test ids. Kept: `rooms-tab`, `back`, `route-to-room`, `notice`, `results`, `map-panel`,
`room`, `room-title`, `room-empty`, `exits`, `refs`, `map-view`, `map-size`, `map-leads`,
`map-legend-button`, `map-legend`, `map-options` (now the popover's content), `map-error`,
`map-notice`, `map-grid-box`, `map-svg`, `map-cell`, `map-segment`, `map-start`, `map-updown`,
`map-empty`, `go-{dir}`, `map-unplaced`, `map-presets`, `preset-page-{n}`,
`preset-edit-toggle`, `preset-reset`, `preset-reset-yes`, `preset-{index}`, `map-tip`,
`leads-*`. New: `go-map`, `go-room`, `go-submit`, `find-name`, `find-name-submit`,
`find-exits-open`, `find-exits-name`, `find-exact`, `find-exit-{dir}`, `find-exits-submit`,
`room-number`, `room-actions`, `room-copy`, `room-copy-status`, `room-hide-npc`,
`room-hide-lairs`, `room-hide-cmds`, `room-refs-{group}`, `tile-light`, `tile-exits`,
`map-options-button`, `map-large`, `map-to-room`, `map-page`, `map-page-missing`. Removed:
`map-redraw`, `map-blocks`, `map-block`, `map-popout`, `popout`, `popout-missing`,
`popout-main`, `tooltip`.

Decisions
- "`/map` stays as a plain route" is read as: the address and its query string keep working,
  as a page in the shell with the rail and top bar, linked from the room's map ("Large map")
  instead of opened in a second window. It keeps the `window` variant's sizes and walking
  rules. The layout's bare branch goes with the window; U-050 and U-052b, written before this
  card, still speak of "the bare `/map` layout": after this card there is only the shell, and
  what they say about it covers `/map` too.
- `/api/map` keeps accepting `dupes` and `overwrite`: the endpoint test replays oracle cases
  that set them, and removing a parameter is not additive. The web just never sends them.
- The room's summary text is no longer printed (John: structured panels only); "Copy details"
  yields it, and the map's hover tip still shows it. Its two text-only controls go with it:
  "All exits in summary" is sent off, and the illumination is taken from the active
  character's sheet, which is what MME itself reads there.
- A room's rows that name a monster, an item, a spell or a shop are real links (`<a href>`):
  their targets get the `section` U-004a added to `Target`, through its `with_section`. That
  is why this card depends on U-030a (and through it on U-004a).
- This card waits for U-041a: its Read and step 7 build on `nav.ts` as that card leaves it
  (`NavItem.exact`), and both edit `isActive` and `nav.test.ts`. It waits for U-043 (and
  through it for U-022, U-021 and U-020b) because all of them edit `+layout.svelte`: when
  this card starts, the global filter bar, the history effect and the settings dialog are
  gone from that file and the search palette is mounted; only `bare`, its comment and its
  branch are this card's. U-040d, which takes the Spell Book dialog out of the same file,
  waits for this card.
- The reference rows get a typed `group` and `label` from the server so the web never tests a
  text prefix; the prefix rule is the one `ref_target` already applies. The label keeps the
  leading word wherever the group's heading does not say it (a greeting under "Scripts", a
  teleport or an action under "Rooms"), so no row loses what it is.
- One caption per map option (MME's external-window wording, which is the full sentence);
  U-052a may reword them.
- The 21-room "Go back" list stays: moves inside the page replace the browser's history entry
  (U-011a), so the browser's Back cannot stand in for it.
- The legend and the options move into popovers so the map gets the width; presets stay
  inline because they are the page's quickest navigation.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass;
  `cargo test -p touchstone --test all rooms` passes with `room_refs_carry_a_group_and_a_label`;
  `git diff --name-only "$BASE" -- crates/ fixtures/ bin/touchstone/src/map.rs` and
  `git status --porcelain -- crates/ fixtures/ bin/touchstone/src/map.rs` print nothing.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/map.test.ts src/lib/rooms.test.ts src/lib/nav.test.ts src/lib/shell.test.ts src/lib/tokens.test.ts src/lib/controls.test.ts)` passes.
- `grep -rnE "popout|Popout|showBlocks|map-redraw|map-blocks|onPopout|window\.open" web/src web/scripts` prints nothing.
- `grep -nE "dupes|overwrite[^_]" web/src/lib/map.ts` prints nothing (`overwrite_passes` of
  the response and the grid's "Overwritten" marker stay: they are the server's data).
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/RoomsTab.svelte web/src/lib/components/rooms/*.svelte web/src/lib/components/map/MapView.svelte web/src/lib/components/map/MapLegend.svelte`
  prints nothing.
- `grep -cE "const bare|#if bare" web/src/routes/+layout.svelte` prints `0`.
- `grep -n "group:" bin/touchstone/src/rooms.rs` prints at least one line,
  `grep -n "/api/rooms/{map}/{room}" docs/design.md` prints a line, and
  `grep -c "U-042" docs/differences.md` prints at least `1`.
- `grep -c "startsWith('Teleport')" web/src/lib/components/RoomsTab.svelte web/src/lib/components/rooms/RoomPanel.svelte`
  prints `0` for each file (no text prefix is tested in the browser).
- `grep -c "Not written yet (U-042)" docs/design.md` prints `0`, and
  `git diff --name-only "$BASE" -- web/scripts` prints nothing.

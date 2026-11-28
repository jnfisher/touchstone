---
id: U-042
title: Rooms and map
model: sonnet
phase: 7
depends: [U-011b]
touches:
  - bin/touchstone/src/rooms.rs
  - bin/touchstone/tests/all/rooms.rs
  - web/src/lib/rooms.ts
  - web/src/lib/rooms.test.ts
  - web/src/lib/map.ts
  - web/src/lib/map.test.ts
  - web/src/lib/nav.ts
  - web/src/lib/shell.test.ts                 # or whichever test file covers activeItem
  - web/src/lib/components/RoomsTab.svelte
  - web/src/lib/components/rooms/RoomPanel.svelte
  - web/src/lib/components/rooms/RoomFinder.svelte
  - web/src/lib/components/map/MapView.svelte
  - web/src/lib/components/map/MapGrid.svelte
  - web/src/lib/components/map/MapLegend.svelte
  - web/src/routes/map/+page.svelte
  - web/src/routes/+layout.svelte             # only the bare branch of /map
  - web/scripts/
  - docs/design.md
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
  `bin/touchstone/tests/all/rooms.rs`: `fixture`, `world`, `router`, `call`, `query_of`,
  `room_references_and_tooltips_match_the_oracle`, `a_room_row_links_and_exits_are_listed`.
- `web/src/lib/nav.ts` (U-010b): `activeItem`, and the test file that covers it
  (`grep -rln "activeItem" web/src --include=*.test.ts`).
- `web/src/lib/components/detail/index.ts` (U-030a): `DetailSection`, `StatTiles`,
  `RecordLink`; `web/src/lib/recordurl.ts`: `roomPath`; `web/src/lib/clipboard.ts`:
  `writeClipboard`; `web/src/lib/character.svelte.ts`: `getCharacterStore` (`evaluated`).
- `web/src/lib/components/ui/`: `button`, `input`, `switch`, `chip`, `popover`, `select`
  (`SimpleSelect`), `radio-group`; `web/src/lib/controls.test.ts`.

## Do
Constraints that bite here: the server change is additive (two new fields on a room's reference
rows, pinned by a test to the text they mirror); `/api/map` is not edited and still accepts
every option name it accepts today; `crates/` is not edited. Room and map texts are shown as
the server sends them. Svelte 5 runes, TypeScript strict, shared controls only in the files
this card writes or rewrites (`RoomsTab`, `RoomPanel`, `RoomFinder`, `MapView`, `MapLegend`),
colours from theme tokens (the map keeps its `--map-*` tokens). Hard rules 1 to 3 of CLAUDE.md:
no MME data in the repository, tests use the existing fixtures or invented rows.

1. **Server: typed reference rows.** In `rooms.rs`, `RefJson` gains `group: &'static str` and
   `label: String`.
   - `group` is decided from the start of the row's text, beside `ref_target` and with the
     same prefixes: `Monster`, `Summon`: `monsters`; `NPC`: `npcs`; `Item`: `items`; `Spell`,
     `Casts`: `spells`; `Shop`: `shops`; `Lair`: `lairs`; `Room`, `Group`, `Teleport`,
     `Action`: `rooms`; `Command`: `commands`; `Textblock`, `Execute`, `Greet`: `scripts`;
     anything else `other`.
   - `label` is the text after the first `": "` when the group is not `other` and the text
     has one; otherwise the whole text.
   `text`, `tag` and `target` are unchanged.
2. **Server test.** In `tests/all/rooms.rs` add `room_refs_carry_a_group_and_a_label`: for
   every case `room_references_and_tooltips_match_the_oracle` requests (same world, same
   query), each ref's `group` equals the group of the test's own prefix table for the first
   word of `text`, and either `label == text` or `text` ends with `": " + label` and the part
   before it has no `": "`. Assert that at least one ref of each of two different groups was
   seen. The line above the test says the expected groups come from the reference texts of
   `fixtures/rules/rooms.json`.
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
   - toolbar: `SimpleSelect` for the size (`map-size`, `aria-label="Map size"`); `Button
     variant="outline" size="sm"` "What leads here?" (`map-leads`); a `Popover` whose trigger
     is the "Legend" button (`map-legend-button`) and whose content is `<MapLegend>`; a
     `Popover` whose trigger is `Button variant="outline" size="sm"
     data-testid="map-options-button"` "Options" and whose content
     (`data-testid="map-options"`) is one `Switch` per `OPTION_BOXES` row with its `label`,
     then a `RadioGroup` "Also mark" over `ALSO_MARK`; then, in the `tab` variant and with a
     room shown, `Button variant="link" data-testid="map-large"` "Large map" with
     `href={mapPageUrl(here, size, options)}`, and in the `window` variant `Button
     variant="link" data-testid="map-to-room"` "Room details" with `href={roomPath(here.map,
     here.room)}`; the "Drawing..." note.
   - the walk pad, the up/down question (`map-updown`), the preset pages, the edit toggle, the
     reset question and the preset buttons become `Button variant="outline" size="sm"`
     (`aria-pressed` where they have it), same ids and handlers.
   - `MapGrid` gets `maxHeight` `'calc(100dvh - 14rem)'` in the `window` variant and
     `'60dvh'` in the `tab` variant.
   Everything else (the draw effect without `redraw`, walking, hover tips, shift-right-click
   re-centre, leads, presets) stays. `MapLegend.svelte`: its Close becomes `Button
   variant="ghost" size="sm"`; nothing else changes.
7. **`/map`.** `routes/map/+page.svelte`: root `data-testid="map-page"`, the missing-room
   note `data-testid="map-page-missing"` reading "Open the large map from a room, or add
   ?map=1&room=224 to the address."; it uses `parseMapPage`. In `+layout.svelte` delete `bare`
   and its branch, so `/map` renders inside the shell like every page. In `nav.ts`,
   `activeItem('/map')` answers the `rooms` item.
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
     `r.label ?? r.text`, as `RecordLink target={r.target} onLink={onFollow}` when it has a
     target, as `Button variant="link"` calling `onOpen` for a `Teleport` row whose `tag`
     `parseRoomKey` reads, else as plain text. With no refs: "Nothing is listed for this
     room."
10. **`RoomsTab.svelte`.** Script: `options` keeps only `hideNpc`, `hideLairs`, `hideCmds`
    as state; every room request sends `{ ...options, allExits: false, illu:
    illuminationOf(getCharacterStore().evaluated?.stats) }`, and the effect that asks again on
    an option change also follows that illumination. `popoutUrl` and the `onPopout` handler
    go. Markup: the left column is `<RoomFinder>`, the error and notice lines, the results
    grid (`results`) and `<RoomPanel>` or the `room-empty` text; the right column is the
    `map-panel` with `<MapView variant="tab" ...>` alone. The outer grid class and
    `data-testid="rooms-tab"` stay. No raw control is left in the file.
11. **Scripts.** `grep -rnE "popout|map-redraw|map-blocks|map-popout|data-testid=.?tooltip" web/scripts`
    and fix any use.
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
    - The `activeItem` test file: add `activeItem('/map')?.id` equals the id of
      `activeItem('/rooms')`.
13. **Docs.** `docs/design.md`: under "Server and API" add a bullet for `GET
    /api/rooms/{map}/{room}` (the file has none today) that names `refs[].group` and
    `refs[].label` and says they are read from the start of the row's text; under
    "Web UI" a paragraph on the page (finder, structured room panel, map; `/map` is the large
    map as a page; the four removed map controls and the pop-out; the room request's
    illumination is the active character's).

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
  rules.
- `/api/map` keeps accepting `dupes` and `overwrite`: the endpoint test replays oracle cases
  that set them, and removing a parameter is not additive. The web just never sends them.
- The room's summary text is no longer printed (John: structured panels only); "Copy details"
  yields it, and the map's hover tip still shows it. Its two text-only controls go with it:
  "All exits in summary" is sent off, and the illumination is taken from the active
  character's sheet, which is what MME itself reads there.
- The reference rows get a typed `group` and `label` from the server so the web never tests a
  text prefix; the prefix rule is the one `ref_target` already applies.
- One caption per map option (MME's external-window wording, which is the full sentence);
  U-052a may reword them.
- The 21-room "Go back" list stays: moves inside the page replace the browser's history entry
  (U-011a), so the browser's Back cannot stand in for it.
- The legend and the options move into popovers so the map gets the width; presets stay
  inline because they are the page's quickest navigation.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass;
  `cargo test -p touchstone --test all rooms` passes with `room_refs_carry_a_group_and_a_label`;
  `git diff --name-only main -- crates/ bin/touchstone/src/map.rs` prints nothing.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/map.test.ts src/lib/rooms.test.ts src/lib/controls.test.ts)` passes.
- `grep -rnE "popout|Popout|showBlocks|map-redraw|map-blocks|onPopout|window\.open" web/src web/scripts` prints nothing.
- `grep -nE "dupes|overwrite[^_]" web/src/lib/map.ts` prints nothing (`overwrite_passes` of
  the response and the grid's "Overwritten" marker stay: they are the server's data).
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/RoomsTab.svelte web/src/lib/components/rooms/*.svelte web/src/lib/components/map/MapView.svelte web/src/lib/components/map/MapLegend.svelte`
  prints nothing.
- `grep -cE "const bare|#if bare" web/src/routes/+layout.svelte` prints `0`.
- `grep -n "group:" bin/touchstone/src/rooms.rs` prints at least one line, and
  `grep -n "/api/rooms/{map}/{room}" docs/design.md` prints a line.

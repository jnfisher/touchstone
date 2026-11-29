---
id: U-055a
title: Loose ends: lists, detail, compare, rooms
model: opus
phase: 7
depends: [U-054]
touches:
  - web/src/
  - web/scripts/                       # the browser check's pages and flows, if an id changes
  - docs/design.md
---

## Goal
The defects the reviewers logged against the lists, the detail view, Compare and Rooms are
fixed, each with a test where the web tests can reach it.

## Read
- `tasks/STATUS.md` "Follow-ups noted": every bullet that starts "Phase 7 build notes". This
  card owns the items named under Do; U-055b owns the character sheet and the tools; U-056 owns
  the server and the docs.
- `docs/ui-overhaul.md` ("Direction", "What does not change").
- `web/src/lib/states.ts`, `web/src/lib/components/state/`, `web/src/lib/grid/DataGrid.svelte`,
  `web/src/lib/components/ExplorerView.svelte`, `web/src/lib/urlstate.svelte.ts`,
  `web/src/lib/components/detail/DetailView.svelte`, `web/src/lib/components/compare/`,
  `web/src/lib/components/rooms/`, `web/src/lib/components/map/`.

## Do
Verify each item against the code first. One that is already right is reported as such and not
touched.
1. **A list with no rows.** `DataGrid` takes an empty-state snippet (or props) in place of AG
   Grid's own overlay. `ExplorerView`, the Chests list and the Characters list pass `EmptyState`
   with `listEmpty(noun, filtered)`; when filters or the search are the cause it has a "Clear
   filters" button that clears them. `ExplorerView`'s first load gets a retry on its error state.
2. **Small empty lines.** The "nothing here" paragraphs the U-050 review lists (rooms panel,
   realm sheet, vitals, sheet spells, build section, chests, gear plan, the pickers) become
   `EmptyState size="sm" pose="none"` where they are a state of a section, and stay text where
   they are one cell or option among others. Decide per site, by that rule.
3. **Address window.** For up to 320 ms after a list writes its own address, a Back or a pushed
   link on the same page is not copied into the page's state (`urlstate.svelte.ts`). Close the
   window: tell the page's own write from a navigation by something other than a timer.
4. **`DataGrid` selection.** It applies `selectedId` only when it changes and only to a row it
   already holds, and passes its own reselection after new rows on as a user selection. Fix
   both, then remove the workaround in `CharacterTab`.
5. **Detail.** `DetailView` shows a host's `before` and `children` snippets even when the pane
   fails or is on its way (the Weapon Simulator's own numbers must not vanish). The item popover
   shows no "vs" heading when it has no rows under it. `ItemArt` forgets a failed image when the
   art index changes, not only on reload. The unreachable `shopDetail` context menu list goes.
6. **Compare.** Weapons' `ac` and `dmg_1st` rows get a best mark (parse the number the cell
   shows; keep the text as it is). A failed refresh says so (`ErrorState` inline or a toast) and
   keeps the old table. `/compare` opened directly loads the last character itself. On a phone
   the first column of the side-by-side table stays in view while the rest scrolls.
7. **Pins.** "Pin for compare" on a monster's line says when it unpinned; "Pin what is worn"
   says when a kind is full and what was left out.
8. **Rooms.** A room's reference row that targets a list of rooms either opens that list or is
   not a link. The map's hover tip uses the same illumination as the room panel.
9. **Search.** Ctrl K does not open the palette over another open dialog.
10. **Dead code.** Remove what has only test callers, with those tests: `listEmpty` if still
    unused after step 1 (it should not be), `MonsterFilterStore.set`, `setExtras`, `reset`,
    `isFiltering`, `realm.wornLines`, the `spellbook` branch of `classActionList`. Check each
    with grep before deleting.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` and `tools/guard.sh` pass.
- `tools/ui-check.sh <scratch dir>` exits 0 with the known list still empty.
- The PR body lists each numbered item as fixed, already right, or left with the reason.

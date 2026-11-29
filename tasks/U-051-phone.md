---
id: U-051
title: Phone pass
model: sonnet
phase: 7
depends: [U-050, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044]
touches:
  - web/src/lib/layout.ts
  - web/src/lib/layout.test.ts
  - web/src/lib/phone.test.ts
  - web/src/app.html
  - web/src/routes/+layout.svelte
  - web/src/lib/components/SplitPane.svelte
  - web/src/lib/grid/DataGrid.svelte
  - web/src/lib/components/shell/
  - web/src/lib/components/search/
  - web/src/lib/components/filter/
  - web/src/lib/components/detail/
  - web/src/lib/components/character/
  - web/src/lib/components/calc/
  - web/src/lib/components/chests/
  - web/src/lib/components/map/
  - web/src/lib/components/settings/
  - web/src/lib/components/           # top-level files: only the class changes the rules below name
  - web/src/routes/                   # only the class changes the rules below name
  - web/src/lib/components/ui/dialog/dialog-content.svelte
  - web/src/lib/components/ui/sheet/sheet-content.svelte
  - web/src/lib/components/ui/popover/popover-content.svelte
  - web/scripts/header-shots.cjs
  - docs/design.md
---

## Goal
The whole app works on a 390 px wide phone: the page never scrolls sideways, a list fills the
screen and its detail opens as a bottom sheet, the name column stays in view while a list
scrolls sideways, forms and tool pages are one column, and overlays fit the screen and its safe
area. A source lint keeps the rules. Closes what is left of F1 after U-010b gave the phone its
navigation; U-053 then checks the result in a browser.

## Read
- `docs/ui-overhaul.md`: "Navigation" (rail from 1024 px, bottom bar below), "Lists and
  filters", "Detail views", "Direction" (Density, Controls).
- `web/src/lib/components/SplitPane.svelte` whole, and its users:
  `grep -rn "<SplitPane" web/src --include=*.svelte` (when this card was written:
  `ExplorerView.svelte`, `chests/ChestsTab.svelte`, `calc/WeaponSimCalc.svelte`,
  `character/RealmView.svelte`; U-040b replaced the last with `character/CharacterTab.svelte`).
- `web/src/lib/grid/DataGrid.svelte`: the props, `onMount` (`createGrid`,
  `onFirstDataRendered`), the `onRowClick` prop.
- `web/src/lib/components/ui/sheet/` (U-001c: `Root`, `Content` with `side="bottom"`, `Title`),
  `ui/dialog/dialog-content.svelte`, `ui/popover/popover-content.svelte`.
- `web/src/routes/+layout.svelte` and `web/src/lib/components/shell/` (U-010b: `TopBar`,
  `BottomBar`, `StatusControl`), `web/src/lib/components/search/` (U-022), `web/src/app.html`.
- The pages as the earlier cards left them. Run the survey of step 1 and read each file it
  names; do not read the rest. (`depends` names U-050, which runs first in this wave, and the
  last card of every chain that writes UI: U-040d and U-040b, U-041b and U-042 for the brief's
  U-040, U-041 and U-042, and with them the lists, detail views, search, Compare and Settings
  this card also lays out.)
- `web/src/lib/controls.test.ts` as the model for a source lint with
  `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`.
- `web/scripts/header-shots.cjs` (U-010b: it already has a 390 px run).

## Do
Constraints that bite here: web only; no value, text, request or test id changes; this card
changes layout classes, `SplitPane`, one grid behaviour and three overlay class strings.
Svelte 5 runes, TypeScript strict, shared controls, colours from theme tokens. The four sweeps of
this wave edit many of the same components and run in a fixed order, U-050, then this card, then
U-052a and U-052b: the state components of U-050 (`components/state/`) are there and fall under
the rules below; keep each edit to the classes a rule names, and do not reformat. There is no browser in PR CI: the checks are Vitest
and grep, and nothing here asks anyone to look at a screen.

The widths: **phone** is below 768 px (`md`), **rail** is from 1024 px (`lg`), a list and its
panel sit side by side from 1100 px (the existing `stackBelow`).

1. **Survey** (keep the output for the PR body):
   `grep -rnE "h-screen|100vh" web/src --include=*.svelte`,
   `grep -rnE "(^|[\" '{])(min-w|w)-(\[[0-9.]+(px|rem)\]|[0-9]+)" web/src --include=*.svelte`,
   `grep -rnE "(^|[\" '{])grid-cols-\[[^]]*\]" web/src --include=*.svelte`,
   `grep -rnE "(^|[\" '{])grid-cols-[2-9]" web/src --include=*.svelte`,
   `grep -rn "<table" web/src --include=*.svelte`,
   `grep -rn "<SplitPane" web/src --include=*.svelte`.
2. **`web/src/lib/layout.ts`** (pure):
   ```ts
   export const PHONE_BELOW = 768;
   export const RAIL_FROM = 1024;
   export const SIDE_BY_SIDE_FROM = 1100;
   export type SplitMode = 'side' | 'stacked' | 'sheet';
   export function splitMode(width: number, stackBelow = SIDE_BY_SIDE_FROM, sheetBelow = PHONE_BELOW): SplitMode;
   export function isPhone(width: number): boolean;
   ```
   `splitMode`: `'sheet'` below `sheetBelow`, `'stacked'` below `stackBelow`, else `'side'`.
3. **`SplitPane.svelte`: the sheet mode.** New props `detailOpen = $bindable(false)` and
   `detailTitle = 'Details'`. `mode = $derived(splitMode(winW, stackBelow))`; the root gains
   `data-mode={mode}` and keeps `data-stacked` (true only for `'stacked'`). In `'sheet'` mode
   the list takes the whole box (`collapsed` is ignored), there is no separator, and the detail
   is rendered in `Sheet.Root bind:open={detailOpen}` with `Sheet.Content side="bottom"
   class="h-[85dvh] gap-0 px-0 pt-0" data-testid="detail-sheet"` (not `p-0`: the class merge
   would drop the bottom padding rule F gives the sheet): a `Sheet.Title class="sr-only"` with
   `detailTitle`, then `<div class="min-h-0 flex-1 overflow-auto"
   data-testid="split-detail">{@render right()}</div>`. The other two modes render exactly as
   today.
4. **Every `<SplitPane` user** (step 1's last grep): hold `let detailOpen = $state(false)`,
   pass `bind:detailOpen` and a `detailTitle` (the record's name when the host has it, else
   the list's title), and set `detailOpen = true` from the list grid's `onRowClick` (a tap;
   a selection restored from the address must not open the sheet). A host whose toolbar has a
   "Hide details" button (`data-testid="toggle-detail"`) gives that button `hidden
   md:inline-flex`: the sheet replaces it on a phone.
5. **`DataGrid.svelte`: keep the name in view.** Add `<svelte:window bind:innerWidth={winW} />`
   and an `$effect` that, once the grid exists, calls
   `api.applyColumnState({ state: [{ colId: 'name', pinned: isPhone(winW) ? 'left' : null }] })`;
   call the same after `onFirstDataRendered` and after the column definitions are set again. A
   grid with no `name` column is unaffected. Nothing else in the file changes.
6. **The rules**, applied to every file step 1 names (outside `components/ui/` except the
   three files of rule F):
   - **A. No sideways page scroll.** A table, a chip row, a tab row, the map and any other
     content that can be wider than the screen sits in its own `overflow-x-auto` (or
     `overflow-auto`) container with `min-w-0` on its flex or grid parent. Every `<table>` that
     is not already inside such a container gets one.
   - **B. One column on a phone.** A multi-column layout written without a breakpoint
     (`grid-cols-2`, `grid-cols-3`, a `grid-cols-[...]` with a fixed track of 320 px or 20 rem
     and more) becomes `grid-cols-1` with the old class behind `sm:`, `md:` or `lg:`, whichever
     is the first width at which the columns fit. Stat tiles and the equipment slot grid are the
     exception: two columns on a phone (`grid-cols-2`). A label-and-value grid
     (`grid-cols-[max-content_minmax(0,1fr)]`, `grid-cols-[auto_1fr]`) stays.
   - **C. No fixed width wider than the phone.** An unprefixed `min-w-[Npx]` above 320, a
     `w-[Npx]` above 358, or `w-96` and wider without a `max-w-` beside it, gets a
     `max-w-full` or moves behind a breakpoint. Filter and search boxes that are `w-56` or
     `w-64` become `w-full sm:w-56` (or `sm:w-64`).
   - **D. Dynamic viewport height.** `h-screen` becomes `h-dvh` and `100vh` becomes `100dvh`
     everywhere. U-010b already did the layout and U-042 the map (`100dvh`, `60dvh`); this rule
     catches what is left.
   - **E. Touch targets in the frame.** The bottom bar's buttons are at least `h-14`, the
     links in its sheets and in the search results at least `min-h-11`. Buttons inside pages
     keep the shared sizes.
   - **F. Overlays fit.** `ui/dialog/dialog-content.svelte`: `max-h-[calc(100vh-2rem)]`
     becomes `max-h-[calc(100dvh-2rem)]`. `ui/sheet/sheet-content.svelte`: the bottom side's
     `max-h-[85vh]` becomes `max-h-[85dvh]` and gains
     `pb-[max(1rem,env(safe-area-inset-bottom))]` (the larger of the sheet's own padding and
     the safe area; a bare `pb-[env(...)]` would replace the `p-4` bottom padding with 0 on
     every screen without a home bar, the navigation sheets of U-010b included).
     `ui/popover/popover-content.svelte`: add `max-w-[calc(100vw-1rem)]`. Nothing else in
     `ui/` changes.
   - **G. Safe area.** `app.html`: the viewport meta becomes `width=device-width,
     initial-scale=1, viewport-fit=cover`. In `+layout.svelte` the `bottom-bar` nav gains
     `pb-[env(safe-area-inset-bottom)]`, and the `top-bar` header
     `pt-[env(safe-area-inset-top)]` with its `h-12` turned into `min-h-12`.
   - **H. The top bar at 390 px** holds, in one row with no wrap: the mark, the search button
     as an icon, the character picker (its label truncating), the status control as its dot.
     If an earlier card added anything else to `TopBar.svelte`, it is `hidden sm:flex` (or
     `sm:inline-flex`).
   - **I. The filter bar** (`components/filter/`, U-013): the title and count stay on the
     first line; the chips and pills are one row that scrolls sideways (`flex-nowrap
     overflow-x-auto`) below `sm` and wraps from `sm`.
   - **J. Tool pages** (`components/calc/ToolFrame.svelte`, U-041a): inputs above results
     below `lg` (it already is; keep it), and each results table under rule A.
   - **K. Rooms and map** (U-042): the map sits under the room's text below `lg`, at most
     `60dvh` high, and scrolls in its own box; its controls wrap.
   - **L. Detail views** (`components/detail/`): in a sheet or on a phone-width page the stat
     tiles are two columns, sections are full width, and every table is under rule A.
7. **`web/src/lib/phone.test.ts`** (new source lint over
   `import.meta.glob('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true })`
   plus `/src/app.html` through `?raw`; `<!-- -->` comments removed). A class token counts as
   unprefixed when the character before it is a quote, a space, a brace or the start of a line
   (so `lg:min-w-[400px]` is not). Cases:
   - `no fixed width wider than a phone`: no unprefixed `min-w-[Npx]` with N above 320, no
     unprefixed `w-[Npx]` with N above 358, no unprefixed `min-w-N` with N above 80, in any
     file outside `/src/lib/components/ui/`.
   - `fixed grid tracks sit behind a breakpoint`: no unprefixed `grid-cols-[...]` whose
     bracket holds a length of 320 px or more, or 20 rem or more.
   - `full height follows the dynamic viewport`: no file contains `h-screen` or `100vh`.
   - `the split has a sheet for phones`: `/src/lib/components/SplitPane.svelte` contains
     `data-mode`, `detail-sheet` and `ui/sheet`.
   - `every split can open its sheet`: every file that contains `<SplitPane` also contains
     `bind:detailOpen`.
   - `the page covers the safe area`: `app.html` contains `viewport-fit=cover`, and
     `/src/routes/+layout.svelte` contains `safe-area-inset-bottom`.
   - `the grid pins the name on a phone`: `/src/lib/grid/DataGrid.svelte` contains
     `pinned` and `isPhone`.
8. **`web/src/lib/layout.test.ts`** (new): 'three ways to lay out a list and its detail'
   (`splitMode(390)` is `sheet`, `splitMode(767)` is `sheet`, `splitMode(768)` and
   `splitMode(1099)` are `stacked`, `splitMode(1100)` and `splitMode(1920)` are `side`; with
   `stackBelow` 900, `splitMode(950, 900)` is `side`); 'a phone is under 768 px' (`isPhone`
   at 767 and 768); 'the rail starts where the bottom bar ends' (`RAIL_FROM` is 1024, the
   width of Tailwind's `lg`).
9. **Script.** `web/scripts/header-shots.cjs`: in its 390 px run also open `/weapons`, wait for
   `[data-testid=split][data-mode=sheet]`, click the first row, wait for `detail-sheet`, and
   assert `documentElement.scrollWidth <= 390` again. (A local helper; U-053 owns the browser
   check.)
10. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Screen widths.**` paragraph
    U-010b left ("Not written yet (U-051).") with the three widths (phone below 768 px: list with
    the detail in a bottom sheet and the name column pinned; 768 to 1099 px: detail under the
    list; from 1100 px: side by side; rail from 1024 px), that they live in
    `web/src/lib/layout.ts`, and that `web/src/lib/phone.test.ts` keeps the phone rules.

Test ids. New: `detail-sheet`. Kept: `split`, `split-list`, `split-detail`, `toggle-detail`
(hidden on a phone, still in the page), `detail`, and every id of the files touched: this card
changes classes, not structure, outside `SplitPane`. Of the other `web/scripts/*.cjs` that
still exist, only `layout-shots.cjs` has a 390 px run: it clicks a row and waits for `detail`,
which now appears in the sheet, so it needs no change; the rest run at desktop widths.

Decisions
- A phone shows the detail as a bottom sheet over the list (U-001c built the sheet for this),
  not as a second page: the list keeps its scroll position and filters, and "Open page" in the
  detail's action row still leads to the record's own page.
- The sheet opens on a tap (`onRowClick`), never on a selection that came from the address, so
  opening a shared link to a list does not cover it.
- From 768 to 1099 px the detail stays stacked under the list, as today.
- The name column is pinned only on a phone; from 768 px the grid is as U-012 left it.
- List density stays the user's choice (Settings); this card does not change the default for
  touch screens.
- Hover cards and right-click menus get no touch gesture here: every action they offer is a
  button in the detail's action row since U-030.
- The lint checks the patterns that break a phone layout and can be seen in source (fixed
  widths, fixed grid tracks, `100vh`, a split without a sheet); what can only be seen rendered
  is U-053's.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/phone.test.ts src/lib/layout.test.ts src/lib/controls.test.ts src/lib/shell.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty.
- `grep -rnE "h-screen|100vh" web/src --include=*.svelte` prints nothing.
- `for f in $(grep -rl "<SplitPane" web/src --include=*.svelte); do grep -q "bind:detailOpen" "$f" || echo "no sheet: $f"; done` prints nothing.
- `grep -c "viewport-fit=cover" web/src/app.html` prints `1`; `grep -c "safe-area-inset" web/src/routes/+layout.svelte` prints at least `2`.
- `grep -c "100dvh" web/src/lib/components/ui/dialog/dialog-content.svelte` prints `1`; `grep -c "max-w-\[calc(100vw-1rem)\]" web/src/lib/components/ui/popover/popover-content.svelte` prints `1`.
- `diff <(git grep -ohE 'data-testid="[^"{]+"' "$BASE" -- web/src | sort -u) <(grep -rohE 'data-testid="[^"{]+"' web/src | sort -u)`
  prints only the added line `data-testid="detail-sheet"` (no other test id was added, removed
  or renamed; `$BASE`, not `main`, so that the cards built before this one do not show up).
- `grep -c "safe-area-inset-bottom" web/src/lib/components/ui/sheet/sheet-content.svelte` prints `1`, and
  `grep -c "85vh" web/src/lib/components/ui/sheet/sheet-content.svelte` prints `0`.
- `node --check web/scripts/header-shots.cjs` succeeds.
- `grep -c "Not written yet (U-051)" docs/design.md` prints `0` and `grep -c "phone.test.ts" docs/design.md` prints at least `1`.

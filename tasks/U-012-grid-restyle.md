---
id: U-012
title: Grid restyle
model: sonnet
phase: 7
depends: [U-001a]
touches:
  - web/src/lib/grid/DataGrid.svelte
  - web/src/lib/grid/theme.ts            # new
  - web/src/lib/grid/theme.test.ts       # new
  - web/src/lib/grid/helpers.ts
  - web/src/lib/grid/helpers.test.ts
  - web/src/lib/grid/columns.ts
  - web/src/lib/grid/columns.test.ts     # new
  - web/src/lib/evaluate.ts
  - web/src/lib/evaluate.test.ts
  - web/src/lib/view.ts
  - web/src/lib/view.svelte.ts
  - web/src/lib/view.test.ts
  - web/scripts/grid-check.cjs
---

## Goal
Every list shows about twice as many columns and rows: 28 px rows by default (36 px in the
`comfortable` density), tight column widths, numbers in the mono face and right-aligned under
right-aligned headers, and a filter button that appears on a header only when it is hovered,
focused or filtering. All of it lives in the shared grid wrapper, so every list that uses
`DataGrid` changes at once. Closes F6.

## Read
- `docs/ui-overhaul.md`: "Direction" (the token table, **Type**, **Density**), "Lists and filters"
  (last two bullets), F6.
- `tasks/U-001a-theme-tokens.md` "Do" items 2, 3 and 6: the tokens, `--font-mono`, and the `num`
  utility this card relies on.
- `web/src/lib/grid/DataGrid.svelte` whole (`theme`, `sizeColumns`, `onKeydown`, the `<style>`
  block), `web/src/lib/grid/helpers.ts` (`fitWidth`, `CELL_PAD`, `HEADER_PAD`, `MIN_WIDTH`) and
  `helpers.test.ts`, `web/src/lib/grid/columns.ts` (`toColDefs` over `ColumnSpec`).
- `web/src/lib/evaluate.ts`: `toColDefs`, `colorClass`; `web/src/lib/evaluate.test.ts`, the
  `column mapping` block.
- `web/src/lib/view.ts`, `view.svelte.ts`, `view.test.ts` whole.
- The names of the theme parameters (AG Grid Community 36; `themeQuartz.withParams`):
  `web/node_modules/ag-stack/dist/types/src/theming/shared/shared-css.d.ts` (colours, fonts,
  `headerHeight`, `iconSize`) and
  `web/node_modules/ag-grid-community/dist/types/src/theming/core/core-css.d.ts` (`rowHeight`,
  `cellHorizontalPadding`, `oddRowBackgroundColor`, `selectedRowBackgroundColor`,
  `wrapperBorderRadius`). Grep them for a name; do not read them whole.
- `web/scripts/grid-check.cjs` (a local browser check, not run in CI).

## Do
Constraints that bite here: AG Grid Community only, through this wrapper; Svelte 5 runes;
TypeScript strict; every colour is a theme token (`var(--name)`), no hex, `rgb(` or `oklch(` in
`web/src/lib/grid/`. No server change. Do not edit `web/src/routes/` or anything under
`web/src/lib/components/` (the shell is U-010's this wave, `ExplorerView.svelte` is U-011's).
U-011b, which depends on this card, later adds one prop (`onSort`) to `DataGrid.svelte` and
widens `toColDefs`'s `sort` argument in `evaluate.ts`: leave room for them (do not reorder or
reformat lines this card does not change, and keep `sort` the second parameter).
No data-testid is added or removed. The web scripts keep working: they select `.ag-row`,
`.ag-cell`, `.ag-header-cell`, `.ag-header-cell-text` and `.ag-row-selected`, which stay.

1. **Density in the view options.** `view.ts`: `export type Density = 'compact' | 'comfortable';`
   add `density: Density` to `ViewOptions`, `DEFAULT_VIEW = { name_in_title: false, density:
   'compact' }`; `readView` returns `density: 'comfortable'` only when the stored value is exactly
   that string, `'compact'` otherwise. `view.svelte.ts`: add
   `export function getViewStore(): ViewStore`, one shared store made with `localStorage` when it
   is defined (the pattern of `getGlobalFilterStore` in `globalfilter.svelte.ts`). If
   `getViewStore` already exists when you start, keep it. The shell keeps its own
   `createViewStore(...)` call for now; U-043 moves it to the getter and adds the density switch.
2. **`grid/theme.ts`** (pure: nothing from AG Grid is imported at run time; `import type` is
   fine):
   - `export const ROW_HEIGHT: Record<Density, number> = { compact: 28, comfortable: 36 };`
   - `export const HEADER_HEIGHT: Record<Density, number> = { compact: 30, comfortable: 38 };`
   - `export const PADS: Record<Density, { cell: number; header: number }> = { compact: { cell:
     20, header: 36 }, comfortable: { cell: 28, header: 44 } };` (`cell` is twice the horizontal
     cell padding plus 4; `header` adds the sort arrow).
   - `export function gridThemeParams(density: Density)` returning the object for
     `themeQuartz.withParams`: `backgroundColor: 'var(--card)'`, `foregroundColor:
     'var(--foreground)'`, `headerBackgroundColor: 'var(--card)'`, `headerTextColor:
     'var(--muted-foreground)'`, `borderColor: 'var(--border)'`, `oddRowBackgroundColor:
     'var(--card)'` (no zebra; a hairline row border separates rows), `rowHoverColor:
     'var(--muted)'`, `selectedRowBackgroundColor: 'var(--accent)'`, `accentColor:
     'var(--primary)'`, `inputBorder: { color: 'var(--input)' }`, `browserColorScheme: 'inherit'`,
     `fontFamily: 'inherit'`, `fontSize: 13`, `headerFontSize: 12`, `headerFontWeight: 500`,
     `rowHeight: ROW_HEIGHT[density]`, `headerHeight: HEADER_HEIGHT[density]`,
     `cellHorizontalPadding: density === 'compact' ? 8 : 12`, `iconSize: 12`,
     `wrapperBorderRadius: 6`. Return the object literal `as const`, so `'inherit'` keeps its
     literal type and `withParams` accepts the result. If `npm run check` rejects a parameter
     name, drop that one parameter and say so in the PR body; do not replace it with CSS.
3. **`DataGrid.svelte`.**
   - Build the theme with `themeQuartz.withParams(gridThemeParams(density))`, where `density` is
     `$derived(getViewStore().options.density)`; the grid is created with it. An `$effect` on
     `density` acts only when the value differs from the one the grid last got (keep that in a
     plain variable, so the effect's first run does nothing): it calls
     `api?.setGridOption('theme', ...)` and then, when the columns have been sized once,
     `sizeColumns()`.
   - `sizeColumns` passes `PADS[density]` to `fitWidth` (step 4), and measures each column in
     the face its cells use. Numeric cells are in the mono face after this card, so one canvas
     font for every column would make text columns too wide or cut numbers off. Build two
     measures over the one canvas: `text`, with the font the function reads today but taken
     from `host.querySelector('.ag-cell:not(.ag-right-aligned-cell)') ?? host`, and `mono`,
     whose font is `` `${cs.fontWeight} ${cs.fontSize} ${family}` `` with `family` the value of
     `getComputedStyle(host).getPropertyValue('--font-mono')` (the `text` font when that is
     empty). A column is measured with `mono` when `isRightAligned(col.getColDef().type)`
     (step 4), with `text` otherwise. At its end `sizeColumns` stores the ids it sized, joined
     with `|`, in a plain variable `sizedIds`.
   - Columns that arrive later are sized too: in the `$effect` that applies `columnDefs`, after
     `setGridOption('columnDefs', ...)`, call `sizeColumns()` when `sizedIds` is set and differs
     from the joined ids of `api.getAllDisplayedColumns()`. (U-020b and U-020c add columns to a
     list that is already on screen; without this they get AG Grid's 200 px default.) Saved
     widths still win, as today.
   - `defaultColDef.minWidth` becomes `40`, the floor of step 4.
   - The `columnDefs` prop type becomes `(ColDef<T> | ColGroupDef<T>)[]` (U-020c adds a column
     group); nothing else about the props changes, `multiSelect` and its two props stay.
   - Grid options: add `tooltipShowDelay: 400` (U-052a gives headers tooltips).
   - `<style>` (all `:global`, tokens only), added to the rules that are there:
     - `.ag-right-aligned-cell { font-family: var(--font-mono); font-variant-numeric:
       tabular-nums; }`
     - the header filter button: `.ag-header-cell .ag-header-cell-filter-button { position:
       absolute; right: 4px; top: 50%; transform: translateY(-50%); opacity: 0; background:
       var(--card); }`, `.ag-header-cell.ag-right-aligned-header .ag-header-cell-filter-button {
       right: auto; left: 4px; }`, and `opacity: 1` for `.ag-header-cell:hover`,
       `.ag-header-cell:focus-within` and `.ag-header-cell-filtered` (each followed by
       ` .ag-header-cell-filter-button`); in the last case also `color: var(--primary)`.
     - the selected row's mark: `.ag-row-selected .ag-cell.ag-column-first { box-shadow: inset
       2px 0 0 var(--primary); }`
     - cell classes later cards use: `.ag-cell.ts-cell-muted { color: var(--muted-foreground); }`,
       `.ag-cell.ts-cell-positive { color: var(--positive); }`, `.ag-cell.ts-cell-negative {
       color: var(--destructive); }`, and `.ag-cell .ts-badge { display: inline-flex;
       align-items: center; height: 18px; padding: 0 6px; border-radius: 9999px; background:
       var(--muted); color: var(--muted-foreground); font-size: 11px; }`.
     The existing `ts-row-*` and `ts-cell-below/above/calc/nomatch` rules stay as they are.
4. **`helpers.ts`.** `fitWidth(header, values, measure, pad = PADS.compact)` uses `pad.header`
   and `pad.cell` (import `PADS` from `./theme`); delete `CELL_PAD` and `HEADER_PAD`;
   `MIN_WIDTH = 40`; `MAX_WIDTH` and `SAMPLE` stay. Update the header comment: the header leaves
   room for the sort arrow only, the filter button lies over the cell. Add
   `export function isRightAligned(type: string | readonly string[] | undefined): boolean`: true
   for `'rightAligned'` and for a list that holds it (a column's `type` may be either).
5. **`evaluate.ts` `toColDefs`.** The bug behind "right-aligned headers over left-aligned
   values": a column's own `cellClass` replaces the one the `rightAligned` type sets.
   - Add `export function cellClasses(numeric: boolean, color: number | undefined, id: string):
     string[]`: `'ag-right-aligned-cell'` when numeric, `'ts-cell-muted'` when `id === 'num'`
     (record numbers are muted), then `colorClass(color)` when defined. `cellClass` returns it.
   - Third parameter `opts: { hideNumbers?: boolean } = {}` (the second, `sort`, is U-011b's): when `opts.hideNumbers`, the column
     whose id is `num` gets `hide: true`. No caller passes it yet (U-020b does, from the "hide
     record numbers" setting); `SpellBookDialog.svelte` and `ExplorerView.svelte` compile
     unchanged.
6. **`grid/columns.ts` `toColDefs`** keeps `type: 'rightAligned'` for numeric columns (it sets no
   `cellClass`, so its cells were already right-aligned and now get the mono face from step 3).
   No behaviour change; add the test of step 8.
7. **`web/scripts/grid-check.cjs`**: after a tab's rows appear, also print the first row's height
   (`document.querySelector('.ag-row').getBoundingClientRect().height`) and count a tab as bad
   when it is not 28. Update the header comment.
8. **Tests** (Vitest runs in Node, no DOM).
   - `grid/theme.test.ts` (new): `row heights are 28 and 36`; `every colour is a token`
     (`JSON.stringify(gridThemeParams(d))` for both densities matches none of
     `/#[0-9a-fA-F]{3,8}\b/`, `/rgba?\(/`, `/oklch\(/`, and every string value that starts with
     `var(` names one of `--card`, `--foreground`, `--muted-foreground`, `--border`, `--muted`,
     `--accent`, `--primary`, `--input`); `the wrapper hides the header filter button until
     needed` (the text of `./DataGrid.svelte?raw` contains `ag-header-cell-filter-button`,
     `ag-header-cell-filtered`, `getViewStore`, `tooltipShowDelay`, `isRightAligned` and
     `--font-mono`, and matches none of the three colour patterns). If `svelte-check` cannot
     type the `?raw` import, add `/// <reference types="vite/client" />` as the file's first
     line (`components/brand/brand.test.ts` imports `.svelte?raw` the same way).
   - `grid/helpers.test.ts`: update `fitWidth` to the new pads. With `measure = s.length * 7`:
     `fitWidth('Exp', ['1', '3,000,000'], measure)` is `83` (63 + 20); `fitWidth('Lair Name',
     ['a'], measure)` is `99` (63 + 36); the cap is still `420`; `fitWidth('', [], () => 0)` is
     `40`; with `PADS.comfortable` the first case is `91`. Rename the second case to "leaves room
     for the sort arrow on long headers". The case "samples big columns but still sees the first
     row" expects `83` (63 + 20) for its 50,000 values. Add `knows a right-aligned column by its
     type` (`isRightAligned` is true for `'rightAligned'` and `['x', 'rightAligned']`, false
     for `undefined`, `'x'` and `[]`). The other `describe` blocks do not change.
   - `grid/columns.test.ts` (new): a numeric `ColumnSpec` gives `type: 'rightAligned'` and
     `filter: 'agNumberColumnFilter'` and no `cellClass`; a `sortKey` gives a comparator that
     orders two rows by it; `sort` marks the named column.
   - `evaluate.test.ts`, `column mapping`: the `cellClass` assertion becomes
     `toEqual(['ts-cell-above'])` for the text column; add `numeric cells are right-aligned`
     (`cellClasses(true, undefined, 'min')` is `['ag-right-aligned-cell']`; the numeric column's
     `cellClass` result contains `'ag-right-aligned-cell'`) and `record numbers are muted and can
     be hidden` (a column with id `num`: `cellClasses(true, undefined, 'num')` contains
     `'ts-cell-muted'`; `toColDefs(cols, undefined, { hideNumbers: true })` sets `hide: true` on
     it and on no other column; without the option no column has `hide`). The block's sample
     `columns` already starts with a `num` column.
   - `view.test.ts`: every expected `ViewOptions` gains `density: 'compact'`; calls that pass a
     literal `ViewOptions` to `pageTitle` or `writeView` gain it too. Add `density is compact
     unless stored as comfortable` (`'comfortable'` round-trips; `'huge'`, `7` and a missing key
     read as `'compact'`) and `getViewStore is one shared store` (two calls return the same
     object).

Decisions
- Density is read by the wrapper from the shared view store, not passed as a prop: the
  places that mount `DataGrid` need no change, and U-043's switch reaches all of them.
- No zebra striping: at 28 px a hairline between rows reads better than alternating fills, and
  `--accent` stays free to mean "selected".
- The header filter button is laid over the cell instead of taking width, so a short numeric
  header ("Min", "Max") is as narrow as its numbers. Column filters stay reachable by mouse and
  keyboard (`:focus-within`).
- Header words and tooltips are U-052a's; saved column widths (`touchstone.grid.widths.*`) are
  kept as stored.
- `--ring` is the streak after U-001a, but the grid names `--primary` itself for its accent.
- Widths are measured per face (mono for numeric columns) and columns added after the first
  sizing are sized like the rest; both live in the wrapper, so no list has to ask for them.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/grid src/lib/evaluate.test.ts src/lib/view.test.ts` passes,
  with the cases named in step 8.
- `grep -nE "CELL_PAD|HEADER_PAD" web/src/lib/grid/helpers.ts` prints nothing.
- `grep -rnE "#[0-9a-fA-F]{3,8}\b|rgba?\(|oklch\(" web/src/lib/grid --include=*.svelte --include=theme.ts --include=helpers.ts --include=columns.ts`
  prints nothing.
- `grep -c "ag-header-cell-filter-button" web/src/lib/grid/DataGrid.svelte` prints at least `3`.
- `grep -n "density" web/src/lib/view.ts web/src/lib/grid/DataGrid.svelte` shows both files.
- `grep -c "minWidth: 40" web/src/lib/grid/DataGrid.svelte` prints `1`, and
  `grep -c "sizedIds" web/src/lib/grid/DataGrid.svelte` prints at least `3`.
- `git diff --name-only "$BASE" -- web/src/routes web/src/lib/components` and
  `git status --porcelain -- web/src/routes web/src/lib/components` print nothing.
- `node --check web/scripts/grid-check.cjs` succeeds.
- `tools/guard.sh` passes.

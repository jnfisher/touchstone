---
id: U-011b
title: Query-string state; browser history replaces Back and Forward
model: opus
phase: 7
depends: [U-011a, U-012]
touches:
  - web/src/lib/urlstate.ts
  - web/src/lib/urlstate.test.ts
  - web/src/lib/urlstate.svelte.ts
  - web/src/lib/explorer-state.svelte.ts
  - web/src/lib/navhistory.ts
  - web/src/lib/navhistory.svelte.ts
  - web/src/lib/navhistory.test.ts
  - web/src/lib/navhistory.store.test.ts
  - web/src/lib/evaluate.ts
  - web/src/lib/evaluate.test.ts
  - web/src/lib/shell.test.ts
  - web/src/lib/grid/DataGrid.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/chests/ChestsTab.svelte
  - web/src/lib/components/shell/TopBar.svelte
  - web/src/routes/+layout.svelte
  - web/scripts/smoke.cjs
  - docs/design.md
  - docs/differences.md
---

## Goal
What a list shows is in its address: the quick search (`q`), the sort (`sort`) and the selected
row (`sel`) live in the query string, written through one small helper that the filter cards
(U-013, U-020, U-021) reuse for their own parameters. With that, the browser's Back and Forward
restore the list and its selection, so the app's own Back and Forward buttons, Alt+Left and
Alt+Right and the history store are removed, and so is the in-memory `selection`. Second half
of U-011; closes the rest of F7. Opus, because the helper's interface is shared by later cards.

## Read
- `docs/ui-overhaul.md`: "Navigation", "Lists and filters", "Cut list" (the row "In-app Back
  and Forward, the nav history store").
- `tasks/U-011a-record-urls.md` (what it left: `recordurl.ts`, the record page, `sel` in
  `listPath`).
- `web/src/lib/explorer-state.svelte.ts` whole.
- `web/src/lib/navhistory.ts`, `navhistory.svelte.ts` and their two test files (deleted here).
- `web/src/lib/components/ExplorerView.svelte` whole: `search`, the `filterReset` effect,
  `selKey`, `selectedRaw`, `selectedId`, `evalDefs`, the two `<DataGrid>` uses, the `list` prop
  (the Compare tab's lists).
- `web/src/lib/components/chests/ChestsTab.svelte`: `search`, `onMount`, the list grid's
  `onSelect`; `web/src/lib/chests.svelte.ts` (`select`, `selected`).
- `web/src/lib/grid/DataGrid.svelte`: the props block and the `createGrid` options
  (`onSelectionChanged`, `onModelUpdated`), the `columnDefs` effect.
- `web/src/lib/evaluate.ts` `toColDefs` and its test in `evaluate.test.ts`;
  `web/src/lib/explorers.ts` (`defaultSort`).
- `web/src/routes/+layout.svelte` and `web/src/lib/components/shell/TopBar.svelte` (U-010b:
  where the history store is fed and where the two buttons are).
- `web/scripts/smoke.cjs`.

## Do
Constraints that bite here: web only; no request body and no value changes (the search and the
sort are applied by the grid in the browser, as today). Svelte 5 runes, TypeScript strict.
`DataGrid.svelte` and `evaluate.ts` were restyled by U-012, which this card depends on (its
`toColDefs` already has a third `opts` parameter after `sort`, and `columnDefs` may hold column
groups): add only what is named below and do not reformat them. A filter or selection change replaces the history entry (it is not a place to go
back to); following a link pushes one.

1. **`web/src/lib/urlstate.ts`** (pure):
   ```ts
   export type QueryValue = string | number | boolean | null | undefined;
   export type QueryChange = Record<string, QueryValue>;
   /** The parameters every list shares. Other cards add their own names beside these. */
   export const PARAM = { search: 'q', sort: 'sort', selected: 'sel' } as const;
   export function applyQuery(search: string | URLSearchParams, change: QueryChange): string;
   export function readText(p: URLSearchParams, key: string): string;             // '' when absent
   export function readInt(p: URLSearchParams, key: string): number | undefined;  // 1 to 9 digits only
   export function readFlag(p: URLSearchParams, key: string): boolean;            // the value '1'
   export function readList(p: URLSearchParams, key: string): string[];           // comma separated
   export function formatList(values: readonly (string | number)[]): string | null;
   export interface SortSpec { col: string; dir: 'asc' | 'desc' }
   export function parseSorts(text: string): SortSpec[];
   export function formatSorts(sorts: readonly SortSpec[], fallback?: SortSpec): string | null;
   export function sortsOf(state: readonly { colId: string; sort?: 'asc' | 'desc' | null; sortIndex?: number | null }[]): SortSpec[];
   ```
   - `applyQuery` returns `''` or `'?...'`: `null`, `undefined`, `''` and `false` delete the
     key, `true` writes `1`, a number its text; keys already present keep their place, new keys
     are appended in the order of `change`.
   - `parseSorts`: parts split on `,`; `name` is ascending and `-name` descending; a column id
     must match `/^[a-z0-9_]+$/i`, other parts are dropped; a repeated column keeps its first
     use; at most three. `formatSorts` is the inverse and gives `null` for an empty list and
     for a list that is exactly `[fallback]`.
   - `sortsOf` turns AG Grid's column state into specs: the columns that have a `sort`,
     ordered by `sortIndex` (missing index last).
2. **`web/src/lib/urlstate.svelte.ts`**: `export const query = { get params(): URLSearchParams;
   get writing(): boolean; set(change: QueryChange, opts?: { push?: boolean }): void }`.
   `params` is `page.url.searchParams` (`$app/state`). `set` merges the change into a pending
   change and applies all pending changes once in a microtask: the new search is
   `applyQuery(base, pending)` where `base` is the search of the navigation still in flight,
   or else `page.url.search`; when it differs from `base` it calls `goto(page.url.pathname +
   next + page.url.hash, { replaceState: !push, keepFocus: true, noScroll: true })` and
   remembers `next` as in flight until that promise settles (a later `goto` supersedes an
   earlier one: when a promise settles, clear the in-flight value only if it is still that
   call's). The pathname is read when the microtask runs, and a pending change is dropped if
   the pathname is no longer the one `set` was called on (a change meant for the page just
   left must not land on the next one). `writing` is a plain, non-reactive flag: true from a
   `set` call until nothing is pending and nothing is in flight. A page that mirrors a
   parameter into local state (steps 5 and 6) copies the address into that state only while
   `writing` is false, so the echo of its own, slightly older write never overrides what the
   user did since. No test imports this file (it needs the router); its logic is
   `applyQuery`.
3. **`evaluate.ts` `toColDefs`**: the second argument becomes
   `sort?: SortSpec | readonly SortSpec[]`. A column in the list gets its `dir` as `sort` and
   its position as `sortIndex`; every other column gets `sort: null` and `sortIndex: null`, so
   applying the definitions again always leaves exactly the sort they name. A single spec
   behaves as before for its column.
4. **`DataGrid.svelte`**: one new prop, `onSort?: (sorts: SortSpec[]) => void`, and in the
   grid options `onSortChanged: (e) => { if (e.source === 'uiColumnSorted')
   onSort?.(sortsOf(e.api.getColumnState())); }`. Nothing else.
5. **`ExplorerView.svelte`** (the Compare lists, `list` set, keep everything local and write
   nothing to the address):
   - Selection: `const urlSel = $derived(list ? undefined : readInt(page.url.searchParams,
     'sel'))`; `let picked = $state<number | undefined>()` starts as `urlSel`, and an `$effect`
     whose only dependency is `urlSel` copies it into `picked` when the address changes (Back
     and Forward) and `query.writing` is false (`untrack` the rest). `selectedRaw` is `picked`.
     Both grids' `onSelect` call `select(n)`: `picked = n`, and without `list`,
     `query.set({ sel: n })`. The panel follows `picked` at once; the address follows a moment
     later. Delete `selKey` and the `onMount` lines U-011a added to read `sel` once.
   - Search: `search` starts as `readText(page.url.searchParams, 'q')` (empty for a `list`).
     The input drops `bind:value` for `value={search}` and an `oninput` that sets `search` and
     (without `list`) starts a 200 ms timer ending in `query.set({ q: search })`; the timer is
     cleared when the component is destroyed. An `$effect` on the address's `q` copies it into
     `search` when it differs, no timer is pending and `query.writing` is false.
   - "Clear all filters": today's `filterReset` effect runs on mount too whenever the epoch
     is above 0, which would wipe `q` and `sort` from an address the user has just come back
     to. Read the epoch once at start (`const seen = untrack(() => filterReset.epoch)`) and
     act only when `filterReset.epoch !== seen`: `search = ''`, clear the timer, and (without
     `list`) `query.set({ q: null, sort: null })`.
   - Sort: `const sorts = $derived(list ? listSorts : parseSorts(readText(page.url.searchParams,
     'sort')))`, where `let listSorts = $state.raw<SortSpec[]>([])` holds a Compare list's sort
     for as long as it is on screen (step 3 makes the definitions name every column's sort, so
     without it a Compare list would fall back to the default sort on every refresh).
     `evalDefs` passes `sorts.length ? sorts : explorer.defaultSort` to `evalColDefs`; the
     computed grid gets `onSort={(s) => { if (list) listSorts = s; else query.set({ sort:
     formatSorts(s, explorer.defaultSort) }); }}`.
   - Remove the `selection` import.
6. **`ChestsTab.svelte`**: the chest to open after the first load is
   `readInt(page.url.searchParams, 'sel')` when the list has it, else the first chest; the
   list grid's `onSelect` calls `query.set({ sel: r.item })` and `store.select(r.item)`; an
   `$effect` on the address's `sel` selects that chest when it is in the list, is not
   `store.selected` and `query.writing` is false. `search` follows `q` exactly as in step 5
   (the timer, its clean-up, the `writing` guard; this tab has no `filterReset` effect). Its
   grid's sort is not put in the address. Remove the `selection` import and the `onMount` line
   U-011a added.
7. **`explorer-state.svelte.ts`**: delete `selected` and `selection` and the comment above
   them. `shopView`, `spellBar`, `spellFilters`, `roomsView` and `filterReset` stay.
8. **Remove the in-app history.** Delete `navhistory.ts`, `navhistory.svelte.ts`,
   `navhistory.test.ts`, `navhistory.store.test.ts`. In `+layout.svelte` delete `getNavStore`,
   `nav`, the effect that calls `nav.shown`, and the Alt+Left / Alt+Right branch of the key
   handler (the browser's own shortcut is all that is left). In `TopBar.svelte` delete the
   Back and Forward buttons, their wrapper, their tooltips and the imports they alone used.
9. **Tests.**
   - New `urlstate.test.ts`: 'applies a change and keeps the other keys in place'
     (`applyQuery('?q=orc&sel=5', { sel: 9 })` is `?q=orc&sel=9`; adding `sort` appends it;
     `{ q: '' }`, `{ q: null }`, `{ q: undefined }` and `{ q: false }` each give `?sel=5`;
     deleting the last key gives `''`; `true` writes `1`; a value with a space or `&` is
     encoded and read back unchanged by `readText`); 'reads numbers, flags and lists'
     (`readInt` of `12`, `x`, `1.5`, `-3` and a missing key; `readFlag`; `readList('a,,b ')` is
     `['a','b']`; `formatList([])` is `null`); 'reads and writes sorts' (`parseSorts('-dmg,name')`;
     a bad id and a repeat are dropped; a fourth column is dropped; `formatSorts` of the
     default alone and of nothing is `null`; `parseSorts(formatSorts(x)!)` is `x`); 'reads the
     grid's sort state in sort order' (`sortsOf` with indices 1 and 0 and an unsorted column).
   - `evaluate.test.ts`: in the `toColDefs` block add 'names every column's sort so applying
     the definitions twice gives the same sort': with `[{ col: 'dmg', dir: 'desc' }, { col:
     'name', dir: 'asc' }]` the `dmg` definition has `sort: 'desc'`, `sortIndex: 0`, `name` has
     `'asc'`, `1`, and `num` has `null`, `null`. The existing tests pass unchanged.
   - `shell.test.ts`: add 'the app has no history of its own': no source contains
     `navhistory`, `nav-back`, `nav-forward` or `selection.set(`.
10. **Script.** `web/scripts/smoke.cjs`: `page.waitForURL(`**/${tab}`)` becomes a wait for the
    pathname (`page.waitForURL((u) => u.pathname === `/${tab}`)`), since the address gains
    `?sel=` once a row is clicked. The last block ("Selection is kept per tab", which went
    back to Weapons and expected the row still selected) becomes: `page.goto(`${base}/weapons`)`,
    wait for `.ag-row`, click the first row's second cell as the loop does,
    `page.waitForURL((u) => u.searchParams.has('sel'))`, `page.reload()`, wait for
    `.ag-row-selected`, and log `ok   selection restored from the address`.
11. **Docs.** `docs/design.md`, "Web UI": add to the end of the `**Addresses.**` paragraph
    (U-011a's; no other paragraph of the section) that a list's quick search, sort and selected row are the
    query parameters `q`, `sort` (`-dmg,name`) and `sel`, read and written through
    `web/src/lib/urlstate.ts` and `urlstate.svelte.ts`; other filters add their own
    parameters the same way; the browser's history is the only history.
    `docs/differences.md`, "## Options menu and shell (P4-31)": replace the "Back/forward
    history keeps the tab and the record selected on it ..." bullet with one saying MME's back
    button (a stack of 50 tabs) is the browser's Back and Forward here, which restore the list,
    its search, sort and selected row from the address (U-011b).

Test ids. Removed: `nav-back`, `nav-forward`. Kept: everything else, including `title`,
`count`, `toggle-detail`, `split`, `split-list`, `split-detail`, `detail`, `chests-tab`. Of
`web/scripts/*.cjs` only `smoke.cjs` changes.

Decisions
- Three shared parameter names, `q`, `sort` and `sel`. Section filters (slot, type, usable by,
  `ahead`, the monster and spell boxes) are added by U-020b, U-020c and U-021 through the
  filter bar's `toQuery` / `fromQuery` and `query.set`; `/compare` adds `kind` (U-034b) and
  the Characters list its own (U-040b). The shop's Charm stays in memory (U-033a). This card
  moves none of them.
- `sort` holds up to three columns, so a Ctrl-click secondary sort survives a reload. An empty
  sort means the list's default sort: clicking a header a third time returns to the default
  rather than to table order.
- Selection and filter changes replace the history entry. Arrow keys move through rows quickly,
  and a history entry per row would make Back useless.
- The Compare tab's lists keep their selection and their sort for as long as the list is on
  screen and no longer; U-034b rebuilds that tab.
- Local state leads and the address follows: the panel, the search box and the grid react to
  the click or key at once, the write to the address is batched, and the address is copied
  back into local state only when the page is not in the middle of writing it
  (`query.writing`). Without that guard, holding the Down key makes the selection jump back to
  the row the address last caught up with.
- The grid's column filters are not in the address: U-012 and U-013 replace them with the
  filter bar.
- Characters keep the realm or sandbox choice in memory until U-040b gives each sheet an
  address.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/urlstate.test.ts src/lib/evaluate.test.ts src/lib/shell.test.ts src/lib/options.store.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty.
- `ls web/src/lib/navhistory.ts web/src/lib/navhistory.svelte.ts web/src/lib/navhistory.test.ts web/src/lib/navhistory.store.test.ts 2>/dev/null | wc -l` prints `0`.
- `grep -rnE "navhistory|getNavStore|nav-back|nav-forward|selection\.(get|set)\(" web/src web/scripts --exclude=shell.test.ts` prints nothing
  (the lint itself names them).
- `grep -c "writing" web/src/lib/urlstate.svelte.ts` prints at least `2`, and `grep -c "query.writing" web/src/lib/components/ExplorerView.svelte` at least `2`.
- `grep -n "export const selection" web/src/lib/explorer-state.svelte.ts` prints nothing.
- `grep -c "query.set(" web/src/lib/components/ExplorerView.svelte` prints at least `4`, and `grep -c "query.set(" web/src/lib/components/chests/ChestsTab.svelte` at least `2`.
- `grep -c "onSort" web/src/lib/grid/DataGrid.svelte` prints at least `2`; `git diff "$BASE" --stat -- web/src/lib/grid/DataGrid.svelte` shows fewer than 15 changed lines.
- `node --check web/scripts/smoke.cjs` succeeds.
- `grep -c "urlstate" docs/design.md` prints at least `1`.

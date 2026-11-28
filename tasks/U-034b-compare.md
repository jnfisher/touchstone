---
id: U-034b
title: Compare: the side-by-side table
model: sonnet
phase: 7
depends: [U-034a]
touches:
  - web/src/lib/sidebyside.ts
  - web/src/lib/sidebyside.test.ts
  - web/src/lib/components/compare/
  - web/src/lib/components/CompareTab.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/compare.svelte.ts
  - web/src/lib/compare.store.test.ts
  - web/src/lib/contextmenu.ts
  - web/src/lib/contextmenu.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - web/src/lib/evaluate.ts
  - web/src/routes/
  - docs/design.md
---

## Goal
`/compare` shows the pinned records of one kind side by side: one column per record, one row per
value of that kind's list, the difference from the first column beside each number and the best
value of a row marked with the gold accent. It replaces the Compare tab's four lists (a second
copy of each explorer with its own detail pane), and the list mode of the explorer that served
them is removed. Second half of U-034 (cut list: "fold into pins and a side-by-side table");
closes F7 and F12 for Compare.

## Read
- `docs/ui-overhaul.md`: "Direction" (the accent marks what is best; numbers are mono and
  right-aligned), "Navigation" (Compare is `/compare` in the You group; state in the query
  string), "Lists and filters" (headers are words).
- `web/src/lib/compare.ts` and `compare.svelte.ts` as U-034a left them (`COMPARE_KINDS`,
  `COMPARE_LABEL`, `MAX_PINS`, `getCompareStore`: `lists`, `count`, `remove`, `clear`,
  `clearAll`, `makeFirst`, `active`, `setActive`).
- `web/src/lib/components/CompareTab.svelte` whole and where it is mounted
  (`grep -rn "CompareTab" web/src`; `web/src/routes/[section=section]/+page.svelte` when this
  card was written).
- `web/src/lib/components/ExplorerView.svelte` whole: everything that depends on its `list`
  prop. In the file as written for this card: the prop itself, `selKey`, the `selectedId`
  fallback, `KeyedRow` and `evalRows`, the `numbers` and `ask_damage` parts of the evaluate
  effect, `damage.characterChanged` guard, `LIST_OF`, `LOC_OF` and `pick`, the toolbar buttons
  `compare-remove` and `compare-clear`, `hostActions`, the grid's `storageKey`, and the `!list`
  conditions around the spell and monster toolbars. Cards in between may have renamed some:
  keep to what the file has.
- `web/src/lib/evaluate.ts`: `EvalTable`, `EvalColumn`, `EvalRow`, `EvalCell`, `evaluateBody`,
  `evaluateClient`, `EvalOptions.numbers`.
- `bin/touchstone/src/evaluate.rs`: `fn columns` and `fn monster_columns` only (the column ids
  of the four kinds; read only, nothing in `bin/` changes).
- `web/src/lib/handoff.svelte.ts` (`vsMobOptions`), `web/src/lib/monsters.svelte.ts`
  (`getMonsterFilterStore`: `controls`), `web/src/lib/monsterdamage.svelte.ts`
  (`getDamageStore`: `version`), `web/src/lib/settings.svelte.ts` (`current`),
  `web/src/lib/character.svelte.ts` (`getCharacterStore`), `web/src/lib/globalfilter.svelte.ts`.
- `web/src/lib/components/detail/links.ts` (`recordHref`).
- `web/src/lib/contextmenu.ts` whole and `contextmenu.test.ts`; `menuactions.svelte.ts`
  (`COMPARE_OF_LIST`, `toggleList`, `run`) and `menuactions.test.ts`.
- `web/src/lib/components/ui/`: `button`, `badge` (variant `streak`), `switch`.
- If the U-011 and U-020 cards exist (`ls tasks/U-011* tasks/U-020*`), their Do sections for two
  things only: the helper that keeps a value in the query string, and how a list builds its
  evaluate request after "Usable by" replaced the global filter bar.

## Do
Constraints that bite here: web only. Every cell is the server's cell for that record
(`POST /api/evaluate/{kind}` with `options.numbers`), shown unchanged; the only arithmetic is
the difference between two numbers the server sent. Svelte 5 runes, TypeScript strict, shared
controls from `components/ui/` only, colours from theme tokens only, numbers in the `num` class.
The gold accent (`text-primary`) marks the best value and nothing else on this page.

1. **`web/src/lib/sidebyside.ts`** (pure):
   - `type Better = 'high' | 'low'` and `BETTER: Record<CompareKind, Record<string, Better>>`,
     by column id: `weapons`: `min`, `max`, `ac`, `acc`, `bs`, `crits`, `dmg_spd`, `swings`,
     `dmg_rnd`, `dmg_1st` high; `speed`, `enc` low. `armour`: `acc`, `crits`, `ac_enc` high;
     `enc` low. `spells`: `dmg`, `dmg_m`, `heal`, `heal_m` high; `mana` low. `monsters`: none.
   - `plainNumber(c: EvalCell): number | undefined`: `c.sort` when it is a number and
     `Number(c.text.replace(/,/g, ''))` equals it; else `undefined` (a cell such as "12/3"
     sorts by a number its text does not show, and gets no arithmetic).
   - `diffText(d: number): string`: `''` for 0; else a sign and the value with at most two
     decimals and no trailing zeros (`+3`, `-0.5`).
   - `interface SideColumn { number: number; name: string; missing: boolean }`,
     `interface SideCell { text: string; diff: string; best: boolean }`,
     `interface SideRow { id: string; label: string; numeric: boolean; same: boolean; cells:
     SideCell[] }`, `interface SideTable { columns: SideColumn[]; rows: SideRow[] }`.
   - `sideBySide(kind: CompareKind, pins: readonly number[], table: EvalTable): SideTable`:
     one column per pin, in pin order; a pin's record is the first row of `table.rows` with
     that `number`; a pin with no row is `missing` with the name `#${number}` and empty cells.
     `name` is the text of the cell under the column with id `name`. One row per table column
     except `num` and `name`, in the table's order, `label` the column's `header`. For a row:
     `diff` of a cell beyond the first column is `diffText(value - base)` when both it and
     the first column's cell have a `plainNumber`, else `''`; `same` is true when every
     present cell has the same text; `best` marks the cells whose `plainNumber` is the row's
     largest (`high`) or smallest (`low`) when the column id is in `BETTER[kind]`, at least
     two present cells have a `plainNumber` and they are not all equal.
   - `kindFromQuery(value: string | null, lists: CompareLists): CompareKind`: the value when it
     is a kind; else the first kind that has pins; else `weapons`.
2. **`web/src/lib/components/compare/`**:
   - `SideBySide.svelte`. Props `{ kind: CompareKind; table: SideTable; diffOnly: boolean;
     onunpin: (n: number) => void; onbaseline: (n: number) => void }`. A wrapper with
     `overflow-x-auto` around `<table data-testid="compare-table">`; the first column (the
     labels) is sticky with `bg-card`. Head: per column a cell `data-testid="compare-column"`
     `data-number={number}` with the name as `<a href={recordHref(kind, number)}
     data-testid="compare-name" class="text-info hover:underline">` (plain muted text "Not in
     this database" under the `#n` for a missing one), a `Badge variant="outline"` "Baseline"
     on the first column, a `Button variant="ghost" size="sm" data-testid="compare-baseline"`
     "Make baseline" on the others, and a `Button variant="ghost" size="sm"
     data-testid="compare-unpin"` "Unpin" on all. Body: one `<tr data-row={id}>` per row,
     hidden when `diffOnly && row.same`; `text-muted-foreground` when `same`; the label in a
     `<th scope="row">`; each cell shows `text` (class `num` when `row.numeric`), with
     `text-primary font-semibold` and `data-best="true"` when `best`, and its `diff` after it
     in `num text-xs text-muted-foreground`.
   - `ComparePage.svelte`. Root `data-testid="compare-page"`, an `<h1>` "Compare".
     - Kind: `kindFromQuery(page.url.searchParams.get('kind'), cmp.lists)` (`page` from
       `$app/state`). A row with `role="group" aria-label="Kind"` of four `Button size="sm"`
       (`data-testid="compare-nav-{k}"`, `aria-pressed`, default variant for the shown kind,
       `outline` for the others) reading the label and the count in `num`; a click goes to
       `/compare?kind=<k>` with `goto(..., { replaceState: true, keepFocus: true, noScroll:
       true })`, or through U-011's query-string helper if there is one.
     - Tools on the same row: a `Switch` "Differences only" (`data-testid="compare-diff-only"`,
       off at first, component state); `Button variant="outline" size="sm"
       data-testid="compare-clear"` "Unpin these" (`cmp.clear(kind)`); `Button variant="outline"
       size="sm" data-testid="compare-clear-all"` "Unpin everything" (`cmp.clearAll()`), each
       after `confirm(...)` with the question as today's Compare tab words it (U-050 turns
       `confirm` into a dialog), each disabled when it has nothing to do.
     - Data: for the shown kind's pins (none: no request) it posts
       `evaluateClient.evaluate(kind, evaluateBody($state.snapshot(store.doc),
       $state.snapshot(bar.filter), { numbers: pins, ...(kind === 'monsters' ? { monsters:
       $state.snapshot(monsterBoxes.controls) } : {}), ...vsMobOptions(kind) }, kind ===
       'monsters'), signal)`: the request `ExplorerView` sends for a list today. It asks again
       300 ms after the character, the filter, the pins, the kind, the hide-record-numbers
       setting or (monsters) `damage.version` change, aborting the request in flight. If U-020
       changed how a list builds its request, build this one the way the list of that kind
       does, plus `numbers`.
     - With a table: `<SideBySide table={sideBySide(kind, pins, table)} ...>` with `onunpin`
       calling `cmp.remove(kind, n)` and `onbaseline` calling `cmp.makeFirst(kind, n)`, and
       under it the muted line "Gold marks the best value of a row. Differences are against
       the first column." While the first answer is awaited: `<p data-testid="loading"
       class="text-muted-foreground">Loading compare...</p>`. A failure: `<p role="alert"
       class="text-destructive">Could not build the comparison: {error}</p>`. No pins of this
       kind: `<p data-testid="compare-empty" class="text-muted-foreground">Nothing pinned
       here. Use "Pin to compare" on a weapon, a piece of armour, a spell or a monster.</p>`.
     - A row label is the server's column header. If `grep -rn "headerTooltip\|headerWords" web/src/lib`
       shows that an earlier card (U-012, U-020) words list headers in the web, pass the
       column through the same function so the labels match the lists.
3. **Mount.** Where `CompareTab` is mounted, mount `ComparePage` instead; delete
   `CompareTab.svelte`.
4. **`ExplorerView.svelte`: remove the list mode.** Delete the `list` prop and everything
   that only it needed: `selKey` (use the slug), the `selectedId` fallback to the first pin,
   `KeyedRow` and the duplicate-key mapping (`evalRows` is `payload?.rows ?? []`), `numbers`
   in the evaluate options, every `list ? ... : ...` and `!list` (keep the non-list branch),
   the toolbar buttons `compare-remove` and `compare-clear`, and the second entries of
   `LIST_OF` and `LOC_OF` (they become plain values and `pick` goes). Nothing else changes.
5. **`contextmenu.ts`.** Remove from `MenuList` and `LV_NAME`: `weaponCompare`,
   `armourCompare`, `spellCompare`, `monsterCompare`, `monsterCompareLoc`, `weaponCompareLoc`,
   `armourCompareLoc`, `spellCompareLoc`; remove them from `ITEMS_LISTS`, `SPELL_LISTS`,
   `LOC_LISTS` and the `case` labels and conditions that name them; delete `REMOVE_ONLY` (the
   items and spells menus always say "Pin or unpin for compare").
6. **`menuactions.svelte.ts`.** Remove those lists from `COMPARE_OF_LIST`; delete `removeOnly`
   and the remove branch of `toggleList` (`saveList` and `monsterList` call `addToCompare`);
   remove `monsterCompare` and `monsterCompareLoc` from the conditions that name them.
7. **`compare.svelte.ts`.** Delete `active` and `setActive` (the kind is in the address now).
8. **`evaluate.ts`.** The comment on `EvalOptions.numbers` reads: "The Compare page: exactly
   these records, no filter."
9. **Tests.**
   - New `web/src/lib/sidebyside.test.ts`, on a hand-written `EvalTable` (columns `num`,
     `name`, `speed`, `dmg_rnd`, `ac_dr`, `ability`; three invented rows): 'one column per pin
     in pin order, named from the name cell'; 'a pin with no row is missing and has empty
     cells'; 'rows are the columns after number and name, labelled by their headers'; 'shows
     the difference from the first column for plain numbers only' (`ac_dr` with text "12/3"
     and sort 12 gets none; a text column gets none; an equal number gives `''`); 'marks the
     best value by direction' (lowest `speed`, highest `dmg_rnd`; no mark when all are equal,
     when only one cell has a number, for a column not in `BETTER`, and for any monsters
     column); 'knows when a row is the same everywhere'; `diffText` (0 gives `''`, 3 `+3`, -0.5 `-0.5`, 1.239 `+1.24`, 2.5 `+2.5`);
     `plainNumber` ("1,200" with sort 1200; "12/3" with sort 12; a text sort);
     `kindFromQuery` (a valid value; an invalid one falls to the first kind with pins; nothing
     pinned gives `weapons`).
   - `compare.store.test.ts`: delete 'tells which sub-tab is showing'.
   - `contextmenu.test.ts`: delete 'compare lists can only remove'; in the spells, monsters,
     pane-line and reference-list tests remove the expectations for the removed lists; in
     'sends each list to its menu' remove them from the inputs.
   - `menuactions.test.ts`: in the first test the `weaponCompare` call goes; it asserts that
     `saveList` on `weapons` and `monsterList` on `monsters` call `toggle`. Rename it 'pins a
     record from its list'. The fake `cmp` no longer needs `removeAt`.
10. **Docs.** `docs/design.md`, "Web UI": replace "a compare pane" (or what U-034a left there)
    with two sentences: `/compare?kind=` shows the pins of a kind side by side from
    `POST /api/evaluate/{kind}` with `options.numbers`; `sidebyside.ts` transposes the rows,
    shows differences against the first column and marks the best value where the direction
    is known.

Test ids. Kept: `compare-nav-<kind>`, `compare-clear-all`, `compare-clear`, `compare-empty`,
`loading`. Removed: `compare-remove` (now `compare-unpin` on each column) and, on this page,
the explorer's ids (`title`, `count`, `toggle-detail`, `detail`). New: `compare-page`,
`compare-table`, `compare-column`, `compare-name`, `compare-baseline`, `compare-unpin`,
`compare-diff-only`. No file under `web/scripts/` opens `/compare`.

Decisions
- The table is a plain HTML table, not the grid: it is transposed (records are columns), has at
  most twelve columns and about twenty rows, and needs per-cell marks. The grid wrapper is for
  lists.
- No detail panel on this page: a column's name links to the record's page.
- The first pin is the baseline; "Make baseline" moves a pin to the front. Differences are
  shown only where the text of both cells is the plain number the server sorts by.
- "Best" is marked only for columns whose direction is not in doubt (damage, accuracy, crits,
  speed, weight, mana). Level, strength, limit and every monster column are left unmarked.
- The kind is in the query string (`?kind=`) so a comparison can be linked; "Differences only"
  is not.
- The request is the list's request plus `numbers`, so a cell here always equals the same cell
  in the list for the same character.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/sidebyside.test.ts src/lib/compare.store.test.ts src/lib/contextmenu.test.ts src/lib/menuactions.test.ts src/lib/controls.test.ts)` passes.
- `test ! -e web/src/lib/components/CompareTab.svelte && test -f web/src/lib/components/compare/ComparePage.svelte && test -f web/src/lib/components/compare/SideBySide.svelte` succeeds.
- `grep -rn "CompareTab\|weaponCompare\|armourCompare\|spellCompare\|monsterCompare\|REMOVE_ONLY\|setActive\|compare-remove" web/src` prints nothing.
- `grep -n "list\.numbers\|onRemove\|onClear\|compare:\|compare-clear" web/src/lib/components/ExplorerView.svelte` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/compare` prints nothing.
- `grep -rnE "(text|bg|border)-(red|green|blue|purple|orange|pink|yellow|amber)-|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/compare web/src/lib/sidebyside.ts` prints nothing.
- `grep -c "text-primary" web/src/lib/components/compare/SideBySide.svelte` prints `1`.
- `git diff --stat main -- crates bin fixtures` is empty; `tools/guard.sh` passes.

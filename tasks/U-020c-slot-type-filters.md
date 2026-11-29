---
id: U-020c
title: vs worn columns and Upgrades only
model: sonnet
phase: 7
depends: [U-020b]
touches:
  - web/src/lib/evaluate.ts
  - web/src/lib/evaluate.test.ts
  - web/src/lib/listfilters.ts
  - web/src/lib/listfilters.test.ts
  - docs/design.md
---

## Goal
The Weapons and Armour lists show, beside each item's name, how it differs from what the active
character wears in that slot (a "vs worn" group of columns, better in green, worse in red), and
"+ Filter" offers "Upgrades only". The numbers are the server's (`vs_worn` of U-020a); nothing is
calculated in the browser. Last third of U-020.

## Read
- `docs/ui-overhaul.md`: "Lists and filters" (vs worn), "Direction" (semantic colours).
- `tasks/U-020a-slot-type-filters.md` "Do" items 5 and 6: `options.vs_worn`,
  `options.upgrades_only`, the row's `vs_worn { slot, worn, deltas, upgrade }` and the table's
  `vs_worn { columns: [{ id, header, of, better }], worn: [...] }`, and the compared columns of
  each tab.
- `web/src/lib/evaluate.ts` as U-020b left it: `EvalRow`, `EvalTable` (the `vs_worn` types are
  already declared), `toColDefs` with its sort list (U-011b: every column gets its `sort` and
  `sortIndex` from the list, or `null`) and `opts.table`, `cellClasses`, `unlockText` and the
  `unlock` column; `evaluate.test.ts`.
- `web/src/lib/listfilters.ts` as U-020b left it (`ListFilterSpec`, the weapons and armour
  definitions and their `options`) and `listfilters.test.ts`.
- `web/src/lib/grid/DataGrid.svelte`, the `<style>` block only: the classes `ts-cell-positive`,
  `ts-cell-negative`, `ts-cell-muted` and `.ts-badge` (U-012). Do not edit it.

## Do
Constraints that bite here: web only; no existing cell, column or request field changes; AG Grid
Community through the shared wrapper (a column group is a Community feature); colours only
through the grid's token classes; TypeScript strict. `ExplorerView.svelte` is not edited: it
already passes the payload as `opts.table` and sends whatever the list's `options()` returns.
U-021 runs after this card (both edit `listfilters.ts` and its test).

1. **`listfilters.ts`.**
   - The weapons and armour `options(values)` always include `vs_worn: true` (the server answers
     the comparison only while a character is in use, and ignores the flag otherwise). Items do
     not.
   - Both lists gain a def: `upgrades` / param `up` / toggle "Upgrades only", hint "Only items
     better than what is worn in their slot. Needs a character in Usable by." → `upgrades_only:
     true`.
2. **`evaluate.ts`.**
   - `export function deltaText(n: number): string`: `'0'` for 0; otherwise a sign and the
     number with at most two decimals and no trailing zeros, `+1.5` and `−20` (U+2212 for the
     minus).
   - `export function deltaClasses(n: number, better: 'higher' | 'lower'): string[]`:
     `'ag-right-aligned-cell'` and then `'ts-cell-muted'` for 0, `'ts-cell-positive'` when the
     change is the better way (above 0 for `higher`, below 0 for `lower`), `'ts-cell-negative'`
     otherwise.
   - `export const VS_WORN_WORDS: Record<string, { label: string; hint: string }>` for the ids
     the server sends: `ac` "AC" / "Armour class"; `dr` "DR" / "Damage resistance"; `enc`
     "Weight" / "Weight carried (encumbrance)"; `acc` "Accuracy" / "Accuracy"; `crits` "Crits" /
     "Critical hit chance"; `dmg_rnd` "Damage/round" / "Damage per round for this character";
     `speed` "Speed" / "Attack speed (lower is faster)". An id that is not listed uses the
     server's `header` and no hint.
   - `toColDefs`: its return type becomes `(ColDef<EvalRow> | ColGroupDef<EvalRow>)[]`. When
     `opts.table?.vs_worn` has columns, insert one `ColGroupDef` after the `name` column (after
     the `unlock` column when that is there): `groupId: 'vs_worn'`, `headerName: 'vs worn'`,
     `children` one per `vs_worn.columns[k]`: `colId: 'vs_' + id`, `headerName` the label,
     `headerTooltip` the hint followed by ", compared with what is worn in that slot", `type:
     'rightAligned'`, `filter: 'agNumberColumnFilter'`, `valueGetter` `row.vs_worn?.deltas[k] ??
     null`, `valueFormatter` `deltaText` (empty for a row without `vs_worn`), `cellClass`
     `deltaClasses(delta, better)` (`['ag-right-aligned-cell']` for a row without `vs_worn`),
     and `getQuickFilterText: () => ''` (the quick search keeps matching MME's cells only).
     Each child takes part in U-011b's sort handling like the columns beside it: it gets its
     `sort` and `sortIndex` from the sort list (`sort=-vs_ac`), or `null` for both, so a sort on
     a difference survives a reload.
   - The worn item's own row (`row.vs_worn.worn === row.number`): its delta cells are empty,
     except the first child, whose `valueFormatter` gives `'worn'` and whose `cellRenderer`
     returns a `<span class="ts-badge">worn</span>` (every other row of that column renders its
     formatted text). The first child also has `minWidth: 64`, so the badge fits under a short
     header. Export `isWornRow(row: EvalRow): boolean` and use it in the formatter and the
     renderer.
   - A table without `vs_worn` (no character in use, or another list) gets no group: its
     columns are exactly what U-020b's `toColDefs` returned.
3. **`docs/design.md`**, "Web UI", at the end of the `**Lists and filters.**` paragraph
   U-020b wrote (no other paragraph): two sentences on vs worn (the
   server compares the cells of the row with those of the worn item's row; the rule for
   "upgrade"; a finger item is compared with the first empty finger, else the first, and a
   wrist item with the first wrist, as U-020a's step 5 has it).
4. **Tests.**
   - `evaluate.test.ts`: `words a difference with its sign` (`deltaText` for 0, 1.5, -20, 0.25,
     3); `colours a difference by which way is better` (`deltaClasses` for the six combinations
     of positive, zero, negative and higher, lower); `adds the vs worn group after the name`
     (with a sample table whose `vs_worn.columns` are `ac` and `enc`: the group's position, its
     children's `colId`s `vs_ac` and `vs_enc`, labels from `VS_WORN_WORDS`; a child's
     `valueGetter` and `valueFormatter` on a row with deltas, on a row without `vs_worn`, and on
     the worn row (`'worn'` in the first child, `''` in the second); `isWornRow`; with the sort
     list `[{ col: 'vs_enc', dir: 'asc' }]` the `vs_enc` child has `sort: 'asc'` and
     `sortIndex: 0` and `vs_ac` has `null` for both); `no group without the server's comparison` (the result equals
     the one for the same table with `vs_worn` removed, by `colId` list). The existing cases
     stay; where they index into the result, narrow with `'children' in def`.
   - `listfilters.test.ts`: change `nothing chosen sends nothing` so that weapons and armour
     send exactly `{ vs_worn: true }` and items `{}`; add `Upgrades only asks the server to cut`
     (`upgrades_only: true` beside `vs_worn: true`; the `up` param round-trips).

Decisions
- The comparison is always on for Weapons and Armour while a character is in use; there is no
  switch to hide it. Without a character the server sends no `vs_worn` and the columns are
  absent.
- "Upgrades only" is cut on the server, so the count and the slot chips' counts follow it.
- The group sits right after the name, before MME's columns, because the far right of a
  21-column list is off screen.
- The worn item is marked with a "worn" badge in its own row instead of a row colour; the
  equipment panel and "Equip" are U-040a's and U-031's.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/evaluate.test.ts src/lib/listfilters.test.ts` passes, with
  the cases named in step 4.
- `grep -n "vs_worn" web/src/lib/listfilters.ts web/src/lib/evaluate.ts` shows both files, and
  `grep -n "upgrades_only" web/src/lib/listfilters.ts` prints a line.
- `grep -c "vs worn" docs/design.md` prints at least `1`.
- `git diff --name-only "$BASE" -- web/src/lib/components web/src/routes web/src/lib/grid bin crates`
  and `git status --porcelain -- web/src/lib/components web/src/routes web/src/lib/grid bin crates`
  print nothing.
- `tools/guard.sh` passes.

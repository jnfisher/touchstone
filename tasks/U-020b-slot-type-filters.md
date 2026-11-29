---
id: U-020b
title: Filter bar on the lists, slot and type chips, Usable by with levels ahead
model: opus
phase: 7
depends: [U-011b, U-012, U-013, U-020a]
touches:
  - web/src/lib/listfilters.ts                         # new
  - web/src/lib/listfilters.test.ts                    # new
  - web/src/lib/evaluate.ts
  - web/src/lib/evaluate.test.ts
  - web/src/lib/globalfilter.ts
  - web/src/lib/globalfilter.test.ts
  - web/src/lib/components/filter/UsableBy.svelte      # new
  - web/src/lib/components/filter/index.ts
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/GlobalFilterBar.svelte      # deleted
  - web/src/routes/+layout.svelte                      # only the GlobalFilterBar import and element
  - web/src/lib/nav.ts                                 # showsGlobalFilter goes
  - web/src/lib/nav.test.ts
  - web/src/lib/shell.test.ts
  - web/src/lib/options.svelte.ts                      # removeAllFilters goes
  - web/src/lib/options.store.test.ts
  - docs/design.md
---

## Goal
Every explorer list gets the filter bar of U-013 in place of its title row. Armour has slot chips
with counts, Weapons has type chips, both have the limits and switches of MME's filters behind
"+ Filter" with abilities picked by name, and all of it lives in the query string. The global
filter bar is gone: "Usable by" is a pill on the Weapons, Armour and Spells lists, with the old
class, race, level, alignment and minimum item level in its popover and "levels ahead" beside
them. Second third of U-020 (vs worn is U-020c). Closes F3 and the global-filter part of F10.

## Read
- `docs/ui-overhaul.md`: "Lists and filters" (all), "Navigation" (last paragraph), "Cut list"
  (the row "Global filter bar").
- `tasks/U-013-filter-bar.md` "Do" (the model and `FilterBar`'s props) and
  `web/src/lib/components/filter/` as it left them.
- `tasks/U-020a-slot-type-filters.md` "Do" items 1, 2, 4 and 7: the request fields
  (`options.weapons`, `options.armour`, `global_filter.level_ahead`) and the response fields
  (`facets`, `rows[].unlock_level`) with their exact names and keys.
- `tasks/U-011b-record-urls.md` "Do" items 1, 2 and 5, then `web/src/lib/urlstate.ts`
  (`applyQuery`, `PARAM`) and `web/src/lib/urlstate.svelte.ts` (`query.params`, `query.set`,
  `query.writing`): the one way a list reads and writes the address, and the rule that the
  address is copied back into local state only while `query.writing` is false. `q`, `sort` and
  `sel` are U-011b's.
- `web/src/lib/components/ExplorerView.svelte` whole, as U-010a, U-010b and U-011b left it: the
  search box (`value={search}`, its `oninput` with the 200 ms timer, `data-list-filter`), `picked`,
  `sorts`, `evalDefs`, the request `$effect` that calls `evaluateBody`, the `filterReset`
  effect, and the toolbar markup from `<h2 ... data-testid="title">` to the `pending` span
  (which holds `toggle-detail`, the compare buttons, `chests`, the Spells block with
  `spell-book-open`, and `<MonsterStatus />`).
- `web/src/lib/evaluate.ts` (`EvalOptions`, `EvalRow`, `EvalTable`, `evaluateBody`, `toColDefs`
  with U-012's `cellClasses` and `opts.hideNumbers`) and `evaluate.test.ts`.
- `web/src/lib/globalfilter.ts`, `globalfilter.svelte.ts`, `globalfilter.test.ts`, and
  `web/src/lib/components/GlobalFilterBar.svelte` (the controls and the `gf-*` test ids to carry
  over; the `clear-all-filters` button U-010a added).
- `web/src/lib/nav.ts` (`showsGlobalFilter`), `nav.test.ts`, `shell.test.ts`;
  `web/src/lib/options.svelte.ts` (`removeAllFilters`) and its test.
- `web/src/lib/api.ts`: `abilityList()` and `AbilityName`; `web/src/lib/character.ts`:
  `ALIGNMENTS`, `boxNumber`.
- `web/src/lib/components/ui/{chip,popover,input,select,switch,button}/` and
  `web/src/lib/controls.test.ts`.

## Do
Constraints that bite here: web only (the server side is U-020a and is merged). Svelte 5 runes,
TypeScript strict, shared controls only in the new component (the control lint must pass without
adding a file to `controls-legacy.ts`), colours from theme tokens, AG Grid only through
`DataGrid`. Labels are words: no "Dmg", "LVL", "Enc", "BS", no 9999; a blank number box means no
limit. The request a list sends with nothing chosen must be the request it sends today. A filter
change replaces the history entry, as U-011b's `query.set` does by default.

1. **`web/src/lib/listfilters.ts`** (pure). Exports:
   ```ts
   export interface SpecContext { abilities: FilterOption[] }
   export interface ListFilterSpec {
     usableBy: boolean;                          // the list has the Usable by pill
     abilities: boolean;                         // the defs need the ability names
     facets: Record<string, string>;             // facet def id -> key of the response's `facets`
     defs(ctx: SpecContext): FilterDef[];
     options(values: FilterValues): EvalOptions; // {} while nothing filters
   }
   export const AHEAD: FilterDef;                // { id: 'ahead', param: 'ahead', kind: 'number', label: 'Levels ahead', min: 0, max: 999, place: 'custom' }
   export const LIST_FILTERS: Partial<Record<EvalTab, ListFilterSpec>>;   // weapons, armour, items
   export function listFiltersFor(tab: string): ListFilterSpec | undefined;
   ```
   Definitions (`id` / `param` / kind / label; "→" is what `options` sends):
   - **Weapons** (`usableBy: true`, `abilities: true`, `facets: { type: 'type' }`):
     - `type` / `type` / facet, `multiple: true`, label "Type": `1h_blunt` "1H blunt",
       `2h_blunt` "2H blunt", `1h_sharp` "1H sharp", `2h_sharp` "2H sharp" → `weapons.types`.
     - `no_limited` / `nolimit` / toggle "Hide limited items" → `weapons.include_limited: false`.
     - `max_speed` / `speed` / number "Speed at most" (0..999999) → `weapons.max_speed`.
     - `max_str` / `str` / number "Strength needed at most" (0..999) → `weapons.max_str`.
     - `magic` / `magic` / number "Magic level at least" (0..100) → `weapons.magic_level`.
     - `non_magic` / `nonmagic` / toggle "Non-magical only" → `weapons.non_magic: true`.
     - `backstab` / `bs` / toggle "Can backstab" → `weapons.backstab_only: true`.
     - `min_damage` / `dmg` / number "Damage per round at least" (0..99999) →
       `weapons.min_damage`.
     - the ability group (below).
     - group "Combat": `combat` / `combat` / toggle "Calculate combat values" → `calc_combat:
       true`; and, each with `needs: 'combat'` and `pillOf: 'combat'`: `attack` / `atk` / select
       "Attack" with options `4` "Backstab", `6` "Bash", `7` "Smash" (off is the normal attack) →
       `attack: Number(value)`; `vs_ac` / `ac` / number "Against armour class" → `vs_ac:
       String(n)`; `vs_dr` / `dr` / number "Against damage resistance" → `vs_dr`; `vs_dodge` /
       `dodge` / number "Against dodge" → `vs_dodge`; `slow` / `slow` / toggle "Speed at 85%" →
       `slow_85: true`. The `combat` pill reads "Combat values", plus ": backstab" (or bash,
       smash) when an attack is chosen.
   - **Armour** (`usableBy: true`, `abilities: true`, `facets: { slot: 'slot' }`):
     - `slot` / `slot` / facet, single, label "Slot", options in this order: `head` "Head",
       `ears` "Ears", `neck` "Neck", `back` "Back", `torso` "Torso", `arms` "Arms", `wrist`
       "Wrist", `hands` "Hands", `finger` "Finger", `waist` "Waist", `legs` "Legs", `feet`
       "Feet", `off_hand` "Off-hand", `worn` "Worn", `eyes` "Eyes", `face` "Face", `everywhere`
       "Everywhere", `nowhere` "Not worn" → `armour.slot`.
     - `kind` / `kind` / select "Armour type": `natural` "Natural", `silk` "Silk", `ninja`
       "Ninja", `leather` "Leather", `chainmail` "Chainmail", `scalemail` "Scalemail",
       `platemail` "Platemail" → `armour.types: [value]`.
     - `no_limited` / `nolimit` / toggle "Hide limited items" → `armour.no_limit: true`.
     - `non_magic` / `nonmagic` / toggle "Non-magical only" → `armour.non_magic: true`.
     - the ability group.
   - **Items** (`usableBy: false`, `abilities: true`, `facets: {}`): the ability group only.
   - **The ability group** (group "Ability", shared by the three): `ability` / `abil` / select
     "Has ability" with `options: ctx.abilities` → `ability: Number(value)`; `ability_value` /
     `abilval` / number "Value" (`needs` and `pillOf` `ability`; 0..32767) → `ability_value:
     String(n)`; `ability_most` / `abilmax` / toggle "At most this value (instead of at least)"
     (`needs` and `pillOf` `ability`) → `ability_op: 'le'`. The `ability` pill reads the ability's
     name, then "at least N" or "at most N" when a value is given.
   `options` builds `weapons` / `armour` objects holding only the fields that are chosen and
   leaves the key out when the object would be empty.
2. **`evaluate.ts`.**
   - Types: `EvalOptions` gains `weapons?: { types?: string[]; include_limited?: boolean;
     max_speed?: number; max_str?: number; min_damage?: number; magic_level?: number; non_magic?:
     boolean; backstab_only?: boolean }`, `armour?: { slot?: string; types?: string[]; no_limit?:
     boolean; non_magic?: boolean }`, `vs_worn?: boolean`, `upgrades_only?: boolean`. `EvalRow`
     gains `unlock_level?: number` and `vs_worn?: { slot: number; worn: number; deltas: number[];
     upgrade: boolean }`. `EvalTable` gains `facets?: Record<string, Record<string, number>>` and
     `vs_worn?: { columns: { id: string; header: string; of: string; better: 'higher' | 'lower'
     }[]; worn: { slot: number; slot_name: string; number: number; name: string; values: number[]
     }[] }`. (The `vs_worn` types are declared here and used by U-020c.)
   - `evaluateBody(doc, filter, options = {}, keepCharacter = false, levelAhead = 0)`: when the
     wire filter has `use_character: true` and `levelAhead > 0`, the `global_filter` it returns
     also has `level_ahead: levelAhead`; otherwise the key is absent. `WireFilter` (in
     `globalfilter.ts`) becomes `GlobalFilter & { level_ahead?: number }`.
   - `toColDefs` `opts` gains `table?: EvalTable` (the payload the columns belong to; U-020c
     reads its `vs_worn` from the same option, so that card needs no change in
     `ExplorerView.svelte`). When some row of `opts.table` has an `unlock_level`, a column is
     inserted right after the `name` column: `colId: 'unlock'`, `headerName: 'Unlocks at'`,
     `type: 'rightAligned'`, `filter: 'agNumberColumnFilter'`, `valueGetter` the row's
     `unlock_level ?? null`, `valueFormatter` `unlockText(row)`, `getQuickFilterText: () => ''`
     (the quick search keeps matching MME's cells only), and a `cellRenderer` that returns `''`
     for a row without the field and otherwise a `<span class="ts-badge">` holding
     `unlockText(row)` (the muted badge of U-012's grid styles). Its `comparator` is exported
     as `unlockOrder(a: number | null, b: number | null, descending: boolean): number` (AG Grid
     passes the direction as the comparator's fifth argument): two numbers compare as numbers,
     and a row without a level comes after every row with one in both directions, so one click
     on the header puts what unlocks soonest on top. Export `unlockText(row: EvalRow): string`:
     `` `at ${n}` `` or `''`. The column takes part in U-011b's sort handling like any other
     (`sort=unlock`): it gets its `sort` and `sortIndex` from the sort list, or `null` for both.
3. **`globalfilter.ts`.** Add:
   - `levelBoxText(level: number): string` (`''` for `MAX_BOX`, else the number) and
     `levelFromBox(text: string): number` (blank gives `MAX_BOX`, else a whole number clamped to
     0..`MAX_BOX`): the level box is blank for "any level".
   - `usableByLabel(f: GlobalFilter, doc: CharacterDoc | undefined, ahead: number, className:
     string | undefined): string`. Mirroring a complete character: `Usable by <name or
     "unnamed">`, plus ` +1 level` or ` +N levels` when `ahead > 0`. Own values that filter
     (`isFiltering`): `Usable by ` and the parts that are set, comma-separated: the class name
     (or `class <n>` without a name), `level <n>` when below `MAX_BOX`, `good` / `neutral` /
     `evil`. Otherwise `Usable by anyone`.
   The store, the storage key and `wireFilter`, `isFiltering`, `characterReady` stay as they are;
   levels ahead is not stored, it lives in the list's query string.
4. **`components/filter/UsableBy.svelte`** (exported from `filter/index.ts`). Props `{ ahead:
   number; onahead: (n: number) => void }`. It reads `getGlobalFilterStore()` and
   `getCharacterStore()`, loads `api.table('classes')` and `api.table('races')` on mount as
   `GlobalFilterBar.svelte` does, and renders a `Popover`:
   - trigger: a `Chip` `data-testid="usable-by"`, `pressed` when `isFiltering(...)`, reading
     `usableByLabel(...)`, written with the trigger's `child` snippet
     (`{#snippet child({ props })}<Chip {...props} ...>`), as `FilterBar.svelte` writes its
     "+ Filter" trigger, so the chip is the trigger and not a button inside one;
   - content (`data-testid="usable-popover"`, `class="w-80"`), a `grid gap-2`: `Switch` "Use the
     active character" (`gf-use-character`, disabled with the hint "Pick a class and race on the
     character first" when the character is not ready); `SimpleSelect` "Class" (`gf-class`, first
     option "Any class") and "Race" (`gf-race`, "Any race"); `Input numeric` "Level" (`gf-level`,
     placeholder "any", through `levelBoxText` / `levelFromBox`); `SimpleSelect` "Alignment"
     (`gf-alignment`, from `ALIGNMENTS`); the four are disabled and show the character's values
     while mirroring, as today; `Input numeric` "Item level at least" (`gf-min-level`, blank is
     0); a row "Levels ahead" with `Input numeric` (`usable-ahead`, blank or 0 is none, clamp
     0..999) and two `Button variant="outline" size="sm"` quick picks "+5" (`usable-ahead-5`) and
     "+10" (`usable-ahead-10`), all three disabled unless mirroring, with the hint "Also list
     what unlocks in the next levels. Numbers are still worked out for the character as it is.";
     `Button variant="ghost" size="sm"` "Reset" (`gf-reset`: `bar.reset()` and `onahead(0)`).
5. **`ExplorerView.svelte`.**
   - `spec = list ? undefined : listFiltersFor(slug)`; when `spec?.abilities`, load
     `api.abilityList()` once into `abilities` (as `{ value: String(number), label: name }`) and
     again when `settings.current.hide_record_numbers` changes; `defs = spec ? [...spec.defs({
     abilities }), ...(spec.usableBy ? [AHEAD] : [])] : []`.
   - `values`: one `FilterValues` state for the list. It starts as `fromQuery(defs, (p) =>
     query.params.get(p))`; an `$effect` on the address copies its values into `values` when
     they differ and `query.writing` is false (Back and Forward), the way U-011b does for `q`
     and `sel` (`untrack` everything but the address). Every change from the bar sets `values`
     at once and is written with one `query.set({ ...<every ownParams(defs) key set to null>,
     ...toQuery(defs, next) })`. "Differ" is a small `sameValues(a, b)` (compare
     `JSON.stringify(toQuery(defs, a))`), so the echo of the list's own write changes nothing.
   - `ahead = spec?.usableBy ? Number(values.ahead ?? 0) : 0`.
   - The request: add `...(spec ? spec.options(values) : {})` to the options object, before
     `...vsMobOptions(slug)`, and pass `ahead` as `evaluateBody`'s fifth argument. `values` is
     read in the `$effect`, so a change asks again (the existing 300 ms pause applies).
   - Columns: `evalColDefs(payload.columns, <the sort argument U-011b passes>, { hideNumbers:
     settings.current.hide_record_numbers, table: payload })`.
   - Markup: the `<h2 data-testid="title">`, the count `<span data-testid="count">` and the
     search `<input>` are replaced by one `<FilterBar title={title} {shown} {total} ready={!!table
     && (!computedTab || !!payload)} {search} onsearch={<U-011b's oninput body: set search, start
     the 200 ms timer>} {defs} {values} counts={...} onchange={<set values, write the address>}
     onclear={() => filterReset.epoch++}>`. `counts` maps each facet def id to
     `payload?.facets?.[spec.facets[id]]`. The title is never starred: delete the
     `payload?.filtered ? ...` expression. `data-list-filter` is now on the bar's search box, not
     in this file.
     - `lead` snippet: `<UsableBy {ahead} onahead={...set values.ahead through setValue and write
       the address...} />` when `spec?.usableBy`.
     - `actions` snippet: the buttons that follow the search box today (`toggle-detail`, the
       compare buttons, `chests` and its note, the `pending` span), moved as they are.
     - children: what else the row held (the Spells block with `spell-book-open` and the inline
       options, and `<MonsterStatus />`), moved as they are; U-021 rebuilds them.
     `MonsterFilters`, `SpellFilters`, `ProfileModelNotice`, the `vs-mob` strip and everything
     below stay where they are.
   - `filterReset.epoch` still clears the grid's column filters (`DataGrid` watches it); the
     bar's "Clear all" bumps it, clears the search (through `onsearch('')`) and the values.
6. **Remove the global filter bar.**
   - Delete `GlobalFilterBar.svelte`; remove its import and its element from `+layout.svelte`
     (U-010b left `{#if showsGlobalFilter(page.url.pathname)}<GlobalFilterBar />{/if}`).
   - Delete `showsGlobalFilter` from `nav.ts` and its case from `nav.test.ts`.
   - `options.svelte.ts`: `removeAllFilters` had one caller, the bar's `clear-all-filters`
     button (`grep -rn "removeAllFilters" web/src` shows the store, its test and that button).
     Delete it, the imports only it used (`filterReset`, `spellFilters`,
     `DEFAULT_SPELL_FILTERS`), its line in the header comment, and its case in
     `options.store.test.ts` ('Remove All Filters resets the bar, ...') with the imports only
     that case used. Should something else call it by then, move that caller to
     `filterReset.epoch++` plus the stores' own `reset()` and still delete it.
   - `shell.test.ts`: add the case `the global filter bar is gone`, over the file's `sources`
     (U-010a: they leave out the tests and `controls-legacy.ts`, which goes on naming
     `GlobalFilterBar.svelte`; do not edit that list): no source contains `GlobalFilterBar`,
     `showsGlobalFilter`, `data-testid="global-filter"` or `clear-all-filters`. If an existing
     case looks for `data-list-filter` in `ExplorerView.svelte`, point it at
     `components/filter/FilterBar.svelte`.
   `globalfilter.svelte.ts` and every reader of `getGlobalFilterStore()` stay: the Monsters,
   Items and Shops lists and every detail pane go on sending the stored filter.
7. **`web/scripts/`**: no script uses the removed bar (`grep -rnE
   "global-filter|gf-|clear-all-filters" web/scripts` printed nothing when this card was
   reviewed; the "Done when" grep proves it), so no script is edited. Five scripts fill
   the list's search box with `getByPlaceholder('Search...')`; the bar's box keeps that
   placeholder (U-013), so they need no change: confirm with
   `grep -c 'placeholder="Search\.\.\."' web/src/lib/components/filter/FilterBar.svelte`.
8. **`docs/design.md`**, "Web UI": replace the one-line `**Lists and filters.**` paragraph
   U-010b left ("Not written yet (U-020b).") and touch no other paragraph of the section. It
   is the paragraph on the list toolbar: the filter definitions per
   list (`listfilters.ts`), that the values live in the query string under the def's `param`
   beside `q`, `sort` and `sel`, that "Usable by" is the old global filter kept per browser
   while levels ahead is per link.
9. **Tests.**
   - `listfilters.test.ts` (new): `nothing chosen sends nothing` (`options(emptyValues(defs))` is
     `{}` for weapons, armour and items); `weapon chips and limits become options.weapons` (one
     exact object for a mixed sample, including `include_limited: false`); `armour slot and type
     become options.armour`; `the ability picker sends number, value and direction` (`ability`
     alone sends `{ ability: n }`; with value and "at most" also `ability_value: '5'` and
     `ability_op: 'le'`; value without an ability sends nothing); `combat options need the
     switch`; `params are unique per list and none is q, sort or sel`; `the facet values are the
     server's keys` (the slot option values equal, as a set, the 18 keys of U-020a's
     `ArmourSlot`; the type values the 4 of `WeaponKind`, both written out in the test); `a link
     round-trips` (`fromQuery(defs, ...)` of `toQuery(defs, values)` for a mixed armour sample
     with `ahead: 5`).
   - `globalfilter.test.ts`: add `words the Usable by pill` (mirroring with and without levels
     ahead, singular and plural; own class with level and alignment; `Usable by anyone`) and `a
     blank level box means any level`. The existing cases stay.
   - `evaluate.test.ts`: add `sends levels ahead only while the character is mirrored` and
     `adds the Unlocks column after the name when a row unlocks later` (`unlockText` of a row
     with and without `unlock_level`; the column's position and `colId`; its `valueGetter` gives
     the level or `null`; it takes `sort` and `sortIndex` from a sort list that names `unlock`;
     no such column when no row of `opts.table` has the field or no table is given) and `rows
     that unlock come first whichever way the column is sorted` (`unlockOrder(31, 35, false)` is
     negative, `unlockOrder(null, 35, false)` positive, `unlockOrder(null, 35, true)` negative,
     `unlockOrder(null, null, true)` is 0). The existing cases stay.

Test ids. Removed: `global-filter`, `clear-all-filters`. Moved into the Usable by popover and
kept: `gf-use-character`, `gf-class`, `gf-race`, `gf-level`, `gf-alignment`, `gf-min-level`,
`gf-reset`. Kept where they are read by scripts: `title`, `count` (same "N of M" text),
`toggle-detail`; and `spell-book-open`, `compare-*`, `chests`, `chest-note`, `pending`,
`vs-mob`, `vs-mob-clear`, `loading`. New: `filter-bar` and the ids of U-013, `usable-by`,
`usable-popover`, `usable-ahead`, `usable-ahead-5`, `usable-ahead-10`.

Decisions
- "Usable by" is on Weapons, Armour and Spells (U-021 turns it on for Spells by adding the
  spec). The Items list has none: MME's sundry filter never applied the usable-by test, and
  U-020a adds none.
- The stored filter outlives its bar. Monsters (damage against the character), Shops, Items
  and the detail panes still send it, and it is changed from the pill on Weapons, Armour or
  Spells; its default mirrors the active character, which is what those pages want.
- Armour type is a select behind "+ Filter", not a second chip row; the slot is the one facet a
  person scans by.
- "Everywhere" and "Not worn" are chips after the brief's sixteen; like every chip they are
  hidden while their count is 0.
- MME's "Negates (= Spell#)" entry of the ability list is not offered.
- The combat group is included because "damage per round at least" and the calculated columns
  depend on it and it had no control at all in the web UI.
- "Clear all" on the bar replaces "Clear all filters": it clears this list's filters, search
  and column filters. The Monsters and Spells boxes join it in U-021; "Usable by" has its own
  Reset.
- The existing header buttons move into the bar unrestyled; U-030b (which waits for U-021, so
  the toolbar is settled before the pane is swapped), U-031 and U-034b replace them.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/listfilters.test.ts src/lib/globalfilter.test.ts src/lib/evaluate.test.ts src/lib/controls.test.ts src/lib/shell.test.ts src/lib/nav.test.ts src/lib/options.store.test.ts`
  passes, with the cases named in steps 6 and 9.
- `test ! -e web/src/lib/components/GlobalFilterBar.svelte` succeeds, and
  `grep -rnE "GlobalFilterBar|showsGlobalFilter|global-filter|clear-all-filters|removeAllFilters" web/src web/scripts --exclude=shell.test.ts --exclude=controls-legacy.ts`
  prints nothing (the lint names them, and `controls-legacy.ts` keeps the names of deleted
  files on purpose).
- `grep -c "query.writing" web/src/lib/components/ExplorerView.svelte` prints at least `3`
  (U-011b's two and the filter values).
- `grep -c "<FilterBar" web/src/lib/components/ExplorerView.svelte` prints `1`, and
  `grep -nF 'data-testid="title"' web/src/lib/components/ExplorerView.svelte` prints nothing
  (the title is the bar's).
- `grep -n "filtered ?" web/src/lib/components/ExplorerView.svelte` prints nothing.
- `grep -rnE "<(input|select|textarea|button)[ >/]|border-input" web/src/lib/components/filter`
  prints nothing.
- `grep -nE "\bLVL\b|\bDmg\b|\bEnc\b|\bBS\b" web/src/lib/listfilters.ts web/src/lib/components/filter/UsableBy.svelte`
  prints nothing, and `grep -n "9999" web/src/lib/components/filter/UsableBy.svelte` prints nothing.
- `git diff --stat "$BASE" -- bin crates fixtures` is empty and
  `git status --porcelain -- bin crates fixtures` prints nothing.
- `for f in web/scripts/*.cjs; do node --check "$f" || echo "bad $f"; done` prints nothing.
- `grep -c "Not written yet (U-020b)" docs/design.md` prints `0` and `grep -c "listfilters" docs/design.md` prints at least `1`.
- `tools/guard.sh` passes.

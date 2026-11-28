---
id: U-040b
title: Characters list and an address for each sheet
model: sonnet
phase: 7
depends: [U-040a]
touches:
  - web/src/lib/characters.ts
  - web/src/lib/characters.test.ts
  - web/src/lib/realm.ts
  - web/src/lib/realm.test.ts
  - web/src/lib/realm.svelte.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - web/src/lib/components/calc/current.svelte.ts
  - web/src/lib/components/calc/current.store.test.ts
  - web/src/lib/components/character/CharacterTab.svelte
  - web/src/lib/components/character/RealmView.svelte       # deleted
  - web/src/lib/components/character/SandboxView.svelte     # the toolbar row only
  - web/src/params/sheetkind.ts
  - web/src/params/section.ts
  - web/src/routes/character/
  - web/src/routes/[section=section]/+page.svelte
  - web/scripts/
  - docs/design.md
---

## Goal
The Characters page is one list, the saved Sandbox characters and the realm's characters
together, with the sheet of the picked one beside it; the Realm / Sandbox switch is gone. A
sheet has an address (`/character/sandbox`, `/character/realm/<id>`; `/character` is the active
character), so a link, a reload and the browser's Back land on the same sheet, and a source with
no realm opens straight on the Sandbox. Second of four cards for U-040; closes the rest of F9
and the Characters part of F7.

## Read
- `docs/ui-overhaul.md`: F7, F9, "Navigation" (the You row; records have URLs; filters live in
  the query string), "Lists and filters" (one toolbar for every list).
- `web/src/lib/components/character/CharacterTab.svelte`, `RealmView.svelte`,
  `SandboxView.svelte` (the toolbar row), `RealmSheet.svelte` (its props, as U-040a left them).
- `web/src/lib/character.svelte.ts`: `ActiveChoice`, `getActiveCharacter` (`choice`,
  `realmId`, `select`), `getSandboxStore` (`saved`, `storedName`, `doc`, `load`, `startNew`),
  `copyToSandbox`, `openLastCharacter`. `web/src/lib/character.ts`: `CharacterSummary`.
- `web/src/lib/realm.ts`: `RealmSummary`, `fullName`, `lastOnText`, `filterRealm`, `facets`,
  `realmColumns`, `searchPicker`. `web/src/lib/realm.svelte.ts` whole (`view`, `setView`,
  `select`, `input`). `web/src/lib/realm.test.ts`: 'realm list filters'.
- `web/src/lib/components/calc/current.svelte.ts`: `CurrentDeps`, `openSheet`; the test 'opens
  the sheet of the character in use' in `current.store.test.ts`.
- `web/src/lib/menuactions.svelte.ts`: the cases `setBackstabWeapon` and `setCombatSpell`;
  `web/src/lib/menuactions.test.ts` (the expectation `'/character'`).
- `web/src/lib/components/filter/` (U-013): `model.ts` (`FilterDef`, `FilterValues`,
  `emptyValues`, `isActive`, `toQuery`, `fromQuery`, `ownParams`) and `FilterBar.svelte`'s
  props. `web/src/lib/components/SplitPane.svelte` (props) and `web/src/lib/grid/DataGrid.svelte`
  (props `rows`, `columnDefs`, `getRowId`, `selectedId`, `storageKey`, `onSelect`, `rowState`).
- `web/src/routes/rooms/` (U-011a: one optional-parameter route for a list and its records),
  `web/src/params/int.ts`, `web/src/params/section.ts`, `web/src/routes/[section=section]/+page.svelte`.
- How a list writes its filter values to the query string:
  `grep -rnE "searchParams|replaceState" web/src/lib/components/ExplorerView.svelte` (U-020b).

## Do
Constraints that bite here: web only. No request and no value changes; the Sandbox store and the
active-character store keep their behaviour. Svelte 5 runes, TypeScript strict, shared controls
only in the files this card writes, colours from theme tokens, AG Grid only through `DataGrid`.

1. **`web/src/lib/characters.ts`** (pure; type imports only from `character.svelte.ts`):
   - `characterPath(c: ActiveChoice): string`: `/character/sandbox` or `/character/realm/<id>`.
   - `parseSheetPath(kind: string | undefined, id: string | undefined): ActiveChoice |
     undefined`: `sandbox` gives the sandbox; `realm` with an id of 1 to 9 digits above 0 gives
     that realm character; anything else `undefined`.
   - ```ts
     export interface CharacterRow {
       key: string;                 // 'sandbox', 'saved:<name>' or 'realm:<id>'
       kind: 'sandbox' | 'realm';
       name: string; race: string; class: string;   // names; '' when not picked
       raceId: number | null; classId: number | null;
       level: number;
       saved?: string;              // sandbox: the name it is saved under
       open: boolean;               // sandbox: the character open in the editor
       active: boolean;             // the app's active character
       realm?: RealmSummary;        // realm rows
     }
     export function characterRows(i: {
       doc: Pick<CharacterDoc, 'name' | 'race' | 'class' | 'level'>; storedName: string | undefined;
       saved: readonly CharacterSummary[]; realm: readonly RealmSummary[]; active: ActiveChoice;
       className: (n: number | null) => string; raceName: (n: number | null) => string;
     }): CharacterRow[]
     ```
     Order: when `storedName` is undefined, first one row with key `sandbox` for the open,
     unsaved character (`name` `doc.name || 'Unsaved character'`, `open: true`); then one row
     per saved character in the given order (`open` when its name is `storedName`); then the
     realm characters in the given order (`name` from `fullName`). `active`: a sandbox row is
     active when the active choice is the sandbox and the row is `open`; a realm row when the
     choice is that id.
   - `selectedKey(rows: readonly CharacterRow[], shown: ActiveChoice): string | undefined`:
     `realm:<id>` for a realm choice, else the key of the `open` row.
   - `characterFilterDefs(rows: readonly CharacterRow[]): FilterDef[]`: `kind` / param `kind` /
     facet, single, label "Kind", options `sandbox` "Sandbox" and `realm` "Realm"; `race` /
     `race` / select "Race" and `class` / `class` / select "Class", their options the distinct
     ids of the rows that have one, as strings, labelled by name and sorted by name;
     `level_min` / `lmin` / number "Level at least" and `level_max` / `lmax` / number "Level at
     most" (both 1 to 999).
   - `filterCharacters(rows, values: FilterValues, search: string): CharacterRow[]`: the kind,
     race and class values, the two inclusive level bounds, and the search (every word, in any
     order, in `name race class level` and, for a realm row, its gang; case-insensitive).
   - `kindCounts(rows): Record<string, number>` (`sandbox`, `realm`).
   - `characterColumns(): ColDef<CharacterRow>[]`: `name` "Name" (flex 1, min width 140),
     `kind` "Kind" ("Sandbox" or "Realm"), `race` "Race", `class` "Class", `level` "Level"
     (right aligned, number filter), and from the realm row, blank for a sandbox row: `exp`
     "Exp" (formatted with `toLocaleString('en-US')`), `gang` "Gang", `laston` "Last on"
     (`lastOnText`, sorted by `last_on`), `lives` "Lives", `differs` "Differs" (with today's
     tooltip). The widths and types of `realmColumns` carry over.
2. **`realm.ts`**: delete `realmColumns` and `facets` (the list no longer uses them);
   `filterRealm`, `NO_FILTERS`, `boundOf`, `searchPicker` and `pickerLabel` stay (the top bar's
   picker reads them).
3. **`realm.svelte.ts`**: delete `view` and `setView`.
4. **Routes.**
   - `web/src/params/sheetkind.ts`: `match = (p) => p === 'sandbox' || p === 'realm'`.
   - `web/src/params/section.ts`: the matcher also refuses `character` (as U-011a made it
     refuse `rooms`), so `/character` has one route.
   - `web/src/routes/character/[[kind=sheetkind]]/[[id=int]]/+page.svelte`: reads
     `page.params.kind` and `page.params.id` through `parseSheetPath` and renders
     `<CharacterTab {shown} />` (`shown` undefined for `/character` and for `/character/realm`
     without an id). One route file serves all three addresses, so the list is not remounted
     when another character is picked.
   - `web/src/routes/[section=section]/+page.svelte`: drop the `character` branch and the
     `CharacterTab` import.
5. **`CharacterTab.svelte`** (rewritten; root keeps `data-testid="character-tab"`). Props `{
   shown?: ActiveChoice }`; the sheet on screen is `shown ?? active.choice`.
   - On mount `void realm.load()` and `void openLastCharacter(getSandboxStore())`; it loads
     `api.table('classes')` and `api.table('races')` for the names.
   - `rows` is `characterRows(...)` from the Sandbox store, `realm.characters` and
     `active.choice`; `defs = characterFilterDefs(rows)`; `values` starts as
     `fromQuery(defs, (p) => page.url.searchParams.get(p))` and every change is written back
     with the same helper and options the explorer lists use for theirs (the grep in Read),
     replacing the history entry. The search text stays in the component.
   - Layout: `<SplitPane storageKey="touchstone.split.characters">`. Left: `<FilterBar
     title="Characters" shown={filtered.length} total={rows.length} bind:search {defs} {values}
     counts={{ kind: kindCounts(rows) }} onchange={(next) => (values = next)}>` with an
     `actions` snippet holding `Button size="sm" variant="outline" data-testid="char-new"` "New
     sandbox character" (`getSandboxStore().startNew()`, then go to the sandbox sheet); under it
     `<DataGrid rows={filtered} columnDefs={characterColumns()} getRowId={(r) => r.key}
     selectedId={selectedKey(rows, sheet)} storageKey="characters" rowState={...} onSelect={pick}
     />`; and, when `realm.list && !realm.available`, the muted line "This data source has no
     realm characters. The Sandbox works on any source." with
     `data-testid="realm-unavailable"`. `realm.error` shows as today (`role="alert"`).
   - `pick(row)`: a realm row goes to `characterPath({ kind: 'realm', id })`; a sandbox row
     first awaits `getSandboxStore().load(row.saved)` when it has a `saved` name and is not
     `open`, then goes to `/character/sandbox`. Every `goto` here keeps `page.url.search`.
   - Right: for a realm sheet, an `$effect` calls `realm.select(id)` when `realm.selected`
     differs; then `realm.detailError` (`role="alert"`), or `<RealmSheet detail={realm.detail}
     input={realm.input} isActive={active.realmId === id} onActive={...} onCopy={...} />`, or
     the muted "Loading the character..." (`data-testid="pick-hint"`). `onCopy` is today's
     `copy` with `goto('/character/sandbox')` in place of `realm.setView('sandbox')`; its error
     shows above the sheet. For the sandbox: `<SandboxView />`.
   Delete `RealmView.svelte`.
6. **`SandboxView.svelte`**, toolbar row only: delete the saved-characters `<select>`
   (`char-picker`), `picked` and its uses, and the `char-new` button (both are the list's now).
   `openLast`, `rememberLastCharacter` and the other buttons stay.
7. **Links to a sheet.**
   - `current.svelte.ts` `openSheet(go)`: `go(characterPath(describe.realmId !== undefined ? {
     kind: 'realm', id: describe.realmId } : { kind: 'sandbox' }))` and nothing else;
     `CurrentDeps.realm` loses `select` and `setView`.
   - `menuactions.svelte.ts`, `setBackstabWeapon` and `setCombatSpell`: `await
     go('/character/sandbox')` (the combat setup they open is the Sandbox's).
8. **Scripts.** `grep -rnE "view-(realm|sandbox)|char-picker|realm-(search|race|class|level|count)" web/scripts`
   and fix any use (open a sheet by its address).
9. **Tests.**
   - New `web/src/lib/characters.test.ts`: 'builds the two addresses'; 'reads an address back'
     (`parseSheetPath('realm', '12')`, `('sandbox', undefined)`, and `undefined` for
     `('realm', undefined)`, `('realm', '0')`, `(undefined, undefined)`, `('bogus', '1')`);
     'lists the open sandbox character, the saved ones, then the realm' (an unsaved open
     character adds the `sandbox` row; with a `storedName` there is no such row and that saved
     row is `open`; names through the two lookups); 'marks the active character' (sandbox and
     realm choice); 'selects the row of the sheet on screen'; 'filters by kind, race, class,
     level and words' (use `roster` of `realm.fixture.ts` for the realm rows; blank bounds are
     no bound); 'counts the kinds'; 'has a column for each field' (the ten `colId`s in order,
     `name` first; `exp` of a sandbox row is blank).
   - `realm.test.ts`: delete 'lists the races and classes of the roster for the boxes' and
     'has a column for each field the card lists, sortable by value' with their imports.
   - `current.store.test.ts`, 'opens the sheet of the character in use': `go` is called with
     `/character/sandbox`, and after `useAnother(3)` with `/character/realm/3`; the `realm.view`
     and `realm.selected` expectations go.
   - `menuactions.test.ts`: the expectation after `setCombatSpell` becomes
     `'/character/sandbox'`.
10. **Docs.** `docs/design.md`, "Web UI": the Characters page is one list (`characters.ts`) and
    a sheet; the addresses; `/character` shows the active character; the Realm / Sandbox view
    state is gone from `realm.svelte.ts`.

Test ids. Kept: `character-tab`, `char-new` (moved to the list), `realm-unavailable`,
`pick-hint`, and every id inside the two sheets; `title` and `count` are the filter bar's. New:
none beyond the filter bar's own (`filter-bar`, `facet-kind`, `filter-field-*`). Removed:
`view-realm`, `view-sandbox`, `realm-view`, `realm-search`, `realm-race`, `realm-class`,
`realm-level-min`, `realm-level-max`, `realm-count`, `char-picker`.

Decisions
- The address names the sheet, not the active character: opening `/character/realm/12` shows
  that sheet and changes nothing else; "Make active" stays an explicit button. `/character`
  alone follows the active character.
- A saved Sandbox character has no address of its own: opening one loads it into the single
  editor (and saves the one being edited first, as today), which a plain link must not do.
- One grid for both kinds, with the realm-only columns blank on Sandbox rows, rather than two
  grids: one search, one sort, one selection.
- Filters go to the query string like every list; the search text does not (U-011b owns `q`
  for the explorer lists, and this list is short).
- Right-click "Set as backstab weapon" and "Set as combat spell" open the Sandbox sheet, since
  only the Sandbox has a combat setup.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/characters.test.ts src/lib/realm.test.ts src/lib/menuactions.test.ts src/lib/components/calc/current.store.test.ts src/lib/controls.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat main -- bin crates fixtures` is empty.
- `test -f "web/src/routes/character/[[kind=sheetkind]]/[[id=int]]/+page.svelte" && test -f web/src/params/sheetkind.ts && ! test -e web/src/lib/components/character/RealmView.svelte` succeeds.
- `grep -rnE "setView|realm\.view|RealmView|view-realm|view-sandbox|char-picker" web/src web/scripts` prints nothing.
- `grep -c "CharacterTab" "web/src/routes/[section=section]/+page.svelte"` prints `0`;
  `grep -c "character" web/src/params/section.ts` prints at least `1`.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/character/CharacterTab.svelte` prints nothing.
- `grep -c "<FilterBar" web/src/lib/components/character/CharacterTab.svelte` prints `1`.

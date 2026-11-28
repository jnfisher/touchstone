---
id: U-034a
title: Compare: pins replace the saved lists
model: sonnet
phase: 7
depends: [U-031]
touches:
  - web/src/lib/compare.ts
  - web/src/lib/compare.svelte.ts
  - web/src/lib/compare.test.ts
  - web/src/lib/compare.store.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - web/src/lib/contextmenu.ts
  - web/src/lib/contextmenu.test.ts
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
  - web/src/lib/settings.ts
  - web/src/lib/settings.svelte.ts
  - web/src/lib/settings.test.ts
  - web/src/lib/components/detail/host.ts
  - web/src/lib/components/detail/host.test.ts
  - web/src/lib/components/detail/RecordView.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/OptionsMenu.svelte
  - web/src/lib/components/character/EquipPanel.svelte
  - web/src/lib/components/settings/
  - bin/touchstone/src/compare.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/src/settings.rs
  - bin/touchstone/tests/all/evaluate.rs
  - bin/touchstone/tests/all/settings.rs
  - docs/design.md
  - docs/differences.md
---

## Goal
MME's four saved lists become pins: a weapon, a piece of armour, a spell or a monster is pinned
or unpinned from its detail action row, its page or the right-click menu, and the pins live in
this browser instead of inside one character's file, so they also work with a realm character.
The "Jump to Equip/Lists on Add" setting and the `/api/compare/classify` route go. The Compare
tab keeps showing its lists unchanged; U-034b turns it into the side-by-side table. First half of
U-034 (cut list: "Compare tab's saved lists: fold into pins"); closes part of F8 and F10.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Cut list", "Detail views" (action row).
- `web/src/lib/compare.ts`, `web/src/lib/compare.svelte.ts`, `compare.test.ts`,
  `compare.store.test.ts` whole.
- `web/src/lib/menuactions.svelte.ts`: `Deps`, `COMPARE_OF_LIST`, `addToCompare`, `toggleList`,
  `addItemToCompare`, and in `run` the cases `saveList` and `monsterList`.
  `menuactions.test.ts`: `deps()` and the first two tests.
- `web/src/lib/contextmenu.ts`: `REMOVE_ONLY`, `itemsMenu`, `spellsMenu`, the monster branch of
  `auxMenu`. `contextmenu.test.ts`: every expectation that contains "Save List" or "Monster
  List".
- `web/src/lib/components/detail/host.ts` (`compareAction`), `host.test.ts`,
  `RecordView.svelte` (`extraActions`), and in `ExplorerView.svelte` `hostActions`,
  `compareKind`, `cmp` (U-030b).
- `web/src/lib/components/character/EquipPanel.svelte`: the button with
  `data-testid="equip-add-compare"`.
- `grep -rn "jump_to_compare\|jumpToCompare\|readLists\|writeLists\|compareClient\|classify" web/src bin/touchstone docs`:
  every place this card cleans. When it was written: `options.svelte.ts` (`jumpToCompare`,
  `toggleJumpToCompare`, `resetAllCharacterFields`), `OptionsMenu.svelte`, `settings.ts`
  (`Settings`, `defaultSettings`, `Draft`, `toDraft`, `draftSettings`), `settings.svelte.ts`
  (`setToggle`), `menuactions.svelte.ts`, `bin/touchstone/src/settings.rs`, `compare.rs`,
  `api.rs`, `lib.rs`, the tests named in step 9, `docs/differences.md`. Earlier cards (U-010,
  U-043) may have removed or moved some of these; the grep is the truth.
- `tasks/U-003b-remove-legacy.md`, Do step 3 and its fourth test: the pattern for retiring a key
  of `settings.json`.
- `bin/touchstone/src/settings.rs` (`Settings`, `Default`, `normalized`, the unit tests
  `defaults_are_mmes_code_behaviour`, `save_rules`), `bin/touchstone/tests/all/settings.rs`
  (`defaults_are_what_mme_runs_with`, `put_applies_cmd_save_click_rules`),
  `bin/touchstone/tests/all/evaluate.rs`
  (`items_are_classified_the_way_compare_add_item_chooses_a_list`).
- `web/src/lib/monsters.svelte.ts` (`createMonsterFilterStore(storage)`): the pattern for a
  store over `localStorage` that tests can build with a fake or `undefined`.

## Do
Constraints that bite here: no calculated value changes. `POST /api/evaluate/{tab}` keeps
`options.numbers` (the lists' rows) and its tests. The server keeps a character's `extra`
entries as it stores them; only the web stops reading the `Compare` ones. Removal on the server
is the classify handler, its route and its test; nothing in `crates/` changes. Svelte 5 runes,
TypeScript strict. Names other cards call stay: `getCompareStore()`, `has(kind, n)`,
`toggle(kind, n)`, `count`, `lists`, `removeAt`, `clear`, `clearAll`, `CompareKind`,
`COMPARE_KINDS`, `COMPARE_LABEL`.

1. **`compare.ts`** (pure). Keep `COMPARE_KINDS`, `CompareKind`, `CompareLists`,
   `COMPARE_LABEL`, `emptyLists`, `toggled`, `withoutAt`. Delete `ExtraEntry`,
   `COMPARE_SECTION`, `COMPARE_KEY`, `MAX_SAVED`, `parseList`, `formatList`, `readLists`,
   `writeLists`, `ItemKind`, `Classified`, `addEquipped`, `createCompareClient`,
   `compareClient`. Add:
   - `PINS_KEY = 'touchstone.pins'`, `MAX_PINS = 12` (per kind).
   - `sanitizePins(v: unknown): CompareLists`: for each kind the positive whole numbers of the
     stored array, without repeats, the first `MAX_PINS`; anything else is an empty list.
   - `readPins(storage: Pick<Storage, 'getItem'> | undefined): CompareLists` and
     `writePins(storage: Pick<Storage, 'setItem'> | undefined, lists): void`, both inside
     `try`/`catch` (blocked storage means pins last for the page only).
   - `pinToggle(list: readonly number[], n: number): { list: number[]; result: 'pinned' |
     'unpinned' | 'full' }`: on the list takes it off; else appends unless the list already
     holds `MAX_PINS` (`full`, list unchanged); `n <= 0` changes nothing and reports
     `unpinned`.
   - `toFront(list, n): number[]`: `n` first, the rest in order; unchanged when `n` is absent.
   - `pinKindOfItem(it: { item_type: number }): 'weapons' | 'armour' | undefined`: 1 is
     `weapons`, 0 is `armour`, anything else has no list (the rule `CompareAddItem` used).
   - `withEquipped(lists, equipped: readonly number[], items: ReadonlyMap<number, { item_type:
     number }>): CompareLists`: for each equipped number above 0, in slot order, append it to
     its kind's list when it is not there and the list is not full. It never removes.
   - `fullMessage(kind): string`: `Compare holds ${MAX_PINS} ${COMPARE_LABEL[kind]
     .toLowerCase()} at most. Unpin one first.`
   Rewrite the header comment: pins are record numbers per kind, kept in this browser; their
   rows are the list's rows for those records (`options.numbers`).
2. **`compare.svelte.ts`**: `createCompareStore(storage?: Pick<Storage, 'getItem' |
   'setItem'>)`. The lists are `$state`, read once with `readPins` and written with
   `writePins` after every change. Members: `active` and `setActive` (unchanged; U-034b removes
   them), `lists`, `total` (the sum of the four lengths), `count(k)`, `has(k, n)`, `toggle(k,
   n)` returning `pinToggle`'s `result`, `removeAt(k, index)`, `remove(k, n)`, `clear(k)`,
   `clearAll()`, `makeFirst(k, n)` (`toFront`), `pinEquipped(equipped: readonly number[],
   items: ReadonlyMap<number, { item_type: number }>)` (`withEquipped`). `getCompareStore()`
   builds the shared one with `localStorage`, or `undefined` when reading `localStorage`
   throws or it is not defined. The store no longer imports the character store.
3. **`menuactions.svelte.ts`.** Delete `Deps.jump`, the `jump` local, the `compareClient` and
   `getSettingsStore` imports if nothing else uses them, and the `setActive` and `go('/compare')`
   lines. `addToCompare(kind, n): Promise<string | undefined>` is `cmp.toggle(kind, n) ===
   'full' ? fullMessage(kind) : undefined`. `addItemToCompare(n)` finds the item in `await
   api.table('items')` and calls `addToCompare(pinKindOfItem(item), n)` when it has a kind.
   `toggleList` returns what `addToCompare` returns. The cases `saveList` and `monsterList`
   return that string instead of `undefined`, so the menu shows the "full" message.
4. **`contextmenu.ts`**: labels only. In `itemsMenu`: "Unpin from compare" for the
   `REMOVE_ONLY` lists, else "Pin or unpin for compare". In `spellsMenu`: "Unpin from compare"
   for `spellCompare`, else "Pin or unpin for compare". In the monster branch of `auxMenu`:
   `monsters` "Pin or unpin for compare", `monsterCompare` "Unpin from compare", the pane lists
   "Pin for compare". Ids, order and everything else stay.
5. **The detail action** (`components/detail/host.ts`): `compareAction(on, run)` is `{ id:
   'compare', label: on ? 'Pinned' : 'Pin to compare', pressed: on, run }`, and its `run`
   returns what the callback returns (a string is shown beside the buttons: the "full"
   message). In `RecordView.svelte`, for a `slug` that is one of `COMPARE_KINDS`, add to
   `extraActions`, before the copy action, `compareAction(getCompareStore().has(slug, number),
   () => createMenuActions().addToCompare(slug, number))`. In `ExplorerView.svelte` the
   `hostActions` entry keeps its shape; if the toolbar still has a button with
   `data-testid="compare-add"`, delete it (the action row has it).
6. **`EquipPanel.svelte`**: the button `equip-add-compare` reads "Pin what is worn", its
   `title` "Pin the equipped weapon and armour for Compare", and calls
   `getCompareStore().pinEquipped(store.doc.equipped, items)` with `items` a `Map` of `await
   api.table('items')` by number. Restyle nothing else there (U-040 rebuilds the panel). If
   U-040 is already merged and the button is gone, skip this step.
7. **The setting.** Web: remove `jump_to_compare` from `Settings`, `defaultSettings`, the
   draft (`jumpToCompare` in `Draft`, `toDraft`, `draftSettings`, where they still exist), the
   key type of `setToggle` (`ToggleKey` after U-043) and any switch or menu item that flips it
   (`OptionsMenu.svelte`, `components/settings/`); in `options.svelte.ts` remove
   `jumpToCompare` and `toggleJumpToCompare`. Server, `settings.rs`: delete the field, its
   default, and add in its place, as U-003b did for the waypoint interval:
   ```rust
   /// Retired in U-034a. Still read, so a `settings.json` written before then (and a page
   /// loaded before the upgrade) is not refused; never written back.
   #[serde(default, skip_serializing, rename = "jump_to_compare")]
   pub retired_jump_to_compare: Option<serde_json::Value>,
   ```
   `Default` and `normalized` set it to `None`. Update the unit tests of that file where they
   name the field.
8. **Reset.** If `options.svelte.ts` still has `resetAllCharacterFields`: delete the second
   question ("Clear saved weapon, armour, spell, and monsters lists? ...") and the `readLists`
   and `writeLists` lines; pins are not the character's and a reset leaves them alone. Drop the
   `cmp` dependency of the options store if nothing else uses it.
9. **Server removal.** Delete `bin/touchstone/src/compare.rs`, `pub mod compare;` in `lib.rs`,
   the `compare` import and the route `/api/compare/classify` in `api.rs`.
10. **Tests.**
    - `compare.test.ts`: keep 'takes a record off when it is already there and puts it on the
      end otherwise' and 'removes one entry by position'. Delete `describe('saved list text')`,
      `describe('the lists in the character')`, `describe('classify client')` and 'adds
      equipped weapons and armour to their lists and ignores the rest'. Add: 'repairs what
      storage holds' (`sanitizePins` on a string, on `{ weapons: [3, 3, -1, 2.5, '4', 7] }`
      giving `[3, 7]`, and on thirteen numbers giving twelve); 'reads and writes the pins'
      (a `Map`-backed fake storage round-trips; a storage that throws reads as empty and
      writing does not throw); 'pins up to twelve a kind' (`pinToggle` appends, removes,
      reports `full` at twelve and leaves the list alone); 'moves a pin to the front'; 'tells
      a weapon from armour by item type' (1, 0, 8); 'pins what is worn and unpins nothing'
      (`withEquipped` with a weapon, two armour pieces one already pinned, a slot of 0 and an
      item of another type; running it twice gives the same lists).
    - `compare.store.test.ts`: rewrite on `createCompareStore(fake)`: 'keeps the pins in the
      browser' (toggle, `has`, `count`, `total`; a second store on the same fake storage reads
      them back); 'unpins one, clears a kind or everything'; 'reports a full kind'; 'makes a
      pin the first'; 'pins what is worn'; 'works without storage'
      (`createCompareStore(undefined)`); keep 'tells which sub-tab is showing'. No test builds
      a character store any more.
    - `menuactions.test.ts`: the fake `cmp.toggle` returns `'pinned'`. Keep 'adds a record to
      its compare list, and removes the selected entry from a compare list'. Delete 'opens the
      Compare tab after an add, not a removal, when Jump to Equip/Lists on Add is checked'.
      Add 'says so when a kind is full' (a `toggle` that returns `'full'` makes
      `run('saveList', { list: 'weapons', number: 9 })` resolve to `fullMessage('weapons')`).
    - `contextmenu.test.ts`: update the label expectations of step 4 (in 'weapons get ...',
      'armour ...', 'compare lists can only remove', 'shows all ... items; the first depends on
      the list', 'monster lists', 'pane lines swap the re-calculation for the counters
      finder'); nothing else in those tests changes.
    - `host.test.ts`: `compareAction(true, f)` is pressed and reads "Pinned";
      `compareAction(false, f)` reads "Pin to compare" and its `run()` returns what `f` returns.
    - `options.store.test.ts` (only the parts that still exist): `createCompareStore(undefined)`
      in `setup`; 'Reset All Character Fields ...' asserts one question and no change to
      `x.cmp.lists`; delete the jump half of 'the two checked items persist ...'.
    - `settings.test.ts` and any other web test that lists the settings keys: drop
      `jump_to_compare`.
    - `bin/touchstone/tests/all/settings.rs`: `defaults_are_what_mme_runs_with` asserts
      `v.get("jump_to_compare").is_none()`; `put_applies_cmd_save_click_rules` keeps
      `"jump_to_compare": true` in the body it sends (it must still be accepted) and asserts
      the reply has no such key; new `a_stored_jump_to_compare_is_read_and_dropped`: write
      `{"monster_sim_rounds": 750, "jump_to_compare": true}` to `settings.json` in a temp dir,
      build the router, `GET /api/settings` is 200 with `monster_sim_rounds` 750 and no
      `jump_to_compare`; `PUT` the reply back; the file on disk then does not contain the text
      `jump_to_compare`.
    - `bin/touchstone/tests/all/evaluate.rs`: delete
      `items_are_classified_the_way_compare_add_item_chooses_a_list`; add
      `compare_classify_is_gone` (`POST /api/compare/classify` with `{"items": [1]}` is 404).
      The three `a_compare_list_...` and `a_monster_compare_list_...` tests stay untouched.
11. **Docs.** `docs/design.md`: where the Web UI paragraph says "a compare pane", say that
    compare pins are kept per browser (`touchstone.pins`) and shown from `options.numbers`; in
    the `GET/PUT /api/settings` bullet drop the jump setting if it is named.
    `docs/differences.md`: in the bullet about the two checked items (`jump_to_compare`,
    `shops_first`), remove the jump half and add: MME's "Jump to Equip/Lists on Add" has no
    counterpart; an old `settings.json` that holds the key is read and the value ignored. Add a
    bullet under the same heading: MME keeps the four compare lists in the character file;
    touchstone keeps pins per browser, at most twelve a kind, and no longer reads a
    character's `Compare` entries (the server still stores them with the character).

Test ids. Kept: `action-compare`, `compare-nav-<kind>`, `compare-clear-all`, `compare-remove`,
`compare-clear`, `compare-empty`, `equip-add-compare`, `menu-saveList`, `menu-monsterList`.
Removed: `compare-add` if it was still there, and the Options item for the jump setting. No file
under `web/scripts/` names any of them.

Decisions
- Pins are per browser, not per character: the active character is often a realm character,
  which is read-only and has no file to carry lists; and the same shortlist is usually compared
  for more than one character.
- Existing `[Compare]` lists in saved characters are not imported: John does not run MME-era
  setups (decision 2 of the brief). The entries stay in the files untouched.
- Twelve pins a kind: more columns than that do not fit a side-by-side table (U-034b), and MME's
  101 was a file-format limit.
- "Pin what is worn" only adds. MME toggled, so a second press unpinned the same gear.
- The store keeps its module and function names (`compare`, `getCompareStore`, `toggle`,
  `has`) because the detail cards running in the same wave call them.
- The item kind comes from the items table the browser already caches, so the classify route
  has no caller left.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone a_stored_jump_to_compare_is_read_and_dropped`,
  `cargo test -p touchstone compare_classify_is_gone` and
  `cargo test -p touchstone a_compare_list_holds_the_explorer_rows_of_its_records` pass.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/compare.test.ts src/lib/compare.store.test.ts src/lib/menuactions.test.ts src/lib/contextmenu.test.ts src/lib/components/detail/host.test.ts)` passes.
- `test ! -e bin/touchstone/src/compare.rs` succeeds.
- `grep -rn "compare/classify\|compareClient\|readLists\|writeLists\|jumpToCompare\|Save List\|Monster List" web/src bin/touchstone/src` prints nothing.
- `grep -rn "jump_to_compare" web/src bin/touchstone/src` prints only the `rename` attribute line in `settings.rs`.
- `grep -c "touchstone.pins" web/src/lib/compare.ts` prints `1`.
- `git diff --stat main -- crates fixtures` is empty.

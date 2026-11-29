---
id: U-003d
title: Remove the Item Manager
model: sonnet
phase: 7
depends: [U-003a, U-003c]
touches:
  - bin/touchstone/src/item_manager.rs
  - bin/touchstone/src/paste.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/tests/all/item_manager.rs
  - bin/touchstone/tests/all/paste.rs
  - bin/touchstone/tests/all/main.rs
  - web/src/lib/itemmanager.ts
  - web/src/lib/itemmanager.svelte.ts
  - web/src/lib/itemmanager.test.ts
  - web/src/lib/itemmanager.store.test.ts
  - web/src/lib/components/character/ItemManagerPanel.svelte
  - web/src/lib/components/character/SandboxView.svelte
  - web/src/lib/components/paste/PasteDialog.svelte
  - web/src/lib/paste.ts
  - web/src/lib/paste.svelte.ts
  - web/src/lib/paste.test.ts
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
  - web/src/lib/contextmenu.ts
  - web/src/lib/contextmenu.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - docs/design.md
  - docs/differences.md
---

## Goal
The Item Manager is gone: the panel under the Sandbox's equipment, the "Add to Item Manager" and
"Set Row(s) to This Shop" context-menu items, the Item Manager table in the paste preview, the five
`/api/item-manager/*` routes and their handlers and tests. Pasting a character still works and still
records what the character carries, because that changes its weight and abilities; the preview now
says so in two lines. One of the U-003 cut-list cards (`docs/ui-overhaul.md`, "Cut list"); it also
removes two of the right-click-only actions of F8.

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Cut list".
- `bin/touchstone/src/item_manager.rs` whole; `bin/touchstone/src/paste.rs` from the top to
  `character_route` (`Asker`, `RowJson`, `row_to_json`, `row_from_json`, `sort_by_value_desc`,
  `PasteCharacterRequest`, `PasteCharacterResponse`, `rows_from_stacks`, `add_rows_by_item`,
  `paste_character`); `bin/touchstone/src/api.rs` (`router`).
- `bin/touchstone/tests/all/item_manager.rs` whole; `bin/touchstone/tests/all/paste.rs`: the
  `pub(crate)` helpers (`char_world`, `fixture`, `app_for`, `post`) and the test names.
- `web/src/lib/paste.ts` whole, `web/src/lib/paste.svelte.ts`,
  `web/src/lib/components/paste/PasteDialog.svelte` (the character tab, `preview`, `apply`).
- `web/src/lib/itemmanager.svelte.ts` (to see what the page did with the answers),
  `web/src/lib/components/character/SandboxView.svelte`.
- `web/src/lib/contextmenu.ts` whole, `web/src/lib/menuactions.svelte.ts` whole,
  `web/src/lib/options.svelte.ts` (`resetAllCharacterFields`).

## Do
Constraints: nothing in `crates/` changes (`touchstone_rules::item_manager`, `game_text` and
`fixtures/rules/item_manager.json` stay with their tests). `POST /api/paste/character` keeps its
request and response exactly: `fixtures/rules/paste_char.json` cases send `rows` and the tests pin
the answer. `carried` and `stash` stay on the character document and keep feeding the evaluation
(`CharacterDto::gear_rows`); no evaluated value changes.

1. **Server.** Delete `bin/touchstone/src/item_manager.rs`, `pub mod item_manager;` in `lib.rs`,
   and in `api.rs` the five `/api/item-manager/{rows,action,delete,copy,add}` routes and
   `item_manager` in the `use crate::{...}` list. In `paste.rs` delete `add_rows_by_item` (its only
   caller is gone), then any other `pub(crate)` item or import the compiler reports as unused
   (`Asker`, `row_to_json`, `row_from_json`, `rows_from_stacks` and `sort_by_value_desc` are all
   still used by `paste_character` and stay; `use touchstone_rules::item_manager;` stays for
   `item_manager::gear_rows`). Everything else stays, including
   `character.set_saved_from_rows(&rows)` at the end of `paste_character`.
   In the module comment and the field comments say "the item list" where they say the page holds
   an Item Manager.
2. **Server tests.** Move from `tests/all/item_manager.rs` into `tests/all/paste.rs`: the helper
   `row` (rename it `im_row`), `a_paste_saves_its_carried_and_stash_rows`, `put_hide` and
   `paste_rows_follow_the_hide_record_numbers_setting`, unchanged apart from the rename and from
   building the app with `app_for(char_world(&fixture("paste_char")["header"]["data"]))` where the
   old file called its own `app()`. Then
   delete `tests/all/item_manager.rs` and `mod item_manager;` in `tests/all/main.rs`. Add to
   `tests/all/paste.rs` `item_manager_routes_are_gone`: POST `{}` to each of the five removed
   paths with `post` (on an app from `app_for`) and assert `StatusCode::NOT_FOUND`. The eight
   tests of the old file that drive `/api/item-manager/*` are not moved: their rules stay pinned by
   `fixtures/rules/item_manager.json` in the rules crate.
3. **Web: delete** `itemmanager.ts`, `itemmanager.svelte.ts`, `itemmanager.test.ts`,
   `itemmanager.store.test.ts`, `components/character/ItemManagerPanel.svelte`.
4. **`paste.ts`.** Delete `SubCell`, `ItemRow`, `rowCells`, `rows?` from `CharacterPasteRequest`,
   and `sort_after` and `rows` from `CharacterPasteResponse` (the server still sends them; the page
   does not read them). In `characterChanges`, after the "Use extra weight" line and before
   "Learned spells", add:
   ```
   const count = (l?: { item: number; qty: number }[]) => (l ?? []).reduce((n, s) => n + s.qty, 0);
   add("Carried items", count(before.carried), count(after.carried));
   add("Stashed items", count(before.stash), count(after.stash));
   ```
5. **`paste.svelte.ts`.** Remove `rows` and `setRows`; the store keeps `partyFilter` and
   `setPartyFilter` (U-003e deletes the file). Fix the header comment.
6. **`PasteDialog.svelte`.** Remove the `rowCells` import, `rows: paste.rows...` from the request in
   `preview`, `paste.setRows(r.rows)` in `apply`, and the whole "Item Manager" table block
   (`data-testid="paste-rows"`). Nothing else in the dialog changes in this card.
7. **`SandboxView.svelte`.** Remove the `ItemManagerPanel` import and its `<section>`. The button
   `data-testid="char-paste"` keeps its id and handler; its text becomes "Import from game text".
8. **`options.svelte.ts`.** Remove the `getPasteStore`/`PasteStore` import, `paste` from
   `OptionsDeps` and from the store, and `paste.setRows([])`. The second question's text becomes
   `'Clear saved weapon, armour, spell, and monsters lists?'`; the doc comment drops "the Item
   Manager emptied". (A new character from `chars.startNew()` already has empty `carried` and
   `stash`.)
9. **`contextmenu.ts`.** Remove `'itemManager'` and `'itemManagerLoc'` from `MenuList`, `LV_NAME`
   and `ITEMS_LISTS`; `'addToItemManager'`, `'addShopItems'` and `'setShop'` from `ActionId`;
   `NO_SHOP_ASSIGN` and `NO_ADD_SHOP_ITEMS`; the `addToItemManager` entries of `itemsMenu`,
   `otherItems` and the `spellLoc`/`spellCompareLoc` branch; the `shopDetail` and `itemManagerLoc`
   cases (shop stock lines then get the default pair).
10. **`menuactions.svelte.ts`.** Remove the `createItemManager` import, `addToItemManager`, its
    case, the `itemManager` branch of `saveList`, and `numbers` and `rows` from `MenuTarget` (only
    the Item Manager's multi-selection set them): `equip` runs on `n`, `linesFor` always sends
    `[rowOf(t)]`. Fix the header comment.
11. **Web tests.**
    - `paste.test.ts`: remove `rowCells` and its test 'reads the visible cells of an Item Manager
      row'; drop `sort_after` and `rows` from the `done()` helper; add 'counts carried and stashed
      items in the preview': `characterChanges` of a character with no stacks against one with
      `carried: [{item: 5, qty: 2}, {item: 9, qty: 1}]` and `stash: [{item: 7, qty: 4}]` contains
      `{label: "Carried items", before: "0", after: "3"}` and
      `{label: "Stashed items", before: "0", after: "4"}`, and neither line when the stacks are equal.
    - `options.store.test.ts`: remove the `createPasteStore` import and `paste` from `setup`;
      'Reset All Character Fields blanks the character and the Item Manager, and keeps the lists on
      No' is renamed '... blanks the character and keeps the lists on No', uses the new question
      text, and loses the `x.paste` lines.
    - `contextmenu.test.ts`: weapons are five items (Equip / Unequip Item, Add/Remove Save List,
      Copy Name(s) to Clipboard, Copy Details to Clipboard, Set Combat Backstab Weapon); armour the
      first four; delete "the Item Manager's menu does not offer Add to Item Manager" and 'the Item
      Manager reference list sets a shop'; 'shop stock lines' expects the plain pair; 'reference
      lists copy text' expects `['Copy Text to Clipboard']` for `spellLoc` and `spellCompareLoc`
      too (rename it 'reference lists copy text'); 'sundry items copy the chest' expects three
      items for `otherItems`; `menuKind` loses its two Item Manager lines.
    - `menuactions.test.ts`: no test names the Item Manager; it must still pass unchanged.
12. **Docs.** `docs/design.md`: replace the section "## Item Manager (P4-19)" with
    "## Carried items" and two sentences: a character's `carried` and `stash` lists come from a
    pasted inventory (`POST /api/paste/character`) or a realm character; `carried` feeds
    `refresh_all` through `gear_rows`, which is how carried items count for abilities and
    encumbrance; there is no editor for them (the Item Manager was removed in U-003d). In "Context
    menus and clipboard" nothing names it. `docs/differences.md`: replace the body of
    "## Item Manager (P4-19)" with: "Removed in U-003d; `touchstone_rules::item_manager` and its
    fixture stay." and keep, reworded for the paste endpoint only, the bullet about a quantity past
    32767 leaving the saved lists as they were.

Test ids. Removed: `item-manager`, every `im-*` id, `paste-rows`, `menu-addToItemManager`,
`menu-setShop`. Kept: every other `paste-*` id, `char-paste`, the other `menu-*` ids. No
`web/scripts/*.cjs` uses a removed id.

Decisions
- The paste endpoint's wire format is frozen, `rows` included, because the parity fixtures drive it;
  only the page stops sending and reading rows. Without `rows` the server rebuilds the list from the
  character's `carried` and `stash`, the path `paste_rows_follow_the_hide_record_numbers_setting` pins.
- `carried`/`stash` stay in the document. The Sandbox then has no editor for them, so the paste
  preview gains the two count lines; listing them on the sheet and a "clear carried items" action
  belong to U-040 (noted in the PR body under `## Follow-ups`).
- The "Paste character" button is renamed here; the dialog's own title changes in U-003e.
- `DataGrid.svelte`'s `multiSelect`, `selectedIds` and `onSelectionIds` props lose their only user
  and stay: the grid is U-012's.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `tools/guard.sh` pass; `cargo test -p touchstone item_manager_routes_are_gone`,
  `cargo test -p touchstone a_paste_saves_its_carried_and_stash_rows` and
  `cargo test -p touchstone paste_character_matches_fixture_cases` pass.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/paste.test.ts src/lib/contextmenu.test.ts src/lib/options.store.test.ts)` passes.
- `grep -rnE "item-manager|itemmanager|[iI]temManager|setShop|addShopItems" web/src bin/touchstone/src/api.rs bin/touchstone/src/lib.rs` prints nothing,
  and `grep -n "item_manager" bin/touchstone/src/api.rs bin/touchstone/src/lib.rs bin/touchstone/tests/all/main.rs` prints nothing.
- `grep -rn "paste-rows\|rowCells\|setRows" web/src` prints nothing.
- `ls bin/touchstone/src/item_manager.rs bin/touchstone/tests/all/item_manager.rs 2>/dev/null | wc -l` prints `0`.
- `git diff --stat main -- crates fixtures` is empty.

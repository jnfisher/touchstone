---
id: U-040d
title: Spells section on the character sheet in place of the Spell Book
model: sonnet
phase: 7
depends: [U-040c, U-021, U-033b, U-042]
touches:
  - web/src/lib/sheetspells.ts
  - web/src/lib/sheetspells.test.ts
  - web/src/lib/spelltools.ts
  - web/src/lib/spelltools.test.ts
  - web/src/lib/spellbook.svelte.ts                        # deleted
  - web/src/lib/builder.ts
  - web/src/lib/builder.test.ts
  - web/src/lib/api.ts
  - web/src/lib/api.test.ts
  - web/src/lib/components/SpellBookDialog.svelte          # deleted
  - web/src/lib/components/ExplorerView.svelte             # only the Spell book button and its imports
  - web/src/lib/components/detail/kinds/classes.ts
  - web/src/lib/components/character/SheetSpells.svelte
  - web/src/lib/components/character/SandboxSheet.svelte
  - web/src/lib/components/character/RealmSheet.svelte
  - web/src/routes/+layout.svelte                          # only the SpellBookDialog import and element
  - bin/touchstone/src/spell_tools.rs
  - bin/touchstone/src/class_race_builder.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/tests/all/class_race_builder.rs
  - web/scripts/spell-tools-shots.cjs
  - docs/design.md
  - docs/differences.md
---

## Goal
Each character sheet has a "Spells" section: the spells the character has learned, and on
request the spells its class can cast at its level (or at every level), in the same grid and
with the same right-click menu the Spell Book window had. The Spell Book dialog, its opener on
the Spells list, the class page's "Spell book" action and the two endpoints only they used are
removed. Last of four cards for U-040; closes the cut-list row "Spell Book dialog".

## Read
- `docs/ui-overhaul.md`: "What does not change", "Cut list" (the Spell Book row).
- `web/src/lib/components/SpellBookDialog.svelte` whole (the request it sends, how it builds
  the columns with `toColDefs`, the `spellBook` context menu, the sort), as earlier cards left
  it (U-011a changed `open`, U-012 the `toColDefs` call).
- `web/src/lib/spelltools.ts`: from `BookForm` to the end; `spelltools.test.ts`,
  `describe('the Spell Book window')`.
- `web/src/lib/api.ts`: `SpellBookRequest`, `SpellBookList`, `SpellBookClass`, `SpellBookCopy`,
  `BuilderSpellbook`, and `spellBookList`, `spellBookClass`, `spellBookCopy`,
  `builderSpellbook` in `createApi`; `ClassRec` (`magery_type`, `magery_lvl`).
- `crates/touchstone-rules/src/spell_book.rs`: `uses_character` and `list_spells` (what the
  request fields decide; do not edit).
- `bin/touchstone/src/spell_tools.rs`: `book_route`, `class_route`, `copy_route` and their
  types. `bin/touchstone/src/class_race_builder.rs`: `spellbook_route`, `SpellbookJson`.
  `bin/touchstone/tests/all/class_race_builder.rs`: `buttons_follow_the_selection`.
- Where the dialog is opened and mounted: `grep -rnE "spellBook\b|SpellBookDialog|spellbook\.svelte|spell-book-open|bookSeed|spellbookNote|builderSpellbook" web/src web/scripts`
  (after U-021 and U-033b, which this card depends on: `routes/+layout.svelte`, the
  `spell-book-open` button U-010a put in `ExplorerView.svelte` and U-021 moved into the filter
  bar's actions there, `components/detail/kinds/classes.ts` of U-033b, which replaced
  `ClassRaceBuilder.svelte`, and `web/scripts/spell-tools-shots.cjs`. `contextmenu.ts`,
  `contextmenu.test.ts` and `menuactions.svelte.ts` also match `spellBook`: that is the name
  of the menu list, which stays. `controls-legacy.ts` and `shell.test.ts` name
  `SpellBookDialog.svelte` and `tools-spell-book` on purpose and are not edited).
- `web/src/lib/components/character/SandboxSheet.svelte`, `RealmSheet.svelte`,
  `SheetSection.svelte`; `web/src/lib/components/detail/index.ts` (`ChipList`);
  `web/src/lib/recordurl.ts` (`recordPath`); `web/src/lib/contextmenu.ts` (`buildMenu`, the
  list `spellBook`) and `web/src/lib/components/RowContextMenu.svelte`.

## Do
Constraints that bite here: the list of spells and every cell come from the two requests the
dialog made (`POST /api/spell-book/list`, then `POST /api/evaluate/spells` with `numbers`);
nothing is worked out in the browser. `crates/` is not edited: `touchstone_rules::spell_book`
and `class_race_builder` keep all their functions and fixture tests; only `bin/touchstone`
handlers, their routes and their endpoint tests go. Svelte 5 runes, TypeScript strict, shared
controls only in the new component, AG Grid through `DataGrid`, colours from theme tokens.

1. **`web/src/lib/sheetspells.ts`** (pure):
   `sheetBookRequest(doc: Pick<CharacterDoc, 'class' | 'level' | 'alignment'>, cls:
   Pick<ClassRec, 'magery_type' | 'magery_lvl'> | undefined, boxes: SpellBookClass | undefined,
   everyLevel: boolean): SpellBookRequest | undefined`. `undefined` while `doc.class` is null.
   Otherwise: `class` the character's; `level` `'999'` with `everyLevel`, else
   `String(doc.level)`; `alignment` `doc.alignment`; `magery` `boxes?.magery ?? 0` and
   `magery_level` `boxes?.magery_level ?? 0` (what picking the class set in the window's two
   boxes); `filter_on: true`; `global_level` `String(doc.level)`; `global_class` the
   character's class; `char_magery` `cls?.magery_type ?? 0`; `char_magery_level`
   `Math.min(cls?.magery_lvl ?? 0, 3)`. This is the request the window sent with its class,
   level and alignment set to the character's and the filter mirroring the character.
2. **`character/SheetSpells.svelte`.** Props `{ doc: CharacterDoc | undefined; learned: {
   number: number; name?: string }[]; chars?: CharacterStore }`. Root
   `data-testid="sheet-spells-body"`. `chars` is the store the row menu's actions edit ("mark
   as learned", "set as a bless spell"): the menu is `createMenuActions(chars ? { chars } :
   {})`, so on the Sandbox sheet it edits the Sandbox even while a realm character is the
   active one; without it the menu acts on the active character, as on the lists.
   - Learned: a `ChipList` (`data-testid="sheet-spellbook"` on its wrapper) of the learned
     spells, each with `href` `recordPath('spells', number)`; a name that is missing is looked
     up in `api.table('spells')` (asked only when some entry has no name); with none, the muted
     line "No spells learned."
   - `Button variant="outline" size="sm" data-testid="sheet-spells-list"` "List the spells this
     class can cast"; once pressed the list is shown and follows the character. Beside it a
     `Switch` "Every level" (`data-testid="sheet-spells-all"`).
   - The list, while on: an `$effect` (200 ms pause, a late answer dropped) that reads
     `api.table('classes')` once, asks `api.spellBookClass(doc.class)` (kept per class; a
     failed read counts as no boxes), then `api.spellBookList(sheetBookRequest(...))`; with no
     spells the table is empty, otherwise
     `evaluateClient.evaluate('spells', evaluateBody(out.uses_character ? $state.snapshot(doc)
     : undefined, { ...DEFAULT_FILTER, use_character: true }, { numbers: out.spells }))`.
   - It renders, in a `h-96` box, the `RowContextMenu` and `DataGrid` exactly as the dialog
     does (same `toColDefs` call with the level column sorted ascending or descending by
     `sort_ascending`, `storageKey="spell-book"`, the `spellBook` menu through
     `createMenuActions`, `onRowDoubleClick` opening `recordPath('spells', r.number)`), a count
     line `data-testid="sheet-spells-count"` ("{n} spells"), the error in `role="alert"`, and
     for an empty answer `data-testid="sheet-spells-empty"` "No spells for this class at this
     level." Without a class (`doc` undefined or `doc.class === null`) the button and the
     switch are disabled and the line reads "Pick a class to list its spells."
3. **The two sheets.** A stored character's `learned_spells` is padded with zeros to 100
   entries (the server's `normalized`), so the Sandbox reads it through `const learned =
   $derived(store.doc.learned_spells.filter((n) => n > 0))`. `SandboxSheet.svelte`: after the
   "Gear Planner" section, `<SheetSection title="Spells" testid="sheet-spells"
   count={learned.length}><SheetSpells doc={store.doc} learned={learned.map((number) => ({
   number }))} chars={store} /></SheetSection>`. `RealmSheet.svelte`: the "Spellbook" section
   becomes the same section with `count={detail.spellbook.length}`, `doc={input}`,
   `learned={detail.spellbook.map((s) => ({ number: s.spell, name: s.name }))}` and no
   `chars`; "Active spells and abilities" stays as it is.
4. **Remove the dialog.** Delete `SpellBookDialog.svelte` and `spellbook.svelte.ts`. Remove
   the import and `<SpellBookDialog />` from `+layout.svelte`, and the `spell-book-open` button
   with its `spellBook` import from where the grep finds it. In
   `components/detail/kinds/classes.ts`: `classActionList(false)`, delete the `spellbook` run
   and the imports it alone used (`classActionList` and its test stay as U-033b wrote them).
5. **Client leftovers.** `spelltools.ts`: delete `BookForm`, `bookSeed`, `barIsOn` and
   `bookRequest` and the type imports only they used (`BuilderSpellbook`, `SpellBookRequest`,
   `GlobalFilter` if nothing else in the file reads it); `MAGERY_NAMES`, `MAGERY_LEVELS`,
   `isTextColumn` and the rest stay.
   `builder.ts`: delete `spellbookNote`. `api.ts`: delete `spellBookCopy`, `SpellBookCopy`,
   `builderSpellbook`, `BuilderSpellbook`; `spellBookList`, `spellBookClass` and their types
   stay.
6. **Server.** `spell_tools.rs`: delete `copy_route`, `CopyBody`, `CopyResponse` and the
   imports only they used. `class_race_builder.rs`: delete `spellbook_route`, `SpellbookJson`
   and their imports. `api.rs`: delete the routes `/api/spell-book/copy-global` and
   `/api/class-race-builder/spellbook`. In `tests/all/class_race_builder.rs`,
   `buttons_follow_the_selection` keeps its `equip` call and loses the three `spellbook`
   calls. `book_route`, `class_route` and `spell_book_agrees_with_the_oracle` are untouched.
7. **Scripts.** Delete the Spell Book block of `web/scripts/spell-tools-shots.cjs` (from the
   `spell-book-open` click, which U-010a put in place of the `tools-spell-book` click, to the
   `book-close` click). No other script names the dialog (checked when this card was
   reviewed; the "Done when" grep proves it).
8. **Tests.**
   - New `web/src/lib/sheetspells.test.ts`: 'asks for the character's class, level and
     alignment' (a level 30 good Mage with boxes `{ magery: 1, magery_level: 3 }` and class
     magery 1 / 5 gives exactly `{ class, level: '30', alignment: 1, magery: 1, magery_level:
     3, filter_on: true, global_level: '30', global_class: class, char_magery: 1,
     char_magery_level: 3 }`); 'every level asks at 999 and keeps the character's own level
     for the filter'; 'a class with no magic sends zeros'; 'nothing to ask without a class'.
     In the same file, a source check with `import.meta.glob('/src/lib/components/character/*.svelte',
     { query: '?raw', import: 'default', eager: true })`: 'the Sandbox lists only real
     learned spells' (`SandboxSheet.svelte` contains `learned_spells.filter(`).
   - `spelltools.test.ts`: in `describe('the Spell Book window')` delete the three cases about
     `bookSeed`, `barIsOn` and `bookRequest`; 'sorts Name, Short, Magery and Detail as text'
     stays.
   - `builder.test.ts`: delete 'words the Spellbook button like MME'. `api.test.ts`: delete
     the `builderSpellbook` call and its expectation.
9. **Docs.** `docs/design.md`, "Web UI": at the end of the `**Characters.**` paragraph
   (U-040a's and U-040b's; no other paragraph of the section) one sentence on the Spells
   section and its two requests. "Server and API" lists neither removed endpoint and is not
   edited. `docs/differences.md`, "Spell tools, Spell Book and
   chests (P4-32)": add a line saying the Spell Book is no longer a window: the character
   sheet asks the same list for the sheet's own class, level and alignment, so MME's free
   choice of class, magery and level in that window, "Use filter bar" and the builder's
   Spellbook button have no counterpart.

Test ids. Kept: `sheet-spellbook` (the learned spells). New: `sheet-spells`,
`sheet-spells-body`, `sheet-spells-list`, `sheet-spells-all`, `sheet-spells-count`,
`sheet-spells-empty`. Removed: `spell-book`, `book-class`, `book-level`, `book-alignment`,
`book-magery`, `book-magery-level`, `book-copy-filter`, `book-list`, `book-close`,
`book-empty`, `book-count`, `spell-book-open`, `action-spellbook`.

Decisions
- The section asks for the sheet's character only. "What would another class learn" is
  answered by giving the Sandbox that class and level; the window's five free boxes are not
  rebuilt.
- The list is asked for on a button, as the window asked on "List Spells": three requests per
  sheet visit for a list most classes do not need would be waste. The learned spells show at
  once.
- `filter_on` is always true here (the sheet is the character), so the level column sorts
  highest first, as MME sorts it with the global filter on.
- The class page loses its "Spell book" action with the window it opened; the build numbers
  and exp table of U-033b stay.
- `/api/spell-book/class` stays: the magery boxes a class sets are an MME rule
  (`cmbClass_Click`), and the request must send what that rule gives.
- "Clear learned spells" stays where U-010a put it (the Sandbox toolbar).
- This card waits for U-042 although they share no logic: both edit `+layout.svelte` (that
  card takes the bare `/map` branch out, this one the Spell Book dialog's mount and import)
  and `docs/differences.md`.
- `bin/touchstone/src/api.rs` is also edited by A-003a, which may be in flight beside this
  card: here only the two removed route lines go (the `use crate::{..}` list keeps
  `spell_tools` and `class_race_builder`); A-003a adds two route lines above `/api/{table}`.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass; `git diff --name-only "$BASE" -- crates/ fixtures/`
  and `git status --porcelain -- crates/ fixtures/` print nothing.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/sheetspells.test.ts src/lib/spelltools.test.ts src/lib/builder.test.ts src/lib/api.test.ts src/lib/controls.test.ts)` passes.
- `test ! -e web/src/lib/components/SpellBookDialog.svelte && test ! -e web/src/lib/spellbook.svelte.ts` succeeds.
- `grep -rnE "SpellBookDialog|spellbook\.svelte|spell-book-open|bookSeed|bookRequest|spellbookNote|builderSpellbook|spellBookCopy|tools-spell-book|book-list" web/src web/scripts --exclude=controls-legacy.ts --exclude=shell.test.ts`
  prints nothing (the two excluded files name deleted things on purpose: the legacy list keeps
  `SpellBookDialog.svelte`, and U-010a's lint bans `tools-spell-book`).
- `grep -rn "copy-global\|class-race-builder/spellbook" bin/touchstone web/src` prints nothing;
  `grep -c "spell-book/list\|spell-book/class" bin/touchstone/src/api.rs` prints `2`.
- `grep -c "<SheetSpells" web/src/lib/components/character/SandboxSheet.svelte web/src/lib/components/character/RealmSheet.svelte`
  prints `1` for each file.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/character/SheetSpells.svelte` prints nothing.

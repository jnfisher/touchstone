---
id: U-057
title: Words for the monster detail's calculated lines; Try again for a list that failed to build
model: opus
phase: 7
depends: [U-056]
touches:
  - web/src/
  - web/scripts/                       # the browser check, if a flow or id is added
  - bin/touchstone/tests/              # one test that lists the labels the server sends
  - fixtures/                          # the list of labels, shared by that test and the web's
  - docs/design.md
  - docs/testing.md
---

## Goal
Two leftovers from the phase 7 notes in `tasks/STATUS.md`:

1. The monster detail's calculated sections (Damage, Scripting, Lair, Reachability) print MME's
   shorthand labels as the server sends them: `AVG DMG/mob`, `AVG DMG/clear`, `ACC Maj/Max`,
   `AVG BS Defense`, `Effective MagicLVL`, `Scripting vs MOB`, `Damage vs Mob` and others. They
   read in full words, as the list columns do since U-052a.
2. A list whose first build request fails shows "The build failed" with no way to ask again
   but a reload or a filter change. It gets a Try again button.

## Read
- `docs/ui-overhaul.md` ("What does not change": calculated values and MME's text are not
  changed on the server), finding F12, and CLAUDE.md rules 3 and 4.
- `web/src/lib/wording.ts` and `wording.test.ts` (U-052a: the words for columns, and the lint
  that keeps MME shorthand out of the web's own strings).
- `web/src/lib/components/detail/LinesTable.svelte`, `detail/view.ts` (`groupLines`,
  `LINE_SECTION_TITLE`), `web/src/lib/monsterdetail.ts` (`CALC_SECTIONS`, `calcLines`),
  `detail/monster/MonsterDetail.svelte`, `detail/GenericBody.svelte` (the other user of
  `LinesTable`).
- `crates/touchstone-rules/src/detail/monster.rs` from the first line of the damage section
  to the end: every `lv.add("...")` label and every fixed cell text of the damage, scripting,
  lair and reach sections, and the conditions each appears under (no character, a character, a
  party, vs Mob, backstab, a lair monster, a monster with no lair).
- `bin/touchstone/tests/all/structured.rs` and `panes.rs` for how a test loads the stock
  database and asks for a monster's pane.
- `web/src/lib/components/ExplorerView.svelte`: the evaluate `$effect`, `evalError`, and the
  three states at the bottom of the file; `web/src/lib/components/state/ErrorState.svelte`;
  `web/src/lib/components/compare/ComparePage.svelte` for an inline error above a kept table.

## Do
1. **Survey.** List every label and every fixed (no number in it) cell text the server can
   send in the four calculated sections, from the Rust source, and confirm against the running
   server over all stock monsters in at least these states: no character, a character, a
   party of two, the weapon list's vs Mob choice if it changes the pane. Keep the list for the
   PR body.
2. **Words.** In `web/src/lib/wording.ts` add the words for those lines: a table from the
   server's exact label to `{ label, hint? }`, and a function `lineWording(section, label)`
   that returns the entry or the label unchanged. A label with a variable part (a number, a
   name) is matched by a pattern, not by listing every value. Write the words as U-052a did:
   full words, sentence case, the unit where it helps. Read the code to know what each figure
   is before naming it, and put what it means in the hint when the label alone cannot say it.
   Fixed cell texts that name MME's chrome are reworded the same way, through a second small
   table: "(global filter inactive. default stats used.)" has no global filter to name any
   more (say what is true now: no character is in use, so default stats were used), and
   "(double-click to compute)" is a button here. Cell text with a figure in it is never
   changed, and neither is the text "Copy details" copies (that stays MME's).
3. **Use them.** `LinesTable` shows `lineWording(...)` for the lines of the calculated
   sections, with the hint on a `HintTerm` as the columns do. `GenericBody` keeps the server's
   labels (it shows MME's whole pane for kinds with no structured view) unless the same
   wording is plainly right there too; say which you chose. Test ids, the context menu's line
   index and the tones do not change.
4. **Keep them in step.** A new server label must not reach the screen as shorthand unnoticed:
   - a test in `bin/touchstone/tests/all/` collects the distinct labels (digits normalised) of
     the four sections over the stock monsters in the states of step 1 and compares them with a
     sorted list in a fixture file under `fixtures/` (say on the line above where the expected
     value comes from; give the test a way to print the new list when it differs);
   - a web test reads the same file and fails for any label `lineWording` returns unchanged
     that is not on an explicit "already plain words" list.
   Read the fixture file from disk the way `tokens.test.ts` reads `app.css`.
5. **Try again.** `ExplorerView`: the "build failed" `ErrorState` gets `onretry`, which asks
   the server again with the same inputs (a counter the effect reads is enough; do not
   restructure the effect). When a later build fails while a table is on screen, the table
   stays and an inline `ErrorState` with the same Try again sits above it, as on Compare;
   check what that failure shows today. A build that then succeeds clears the error. Cover
   both by a store-level or source test as the neighbouring tests do, and by a flow in
   `web/scripts/ui-check.cjs` only if it can make the server fail without new server code
   (a request the browser aborts or answers itself through `page.route` is fine).
6. **Docs.** `docs/design.md` "Web UI": one or two sentences where the wording table is
   described; `docs/testing.md`: the fixture and how to refresh it. `tasks/STATUS.md` is the
   orchestrator's: name the two notes this card closes in the PR body.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass; no file under `crates/` or
  `bin/touchstone/src/` changes (`git diff --stat "$BASE" -- crates bin/touchstone/src` prints
  nothing).
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -rnE "AVG DMG|ACC Maj|MagicLVL|vs MOB" web/src --include=*.svelte` prints nothing, and
  in a browser the monster detail of a lair monster with a character in use shows no label
  from the survey in MME shorthand (look at a screenshot and say what you saw).
- `tools/ui-check.sh <scratch dir>` exits 0 with the known list still empty.

---
id: A-001a
title: Item description field (model field, None everywhere)
model: haiku
phase: 8
depends: [U-053, A-003a]
touches:
  - crates/touchstone-model/src/tables.rs
  - crates/touchstone-data/src/mdb.rs
  - crates/touchstone-data/src/silvermere/load.rs
  - crates/touchstone-model/tests/all/
  - crates/touchstone-rules/tests/all/
  - bin/touchstone/tests/all/
  - bin/touchstone/src/structured/     # only `#[cfg(test)]` literals (U-004a's unit tests)
---

## Goal
`touchstone_model::Item` has a new last field, `description: Option<String>`, and every place
that builds an `Item` sets it to `None`. Nothing reads it yet and no value changes; A-001b fills
it from a live database. This card is the mechanical half of A-001 (item art, phase 8 of
`docs/ui-overhaul.md`); it closes no finding by itself.

## Read
- `crates/touchstone-model/src/tables.rs`: `pub struct Item` only (the field list ends with
  `obtained_from` and `references`).
- `crates/touchstone-data/src/mdb.rs`: `fn item`. `crates/touchstone-data/src/silvermere/load.rs`:
  `fn items`.
- Nothing else. The remaining places are found by the compiler (step 3).

## Do
Constraints that bite here: this card adds lines and removes none. No calculated value, no MME
text, no fixture and no web file changes. `Item` keeps its derives (`Debug, Clone, PartialEq,
Serialize`); do not add `Default` and do not add a serde attribute (the field serialises as
`null`, like `obtained_from`).

1. In `tables.rs`, after `pub references: Option<String>,` in `struct Item`, add exactly:
   ```rust
       /// The item's look text as one paragraph, its `description`; only a live source has one.
       pub description: Option<String>,
   ```
2. In `crates/touchstone-data/src/mdb.rs` `fn item` and in
   `crates/touchstone-data/src/silvermere/load.rs` `fn items`, add `description: None,` as the
   last field of the `Item { .. }` literal (after the `references:` line).
3. Every other `Item { .. }` literal is in a test. List them with
   `cargo check --workspace --all-targets --message-format=short 2>&1 | grep E0063`
   (each line names a file and the line where a literal that misses the field opens). In each
   one add `description: None,` on a new line directly after that literal's `references: ...,`
   line, with the same indentation. Run the command again until it prints nothing. The literals
   are under `crates/touchstone-model/tests/all/` (1 file), `crates/touchstone-rules/tests/all/`
   (28 files) and `bin/touchstone/tests/all/` (14 files): 47 literals when this card was
   written, each with `references` as its last field on a line of its own. Cards merged since
   may have added or removed some (U-040c deletes `bin/touchstone/tests/all/find_best.rs`);
   the compiler's list is the authority. U-004a's unit tests under
   `bin/touchstone/src/structured/` build `Item` values too and get the same line.
   A literal that ends with `..other.clone()` (one exists, in
   `crates/touchstone-rules/tests/all/monster_glue.rs`) takes the field from the other value:
   the compiler does not report it and it is not edited. Functions declared `-> Item {` are
   not literals. Other structs also have a field called `references` (for example `PaneJson`
   in `bin/touchstone/src/panes.rs`): do not edit by search and replace, only where the
   compiler points.
4. Run `cargo fmt --all`. It must change nothing beyond the lines you added.

No test is added, changed in meaning or removed: the existing suites compile with the new field
and pass unchanged.

Decisions
- A-001 is split: this card touches about forty-five files with one line each, A-001b has the
  logic. They are separate so this one is a mechanical change that merges at once.
- The live loader sets `None` here; A-001b replaces that one line.
- The field is last so the diff of every literal is one added line after `references`.
- This card touches test files that server cards also edit (`bin/touchstone/tests/all/`,
  `bin/touchstone/src/structured/`), and a card in flight beside it that wrote a new
  `Item { .. }` literal would break the build once both were merged. So it waits for U-053,
  the last card of phase 7 (every phase 7 card that touches Rust is merged by then), and for
  A-003a: no card that writes Rust is in flight beside it. A-001b, A-003b and A-003c follow
  it, so the web half of the item art is built on the app as the phase 7 sweeps leave it.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check` and `tools/guard.sh` pass.
- `grep -c "pub description: Option<String>" crates/touchstone-model/src/tables.rs` prints `1`.
- With `BASE` the commit this branch started from (`BASE=$(git rev-parse HEAD)` before the first
  edit; do not compare with `main`):
  - `git diff --numstat "$BASE" | awk '{d+=$2} END {print d+0}'` prints `0` (no line removed);
  - `git diff "$BASE" | grep '^+' | grep -v '^+++' | grep -vc 'description'` prints `0` (every
    added line is the field, its comment or a `description: None,`);
  - `git diff --stat "$BASE" -- web fixtures docs tools crates/touchstone-rules/src crates/touchstone-vb6`
    prints nothing, and `git diff --stat "$BASE" -- bin/touchstone/src` lists nothing outside
    `bin/touchstone/src/structured/`.
- `grep -rn "description: None" crates/touchstone-data/src | wc -l` prints `2`.

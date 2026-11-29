---
id: A-001b
title: Item descriptions from live sources
model: sonnet
phase: 8
depends: [A-001a]
touches:
  - crates/touchstone-data/src/silvermere/load.rs
  - crates/touchstone-data/tests/all/silvermere.rs
  - crates/touchstone-data/tests/all/mdb.rs
  - crates/touchstone-data/examples/parity.rs
  - bin/touchstone/src/panes.rs
  - bin/touchstone/tests/all/api.rs
  - web/src/lib/api.ts
  - web/src/lib/detail.ts
  - docs/model.md
  - docs/data-gaps.md
  - docs/data-parity.md
  - docs/design.md
---

## Goal
A live silvermere/Quicksilver source fills `Item.description` (added by A-001a) with the item's
look text, and the server exposes it: as `description` on every row of `GET /api/items` and as an
optional top-level `description` on the item pane of `/api/detail/items/{n}`. An `.mdb` source
has no look text and keeps `None`. This is the text the item-art generator (A-002) prompts from
and the item view (A-003b) shows; it is the second half of A-001 in `docs/ui-overhaul.md`,
"Item art (phase 8)".

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Item art (phase 8)".
- `crates/touchstone-data/src/silvermere/load.rs`: `struct R` (its `row` field and the readers
  `i`, `s`, `b`), `query`,
  `fn items` (after A-001a it ends with `description: None,`).
- `crates/touchstone-data/vendor/silvermere-migrations/0001_schema.sql`: `CREATE TABLE items`
  only (the columns `desc0` to `desc5`, all `TEXT NOT NULL`, and `hiddesc0` to `hiddesc2`).
- `crates/touchstone-data/tests/all/silvermere.rs`: `new_db`, `insert`, `i`, `t`, `seed` (items
  7 "test blade" and 8 "test charm"), `load`, `maps_items`.
- `crates/touchstone-data/tests/all/mdb.rs`: `stock_path`, `lookups_use_record_numbers`, and
  `canonical` (the explicit column list behind `stock_world_matches_fixture`; read it, do not
  edit it).
- `crates/touchstone-data/examples/parity.rs`: `NOT_MAPPED`, `compare`, and the header text
  `main` writes.
- `bin/touchstone/src/panes.rs`: `struct PaneJson`, `fn empty`, `fn item_pane`.
- `bin/touchstone/tests/all/common.rs` (`Fixture`, `add_item`) and
  `bin/touchstone/tests/all/api.rs`: `get`, `poll_picks_up_changes_and_changes_the_etag` (the
  write, poll, read pattern).
- `web/src/lib/api.ts`: `interface Item`. `web/src/lib/detail.ts`: `interface Pane`.
- `docs/model.md` "Items -> `Item`", `docs/data-gaps.md` "Items", `docs/data-parity.md` "items".

## Do
Constraints that bite here: the change is additive. No existing field, number or line of MME
text changes; `fixtures/` is not touched; the rules crates are not touched. Tests are modules of
each crate's `tests/all/main.rs`, deterministic, with invented records only (never text from a
real game database). CLAUDE.md rules 1 to 3 apply: name columns, never quote or name anything
from the reference game source.

1. **Loader.** In `silvermere/load.rs` add
   ```rust
   /// `desc0`..`desc5` as one paragraph: each line trimmed, empty lines dropped, the rest joined
   /// with one space. `None` when nothing is left.
   fn description(r: &R) -> Result<Option<String>>
   ```
   reading the six columns by name (a `const DESC: [&'static str; 6]`), using `str::trim` on
   each, skipping empty ones, joining with `" "`, and returning `None` for an empty result.
   Spaces inside a line are kept as they are. `fn items` sets `description: description(r)?,`
   in place of `description: None,`. The hidden description (`hiddesc0..2`) is not read.
   The columns are not read with `r.s`: that fails the whole load on one byte that is not
   UTF-8, and before this card the loader did not read these columns at all. Give `R` a third
   text reader beside `s`,
   ```rust
       /// Free text nothing is calculated from: bytes that are not UTF-8 become U+FFFD, and a
       /// value that is not text reads as empty, so it can never stop the load.
       fn lossy(&self, col: &'static str) -> Result<String> {
           Ok(match self.row.get_ref(col)? {
               ValueRef::Text(b) | ValueRef::Blob(b) => String::from_utf8_lossy(b).into_owned(),
               _ => String::new(),
           })
       }
   ```
   (`use rusqlite::types::ValueRef;`), and read the six columns through it. A missing column
   is still an error, as for every other column. No existing column changes its reader.
2. **`.mdb` loader.** No code change: `mdb.rs` keeps `description: None` (A-001a).
3. **Detail pane.** In `panes.rs`, `PaneJson` gains, after `compare`:
   ```rust
       /// Items: the look text of a live source (the items table's `description`).
       #[serde(skip_serializing_if = "Option::is_none")]
       description: Option<String>,
   ```
   `empty` sets it to `None`; `item_pane` sets
   `out.description = world.get_item(number).and_then(|i| i.description.clone());` right after
   `let mut out = empty("items", number);`. `PaneJson` also has U-004a's `header`, `sources`
   and `item` (and `empty` takes the header as its third argument): leave them alone, and do
   not put the description inside `item` (its key list is pinned by
   `item_keys_are_the_contract`).
   `GET /api/items` needs no code: the table is the serialised `Vec<Item>`.
4. **Web types.** `web/src/lib/api.ts`: `Item` gains `description: string | null;` after
   `references`. `web/src/lib/detail.ts`: `Pane` gains
   `/** Items: the look text of a live source. */ description?: string;`. Nothing renders it in
   this card. If `npm run check` reports an `Item` literal that now misses the field, add
   `description: null` there (none exists today).
5. **Parity example.** The stock parity run compares the two Worlds field by field through
   their JSON, so the new field would be reported as 1,950 mismatches. In
   `examples/parity.rs` add `("items", "description")` to `NOT_MAPPED` with the comment
   `// the reverse case: only a live source has it, the .mdb has no column`, and in the header
   string `main` writes, after the sentence ending `are "not derived".`, add the sentence
   `` `items.description` exists only in a live source and is listed the same way. ``
   Do not run the example (it needs both stock databases); edit `docs/data-parity.md` by hand to
   what it would print: the same sentence in the first paragraph, and in the items table the row
   `` | `description` | not derived | | 1950 values | `` directly above the `in_game` row.
6. **Tests.**
   - `crates/touchstone-data/tests/all/silvermere.rs`: in `seed`, give item 7 `("desc0", t("  A
     plain test blade, "))`, `("desc1", t(""))`, `("desc2", t("made up for the tests.  "))` and
     `("hiddesc0", t("hidden test text"))`; item 8 gets no description. In `maps_items` add:
     `assert_eq!(it.description.as_deref(), Some("A plain test blade, made up for the tests."));`
     and `assert_eq!(w.get_item(8).unwrap().description, None);`. Above them:
     `// Expected value from load.rs description(): lines trimmed, empty dropped, joined by a space; the hidden text is not read.`
     Add a second test `description_of_blank_lines_is_none`: a database from `new_db(&[1, 2])`
     with one item whose `desc0` is `"   "` and `desc5` is `"\t"` loads with
     `description == None`. Add a third, `description_survives_bytes_that_are_not_utf8`: one
     item whose `desc0` is `Value::Blob(b"odd \xFF text".to_vec())` (`insert` takes any
     `rusqlite::types::Value`) loads, and its `description` is `Some("odd \u{FFFD} text")`.
     Comment above it:
     `// Expected value from load.rs R::lossy: a bad byte becomes U+FFFD instead of failing the load.`
   - `crates/touchstone-data/tests/all/mdb.rs`: new test `mdb_items_have_no_description`:
     `mdb::load(stock_path())`, then every item's `description` is `None`. Comment above:
     `// MME's Items table has no description column (docs/model.md).` Do not touch `canonical`
     or `fixtures/data/stock.json`: the fixture lists its columns itself and stays as it is.
   - `bin/touchstone/tests/all/api.rs`: new test
     `items_and_item_panes_carry_the_description`: `Fixture::new()`;
     `fx.writer.execute("UPDATE items SET desc0 = ?1, desc3 = ?2 WHERE number = 7",
     ["A plain test blade,", "made up for the tests."])`; `add_item(&fx.writer, 8, "new charm")`;
     `fx.live.poll(&fx.state).unwrap()` is true. Then `GET /api/items`: row 7 has
     `description` equal to `"A plain test blade, made up for the tests."`, row 8 has
     `description` `null` (the key is present). `GET /api/detail/items/7`: status 200 and its `description` equals row 7's
     `description` of the table (compare the two JSON values, so the pane is pinned to the
     table). `GET /api/detail/items/8`: the object has no `description` key.
   No existing test is changed in what it asserts, and none is removed.
7. **Docs.**
   - `docs/model.md`, "Items -> `Item`": a last table row
     `` | (none; live `items.desc0..desc5`) | `description` | `Option<String>` | `` and one line
     under the table: the field has no `.mdb` column, is `None` for an `.mdb` source, and a live
     source joins the six lines as step 1 says.
   - `docs/data-gaps.md`, "Items": a row `` | `description` | direct, live only | `` with the
     join rule and "the `.mdb` has no column, so stock parity does not compare it"; in the "Not
     mapped (no model field)" sentence remove the word "descriptions," and keep "hidden
     descriptions".
   - `docs/design.md`, "Data", at the end of the "Live silvermere/Quicksilver path" paragraph:
     one sentence saying a live source also carries each item's look text as
     `Item.description` (not an MME field; used for item art, see `docs/ui-overhaul.md`), and in
     "Server and API" extend the `GET /api/{items,...}` bullet with "(`items` rows carry
     `description`, `null` for an `.mdb`)".

Decisions
- Lines are joined with a single space, not newlines: the six columns are one wrapped paragraph.
- The description is read leniently (bad bytes replaced), unlike the columns the calculations
  use: look text must never be the reason a realm does not load. A-002's `--db` reader does the
  same (`decode("utf-8", "replace")`), so both give the same text.
- The hidden description (shown in the game only with a detect power) is left out, so art and
  the item view show what a player sees at a glance.
- The pane's field is top-level and optional rather than part of the typed `item` object, so
  this card does not depend on U-004a and does not move its key contract (U-004a's "Response
  shape" notes the field as this card's). U-004a and U-004b, merged long before this card,
  added their own lines to `PaneJson` and to `web/src/lib/detail.ts`; this card adds one
  field after `compare` and leaves theirs alone.
- `/api/items` grows by the description text (about 1,900 short paragraphs on a live realm);
  the table is already compressed and fetched once, so no separate endpoint.
- Monster descriptions are not read (the brief leaves portraits for later).
- The dev-time parity report lists the field as "not derived" instead of gaining a new category.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone-data maps_items`, `cargo test -p touchstone-data
  description_of_blank_lines_is_none`, `cargo test -p touchstone-data
  description_survives_bytes_that_are_not_utf8` and `cargo test -p touchstone-data
  mdb_items_have_no_description` each run one passing test.
- `cargo test -p touchstone-data stock_world_matches_fixture` passes, and
  `git diff --stat "$BASE" -- fixtures crates/touchstone-rules crates/touchstone-vb6 crates/touchstone-model`
  prints nothing (`BASE=$(git rev-parse HEAD)` taken before the first edit).
- `cargo test -p touchstone items_and_item_panes_carry_the_description` passes;
  `cargo test -p touchstone item_panes_match_the_oracle` passes with those tests unedited.
- `cargo build -p touchstone-data --example parity` succeeds.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -n "description: string | null" web/src/lib/api.ts` and
  `grep -n "description?: string" web/src/lib/detail.ts` each print one line.
- `grep -c "description: None" crates/touchstone-data/src/silvermere/load.rs` prints `0`, and
  `grep -rn "hiddesc" crates/touchstone-data/src` prints nothing.
- `grep -n '`description` | not derived' docs/data-parity.md` prints one line.

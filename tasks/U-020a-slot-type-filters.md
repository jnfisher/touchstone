---
id: U-020a
title: List filter inputs, facet counts, levels ahead and vs worn on the evaluate API
model: opus
phase: 7
depends: []
touches:
  - bin/touchstone/src/list_filters.rs          # new
  - bin/touchstone/src/evaluate.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/tests/all/list_filters.rs    # new
  - bin/touchstone/tests/all/evaluate.rs        # helpers become pub(crate); one new refusal case
  - bin/touchstone/tests/all/main.rs
  - fixtures/known_gaps.json                    # only for a mismatch you cannot resolve; not there yet
  - docs/design.md
---

## Goal
`POST /api/evaluate/{weapons,armour,spells}` accepts the controls of the filters that are already
ported (`WeaponFilter`, `ArmourFilter`) and answers four additive things beside the rows it
answers today: how many rows each slot or weapon type would list (`facets`), the level at which a
row beyond the character's level unlocks (`unlock_level`, for the "levels ahead" option), the
difference between a row and what the character wears in that slot (`vs_worn`), and an "upgrades
only" cut. First third of U-020 (the web is U-020b and U-020c); the server half of F3.

## Read
- `docs/ui-overhaul.md`: "What does not change", F3, "Lists and filters" (Usable by, **Levels
  ahead**, Slot chips, vs worn).
- `crates/touchstone-rules/src/filters.rs`: `WeaponFilter`, `ArmourFilter` and their `Default`s,
  `FilterEnv`, `filter_weapons`, `weapon_passes`, `filter_armour`, `armour_passes` (the `f.worn`
  and `f.types` matches are the mapping this card names), `WeaponEntry`, `WeaponAdd`,
  `ArmourAdd`. `crates/touchstone-rules/src/filters/spells.rs`: `filter_spells`, `passes` (where
  `t_char.level` is read). You do not edit the rules crates.
- `crates/touchstone-rules/src/equip.rs`: `main_slot`, `list_slots`, `WEAPON_SLOT`,
  `FINGER_SLOTS`, `WRIST_SLOTS`. `crates/touchstone-rules/src/rows.rs`: `Row`, `Cell`,
  `add_armour_row` / `armour_steps` and `add_weapon_row` / `weapon_steps` (which cell holds what).
- `bin/touchstone/src/evaluate.rs` whole: `Options`, `GlobalFilterBody`, `EvaluateBody`,
  `Column`, `CellJson`, `RowJson`, `Table`, `columns`, `Built`, `to_table`, `numeric_value`,
  `sort_number`, `Ctx`, `filter_env`, `ability_filter`, `fn weapons`, `fn armour`, `fn spells`,
  `plain`, `prepare`.
- `bin/touchstone/src/usable.rs` (`level_req`) and `bin/touchstone/src/gear_plan.rs`
  (`SLOT_NAMES`).
- `bin/touchstone/tests/all/evaluate.rs`: the helpers `post`, `fixture`, `case`, `character`,
  `filters_fixture`, `filters_router`, `numbers`, `listed`, and the tests
  `bar_values_filter_armour_as_filter_armour_does`, `an_untouched_bar_filters_nothing`,
  `bad_bar_values_are_refused`.
- `fixtures/rules/filters.json`: the header `notes`, and the case families `a-worn-N`,
  `a-type-off-N`, `a-type-only-3`, `a-nolimit`, `a-nonmagic`, `a-combined`, `w-handed-off-N`,
  `w-handed-only-0`, `w-speed-N`, `w-str-N` (the three whose box is a whole number), `w-magic-N`,
  `w-nonmagic`, `w-nonmagic-magic3`, `w-bsonly`, `w-nolimit`, `w-mindmg-N`. Read one case of each
  family with `python3 -I -c` and `json`, not the whole file (it is large).
- `docs/design.md`, "Server and API", the `POST /api/evaluate/...` bullet.

## Do
Constraints that bite here: every change is additive. A request that uses none of the new fields
gets, for every tab, the `columns` and `rows[*].cells` it gets today, and no existing field
changes name or meaning. The rules crates are not edited: the new inputs are passed to the ported
filters, and everything else is computed in `bin/touchstone`. Calculated cells are always worked
out for the character as it is. Integration tests are modules of `bin/touchstone/tests/all/`;
they are deterministic; a test that pins MME behaviour says on the line above where the expected
value came from. Hard rules 1 to 3 of CLAUDE.md apply (no MME data or VB pasted, the reference
repository is never named or quoted).

1. **`bin/touchstone/src/list_filters.rs`** (new, `pub mod list_filters;` in `lib.rs` on a new
   line directly after `pub mod gear_plan;`; no other line of `lib.rs` changes): the wire
   types and their mapping onto the ported structs.
   - `WeaponKind`, serde names `"1h_blunt"`, `"2h_blunt"`, `"1h_sharp"`, `"2h_sharp"`; `index()`
     is 0 to 3 (the item's weapon type and the index into `WeaponFilter::handed`); `key()` is the
     serde name; `ALL`.
   - `ArmourKind`, serde `snake_case`: `natural`, `silk`, `ninja`, `leather`, `chainmail`,
     `scalemail`, `platemail`; `index()` 0 to 6 (the index into `ArmourFilter::types`).
   - `ArmourSlot`, serde `snake_case`, with `worn_filter()` (the value `ArmourFilter::worn`
     takes) : `nowhere` 1, `head` 2, `hands` 3, `finger` 4, `feet` 5, `arms` 6, `back` 7, `neck`
     8, `legs` 9, `waist` 10, `torso` 11, `off_hand` 12, `wrist` 13, `ears` 14, `worn` 15, `eyes`
     16, `face` 17, `everywhere` 18; `key()`; `ALL` (in that order); and `of_item(worn: i32) ->
     Option<ArmourSlot>`, the slot whose `armour_passes` arm accepts that item `Worn` code (0
     nowhere, 1 everywhere, 2 head, 3 hands, 4 and 13 finger, 5 feet, 6 arms, 7 back, 8 neck, 9
     legs, 10 waist, 11 torso, 12 off_hand, 14 and 17 wrist, 15 ears, 16 worn, 18 eyes, 19 face,
     anything else `None`).
   - `WeaponControls` (`#[serde(default, deny_unknown_fields)]`, `Default` written by hand):
     `types: Vec<WeaponKind>` (empty means all four), `include_limited: bool` (default `true`),
     `max_speed: Option<i32>`, `max_str: Option<i32>`, `min_damage: Option<i32>`, `magic_level:
     i32`, `non_magic: bool`, `backstab_only: bool`. `apply(&self, f: &mut WeaponFilter)`:
     `handed[k] = types.is_empty() || types has kind k`; `include_limited`; `max_speed_text`,
     `max_str_text`, `min_dmg_text` are the number as decimal text, and are left at the
     `WeaponFilter::default()` text when the field is `None`; `magic_level`, `non_magic`,
     `backstab_only` copied. `validate()`: `max_speed` 0..=999999, `max_str` 0..=999,
     `min_damage` 0..=99999, `magic_level` 0..=100, else 400 naming the field as
     `weapons.<field>`.
   - `ArmourControls` (same attributes, derived `Default`): `slot: Option<ArmourSlot>`, `types:
     Vec<ArmourKind>` (empty means all seven), `no_limit: bool`, `non_magic: bool`.
     `apply(&self, f: &mut ArmourFilter)`: `worn = slot.map_or(0, worn_filter)`, `types[k] =
     types.is_empty() || types has kind k`, the two flags copied.
2. **Request fields** in `evaluate.rs` (all `#[serde(default)]` through the struct attribute):
   - `Options`: `pub weapons: WeaponControls`, `pub armour: ArmourControls`, `pub vs_worn: bool`,
     `pub upgrades_only: bool`. `Options::validate` calls `self.weapons.validate()`.
   - `GlobalFilterBody`: `pub level_ahead: i32` (default 0); `validate` refuses a value outside
     `0..=MAX_LEVEL` with "level_ahead must be 0 to 999".
   - `Ctx`: `pub(crate) level_ahead: i32`. `prepare` sets it to the bar's `level_ahead` only in
     the branch where the character is used (`use_char`), 0 everywhere else, so the monster pane
     and every other caller of `prepare` see no change.
   A list asked with `options.numbers` (the compare lists) ignores all of the new fields, as it
   ignores the other filters today.
3. **Slot and type filters.** `fn weapons`: after building `filter`, call
   `opts.weapons.apply(&mut filter)`. `fn armour`: `opts.armour.apply(&mut filter)`. Nothing else
   about how rows are built changes.
4. **Levels ahead** (weapons, armour, spells; only when `ctx.level_ahead > 0`). Add
   `fn filter_env_at<'a>(ctx: &'a Ctx<'a>, level: i32) -> FilterEnv<'a>` (`filter_env` with
   `who.level` replaced; `filter_env` becomes `filter_env_at(ctx, ctx.who.level)`). The ahead
   level is `(ctx.who.level + ctx.level_ahead).min(MAX_LEVEL)`.
   - Run the ported filter twice with the same controls: the base pass at the character's level
     (today's call) and the ahead pass at the ahead level. The list is every entry of the base
     pass, unchanged and in its order, followed by the ahead pass's entries for records the base
     pass does not hold (weapons: `WeaponEntry::Add` with `item: Some(n)` only; the ahead pass's
     `Built` rows and its surprise punch are dropped, the base pass has its own).
   - A row that came only from the ahead pass carries `unlock_level`: for an item the highest
     value among its ability-135 slots (the level `ItemIsUsableByChar` asks for; it is
     `crate::usable::level_req(item)` for an item with one such slot), for a spell its
     `req_level`.
   - Spells: the second `filter_spells` call differs only in `t_char.level`; `global_level`,
     `cast_header` and the row builder's inputs stay those of the base pass.
   - Rows are built exactly as today (same profile, same `WeaponOptions` / `SpellOptions`): only
     the level the filter tests moves.
   - `RowJson` gains `#[serde(skip_serializing_if = "Option::is_none")] pub unlock_level:
     Option<i32>`.
5. **vs worn** (weapons and armour; only when `opts.vs_worn` and `ctx.state.is_some()`).
   - The slot of a row's item is `touchstone_rules::equip::main_slot(item.item_type, item.worn)`;
     a row without an item (the surprise punch, a martial-arts row) or without a slot gets no
     `vs_worn`. The paired slots, in this order: an item that is itself in one of its slots
     (`list_slots`) is compared with that slot, so it is its own row; otherwise a finger item is
     compared with the first of `FINGER_SLOTS` that is empty in `ctx.equipped_items`, else with
     the first finger; a wrist item is always compared with the first of `WRIST_SLOTS` (a second
     wrist item is a per-character option in MME, `bInvenUse2ndWrist`, which the lists do not
     have).
   - The compared columns, each read from a cell of the list's own row:

     | Tab | `id` | `header` | `of` (list column id) | `better` | value |
     |---|---|---|---|---|---|
     | armour | `ac` | `AC` | `ac_dr` | `higher` | the part of the cell text before `/` |
     | armour | `dr` | `DR` | `ac_dr` | `higher` | the part after `/` |
     | armour | `enc` | `Enc` | `enc` | `lower` | the cell |
     | armour | `acc` | `Acc` | `acc` | `higher` | the cell |
     | armour | `crits` | `Crits` | `crits` | `higher` | the cell |
     | weapons | `dmg_rnd` | `Dmg/Rnd` | `dmg_rnd` | `higher` | the cell |
     | weapons | `acc` | `Acc` | `acc` | `higher` | the cell |
     | weapons | `crits` | `Crits` | `crits` | `higher` | the cell |
     | weapons | `speed` | `Speed` | `speed` | `lower` | the cell |
     | weapons | `enc` | `Enc` | `enc` | `lower` | the cell |

     A value is `numeric_value(text)` of that cell (so it is, by construction, the number the
     list shows). Find the cell by the column's index in `columns(tab)`, not by a literal index.
   - The worn item's values come from its own row, built by the same builder with the same
     arguments as a listed row: armour `add_armour_row(item, ability)` with the list's ability;
     weapons: the row of that item if the base pass holds it, else `add_weapon_row` with the
     list's `WeaponOptions` and the `ability`, `attack_type`, `force_calc` and `profile` of the
     base pass's first `WeaponEntry::Add` that has an item (every item entry of a list carries
     the same four); when the base pass has no item entry, `ProfileRequest { use_character:
     true, mud: attack, weapon: 0 }`, `ability: 0`, `attack_type: attack`, `force_calc: false`.
     An empty slot compares against zeros.
   - Per row: `"vs_worn": { "slot": 16, "worn": 44, "deltas": [3, 0, 0, -100, 20], "upgrade":
     true }`: `slot` is the equipment slot index (0..19), `worn` the item number in it (0 when
     empty), `deltas` the row's value minus the worn item's, one per compared column in table
     order, rounded to two decimals and written with `sort_number`. `upgrade`: weapons, the
     `dmg_rnd` delta is above 0; armour, none of `ac`, `dr`, `acc`, `crits` is below 0 and at
     least one is above 0. The worn item's own row has all deltas 0 and `upgrade: false`.
   - Per table: `"vs_worn": { "columns": [{ "id", "header", "of", "better" }...], "worn": [{
     "slot": 16, "slot_name": "Weapon", "number": 44, "name": "...", "values": [...] }...] }`,
     one `worn` entry per occupied slot this tab can compare with (weapons: slot 16; armour:
     every other slot), `slot_name` from `crate::gear_plan::SLOT_NAMES`.
   - `RowJson` gains `vs_worn: Option<RowVsWorn>` and `Table` gains `vs_worn:
     Option<VsWornTable>`, both skipped when `None`.
6. **Upgrades only** (`opts.upgrades_only`, only where step 5 produced data): rows whose
   `vs_worn` is absent or has `upgrade: false` are dropped after the ported filter ran. Without a
   character in use the flag does nothing.
7. **Facet counts** (weapons and armour, not with `numbers`): `Table` gains
   `#[serde(skip_serializing_if = "Option::is_none")] pub facets:
   Option<BTreeMap<&'static str, BTreeMap<&'static str, u32>>>`.
   - Armour: `"facets": { "slot": { "nowhere": 12, "head": 41, ... } }` with all 18 keys. It is
     the count, by `ArmourSlot::of_item(item.worn)`, of the list this request would give with
     `armour.slot` unset: when the request has no slot, count the rows being returned; otherwise
     run the same steps (ported filter with `worn: 0`, levels ahead, upgrades only) once more for
     the counts.
   - Weapons: `"facets": { "type": { "1h_blunt": 80, ... } }` with all four keys: the same with
     `weapons.types` empty, counted by the item's `weapon_type`; rows without an item are not
     counted.
   So a chip's count is exactly the number of item rows the list shows when that chip is chosen.
8. **`Built` and `to_table`.** `Built` gains `extras: Vec<RowExtra>` (`unlock_level`, `vs_worn`;
   empty or as long as `rows`), `facets` and `vs_worn`; `plain` and the other builders set them
   empty. `to_table` copies them out. Keep `fn weapons` and `fn armour` readable: the new work
   (the two-pass union, the worn comparison, the counts) goes in helper functions in
   `list_filters.rs` that take rows and items, not into the bodies of the ported-order code.
9. **`docs/design.md`**, "Server and API": extend the `/api/evaluate` bullet with the new request
   fields (`options.weapons`, `options.armour`, `options.vs_worn`, `options.upgrades_only`,
   `global_filter.level_ahead`) and response fields (`facets`, `rows[].unlock_level`,
   `rows[].vs_worn`, `vs_worn`), and one sentence each on how they are produced. They are
   touchstone's own; nothing here differs from MME, so `docs/differences.md` is not touched.
   Only that bullet changes in `docs/design.md`: the web cards and A-003a, which may be in
   flight beside this card, write elsewhere in the file (A-003a adds two bullets after the
   tables bullet, and `pub mod art;` and `mod art;` under the `mod api;` lines of `lib.rs`
   and `tests/all/main.rs`).
10. **Tests**: `bin/touchstone/tests/all/list_filters.rs` (new; `mod list_filters;` in
    `main.rs`, on a new line directly after `mod gear_plan;`), using `evaluate.rs`'s helpers, which become `pub(crate)`. Every test here posts
    to `filters_router()` (the rows fixture's world with the filters fixture's whole item
    table); where a character is needed it is `character(&fixture(), case(&fixture(),
    "warrior-weapons-plain"))`, with `level` or `equipped` overwritten in the JSON as the test
    says. Each fixture test reads the control values from the case's `inputs.forms.frmMain`
    (not from the case id; a control the case does not name is at its default) and compares
    `numbers(&got)` with `listed(case, "armour")` or `listed(case, "weapons")`, as
    `an_untouched_bar_filters_nothing` does. The controls: `chkHanded(0..3)` the four types,
    `chkWeaponOptions(0)` non-magic, `(1)` backstab only, `(2)` include limited,
    `txtWeaponSpeed`, `txtWeaponExtras(0)` strength, `txtWeaponExtras(1)` damage,
    `cmbWeaponCombos(0).ListIndex` the magic level; `chkArmourType(0..6)`, `chkArmourNoLimit`,
    `chkArmourNonMagic`, `cmbArmourWorn`.
    - `armour_slot_filters_match_filter_armour`: the 18 `a-worn-N` cases (`cmbArmourWorn`
      `ItemData[ListIndex]` is the `worn_filter()` value); assert 18 were checked.
    - `armour_type_and_flag_filters_match_filter_armour`: `a-type-off-N`, `a-type-only-3`,
      `a-nolimit`, `a-nonmagic`, `a-combined`.
    - `weapon_filters_match_filter_weapons`: `w-handed-off-N`, `w-handed-only-0`, `w-speed-N`,
      `w-str-0`, `w-str-30`, `w-str-60`, `w-magic-N`, `w-nonmagic`, `w-nonmagic-magic3`,
      `w-bsonly`, `w-nolimit`, `w-mindmg-N`.
    - `new_fields_left_out_change_nothing`: for weapons, armour, spells and items, without a
      character (`{"options": {}}`) and with the `warrior-weapons-plain` character of
      `fixtures/rules/rows.json` (`"global_filter": {"use_character": true}`): the response
      equals the response to the same body with `"weapons": {}, "armour": {}, "vs_worn": false,
      "upgrades_only": false` added to `options` and, in the character case, `"level_ahead": 0`
      added to `global_filter`; and its `columns` and every row's `cells` equal those of the
      same request with `"vs_worn": true`.
    - `facet_counts_match_the_filtered_lists`: armour with no slot: for each of the 18 keys,
      `facets.slot[key]` equals the row count of the request with that slot, and those counts are
      the same when the request itself carries a slot; weapons likewise for the four types
      (counting rows whose `number` is above 0).
    - `levels_ahead_only_adds_rows`: with the character at a level `L` chosen by the test from the
      data (try `L` from 1 to 60 until the armour list at `level_ahead: 5` is longer than at 0,
      and assert one was found): every row of the `level_ahead: 0` response is in the
      `level_ahead: 5` response with equal cells; every other row has `unlock_level` with
      `L < unlock_level <= L + 5`, equal to the number in its `level` cell (armour) or `lvl` cell
      (weapons, spells: run the same check on those two tabs, skipping a tab only if no `L`
      widens it); no row of the base list has `unlock_level`; `level_ahead` without
      `use_character` changes nothing.
    - `vs_worn_is_the_difference_of_the_cells`: take two armour rows of the same slot from the
      character's list (a slot that is not a finger or a wrist: ask with `armour.slot: "head"`,
      then `"torso"` if head has fewer than two rows), equip the first
      (`character.equipped[slot]`, the index `main_slot` gives), ask with `vs_worn: true`:
      the first row has `worn` equal to its own number, all deltas 0 and `upgrade: false`; for
      the second, each delta equals the number parsed from its cell text (`AC/DR` split on `/`)
      minus the same from the first row's cell, and `upgrade` follows the rule of step 5; the
      table's `vs_worn.worn` entry for that slot holds the first row's values. The same for two
      weapons and slot 16 with `dmg_rnd`. Then the pairs: with two finger items of the list in
      slots 9 and 10, each of the two rows has its own slot, `worn` equal to its own number and
      all deltas 0, and a third finger row has `slot: 9`; with slot 9 empty and slot 10 filled,
      a finger row that is not worn has `slot: 9` and `worn: 0`. Without a character `vs_worn`
      is absent everywhere.
    - `upgrades_only_keeps_upgrades_and_counts_follow`: every row left has `upgrade: true`, the
      rows are a subset of the request without the flag, and the facet counts equal the per-slot
      row counts.
    - In `tests/all/evaluate.rs` `bad_bar_values_are_refused`: add `json!({"level_ahead": -1})`
      and `json!({"level_ahead": 1000})`. In `list_filters.rs` add `bad_list_filters_are_refused`:
      `{"weapons": {"types": ["staff"]}}`, `{"weapons": {"max_str": -1}}`, `{"armour": {"slot":
      "tail"}}`, `{"armour": {"nonsense": 1}}` each give 400.
    A fixture case that does not match and that you cannot explain goes in
    `fixtures/known_gaps.json` with the case id and your best explanation; the test then skips
    exactly that id. The file does not exist yet: if you need it, create it as a JSON list of
    `{ "fixture": "rules/filters.json", "case": "<id>", "card": "U-020a", "explanation": "..." }`.

Decisions
- Counts come from the server, as a second run of the same ported filter with only the facet's
  own control open. The browser cannot count them: once a slot is chosen the other slots' rows
  are not in the response.
- Levels ahead is the union of two runs, not one run at the higher level: an item with a maximum
  level would otherwise vanish from a list that is meant to grow.
- The Items list (`FilterSundry`) never applied the usable-by test in MME, so `level_ahead` does
  nothing there and no new input is invented for it.
- `vs_worn` values are read back from the row's own cells, so a typed number can never disagree
  with the text beside it, and calculated weapon cells are compared as calculated for this
  character. A worn item is compared with its own slot; otherwise a finger item with the first
  empty finger, else the first, and a wrist item with the first wrist.
- "Upgrade" is: more damage per round for a weapon; for armour, better in at least one of AC, DR,
  accuracy and crits and worse in none. Weight is shown but does not decide.
- There is no staff chip: the item table's weapon types are the four listed.
- Empty `types` means all: "none ticked" (an empty list in MME) cannot be asked for and is not
  needed.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check` and `tools/guard.sh` pass.
- `cargo test -p touchstone --test all list_filters` passes with the nine tests of step 10, and
  `cargo test -p touchstone --test all evaluate` still passes.
- `grep -n "level_ahead\|vs_worn\|upgrades_only\|unlock_level\|facets" bin/touchstone/src/evaluate.rs`
  shows all five.
- `git diff --name-only "$BASE" -- crates/ web/` and `git status --porcelain -- crates/ web/`
  print nothing (the rules crates and the web are untouched).
- `grep -n "level_ahead" docs/design.md` prints a line.

---
id: U-004b
title: Structured detail API (monsters, spells, shops, classes, races)
model: sonnet
phase: 7
depends: [U-004a]
touches:
  - crates/touchstone-rules/src/detail/spell.rs
  - crates/touchstone-rules/tests/all/misc_detail.rs
  - bin/touchstone/src/structured/
  - bin/touchstone/src/panes.rs
  - bin/touchstone/src/detail.rs
  - bin/touchstone/tests/all/structured.rs
  - bin/touchstone/tests/all/monsters.rs
  - bin/touchstone/tests/all/panes.rs
  - web/src/lib/detail.samples.ts
  - web/src/lib/detail.test.ts
  - docs/design.md
---

## Goal
The other five kinds of `/api/detail/{kind}/{n}` get their typed objects (`monster`, `spell`,
`shop`, `class`, `race`), their header badges, and for the monster pane a `section` and a semantic
`tone` on every line plus typed `sources` for where it spawns. The shapes are fixed in
`tasks/U-004a-detail-api.md`, section "Response shape"; this card says where each value comes from
and how it is pinned. Second half of U-004; closes the server side of F5 for these kinds.

## Read
- `tasks/U-004a-detail-api.md`: "Response shape" (the contract) and its Do steps 2 to 5 (the
  module and helpers you build on).
- `bin/touchstone/src/structured/mod.rs` and `structured/item.rs` as U-004a left them
  (`code_label`, `ability`, `NamedRef`, `ItemRef`, `item_ref`, `section_of_item`, `HeaderJson`,
  `Badge`, `SourceJson`, `Tone`), and in
  `bin/touchstone/src/detail.rs` the helper `stats` (make it `pub(crate)` if U-004a did not).
- `bin/touchstone/src/panes.rs`: `spell_pane`, `shop_pane`, `class_race_pane`, `monster_pane`,
  `line_json`, `LineJson`, `LineCellJson`, `line_target`.
- `crates/touchstone-rules/src/detail/monster.rs`: the colour constants at the top,
  `MonsterRow`, `MonsterCell`, and the labels and cell texts written by `detail_steps` (lines 537
  to 823), `mob_attacks`, `look_up_monster_regen`, `add_damage_out_text` (its heading row),
  `scripting_and_lair` (its heading rows). Do not read the rest of the file.
- `crates/touchstone-rules/src/reachability.rs`: `reach_not_computed_rows` and
  `monster_reach_rows` only (the label "Reachable").
- `crates/touchstone-rules/src/detail/spell.rs`: `SpellDetail`, `spell_targets_text`,
  `class_list`, `detail_inner`. `crates/touchstone-rules/src/spell_cast.rs`: `struct
  SpellCastValues`, `spell_attack_type_enum`.
- `crates/touchstone-rules/src/detail/shop.rs`: `ShopStockRow`, `TrainingRow`, `ShopLines`,
  `ShopDetail`. `crates/touchstone-rules/src/detail/class_race.rs` whole.
  `crates/touchstone-rules/src/rows.rs`: `class_steps` and `add_race_row` (what the Classes
  and Races lists print for Exp, Cmbt and HP); `crates/touchstone-rules/src/stats.rs`:
  `get_class_min_hp`, `get_class_max_hp`.
- `crates/touchstone-model/src/tables.rs`: `Monster`, `MonsterAttack`, `MidSpell`, `DropSlot`,
  `Spell`, `Shop`, `ShopSlot`, `Class`, `Race`; `enums.rs`: `MonsterType`, `Alignment`, `Magery`,
  `ShopType`, `ClassWeaponType`, `ArmourType`.
- `web/src/lib/monsters.ts`: `COLOR_CLASS` (the colour table `tone` mirrors).
- `bin/touchstone/tests/all/monsters.rs`: `detail_world`, `router`, `character`, `want_line`,
  `got_line`, `monster_panes_match_the_oracle_without_a_character`, `character_case`.
  `bin/touchstone/tests/all/panes.rs`: `misc_app`, `shop_panes_match_the_oracle`,
  `spell_panes_match_the_oracle`, `class_and_race_panes_match_the_oracle`.

## Do
Constraints that bite here: no existing field, text or number of the response changes; the rules
crate gains fields only; tests are modules of `tests/all/main.rs`, deterministic, and say above
each pinned value where it came from. Describe behaviour in your own words; MME procedures may be
named, not pasted. The web samples are invented records, never MME data.

1. **Lines: `section` and `tone`.** `LineJson` gains `section: &'static str` and
   `#[serde(skip_serializing_if = "Option::is_none")] tone: Option<Tone>`; `LineCellJson` gains
   the same optional `tone`.
   - `tone` of a VB colour (`structured::tone_of(color: i32) -> Option<Tone>`): 204, 0xC0, 0xFF
     are `destructive`; 0x8000 `positive`; 0xCC6600 `info`; 0x80FF and 0x40C0 `warning`;
     0x800080, RGB(144, 4, 214) and RGB(193, 0, 232) `violet`; RGB(192, 192, 192) and any negative
     value (a system colour) `muted`; anything else none. A line's tone is that of its
     `fore_color`, a cell's that of its own.
   - `section` (`structured::monster::sections(rows: &[MonsterRow]) -> Vec<&'static str>`), a
     walk over the rows in order starting in `attributes`; a row moves the walk, and belongs to
     the new section, when its label is "Item Drops" (`drops`), "Mob's Attacks" (`attacks`),
     starts with "Damage vs " (`damage`), starts with "Scripting" (`scripting`), is "Lair Stats"
     (`lair`), is "Reachable" (`reach`), or is "Spawns via ..." (`spawns`). Blank separator rows
     keep the section they follow.
2. **`monster`** (`structured/monster.rs`, built in `monster_pane` from the record, the pane's
   `AbilityEnv` and the rows):
   - model: `hp`, `hp_regen`, `ac`, `dr`, `mr` (`magic_res`), `type` and `alignment`
     (`code_label` with `MonsterType` and `Alignment`), `undead` (`undead == 1`), `regen_hours`
     (`regen_time`), `game_limit`, `follow_pct`, `charm_level`, `bs_defense`, `energy` (the
     record's when the data is 1.71 or newer and it is not 0, else 1000), `weapon`
     (`weapon != 0`; `structured::item_ref`), `guards` (ability 146 with a value above 0),
     `drops` (slots with an item, each `item` through `item_ref`; `chance` is `pct`), `cash.copper` (`r` x 1,000,000 + `p` x 10,000 + `g` x 100 + `s` x 10 +
     `c`, as an `i64`), `create_spell` and `death_spell` (when the record's number is above 0).
   - `abilities`: slots with `ability > 0` other than 146, worded by `get_ability_stats(a, v,
     true, false)` on the pane's env, through `structured::ability` (a slot MME prints nothing
     for is left out).
   - `attacks`: slots with `att_type` 1, 2 or 3 and `pct > 0`, in slot order. `kind`: 1
     `physical`, 3 `rob`, 2 `spell`. `name`: the trimmed name, or "Attack y" (y counts the listed
     attacks from 1) when blank. `min`, `max`, `accuracy` (`acc`) for physical and rob, else
     `null`. For a spell attack `spell.spell` is record `acc`, `level` is `max`, `success` is
     `min`. `energy` is the slot's; `max_per_round` is the monster's energy divided by it, whole
     part, when it is above 0. `hit_spell` when the slot has one.
   - `between_rounds`: `mid_spells` with a spell, in order; `level` is `lvl`.
   - parsed from the rows: `exp` (the "Experience" cell without its commas; 0 for an empty
     cell); `hostile` (the
     "Alignment" cell ends with "[Not-Hostile]": `no`; "[Not-Hostile to EVIL]": `not_to_evil`;
     else `yes`); `cash.text` (the "Cash (up to)" cell; `cash` is `null` without that row);
     `greet_textblock` (`greet_txt` when a row tagged `greet_text` exists, else `null`); each
     attack's `chance` (the first `(N%)` of its row label; the attack rows are the rows of
     section `attacks` whose label starts with `(` or with "Attack "; they pair with the listed
     attack slots in order), each between-rounds `chance` (the `(N%)` that starts its cell, the
     rows being the one labelled "Between Rounds" and the blank-labelled rows after it whose
     cell starts with `(`; N can be negative); `damage` (one entry per "Dmg/Round *" row:
     `avg` after "AVG: ", `max` after ", Max: " or ", Max Seen: " when present, `note` the text
     after `"   * "`, `versus` by the row's colour: 204 `none`, RGB(144, 4, 214) `character`,
     0x40C0 `party`).
   - every `effect` (create, death, between rounds, an attack's spell, a hit spell) is parsed
     from the cell of the row for that spell (labels "Create Spell:" and "Death Spell"; a
     between-rounds row; the attack's own row, whose cell starts "Spell: ["; the row under an
     attack whose cell starts "Hit Spell: ["): the text between `"[" + get_spell_name(names,
     spell, hide) + ", "` and the cell's last `]`; '' when the row is not there.
   - Header: `name` is the record's name; badges `type`, `alignment`, then `undead` ("Undead")
     and `not_in_game` ("Not in game", tone `muted`) when they apply.
   - `sources` for a monster: one per row of section `spawns` after its heading row, in order:
     `label` the first cell's text, `note` the row's label without its trailing colon and
     spaces, `group` by the row's tag in lower case (`room`: `rooms`; `monster`: `monsters`;
     `textblock`: `scripts`; `item`: `items`; `spell`: `spells`; anything else `other`),
     `target` the line's target, the other fields `null`.
3. **`spell`.** Rules, `detail/spell.rs`: `SpellDetail` gains `pub cast:
   Option<SpellCastValues>`, `pub used_character: bool` and `pub usable: Option<bool>`; in
   `detail_inner` set `out.cast = Some(cast.clone())` after `calculate_spell_cast`,
   `out.used_character = use_character`, and `out.usable = Some(usable)` when the filter's
   character is present and `opts.level_box > 0.0` (else it stays `None`). No line that builds
   text changes. Then `structured/spell.rs`:
   - model: `short` ('' for none), `req_level`, `cap`, `mana` (`mana_cost`), `energy`
     (`energy_cost`), `difficulty` (`diff`), `magery` (`code_label` with `Magery`),
     `magery_level` (`magery_lvl`), `learnable`, `target` (label `spell_targets_text`),
     `attack_type` (label `spell_attack_type_enum(n, false)`).
   - rules: `cast` from `SpellDetail.cast` (`level` `n_cast_level`, `min` `n_min_cast`, `avg`
     `n_avg_cast`, `max` `n_max_cast`, `casts` `n_num_casts`, `duration` `n_duration`,
     `mana_cost` `n_mana_cost`, `chance` `n_cast_chance`, `oom_rounds` `n_oom`, `does_damage`,
     `does_heal`, `round_damage` `n_avg_round_dmg`, `round_heal` `n_avg_round_heals`,
     `uses_character` `used_character`); `usable` from `SpellDetail.usable`.
   - from the pane's rows by label: `effect` ("Effect", '' when absent), `removes` ("Removes"),
     `resist` (`null` without a "Resist" row; else `code` `type_of_resists`, `label` the row's
     value, `chance` `n_full_resist_chance` when above 0).
   - `classes`: only when a "Classes" row exists: the numbers of `Spell.classes` (the text
     between each pair of parentheses) as `NamedRef`.
   - `abilities`: slots with `ability != 0`, worded by `get_ability_stats(a, v, true, false)`
     on `AbilityEnv::for_world` with the pane's `hide_record_numbers` and
     `avg_level_max_all_stats`, through `structured::ability`.
   - A spell whose pane ends early (MME's error handler: the text is empty) has `cast` `null`
     when the cast was not reached, and the row-derived fields empty.
   - Header badge `magery` ("Mage 3": the magery label and level) when `magery != 0`.
4. **`shop`** (`structured/shop.rs`, from the record and `ShopDetail.lines`): `type`
   (`ShopType`), `min_level`, `max_level`, `markup_pct`, `class` (`class_rest != 0`), `charm`
   and `charm_label` (the values the pane already returns), `show_sell`. `stock`: the
   `ShopLines::Stock` rows zipped with the record's slots that hold an item, in order: `item`
   (`structured::item_ref`, so it carries its `section`), `max`, `regen` (`time`, `pct`, `amount` as `minutes`, `pct`, `amount`; `null` unless all three
   are above 0), `regen_text` (`ShopStockRow.regen`), `copper` (`Val` of the row's `copper`),
   `price` (the row's `cost`). `training`: the `ShopLines::Training` rows (`level`, `copper`,
   `price`). Both lists are empty for the other variant. Header badge `type`.
5. **`class`, `race`** (`structured/class_race.rs`): `class`: the figures the Classes list
   prints, not the raw columns (MME shows a class's exp table as `ExpTable + 100`, its combat
   level as `CombatLVL - 2` and its HP roll per level as `MinHits` to `MinHits + MaxHits`; the
   stored `MaxHits` is the width of the roll): `exp_pct` is `exp_table + 100`, `combat` is
   `combat_lvl - 2`, `hp_min` is `touchstone_rules::stats::get_class_min_hp` and `hp_max` is
   `get_class_max_hp` of the record; `weapon` (`weapon_type`,
   `ClassWeaponType`), `armour` (`armour_type`, `ArmourType`), `magery` (`magery_type`,
   `Magery`), `magery_level` (`magery_lvl`). `race`: `exp_pct` (`exp_table`), `hp_bonus`
   (`hp_per_lvl`), `cp` (`base_cp`), `stats` in the order `str`, `int`, `wil`, `agl`, `hea`,
   `chm` with labels "Strength", "Intellect", "Willpower", "Agility", "Health", "Charm" and the
   record's `m_*` and `x_*` as `min` and `max`. `abilities` for both: the slots the pane prints
   (not 0; a class also skips 59), worded by `get_ability_stats(a, v, true, false)` on the env
   `class_race_pane` builds, through `structured::ability` (blank texts left out); empty when
   the pane's `text` is empty. No badges.
6. **Tests**, added to `bin/touchstone/tests/all/structured.rs` (make the helpers of
   `monsters.rs` and `panes.rs` you need `pub(crate)`; change nothing else in `panes.rs`):
   - `monster_facts_mirror_the_lines`: every monster of case `nochar` of
     `fixtures/rules/monster_detail.json` (the request of
     `monster_panes_match_the_oracle_without_a_character`) and of case `warrior-notcalc` (the
     first case of `monster_panes_match_the_oracle_with_a_character`). For the second, split
     `character_case` in `monsters.rs` without changing what it asserts: a
     `pub(crate) fn character_setup(id: &str) -> (axum::Router, Value, Vec<i64>)` that builds the
     seeded app, the request body and the monster numbers, which `character_case` then calls.
     Read the records from a second `detail_world(true)`. For each: the "HPs" cell starts with
     `"{hp} (Regens: {hp_regen} "`; "AC/DR" is `"{ac}/{dr}"`; "MR", "Follow %", "Charm LVL" equal
     their fields; "Type" equals `type.label`; "Alignment" starts with `alignment.label`; `exp`
     is within 1 of the record's `exp x exp_multi`; drop k's cell starts with `"{k}. "`, contains
     the item's name and ends with `"({chance}%)"`; every ability text occurs in the "Abilities: "
     cell in order; attack k's row label contains `"({chance}%)"` and its name, a physical one's
     cell is `"Min-Max: {min}-{max}"` and the following rows hold `"Accuracy: {accuracy}"` and
     `"Energy: {energy}"` (with `" (Max {max_per_round}x/round)"` when set); a spell attack's
     cell ends with `", {effect}]"` and a following row is `"Success %: {success}"`; `damage`
     has one entry per "Dmg/Round *" row and `"AVG: {avg}"` starts that row's cell.
   - `monster_lines_have_sections_and_tones`: over the same panes, the first line is in
     `attributes`; a line labelled "Item Drops" is in `drops`, "Mob's Attacks" in `attacks`,
     "Lair Stats" in `lair`, "Spawns via ..." in `spawns`; sections never return to
     `attributes`; every line and cell with a `color` listed in step 1 has that `tone`; a
     monster with spawn rows has as many `sources` as lines after the "Spawns via ..." heading.
   - `spell_facts_mirror_the_rows`: every `spell-N` case of `fixtures/rules/misc_detail.json`:
     `target.label`, `attack_type.label`, `resist.label`, `effect`, `removes` equal the rows
     labelled "Target", "Attack Type", "Resist", "Effect", "Removes" (absent row: '' or
     `null`); "Difficulty", when present, equals `difficulty`; the "Classes" row has one entry
     per `classes` element, each starting with its name; a "Min/Avg/Max" row contains
     `": {min}/"` and `"/{max}"` (the row's own average can differ from `cast.avg`, which MME
     scales for some casters, so it is not compared); a "Mana each" row equals
     `mana_cost / casts`, whole part; `cast` is not `null` whenever `text` is not empty.
   - `shop_facts_mirror_the_rows`: every `shop-N-0` and `shop-N-1` case: the rows of kind
     `shop_line` and `stock` (or `training`) have the same length, and row k's value equals
     element k's `price`; a stock row's label equals `item.name` when the item exists; the text
     is `"Levels: {min_level} to {max_level} -- Markup: {markup_pct}%"` followed by nothing or
     `" -- Class: "` and a text that contains `class.name`.
   - `class_and_race_facts_mirror_the_text`: every `class-N` and `race-N` case: the non-empty
     ability texts joined with `", "` equal `text`.
   - `class_and_race_facts_are_the_list_figures`, on the same app (`misc_app` over
     `fixtures/rules/misc_detail.json`). Comment above the assertions: the expected texts are
     the cells of `POST /api/evaluate/classes` and `/races`, MME's `AddClass2LV` and
     `AddRace2LV` rows, which `fixtures/rules/rows.json` pins in the rules crate
     (`crates/touchstone-rules/tests/all/rows.rs`). Post `{}` to both lists; find a cell by the
     index of its column id in `columns`. For every class row: `GET
     /api/detail/classes/{number}` gives a `class` whose `format!("{}%", exp_pct)` equals the
     `exp` cell's text, `combat.to_string()` the `cmbt` cell's, and `format!("{}-{}", hp_min,
     hp_max)` the `hp` cell's. For every race row: `format!("{}%", exp_pct)` equals the `exp`
     cell and `hp_bonus.to_string()` the `hp` cell. Assert at least 10 classes and 10 races
     were checked.
   - `item_refs_carry_their_section`: over the monster panes of `monster_facts_mirror_the_lines`
     and the `shop-N-0` cases: every `drops[].item`, a non-null `weapon` and every
     `stock[].item` has a `section` of `weapons`, `armour` or `items`, and where a line of the
     same pane has a target for that item number (`table` `items`), the two sections are
     equal. At least one such ref is seen.
   - `kind_keys_are_the_contract`: the sorted keys of each object equal:
     `monster`: `abilities, ac, alignment, attacks, between_rounds, bs_defense, cash,
     charm_level, create_spell, damage, death_spell, dr, drops, energy, exp, follow_pct,
     game_limit, greet_textblock, guards, hostile, hp, hp_regen, mr, regen_hours, type, undead,
     weapon`; `spell`: `abilities, attack_type, cap, cast, classes, difficulty, effect, energy,
     learnable, magery, magery_level, mana, removes, req_level, resist, short, target, usable`;
     `shop`: `charm, charm_label, class, markup_pct, max_level, min_level, show_sell, stock,
     training, type`; `class`: `abilities, armour, combat, exp_pct, hp_max, hp_min, magery,
     magery_level, weapon`; `race`: `abilities, cp, exp_pct, hp_bonus, stats`.
   - Unit tests beside the code: `tone_of` for every listed colour and one unlisted; `sections`
     on a hand-written row list in both orders (damage before attacks and after).
   - Updated: `got_line` in `tests/all/monsters.rs` also removes `section` and `tone` from the
     line and `tone` from each cell before the comparison with the fixture (the fixture has
     MME's fields only). In `crates/touchstone-rules/tests/all/misc_detail.rs`, inside
     `spell_detail_matches_the_oracle`, assert `cast.is_some()` for every result whose text is
     neither empty nor "spell not found" (an error before the cast, or a missing spell, leaves
     it `None`). No test is removed.
7. **Web.** `web/src/lib/detail.samples.ts`: add `SAMPLE_MONSTER_PANE` (a made-up monster with
   two drops, one physical and one spell attack, one between-rounds spell, lines in at least the
   sections `attributes`, `attacks`, `damage`, `spawns`, two spawn sources),
   `SAMPLE_SPELL_PANE`, `SAMPLE_SHOP_PANE` (three stock rows), `SAMPLE_TRAINER_PANE` (training
   rows), `SAMPLE_CLASS_PANE`, `SAMPLE_RACE_PANE`, all typed `Pane`. In `detail.test.ts`, extend
   'the structured contract' with the five key lists of step 6 against the samples.
8. **Docs.** Extend the "Detail panes" paragraph of `docs/design.md` (U-004a) with one sentence
   per kind on what is typed, one on `section` and `tone`, and one saying that a class's
   `exp_pct`, `combat` and `hp_max` are the figures the Classes list shows (table plus 100,
   combat level minus 2, minimum plus the stored roll width).

Decisions
- A monster's computed sections (damage against it, the scripting estimate, lair statistics,
  reachability) stay lines, now grouped by `section` and coloured by `tone`: their numbers are
  worked out deep inside the port and each line already is a label and a value.
- Values MME rounds or words on the way to the line (`exp`, attack chances, the stored damage)
  are parsed from the line so the page shows exactly MME's figure; record fields are read from
  the record.
- `violet` stays a tone: MME's purple marks what was calculated against this character or
  party, which none of the four semantic colours means.
- A monster's `sources` are its spawn lines; their `label` keeps MME's whole cell (the lair
  figures after the room name are part of it).
- A class's typed figures are the list's (step 5), fixed in the server and pinned to the list's
  cells: the web shows fields as sent, and U-033b's tiles read them unchanged.
- The items a monster or a shop names are `ItemRef`s (U-004a), so U-032 and U-033a link them
  without the line targets or the items table.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone structured` runs the tests of U-004a and
  `monster_facts_mirror_the_lines`, `monster_lines_have_sections_and_tones`,
  `spell_facts_mirror_the_rows`, `shop_facts_mirror_the_rows`,
  `class_and_race_facts_mirror_the_text`, `class_and_race_facts_are_the_list_figures`,
  `item_refs_carry_their_section`, `kind_keys_are_the_contract`, all passing.
- `cargo test -p touchstone monster_panes_match_the_oracle`, `shop_panes_match_the_oracle`,
  `spell_panes_match_the_oracle` and `class_and_race_panes_match_the_oracle` pass.
- `git diff --stat "$BASE" -- crates/touchstone-rules/src crates/touchstone-model crates/touchstone-vb6`
  lists only `crates/touchstone-rules/src/detail/spell.rs`, where `BASE` is the commit this
  branch started from (`BASE=$(git rev-parse HEAD)` before the first edit; `main` is behind
  the merged cards, so do not compare with it).
- `cargo test -p touchstone-rules spell_detail_matches_the_oracle` passes.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.

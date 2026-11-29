---
id: U-033b
title: Class and race detail
model: sonnet
phase: 7
depends: [U-030b, U-033a]
touches:
  - crates/touchstone-rules/src/class_race_builder.rs
  - crates/touchstone-rules/tests/all/class_race_builder.rs
  - bin/touchstone/src/class_race_builder.rs
  - bin/touchstone/tests/all/class_race_builder.rs
  - bin/touchstone/src/structured/class_race.rs
  - bin/touchstone/tests/all/structured.rs
  - web/src/lib/api.ts
  - web/src/lib/builder.ts
  - web/src/lib/builder.test.ts
  - web/src/lib/classracedetail.ts
  - web/src/lib/classracedetail.test.ts
  - web/src/lib/components/detail/classrace/
  - web/src/lib/components/detail/kinds/classes.ts
  - web/src/lib/components/detail/kinds/classes.svelte
  - web/src/lib/components/detail/kinds/races.ts
  - web/src/lib/components/detail/kinds/races.svelte
  - web/src/lib/components/ClassRaceBuilder.svelte
  - web/src/lib/components/ExpTable.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/scripts/computed-shots.cjs
  - docs/design.md
---

## Goal
A class and a race each have a structured detail view on U-030's framework: tiles, the race's
stat ranges as a table, abilities as chips, and the class-with-race build as a table of numbers
(exp, hit points and swings at four levels) with the exp-by-level table under it, instead of a
monospace text box. The build endpoint gains the numbers beside its text, and a class's typed
exp, combat and HP figures become the ones the Classes list shows. Second half of U-033
(U-033a is spells and shops); closes F5 and F8 for classes and races.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Detail views".
- `tasks/U-004a-detail-api.md`, "Response shape": `ClassFacts`, `RaceFacts`, `AbilityFact`,
  `CodeLabel`. `tasks/U-004b-detail-api.md`: Do step 5 and `SAMPLE_CLASS_PANE`,
  `SAMPLE_RACE_PANE` of step 7.
- `tasks/U-030a-detail-framework.md`: Do steps 1 (`Tile`, `DetailAction`, `DetailContext`,
  `KindLogic`, `kindLogic`), 3 (`DetailSection`, `FactTable`, `ChipList`, `GenericBody`), 4
  (`DetailView`, how a kind's body is found and what it receives) and 5 (`kinds/`).
  `tasks/U-030b-detail-framework.md`: step 4 (how `ExplorerView` passes the class and race
  children to `DetailView`) and its last decision (a kind's extras come with the kind's card).
  U-031 is merged (U-033a, which this card depends on, waits for it):
  `web/src/lib/itemdetail.ts`, `detail/item/ItemDetail.svelte` and `kinds/items.*` are the
  model.
- `crates/touchstone-rules/src/class_race_builder.rs`: `Built` and `build` whole (the three
  blocks that fill `out[0..=4]`: exp, HP, speed).
- `crates/touchstone-rules/tests/all/class_race_builder.rs`: `rows`, `selected`,
  `builder_text_matches_mme`.
- `bin/touchstone/src/class_race_builder.rs`: `BuildJson`, `build_route`.
- `bin/touchstone/src/structured/class_race.rs` (U-004b, built): `fn class`, where
  `exp_pct`, `combat`, `hp_min` and `hp_max` are filled from the raw columns.
  `crates/touchstone-rules/src/rows.rs`: `class_steps` and `add_race_row` (what the Classes
  and Races lists print for Exp, Cmbt and HP); `crates/touchstone-rules/src/stats.rs`:
  `get_class_min_hp`, `get_class_max_hp`.
  `bin/touchstone/tests/all/structured.rs`: `class_and_race_panes`,
  `class_and_race_facts_mirror_the_text`, `kind_keys_are_the_contract`;
  `bin/touchstone/tests/all/panes.rs`: `misc_app`, `fixture`, `call` (all `pub(crate)`).
  `bin/touchstone/tests/all/class_race_builder.rs`: `app_for`, `fixture`, `call`,
  `builder_text_agrees_through_the_endpoint`.
- `web/src/lib/components/ClassRaceBuilder.svelte` and `ExpTable.svelte` whole (what is
  replaced), `web/src/lib/builder.ts`, `web/src/lib/builder.test.ts`.
- `web/src/lib/api.ts`: `ClassRaceBuild`, `builderPath`, `BuilderEquip`, `BuilderSpellbook`,
  `ExpRow`, `ExpQuery`, and in `createApi` `classRaceBuild`, `builderEquip`,
  `builderSpellbook`, `expTable`, `table`.
- `web/src/lib/spelltools.ts` (`bookSeed`), `web/src/lib/spellbook.svelte.ts` (`spellBook.show`),
  `web/src/lib/character.svelte.ts` (`getCharacterStore`, `edit`).
- `web/src/lib/components/ui/select/` (`SimpleSelect`: string values), `ui/input/` (`Input`,
  `numeric`).
- Where the old two are mounted: `grep -rn "ClassRaceBuilder\|ExpTable" web/src --include=*.svelte`
  (`ExplorerView.svelte` when this card was written).

## Do
Constraints that bite here: the build text and every number in it stay exactly as they are
(`builder_text_matches_mme` and `builder_text_agrees_through_the_endpoint` pass unchanged); the
build endpoint gains fields only, and a test pins each new number to the line that prints it.
The one value change is step 3a: three typed fields of a class, added by U-004b and shown
nowhere yet, become the figures MME's list prints; no MME text changes.
Rules-crate tests are modules of `tests/all/main.rs`; the line above a pinned value says where it
came from. Web: Svelte 5 runes, TypeScript strict, shared controls only, theme tokens only,
numbers in `num`.

1. **Rules: keep the numbers the builder prints.** In `class_race_builder.rs`:
   ```rust
   /// One level row of the builder as numbers: what its line prints.
   #[derive(Debug, Clone, Copy, PartialEq, Default)]
   pub struct BuiltStep {
       pub level: i32,
       pub exp: Option<f64>,
       pub health: Option<i32>,
       pub hp_min: Option<i32>,
       pub hp_max: Option<i32>,
       pub agility: Option<i32>,
       pub swings: Option<f64>,
       pub damage: Option<i32>,
       pub weapon_speed: Option<i32>,
       pub weapon_damage: Option<i32>,
   }
   ```
   `Built` gains `pub exp_chart: Option<i32>`, `pub hp_roll: Option<(i32, i32)>` and `pub steps:
   [BuiltStep; 4]`, and its derive loses `Eq` (it now holds `f64`). In `build`, without changing
   or re-wrapping a line that builds text (the local level array keeps its name `steps`; the
   new array is a local `numbers: [BuiltStep; 4]` returned as `Built.steps`): set
   `numbers[x - 1].level = i32::from(steps[x])` for the four rows; in the exp block (`chart >
   0`) set `exp_chart = Some(chart)` and each row's `exp = Some(exp)`; in the HP block set
   `hp_roll = Some((min_roll, max_roll))` and each row's `health`, `hp_min` (`lo`), `hp_max`
   (`hi`); in the speed block set each row's `agility` (the value given to `ch.agility`),
   `swings` (`truncate(attack.swings, 2)`, the number the line prints), `damage`
   (`attack.round_total`), and `weapon_speed`, `weapon_damage` (2000 and 10, 3000 and 20, 4000
   and 40, 5000 and 80 for rows 1 to 4: the proxy weapon the row's tag names).
2. **Rules test** `builder_numbers_mirror_the_text` in
   `crates/touchstone-rules/tests/all/class_race_builder.rs`, over the same cases and the same
   call as `builder_text_matches_mme` (skip `spellbook-` cases and cases where `build` is
   `Err`). Comment above the assertions: the expected text is the one
   `fixtures/rules/class_race_builder.json` pins through `builder_text_matches_mme`; each number
   must be the one its line prints. For every case:
   - `exp_chart` is `Some(c)` exactly when `lines[0]` starts with "EXP Chart: ", and then it
     starts with `format!("EXP Chart: {c}%")`.
   - `hp_roll` is `Some((a, b))` exactly when `lines[0]` contains "HP Range: ", and then it
     contains `format!("HP Range: {a}-{b}")`.
   - for `x` in 1..=4 with `s = steps[x - 1]` and `line = &lines[x]`: `s.level == levels[x]`;
     `s.exp` is `Some(e)` exactly when the line starts with `format!("EXP @ LVL {}: ",
     s.level)`, and the text after that prefix up to the first space (or the end of the line),
     commas removed, equals `touchstone_vb6::cstr(e)` (the line prints that string with commas
     put in; comparing strings avoids a round trip through a parsed number); `s.health` is
     `Some` exactly when the line contains "HP @ LVL ", and then it contains
     `format!("HP @ LVL {}/{} HEA: {}-{}", s.level, health, hp_min, hp_max)`; `s.agility` is
     `Some` exactly when the line contains " AGI: ", and then it contains `format!(" {}/{} @ LVL {}/{} AGI: {} swings ({})", weapon_speed, weapon_damage,
     s.level, agility, touchstone_vb6::cstr(swings), damage)`.
   - after the loop: at least 20 cases had an exp row, 20 an HP row and 20 a speed row.
3. **Endpoint.** `BuildJson` gains `exp_chart: Option<i32>`, `hp_roll: Option<RollJson>`
   (`struct RollJson { min: i32, max: i32 }`) and `steps: Vec<StepJson>` (`StepJson` has the ten
   fields of `BuiltStep` under the same names). On success `steps` has four entries; in the
   error arm `exp_chart` and `hp_roll` are `None` and `steps` is empty. The JSON:
   ```json
   { "class": 1, "race": 2, "text": "...", "lines": ["..."], "levels": [1, 10, 25, 50, 100],
     "error": null, "exp_chart": 250, "hp_roll": { "min": 4, "max": 9 },
     "steps": [ { "level": 10, "exp": 12345.0, "health": 40, "hp_min": 55, "hp_max": 80,
                  "agility": 50, "swings": 2.33, "damage": 46,
                  "weapon_speed": 2000, "weapon_damage": 10 } ] }
   ```
   Test `builder_numbers_ride_beside_the_text` in
   `bin/touchstone/tests/all/class_race_builder.rs`, over the ids of
   `builder_text_agrees_through_the_endpoint`: `steps` has four entries and `steps[k].level ==
   levels[k + 1]`; the sorted keys of a step are `agility, damage, exp, health, hp_max, hp_min,
   level, swings, weapon_damage, weapon_speed`; for `race-13-class-09` (comment:
   `fixtures/rules/class_race_builder.json`, the same text the test above pins) `text` contains
   `format!("EXP Chart: {}%", exp_chart)` and, for every step, `format!("HP @ LVL {}/{} HEA:
   {}-{}", level, health, hp_min, hp_max)`; for `none` every optional field of every step is
   null and `exp_chart` is null.
3a. **A class's figures are the list's.** MME shows a class's exp table as `ExpTable + 100`,
   its combat level as `CombatLVL - 2` and its HP roll per level as `MinHits` to `MinHits +
   MaxHits` (the Exp, Cmbt and HP cells `class_steps` builds; `GetClassMaxHP`): the stored
   `MaxHits` is the width of the roll, not its top. U-004b fills `ClassFacts` from the raw
   columns, which would put "0%" and "6-4" in a tile beside a list row that reads "100%" and
   "6-10". In `structured/class_race.rs`, `fn class`: `exp_pct` is `c.exp_table + 100`,
   `combat` is `c.combat_lvl - 2`, `hp_min` is
   `touchstone_rules::stats::get_class_min_hp(Some(c))` and `hp_max` is
   `get_class_max_hp(Some(c))`. A race's `exp_pct`, `hp_bonus` and `cp` stay the raw columns
   (the Races list prints them as they are). Nothing else in that file changes; no key is
   added or removed (`kind_keys_are_the_contract` passes unchanged). The web sample
   `SAMPLE_CLASS_PANE` is invented data and stays as it is.
   Test `class_and_race_facts_are_the_list_figures` in `bin/touchstone/tests/all/structured.rs`,
   beside `class_and_race_facts_mirror_the_text`, on `crate::panes::misc_app` over
   `fixtures/rules/misc_detail.json`. Comment above the assertions: the expected texts are
   the cells of `POST /api/evaluate/classes` and `/races`, MME's `AddClass2LV` and
   `AddRace2LV` rows, which `fixtures/rules/rows.json` pins in the rules crate
   (`crates/touchstone-rules/tests/all/rows.rs`). Post `{}` to both lists; find a cell by the
   index of its column id in `columns`. For every class row: `GET
   /api/detail/classes/{number}` gives a `class` whose `format!("{}%", exp_pct)` equals the
   `exp` cell's text, `combat.to_string()` the `cmbt` cell's, and `format!("{}-{}", hp_min,
   hp_max)` the `hp` cell's. For every race row: `format!("{}%", exp_pct)` equals the `exp`
   cell and `hp_bonus.to_string()` the `hp` cell. Assert at least 10 classes and 10 races
   were checked.
4. **`web/src/lib/api.ts`.** Add `export interface BuildStep { level: number; exp: number |
   null; health: number | null; hp_min: number | null; hp_max: number | null; agility: number |
   null; swings: number | null; damage: number | null; weapon_speed: number | null;
   weapon_damage: number | null }` and to `ClassRaceBuild`: `exp_chart: number | null; hp_roll:
   { min: number; max: number } | null; steps: BuildStep[]`.
5. **`web/src/lib/builder.ts`.** Keep `spellbookNote` and `pairFor`. Delete `boxText`. Add:
   - `interface BuildRow { level: number; exp: string; health: string; hp: string; weapon:
     string; agility: string; swings: string; damage: string }`
   - `interface BuildView { expChart: string; hpRoll: string; show: { exp: boolean; hp: boolean;
     speed: boolean }; rows: BuildRow[] }`
   - `buildView(b: ClassRaceBuild): BuildView`: `expChart` is `${exp_chart}%` or `''`; `hpRoll`
     `${min}-${max}` or `''`; `show.exp` when any step has `exp`, `show.hp` when any has
     `health`, `show.speed` when any has `agility`; a row's `exp` is
     `exp.toLocaleString('en-US')`, `hp` `${hp_min}-${hp_max}`, `weapon`
     `${weapon_speed}/${weapon_damage}`, the rest `String(...)`; a null gives `''`.
   - `otherOptions(rows: { number: number; name: string }[]): { value: string; label: string
     }[]`: the rows with a name, in table order, `value` the number as a string.
6. **`web/src/lib/classracedetail.ts`** (pure):
   - `classTiles(c: ClassFacts): Tile[]`: `exp` "Exp table" (`String(c.exp_pct)`, `unit` `%`);
     `hp` "HP per level" (`${hp_min}-${hp_max}`); `combat` "Combat" (`String(c.combat)`);
     the three fields are shown as sent: step 3a makes them the list's figures;
     `magery` "Magic" (`c.magery.label`, with `unit` `level ${c.magery_level}` when
     `c.magery.code !== 0`).
   - `raceTiles(r: RaceFacts): Tile[]`: `exp` "Exp table" (`unit` `%`), `hp` "HP bonus per
     level" (`String(r.hp_bonus)`), `cp` "CP" (`String(r.cp)`).
   - `classActionList(spellBook: boolean): { id: 'use' | 'spellbook'; label: string }[]`: "Use
     for my character", and "Spell book" when `spellBook`; `raceActionList()`: `use` only.
7. **Bodies and registration.**
   - `detail/classrace/ClassDetail.svelte` (root `data-testid="class-detail"`, props `{ pane,
     ctx }`): `DetailSection` "Equipment" with a `FactTable` of "Weapons"
     (`class.weapon.label`) and "Armour" (`class.armour.label`); `DetailSection` "Abilities"
     with a `ChipList` of `class.abilities` (`label` the ability's `text`), left out when
     empty; `<BuildSection kind="class" number={ctx.number} />`.
   - `detail/classrace/RaceDetail.svelte` (root `data-testid="race-detail"`): `DetailSection`
     "Stats" with a table `data-testid="race-stats"`, columns "Stat", "Min", "Max" from
     `race.stats` (`num` cells); "Abilities" as for a class; `<BuildSection kind="race"
     number={ctx.number} />`.
   - Without the typed object (`pane.class` or `pane.race` undefined: "Class not found") each
     renders `<GenericBody {pane} {ctx} />` and nothing else.
   - `kinds/classes.svelte`: `<ClassDetail {pane} {ctx} />`; `kinds/races.svelte`:
     `<RaceDetail {pane} {ctx} />`.
   - `kinds/classes.ts`, the default export typed `KindLogic`: `tiles: (pane) => (pane.class ?
     classTiles(pane.class) : [])`; `actions(pane, ctx)`: nothing without `pane.class`, else
     `classActionList(true)` with a `run` each.
     `use`: `await api.builderEquip(ctx.number, 0)`, write a non-null `class` and `race` of the
     answer into the character with `getCharacterStore().edit`, then `goto('/character')`.
     `spellbook`: `const sb = await api.builderSpellbook(ctx.number)`; when `bookSeed(sb)` gives
     a seed call `spellBook.show(seed)`; return `spellbookNote(sb, pane.header.name)` (the
     framework shows a returned string beside the buttons). If
     `web/src/lib/spellbook.svelte.ts` no longer exists, call `classActionList(false)` and
     write no `spellbook` run.
   - `kinds/races.ts`: `tiles` from `raceTiles`; `actions`: `raceActionList()` with `use`
     running `api.builderEquip(0, ctx.number)` and the same two steps after it.
8. **`web/src/lib/components/detail/classrace/`**:
   - `BuildSection.svelte`. Props `{ kind: 'class' | 'race'; number: number }`. Root
     `data-testid="class-race-builder"`. It loads the other table (`api.table('races')` for a
     class, `'classes'` for a race) into `otherOptions`, keeps the picked number (the first
     option until one is picked; kept while the record changes if it still exists), and asks
     `api.classRaceBuild(pair.class, pair.race)` with `pairFor`, dropping answers that arrive
     out of order (the ticket pattern of the old component). It renders two sections:
     `DetailSection` titled "With a race" or "With a class": a `SimpleSelect` with
     `data-testid="builder-other"` and an `aria-label` of "Race" or "Class"; `b.error` in
     `<p role="alert" class="text-destructive">`; a `FactTable` of "Exp table" (`expChart`) and
     "HP roll per level" (`hpRoll`), rows with an empty value left out; the table
     `data-testid="builder-table"` with the columns "Level", then "Exp needed" when `show.exp`,
     "Health" and "Hit points" when `show.hp`, "Weapon (speed/damage)", "Agility", "Swings" and
     "Damage / round" when `show.speed`; when none of the three shows, the muted line "Nothing
     to work out for this pair."
     `DetailSection` "Exp by level": `<ExpLevels race={pair.race} class={pair.class} />`.
   - `ExpLevels.svelte`. Props `{ race: number; class: number }`. Root
     `data-testid="exp-table"`. An `Input numeric` for the trainer markup percent
     (`data-testid="exp-markup"`, 0 to 999, label "Trainer markup %"), and the table of
     `api.expTable({ race, class, from: 1, to: 255, markup })` (columns "Level", "Exp needed",
     "Cost to train"; `exp_text` and `train_cost` shown as sent; `num` cells; `max-h-96` with a
     sticky head), with the same out-of-order guard. No request while either number is 0.
9. **Remove.** Delete `ClassRaceBuilder.svelte` and `ExpTable.svelte`, and in
   `ExplorerView.svelte` their imports and the class and race children of `DetailView` (the
   grep of Read). The spell and shop children are U-033a's: leave them.
10. **Tests.**
    - `web/src/lib/builder.test.ts`: remove 'shows MME line breaks as plain lines'. Add
      'turns the build numbers into table rows' (a hand-written `ClassRaceBuild` with four steps
      gives `expChart` `250%`, `hpRoll` `4-9`, the three `show` flags on, `exp` with thousands
      separators, `weapon` `2000/10`); 'hides the column groups a pair has no numbers for'
      (all optional fields null: three flags off, empty strings); 'lists the named rows as
      options' (`otherOptions` drops an unnamed row and stringifies numbers).
    - New `web/src/lib/classracedetail.test.ts` (invented data only):
      `classTiles(SAMPLE_CLASS_PANE.class!)` has the ids `exp, hp, combat, magery`, and no unit
      on `magery` for a copy with magery code 0; `raceTiles(SAMPLE_RACE_PANE.race!)` has `exp,
      hp, cp`; `classActionList(true)` is `use, spellbook`, `classActionList(false)` and
      `raceActionList()` are `use`.
      In the same file, `registers the kinds`: `kindLogic('classes')` and `kindLogic('races')`
      (imported from `./components/detail/registry`, where U-030a put it) have `tiles` and
      `actions`.
    - `web/src/lib/api.test.ts` is unchanged (`builderPath` and the spellbook call stay).
11. **Script.** `web/scripts/computed-shots.cjs`: replace the line that calls
    `selectOption` on `exp-other` with `await page.getByTestId('builder-other').click();` and
    `await page.getByRole('option', { name: 'Mage', exact: true }).click();`. Nothing else in
    the script changes (it is a local helper; U-053 owns the screenshots).
12. **Docs.** `docs/design.md`: in the "Detail panes" paragraph (U-004a, U-004b) add that a
    class's `exp_pct`, `combat` and `hp_max` are the figures the Classes list shows (table
    plus 100, combat level minus 2, minimum plus the stored roll width), as a sentence at the
    end of that paragraph, before its last line about `structured.rs`; under "Server and
    API" add the bullet "`GET
    /api/class-race-builder?class=&race=`: MME's Build text for a class with a race, and beside
    it `exp_chart`, `hp_roll` and `steps`, the numbers that text prints." directly after the
    `GET /api/character/bless-spells` bullet (cards in flight beside this one add bullets
    elsewhere in the list: A-003a after the tables bullet, U-042 after the party bullet); in
    "Web UI", at the end of the `**Item, spell, shop, class and race views.**` paragraph
    (U-031's and U-033a's; no other paragraph), one sentence on the class and race views.

Test ids. Kept: `class-race-builder`, `builder-other`, `exp-table`. Removed: `builder-equip`,
`builder-spellbook`, `builder-note`, `builder-text`, `exp-other` (the first two become the
framework's `action-use` and `action-spellbook`; `exp-other` is the one line of step 11). New:
`class-detail`, `race-detail`, `race-stats`, `builder-table`, `exp-markup`.

Decisions
- This card waits for U-033a although the two share no logic: both delete children of the same
  `DetailView` block in `ExplorerView.svelte`.
- U-004 types `/api/detail`; the build is a different endpoint, so its numbers are added here.
  They are kept by the rules crate on the way to the text, never parsed back out of it.
- One picker pairs the record for both the build table and the exp table (there were two).
- "Use for my character" sets this class or this race only. The partner picked in the build
  section is a what-if and is not applied.
- The text box is gone (John: structured panels only). Copy details stays the framework's and
  yields the pane's MME text.
- Class weapon and armour kinds are facts, not tiles: a tile holds a number.
- The class figures are corrected in the server (step 3a), not adjusted in the web: the web
  shows fields as sent, and the test pins them to the list's cells. The fix sits in this card
  because U-004b was built with the raw columns and this is the first card that shows them.
- "Spell book" on a class is offered here because the dialog still exists; U-040d, which
  depends on this card, removes the action with the dialog.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone-rules builder_numbers_mirror_the_text` and
  `cargo test -p touchstone-rules builder_text_matches_mme` pass;
  `cargo test -p touchstone builder_numbers_ride_beside_the_text` and
  `cargo test -p touchstone builder_text_agrees_through_the_endpoint` pass.
- `cargo test -p touchstone class_and_race_facts_are_the_list_figures`,
  `cargo test -p touchstone class_and_race_panes_match_the_oracle` and
  `cargo test -p touchstone kind_keys_are_the_contract` pass.
- `git diff --stat "$BASE" -- crates/touchstone-rules/src` lists only `class_race_builder.rs`, and
  `git diff --stat "$BASE" -- fixtures` is empty.
- `git diff "$BASE" -- crates/touchstone-rules/src/class_race_builder.rs | grep -E '^-[^-]' | grep -c 'format!'`
  prints `0` (no line that builds text was removed).
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/builder.test.ts src/lib/classracedetail.test.ts src/lib/components/detail src/lib/controls.test.ts)` passes.
- `test ! -e web/src/lib/components/ClassRaceBuilder.svelte && test ! -e web/src/lib/components/ExpTable.svelte` succeeds.
- `grep -rnE "ClassRaceBuilder|components/ExpTable|<ExpTable([ /]|$)|boxText|builder-text|exp-other" web/src web/scripts --exclude=controls-legacy.ts`
  prints nothing (`Promise<ExpTable>`, the type in `api.ts`, is not a match; `controls-legacy.ts`
  keeps the names of deleted files on purpose and is not edited).
- `for f in kinds/classes.ts kinds/classes.svelte kinds/races.ts kinds/races.svelte classrace/ClassDetail.svelte classrace/RaceDetail.svelte classrace/BuildSection.svelte classrace/ExpLevels.svelte; do test -f web/src/lib/components/detail/$f || echo "missing $f"; done` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/detail/classrace web/src/lib/components/detail/kinds` prints nothing.

---
id: U-004a
title: Structured detail API (envelope, sources, items)
model: opus
phase: 7
depends: []
touches:
  - crates/touchstone-rules/src/detail/item.rs
  - crates/touchstone-rules/tests/all/item_detail.rs
  - bin/touchstone/src/structured/
  - bin/touchstone/src/panes.rs
  - bin/touchstone/src/detail.rs
  - bin/touchstone/src/rooms.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/tests/all/panes.rs
  - bin/touchstone/tests/all/monsters.rs
  - bin/touchstone/tests/all/structured.rs
  - bin/touchstone/tests/all/main.rs
  - web/src/lib/detail.ts
  - web/src/lib/detail.samples.ts
  - web/src/lib/detail.test.ts
  - docs/design.md
---

## Goal
`GET/POST /api/detail/{kind}/{n}` keeps every field it returns today and gains typed fields beside
them: a `header` and typed `sources` for every kind, and an `item` object for items (stats,
abilities, casts, requirements marked met or unmet, weapon damage as numbers, the comparison with
worn gear as a table). The section "Response shape" below is the contract for all six kinds; this
card implements the envelope, the sources and the item part, U-004b the rest. First half of U-004;
with U-004b it closes the server side of F4 and F5.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Detail views".
- `bin/touchstone/src/panes.rs` whole: `PaneJson`, `RefJson`, `Target`, `target_of`,
  `is_shop_row`, `references`, `Shared`, `item_pane`, `build`.
- `bin/touchstone/src/detail.rs`: `WorldNames`, `AbilityLine`, `line`, `stats`.
- `bin/touchstone/src/evaluate.rs`: `struct Ctx` (`state`, `who`, `filter_on`, `equipped_items`).
- `crates/touchstone-rules/src/detail/item.rs`: the module comment, `ItemDetail`, `DetailRow`,
  `DetailKind`, `compare_armour`, `compare_weapons`, and in `Run::steps` the ability loop
  (`s_abil`, `s_casts`, `n_percent`, `bs_acc`, `lvl_req`, `n_acc`), the "Compared to" loop and the
  weapon block (`dmg`, `label`, `force_calc`, `tchar.level`).
- `crates/touchstone-rules/src/attack.rs`: `struct AttackDamage` only.
- `crates/touchstone-rules/src/gear.rs`: `struct Character`, `item_is_usable_by_char`.
- `crates/touchstone-rules/src/locations.rs`: `LocationKind`, `LocationRow`, and how `run`,
  `value_row`, `shop_rows` and `lair_row` word a row (prefix, name, percent, footer).
- `crates/touchstone-model/src/enums.rs` (`ItemType`, `WeaponType`, `ArmourType`, `WornSlot`,
  `Currency`: `from_code`, `label`).
- `bin/touchstone/tests/all/panes.rs`: `fixture`, `fixture_world`, `router`, `call`, `case`,
  `character`, `pinned_items`. `bin/touchstone/tests/all/monsters.rs`:
  `reference_lines_link_to_their_records`.
- `web/src/lib/detail.ts` whole.

## Response shape
Written as TypeScript; the Rust structs serialize to exactly these names. Every key of a typed
object is always present (`null` where it does not apply). The only keys that can be absent are
the ones written with `?` below: the per-kind objects on `Pane`, `Badge.tone`, and `key` and
`section` of a `RefTarget`. Numbers are JSON numbers. "model" means the value is read from the `touchstone-model`
record, "rules" from a value the rules crate already computes, "parsed" from the MME text of the
same response.

```ts
export type Tone = 'positive' | 'destructive' | 'info' | 'warning' | 'violet' | 'muted';
/** A database code and MME's word for it ("Unknown (n)" for a code MME does not name). */
export interface CodeLabel { code: number; label: string }
/** A record: its number and its own name without the number ('' when the record is missing). */
export interface NamedRef { number: number; name: string }
/** An item named from another kind's facts, with the list it is shown in (`section_of_item`). */
export interface ItemRef extends NamedRef { section: 'weapons' | 'armour' | 'items' }
export interface Badge { id: string; label: string; tone?: Tone }
export interface DetailHeader { name: string; number: number; badges: Badge[] }
/** One ability slot as GetAbilityStats words it. */
export interface AbilityFact { ability: number; value: number; name: string; text: string }

export interface RefTarget {
  table: 'items' | 'monsters' | 'spells' | 'shops' | 'rooms';
  number: number;
  key?: string;
  /** New. The list the record is shown in: its URL is /<section>/<number> (rooms: /rooms/<key>). */
  section?: 'weapons' | 'armour' | 'items' | 'monsters' | 'spells' | 'shops' | 'rooms';
}

export type SourceGroup = 'monsters' | 'items' | 'shops' | 'scripts' | 'rooms' | 'spells' | 'other';
/**
 * sources[i] describes references[i]: same length, same order. A monster has no references: its
 * sources describe the lines of section `spawns` after the heading line, in order (U-004b).
 */
export interface Source {
  group: SourceGroup;
  relation: 'learn' | 'casts' | 'buys_only' | 'no_restock' | null;
  /** What the row names, without MME's "Monster: " prefix, the chance and the value. */
  label: string;
  /** The left cell of a two-column row ("Lair 3 (50%) - 5m"); null otherwise. */
  note: string | null;
  /** Percent. */
  chance: number | null;
  /** An item's shop rows: the prices as MME words them ("12G", "60S"). */
  buy: string | null;
  sell: string | null;
  /** The chest a monster's drop comes in ("iron chest"; a one-column row keeps "iron chest (10%)"). */
  via: string | null;
  target: RefTarget | null;
}

export interface Pane {
  // unchanged: kind, number, text, rows, references, lines?, compare, charm?, charm_label?, errors
  // (A-001b adds an optional top-level `description` for items; it is not part of `item`.)
  header: DetailHeader;
  sources: Source[];
  item?: ItemFacts;        // kind 'items'
  monster?: MonsterFacts;  // kind 'monsters'  (U-004b)
  spell?: SpellFacts;      // kind 'spells'    (U-004b)
  shop?: ShopFacts;        // kind 'shops'     (U-004b)
  class?: ClassFacts;      // kind 'classes'   (U-004b)
  race?: RaceFacts;        // kind 'races'     (U-004b)
}
```

### Items
```ts
export interface Requirement {
  id: 'level' | 'max_level' | 'strength' | 'class' | 'race' | 'alignment';
  label: string;          // 'Level', 'Level at most', 'Strength', 'Class', 'Race', 'Alignment'
  need: string;
  have: string | null;    // the character's value; null when there is none to judge by
  met: boolean | null;    // null when it cannot be judged
}
export interface WeaponDamage {
  attack: CodeLabel;      // 1 punch, 2 kick, 3 jumpkick, 4 backstab, 5 normal, 6 bash, 7 smash
  at_level: number | null;       // the "(@lvl N)" of the row label; null with a character
  per_round: number; swings: number; hit_chance: number;
  avg_hit: number; min_hit: number; max_hit: number;
  crit: { chance: number; avg: number; max: number; quick_and_deadly: number } | null;
  extra: { avg_hit: number; avg_swing: number } | null;
  first_round: { damage: number; swings: number } | null;
  forced_stealth: boolean;
}
export interface CompareBlock {
  against: NamedRef;      // the worn item
  slot: number;           // index into the character's equipped slots, 0..19
  stats: { id: string; label: string; before: number; after: number; diff: number }[];
  kinds: { id: 'weapon_type' | 'armour_type' | 'slot'; before: string; after: string }[];
  changes: { label: string; text: string }[];
  text: string;           // the same string as compare[i].text
}
export interface ItemFacts {
  type: CodeLabel;
  slot: CodeLabel | null;          // armour worn somewhere
  armour_type: CodeLabel | null;   // armour
  weapon: { type: CodeLabel; hands: 1 | 2; min: number; max: number; speed: number;
            str_req: number; bs_accuracy: number } | null;
  ac: number; dr: number;          // 2.5, not 25
  accuracy: number;
  weight: number;
  limit: number;                   // 0: not limited
  level_req: number;               // 0: none
  price: { amount: number; coin: CodeLabel };
  uses: { count: number; retained: boolean } | null;
  flags: { not_getable: boolean; not_droppable: boolean; destroys_on_death: boolean };
  in_game: boolean;
  abilities: AbilityFact[];
  casts: { spell: NamedRef; effect: string; chance: number | null }[];
  class_ok: NamedRef[]; classes: NamedRef[]; races: NamedRef[]; negates: NamedRef[];
  requirements: Requirement[];
  usable: boolean | null;
  damage: WeaponDamage | null;
  compare: CompareBlock[];
}
```

| Field | From | Pinned to |
|---|---|---|
| `header.name`, `header.number` | model | the record |
| `header.badges` (items) | model: `type` always (`ItemType` label); a weapon adds `weapon_type`; armour with `worn > 0` adds `slot` then `armour_type`; `limit > 0` adds `limited` ("Limit n"); `!in_game` adds `not_in_game` ("Not in game", tone `muted`) | unit test |
| `type`, `slot`, `armour_type`, `weapon.type`, `weapon.min/max/speed/str_req`, `weight`, `limit`, `price`, `uses`, `flags`, `in_game` | model: `weight` is `encum`; `weapon` is set when `item_type == 1` and `hands` is 2 for weapon types 1 and 3; `armour_type` is set when `item_type == 0`, `slot` when `item_type == 0 && worn > 0`; `price` is `price` with `currency` (`Currency`) as `coin`; `uses` is `{ count: use_count, retained: retain_after_uses }`, `null` when `use_count <= 0`; `flags` are `!gettable`, `not_droppable`, `destroy_on_death` | `flags` to the `flags` row ("Not Getable", "Not Droppable", "Destroys On Death" each present exactly when its flag is true); `uses` to the `uses` row (starts with the count; ends "start/max" when retained); `speed`, `str_req`, `limit` to the `summary` row |
| `ac`, `dr` | model, divided by 10 | `summary` row "AC/DR: a/b": `a` is `ac` rounded up to a whole number, `b` is `dr` |
| `level_req`, `accuracy`, `weapon.bs_accuracy` | rules (`ItemFacts`, step 1) | `summary` row "LVL Req", "Accy", "BS" |
| `abilities`, `casts` | rules (`ItemFacts`) | the `abilities` row, rebuilt and compared whole; each cast's effect and chance found in the `casts` row, in order |
| `class_ok`, `classes`, `races`, `negates` | model numbers; names from the record | each entry of the matching row starts with the name |
| `requirements`, `usable` | model + `Ctx::who`; `usable` is `item_is_usable_by_char` | `strength` to the `notice` row; `usable` implication test |
| `damage` | rules (`ItemFacts.attack`) | the `weapon_damage` row, rebuilt and compared whole |
| `compare[].against`, `slot` | rules (`ItemFacts.compared`) | `compare[i].label` |
| `compare[].stats`, `kinds` | model, both records (`accuracy` here is the record's own `accy`, not the summed `accuracy` above, because that is what MME compares) | the printed differences |
| `compare[].changes` | parsed from `compare[i].text` | re-joined, equals the text |
| `sources` | parsed from `references` (kind, cells, tags) | substring and prefix tests |
| `target.section` | model | unit test |

### Monsters, spells, shops, classes, races (implemented by U-004b)
```ts
export interface SpellRef { spell: NamedRef; effect: string }
export interface MonsterAttackFact {
  name: string;
  kind: 'physical' | 'rob' | 'spell';
  chance: number;
  min: number | null; max: number | null; accuracy: number | null;   // physical, rob
  spell: { spell: NamedRef; effect: string; level: number; success: number } | null;
  energy: number;
  max_per_round: number | null;
  hit_spell: SpellRef | null;
}
export interface MonsterFacts {
  exp: number;
  hp: number; hp_regen: number;
  ac: number; dr: number; mr: number;
  type: CodeLabel; alignment: CodeLabel;
  hostile: 'yes' | 'no' | 'not_to_evil';
  undead: boolean;
  regen_hours: number; game_limit: number;
  follow_pct: number; charm_level: number; bs_defense: number;
  energy: number;                       // per round; 1000 when the record has none
  cash: { copper: number; text: string } | null;
  weapon: ItemRef | null;
  create_spell: SpellRef | null; death_spell: SpellRef | null;
  greet_textblock: number | null;
  abilities: AbilityFact[];
  guards: NamedRef[];
  drops: { item: ItemRef; chance: number }[];
  between_rounds: { spell: NamedRef; effect: string; level: number; chance: number }[];
  attacks: MonsterAttackFact[];
  damage: { versus: 'none' | 'character' | 'party'; avg: number; max: number | null; note: string }[];
}
/** PaneLine and LineCell (the monster pane's lines) each gain: */
//   PaneLine.section: 'attributes' | 'drops' | 'attacks' | 'damage' | 'scripting' | 'lair' | 'reach' | 'spawns'
//   PaneLine.tone?: Tone      LineCell.tone?: Tone

export interface SpellFacts {
  short: string;
  req_level: number; cap: number;       // cap 0: none
  mana: number; energy: number; difficulty: number;
  magery: CodeLabel; magery_level: number;
  target: CodeLabel; attack_type: CodeLabel;
  resist: { code: number; label: string; chance: number | null } | null;
  learnable: boolean;
  effect: string;
  cast: { level: number; min: number; avg: number; max: number; casts: number; duration: number;
          mana_cost: number; chance: number; oom_rounds: number; does_damage: boolean;
          does_heal: boolean; round_damage: number; round_heal: number;
          uses_character: boolean } | null;
  abilities: AbilityFact[];
  classes: NamedRef[];
  removes: string;
  usable: boolean | null;
}
export interface ShopFacts {
  type: CodeLabel;
  min_level: number; max_level: number; markup_pct: number;
  class: NamedRef | null;
  charm: number; charm_label: string; show_sell: boolean;
  stock: { item: ItemRef; max: number;
           regen: { minutes: number; pct: number; amount: number } | null; regen_text: string;
           copper: number; price: string }[];
  training: { level: number; copper: number; price: string }[];
}
export interface ClassFacts {
  // the figures the Classes list prints: exp table + 100, combat level - 2, and the HP roll
  // per level from hp_min to hp_max (the stored MaxHits is the width of the roll, not its top)
  exp_pct: number; combat: number; hp_min: number; hp_max: number;
  weapon: CodeLabel; armour: CodeLabel; magery: CodeLabel; magery_level: number;
  abilities: AbilityFact[];
}
export interface RaceFacts {
  exp_pct: number; hp_bonus: number; cp: number;
  stats: { id: 'str' | 'int' | 'wil' | 'agl' | 'hea' | 'chm'; label: string; min: number; max: number }[];
  abilities: AbilityFact[];
}
```
U-004b's card says where each of these comes from and how it is pinned.

## Do
Constraints that bite here: no existing field, text or number of the response changes; the oracle
tests of `panes.rs` and `monsters.rs` keep passing with no change to what they assert about MME
text. The rules crate gains fields only (nothing it prints changes). Tests are modules of
`tests/all/main.rs`, deterministic, and say above each pinned value where it came from. No MME
data in the web samples: they are invented records. If `Item` already has a `description` field
when this card starts (A-001a merged first), every `Item { .. }` literal written here sets
`description: None`; otherwise A-001a adds that line later.

1. **Rules: keep what `PullItemDetail` already works out.** In `detail/item.rs` add (all `pub`,
   `#[derive(Debug, Clone, Default, PartialEq)]`):
   - `struct ItemAbility { ability: i32, value: i32, text: String }`
   - `struct ItemCast { spell: i32, effect: String, percent: i16 }`
   - `struct ComparedTo { slot: usize, number: i32 }`
   - `struct ItemFacts { level_req: i16, accuracy: i16, bs_accuracy: i16, abilities:
     Vec<ItemAbility>, casts: Vec<ItemCast>, compared: Vec<ComparedTo>, attack:
     Option<AttackDamage>, attack_type: i32, attack_level: Option<i32>, forced_stealth: bool }`
   - `ItemDetail` gains `pub facts: ItemFacts`.
   Fill it in `Run::steps` without changing a line that builds text: in the ability loop (cases
   116, 22/105/106/135 and the default) push an `ItemAbility` exactly when the `aa(&s_abil, &t)`
   call changes `s_abil` (compare the length before and after), so the pushed texts joined with
   `", "` are `s_abil`; in case 43 push `ItemCast { spell: v, effect: eq, percent: n_percent }`; after the
   loop set `level_req = lvl_req`, `bs_accuracy = bs_acc`, `accuracy = n_acc` (after the item's own
   `accy` is added); in the "Compared to" loop push `ComparedTo { slot, number: other.number }`;
   in the weapon block, inside `if dmg.swings > 0.0`, set `attack = Some(dmg.clone())`,
   `attack_type = attack`, `attack_level = (!use_char).then_some(tchar.level)`, `forced_stealth =
   attack == 4 && force_calc`. In `pull_item_detail`'s error arm also reset `run.out.facts` to its
   default.
   Test in `crates/touchstone-rules/tests/all/item_detail.rs`, inside the loop of
   `item_detail_matches_the_oracle` (or a second test that walks the same cases), for every
   result whose `errors` is empty: the `facts.abilities[].text` joined with `", "` equals the
   `Abilities` row's value (no such row: no abilities), there is one `facts.casts` entry per
   ability 43 of the item, and `facts.attack.is_some()` exactly when a `WeaponDamage` row
   exists. A result with errors has `facts == ItemFacts::default()`.
2. **Module.** `bin/touchstone/src/structured/mod.rs` and `structured/item.rs`; `mod structured;`
   in `lib.rs`. `mod.rs` holds the shared types (`Tone`, `CodeLabel`, `NamedRef`, `Badge`,
   `HeaderJson`, `AbilityJson`, `SourceJson`) and helpers:
   - `code_label(code: i32, label: Option<&'static str>) -> CodeLabel` ("Unknown ({code})" for
     `None`); call it with the model enums, e.g. `ItemType::from_code(c).map(ItemType::label)`.
   - `ability(profile: Profile, ability: i32, value: i32, text: String) -> Option<AbilityJson>`:
     `None` for an empty text (an ability MME prints nothing for is not listed, for any kind);
     `name` is `get_ability_name(profile, n, false)` (`''` when the number does not fit an
     `i16`), as `detail::line` does. Make `detail::line` and `detail::stats` `pub(crate)` if
     you reuse them.
   - `section_of_item(world: &World, number: i32) -> &'static str`: item type 1 is `weapons`; type
     0 with `worn != 0` is `armour`; everything else, and a missing item, is `items` (the rule of
     `itemSlug` in `web/src/lib/detail.ts`).
   - `ItemRef { number, name, section }` and `item_ref(world: &World, number: i32) -> ItemRef`
     (the item's own name, `''` when it is missing, and `section_of_item`). U-004b uses it for a
     monster's weapon and drops and a shop's stock, so a link to an item needs no items table
     in the browser.
   - `sources(refs: &[RefJson]) -> Vec<SourceJson>` (step 5).
3. **`Target.section`.** `panes::Target` gains `#[serde(skip_serializing_if = "Option::is_none")]
   pub section: Option<&'static str>`. `target_of` and `line_target` leave it `None`; a new
   `pub(crate) fn with_section(world: &World, t: &mut Target)` (U-042 calls it from `rooms.rs`
   for a room's reference rows) sets it (`items`: `section_of_item`;
   `monsters`, `spells`, `shops`, `rooms`: the table's own name) and `build` applies it to every
   `references[].target` and `lines[].target` before returning. `rooms.rs` builds two `Target`
   literals: add `section: None` there and change nothing else in that file.
4. **Envelope.** `PaneJson` gains `header: HeaderJson`, `sources: Vec<SourceJson>` and
   `#[serde(skip_serializing_if = "Option::is_none")] item: Option<ItemJson>`. Every pane sets
   `header.name` and `header.number` from its record (monster and spell names are `Option`: use
   `''` for `None`); badges for the other five kinds stay empty until U-004b. `sources` is set
   in one place, in `build`, after step 3 has put the sections on the targets:
   `out.sources = structured::sources(&out.references)` for every kind (so a source's target
   carries its section; `Target` gains `Clone`).
5. **Sources.** One `SourceJson` per `RefJson` `r`, in order. The rows come in three layouts (see `value_row`): a percent row (`text` "12%" or blank, `tag`
   the percent as a number, the wording in the first cell), a two-column row (`text` the prefix
   such as "Monster: ", `tag` a word, the name in the first cell; no pane's `references` use it
   today) and a one-column row (everything in `text`, no cells). The steps, in this order, work
   on `display`; what is left at the end, trimmed, is `label`:
   - `display`: the first cell's text when the row has cells and that text is not blank, else
     `r.text`. `note`: when the row has cells, `r.text` is not blank and the row is not a
     percent row (`r.tag` does not parse as a number): `r.text` without trailing spaces and
     without one trailing colon; else `null`.
   - `chance`: when the row has cells and `val(r.tag) > 0`, that number. Otherwise, as the last
     step, a trailing ` (N%)` on the label (N a number) is cut off and `N` becomes the chance.
   - value: the text after the last `" - Value: "` is cut off; with a `/` in it, `buy` is the
     part before the first `/` and `sell` the rest, without one it is `sell`.
   - `via`: the text after the last `" -> "` is cut off and trimmed (a percent row has the
     chest's own chance multiplied into the row's percent and removed from the text, so its
     `via` is the chest's name alone; a one-column row keeps "iron chest (10%)").
   - prefix, tested in this order at the start of what is left and removed: `"Shop (sell): "`
     (relation `buys_only`), `"Shop (nogen): "` (`no_restock`), `"Shop: "`, `"Monster: "`,
     `"NPC: "`, `"Item: "`, `"Spell: "`, `"Group: "`, `"Room: "`, `"Casts: "` (relation `casts`).
     A text that starts with none of them (a lair, a textblock, a room command, "Teleport: ",
     "Summon: ", "Execute: ", "... plus more.") keeps all of it as the label.
   - a label that then starts with `"(learn) "` loses it and gets relation `learn`.
   - `group`: `shops` when the display starts with "shop" (ignoring case and leading spaces, as
     `is_shop_row`); else by `r.kind`: `monster` is `monsters`; `npc`, `textblock`, `room_cmd`
     are `scripts`; `item` is `items`; `spell` is `spells`; `room`, `lair`, `group` are `rooms`;
     `more`, `no_limit` are `other`.
   - `target`: a clone of `r.target` (with its section).
6. **Items** (`structured/item.rs`, called from `item_pane` with `profile`, `world`, the item,
   `&d.facts`, the compare blocks already in `out.compare`, `sh.ctx` and `sh.strength_tag`;
   take what you need from `d` before `d.text` is moved):
   - the model fields as the table says. `abilities` from `facts.abilities` through
     `structured::ability`; `casts` from `facts.casts` (`spell.name` from the spell record,
     `chance` is `percent` when above 0, else `null`).
   - `class_ok`: the values of ability 59 in slot order; `classes`, `races`, `negates`: the
     non-zero entries of `class_rest`, `race_rest`, `negate_spell`. Names come from the class,
     race and spell records ('' when missing).
   - `requirements`, in this order, each only when the item has it; `need` and `have` are
     strings. Let `who = &ctx.who` and `judge = ctx.filter_on && !(who.level >= 999 &&
     who.class < 1 && who.alignment == 0)` (MME's rule lets that "anyone" filter use every
     item, so nothing is judged against it). Where a requirement is not judged, `have` and
     `met` are `null`.
     `level`: ability 135 with value `v > 0`; need `v`; when `judge`, have `who.level` and met
     `who.level >= v`. `max_level`: ability 136 with `v > 0`; need `v`; when `judge`, have
     `who.level` and met `who.level <= v`. `strength`: `str_req > 0`; need `str_req`; when
     `ctx.state` is `Some`, have `cstr(val(strength_tag))` (the figure the `notice` row prints)
     and met `val(strength_tag) >= str_req`. `class`: `class_rest` has a non-zero entry; need
     the names of `classes` joined with ", "; when `judge`, `who.class > 0` and that class
     exists, have its name and met when the class is in `class_rest` or in `class_ok`. `race`:
     `race_rest` has a non-zero entry; need the names of `races`; when `judge`, `who.race > 0`
     and that race exists, have its name and met when the race is in `race_rest`.
     `alignment`: one entry per slot with ability 97, 98, 112, 110, 111 or 113, in slot order;
     need that ability's text from `facts.abilities` (its `get_ability_name` when it printed
     none); when `judge` and `who.alignment` is 1, 2 or 3, have "Good", "Neutral" or "Evil";
     met for 97/98/112 when the ability is the one that alignment needs (1: 97, 2: 112, 3: 98)
     and for 110/111/113 when it is not the one that alignment is barred by (1: 110, 2: 113,
     3: 111).
   - `usable`: `Some(item_is_usable_by_char(profile, world, who, &ctx.equipped_items, number,
     true, false))` when `ctx.filter_on`, else `null`.
   - `damage` from `facts.attack` (`None` gives `null`): `attack.code` is `facts.attack_type`
     with label "Punch Damage", "Kick Damage", "Jumpkick Damage", "Backstab Damage", "Bash
     Damage", "Smash Damage" or "Damage" as the row label has it; `at_level` is
     `facts.attack_level`; `per_round` is `round_total`; `swings` is the value cut to one decimal
     as the row prints it; `hit_chance`, `avg_hit` as named; `min_hit`, `max_hit` are `min_dmg`,
     `max_dmg`; `crit` (`crit_chance`, `avg_crit`, `max_crit`, `qnd_bonus`) when `max_crit > 0 &&
     crit_chance > 0`; `extra` (`avg_extra_hit`, `avg_extra_swing`) when `avg_extra_hit > 0`;
     `first_round` (`first_round_damage`, the whole part of the swings) when `round_total > 0`,
     `round_total != first_round_damage` and the swings are not a whole number, which is when the
     row prints its "1st Round" part.
   - `compare`: one block per `facts.compared[i]`, with `text` from the i-th "Compared to" row.
     `stats`, every one listed even when equal, `before` the worn item's value, `after` this
     item's, `diff = after - before`: weapons `min` "Minimum hit", `max` "Maximum hit", `speed`
     "Speed", `weight` "Weight", `accuracy` "Accuracy", `ac` "AC", `dr` "DR", `str_req`
     "Strength", `limit` "Limit"; armour `weight`, `accuracy`, `ac`, `dr`, `limit` (AC and DR in
     whole points, tenths as decimals; `accuracy` is the record's `accy`). `kinds`:
     `weapon_type` for weapons, `slot` and `armour_type` for armour, only where the two labels
     differ. `changes`: let `prefix` be `compare_weapons(item, other)` for a weapon and
     `compare_armour(item, other)` for armour. `text` is `prefix`, or `rest`, or
     `prefix + ", " + rest` (MME prepends the prefix only when it is not blank); `rest` is what
     follows. An empty `rest` gives no changes. Otherwise split `rest` on `" -- "`; a piece
     whose head (before the first `": "`, or the whole piece when it has none, as in
     "Classes [not-restricted]") starts with `Abilities`, `Casts`, `ClassOk`, `Classes`, `Races`
     or `Negate` starts a change with that head as `label` and the remainder (`''` when there
     was no `": "`) as `text`; the first piece when it has no such head (uses and the
     getable, droppable and destroy flags) is a change with label `''`; any other piece without
     such a head is appended to the previous change's text with the `" -- "` put back.
     Re-joining is the inverse and the test uses it: a change is `text` when its label is `''`,
     `label` when its text is `''`, else `label + ": " + text`; changes are joined with
     `" -- "` and put after the prefix with `", "` when both are non-empty.
7. **Tests**, new module `bin/touchstone/tests/all/structured.rs` (add `mod structured;` to
   `main.rs`; make the helpers of `panes.rs` it needs `pub(crate)`):
   - `item_facts_mirror_the_text` over cases `nochar-full` and `warrior-full` of
     `fixtures/rules/item_detail.json`, for every key of the `PullItemDetail` step: the checks of
     the "Pinned to" column. The `weapon_damage` value is rebuilt from `item.damage` as
     `"{per_round}/round @ {swings} swings w/{hit_chance}% hit chance"`, then `" (forced race
     stealth)"`, `" - Avg Hit: {avg_hit}"`, `", Avg/Max Crit: {avg}/{max} ({chance}%"` with `"
     w/{n}qnd"` when above 0 and `")"`, `", Avg Extra: {avg_hit}"` with `" (avg
     {avg_swing}/swing)"` when the two differ, `" - 1st Round: {damage} dmg @ {swings} swings"`,
     and must equal the row (write each JSON number as Rust's `{}` writes an `f64`: `4`, not
     `4.0`; `2.5`); the row's label must equal `attack.label` plus `" (@lvl {n})"` when
     `at_level` is set. In the `casts` row's value, searching forward from the end of the
     previous match, each cast's `", {effect}]"` (or `", {effect}, {chance}%]"` with a chance)
     is found. Assert more than 30 items were checked per case.
   - `compare_blocks_are_tables`: case `warrior-full`; for every block, `against.name` is the
     label after "Compared to "; for each stat among `speed`, `weight`, `accuracy`, `str_req`,
     `limit` with a non-zero `diff` the text contains MME's token (`Speed: `, `Weight: `,
     `WepAccy: `, `StrReq: `, `Limit: ` followed by the signed difference); prefix and `changes`
     re-joined give `text` exactly. At least one block is seen.
   - `requirements_follow_the_character`: `warrior-full` with the character; `usable` is `false`
     whenever a `level`, `max_level`, `class` or `alignment` requirement has `met == false`; a
     weapon with a `notice` row has a `strength` requirement with `met == false`; without a
     character and filter every `met` and `usable` is `null`.
   - `sources_describe_the_references`: every item of `nochar-full` and every shop and spell case
     of `fixtures/rules/misc_detail.json` (through `/api/detail/shops` and `/spells`):
     `sources.len() == references.len()`; `label` is a substring of the row's display text; for
     a percent row whose kind is not `room_cmd` (those print a rounded percent and keep the
     exact one in the tag), a `chance` written with `%` equals `references[i].text` and a
     `null` chance goes with a blank text; `buy` and `sell` appear after `" - Value: "`; `via`
     after `" -> "`; the group follows the kind table. Assert that at least one source with a
     chance, one with `buy`, one with `via` and one with relation `learn` were seen.
   - `item_keys_are_the_contract`: the sorted keys of `item` are exactly `abilities, ac,
     accuracy, armour_type, casts, class_ok, classes, compare, damage, dr, flags, in_game,
     level_req, limit, negates, price, races, requirements, slot, type, usable, uses, weapon,
     weight`; of a source `buy, chance, group, label, note, relation, sell, target, via`; of
     `header` `badges, name, number`.
   - Unit tests beside the code (`#[cfg(test)]` in `structured/mod.rs`): the source parser on
     hand-written rows (a percent monster row with a chest footer, a shop row with a value, a
     "(learn)" row, a lair row, a "plus more" row); `section_of_item` and `item_ref` (a weapon, a
     worn armour, a sundry item and a missing number); the badge list of a
     weapon, of a worn armour and of a limited item, built from made-up `Item` values.
   - Updated: in `panes.rs` the unit test `targets_follow_the_row_kind` adds `section: None` to
     its two expected `Target` literals (the monster and the room); in `tests/all/monsters.rs`
     `reference_lines_link_to_their_records` compares the weapon line's `table` and `number`
     separately and asserts its `section` is `weapons`, `armour` or `items`. No test is removed.
8. **Web types.** `web/src/lib/detail.ts`: add every interface of "Response shape" (all six
   kinds, `ItemRef` among them), `section?` on `RefTarget`, `section?` and `tone?` on `PaneLine`, `tone?` on
   `LineCell`, and on `Pane`: `header`, `sources`, and the six optional objects. Nothing else in
   the file changes. New `web/src/lib/detail.samples.ts`: `SAMPLE_WEAPON_PANE` (a made-up weapon
   "Test Blade" with two abilities, one cast, a class restriction, a level and a strength
   requirement, `damage` with a crit, one compare block, four sources: a monster with a chance, a
   monster through a chest, a shop with prices, a room) and `SAMPLE_ARMOUR_PANE` (a made-up helm,
   `weapon` and `damage` null), both typed `Pane`. In `detail.test.ts` add `describe('the
   structured contract')`: the sorted keys of `SAMPLE_WEAPON_PANE.item`, of a source and of the
   header equal the three lists of step 7; and update the fake response of 'posts the body and
   reports a failure with its reason' to include `header` and `sources`.
9. **Docs.** `docs/design.md`, under "Server and API": a paragraph "Detail panes" saying the
   endpoint returns MME's text and rows (parity, copy) and typed fields beside them, that typed
   fields come from the record or from values the rules crate computes on the way to the text,
   that `sources` and `compare[].changes` are read back from the text, and that
   `bin/touchstone/tests/all/structured.rs` pins each against the text.

Decisions
- Source groups name what a row is (`monsters`, `items`, `scripts`), not the relation; the page
  titles them per kind (an item's `monsters` are its drops, `items` its chests, `scripts` its
  quests). `spells` and `other` are added to the brief's five so no row is dropped.
- No server-made stat tiles: the kind's page picks its tiles from the typed object, so wording
  stays in the web.
- `Target.section` is added so a link needs no items table in the browser; `ItemRef.section`
  does the same for the items a monster or a shop names in its typed facts (U-032 and U-033a
  build their item links from it).
- A class's `exp_pct`, `combat` and `hp_max` are the list's figures, not the raw columns
  (U-004b fills and pins them), so a tile never disagrees with the list row beside it.
- Requirements are judged in the server from the record and the filter's character; `race` is
  shown although MME's usability rule does not test it, so `usable` can be true with an unmet
  race.
- The damage comparison is `min` and `max`, not MME's single "Damage" number (which adds half the
  maximum to the minimum); the text keeps MME's number.
- `compare[].changes` and `sources` are parsed because the rules crate builds them as text in
  many places; the round-trip tests pin the parsers.
- Typed fields are built even when `errors` is not empty (the text is then empty): they come from
  the record. What the rules crate would have supplied (`abilities`, `casts`, `damage`,
  `compare`, `level_req`, `accuracy`, `weapon.bs_accuracy`) is then empty, `null` or 0.
- The rules crate gains fields on `ItemDetail` and nothing else: the brief keeps its modules and
  its output as they are, and reading the abilities, casts and damage back out of the text
  would be the only alternative.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone structured` runs `item_facts_mirror_the_text`,
  `compare_blocks_are_tables`, `requirements_follow_the_character`,
  `sources_describe_the_references` and `item_keys_are_the_contract`, all passing.
- `cargo test -p touchstone item_panes_match_the_oracle` and
  `cargo test -p touchstone monster_panes_match_the_oracle` pass with no change to those tests.
- `cargo test -p touchstone-rules item_detail` passes.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/detail.test.ts)` includes "the structured contract".
- `git diff --stat "$BASE" -- crates/touchstone-rules/src crates/touchstone-model crates/touchstone-vb6`
  lists only `crates/touchstone-rules/src/detail/item.rs`, where `BASE` is the commit this
  branch started from (`BASE=$(git rev-parse HEAD)` before the first edit; `main` is behind
  the merged cards, so do not compare with it).
- `grep -rn "Test Blade" web/src/lib/detail.samples.ts` prints a line (the samples are invented).

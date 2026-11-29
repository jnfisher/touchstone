---
id: U-031
title: Item detail
model: sonnet
phase: 7
depends: [U-030b]
touches:
  - web/src/lib/itemdetail.ts
  - web/src/lib/itemdetail.test.ts
  - web/src/lib/components/detail/item/
  - web/src/lib/components/detail/kinds/items.ts
  - web/src/lib/components/detail/kinds/items.svelte
  - web/src/lib/itemhover.ts
  - web/src/lib/itemhover.test.ts
  - web/src/lib/components/ItemHover.svelte
  - web/src/lib/components/ExplorerView.svelte
  - docs/design.md
---

## Goal
A weapon, a piece of armour or any other item, as the panel beside its list, as its page and in
the Weapon Simulator, is a structured view on the detail framework: stat tiles with the item's own
numbers, requirements marked met or unmet for the active character, the comparison with what the
character wears as a table, weapon damage as a table, abilities as chips, casts as a table,
restrictions as chips, and Equip, Set as backstab weapon and Chest contents as buttons. The item
popover shows the same typed values. Closes F4 and the item part of F5 and F8.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Direction" (accent, semantic colours),
  "Detail views".
- `tasks/U-004a-detail-api.md`, section "Response shape": `Pane`, `DetailHeader`, `ItemFacts`,
  `Requirement`, `WeaponDamage`, `CompareBlock`, `AbilityFact`, `NamedRef`, `CodeLabel`,
  `Source`, `RefTarget`.
- `tasks/U-030a-detail-framework.md`: Do steps 1 to 5 (`Tile`, `DetailAction`, `DetailContext`,
  `KindLogic`, the parts and their props, how `kinds/<kind>.ts` and `kinds/<kind>.svelte` are
  picked up, and why `registry.ts` is apart from `view.ts`), and
  `web/src/lib/components/detail/` as it is now (`index.ts`, `view.ts`, `registry.ts`,
  `links.ts`, `GenericBody.svelte`).
- `web/src/lib/detail.ts` (the types above) and `web/src/lib/detail.samples.ts`
  (`SAMPLE_WEAPON_PANE`, `SAMPLE_ARMOUR_PANE`).
- `web/src/lib/itemhover.ts` whole, `web/src/lib/itemhover.test.ts` (`describe('pane')`),
  `web/src/lib/components/ItemHover.svelte` whole.
- `web/src/lib/menuactions.svelte.ts`: `createMenuActions`, and in `run` the cases `equip` and
  `setBackstabWeapon`. `web/src/lib/character.svelte.ts`: `getCharacterStore` (`doc.equipped`).
- `web/src/lib/components/ExplorerView.svelte`: `isChest`, `chests`, `chestNote` and the toolbar
  button with `data-testid="chests"`; `web/src/lib/spelltools.ts` (`chestRows`),
  `web/src/lib/dialogs.svelte.ts` (`dialogs.showResults`), `web/src/lib/api.ts`
  (`api.itemChest`). If an earlier card moved the chest list, `grep -rn "itemChest" web/src`.
- `web/src/lib/components/ui/`: `badge`, `button` (their `index.ts`).

## Do
Constraints that bite here: web only (`crates/`, `bin/` and `fixtures/` do not change). Every
number and text shown is a field of the response, unchanged; nothing parses `pane.rows`, a row's
text or `compare[].text`. Svelte 5 runes, TypeScript strict; shared controls from `components/ui/`
only (`controls.test.ts` and the detail `lint.test.ts` fail on a raw `<button>` or
`border-input`); colours from theme tokens only; numbers in the `num` class. The gold accent
(`primary`) marks only the primary action; better and worse use `positive` and `destructive`.

1. **`web/src/lib/itemdetail.ts`** (pure, no Svelte import; it may import values from
   `$lib/components/detail/view` (`signed`, `compareVerdict`) and types from `$lib/detail`, but
   nothing from `registry.ts`, `index.ts` or a `.svelte` file, because the item popover in the
   layout imports this module):
   - `fmt(n: number): string`: `n.toLocaleString('en-US', { maximumFractionDigits: 2 })`, its
     own (do not import another kind's).
   - `itemTiles(it: ItemFacts): Tile[]`, at most six, in this order, each only when its
     condition holds.
     A weapon (`it.weapon` set): `damage` "Damage / round", `fmt(damage.per_round)`, sub
     `${damage.swings} swings, ${damage.hit_chance}% to hit` (only with `it.damage`); `hit`
     "Hit", `${weapon.min}-${weapon.max}`, sub `average ${damage.avg_hit}` with `it.damage`;
     `speed` "Speed", `String(weapon.speed)`; `accuracy` "Accuracy", `String(it.accuracy)`, sub
     `Backstab ${weapon.bs_accuracy}` when above 0 (tile only when `accuracy` or
     `bs_accuracy` is not 0); `defence` "AC / DR", `${it.ac} / ${it.dr}` (when either is not
     0); `weight` "Weight".
     Armour (`it.type.code === 0`): `defence` (always); `accuracy` (when not 0); `weight`;
     `level` "Level", `String(it.level_req)` (when above 0); `limit` "Limit" (when above 0).
     Anything else: `uses` "Uses", `String(uses.count)`, sub "kept when used up" or "destroyed
     when used up" by `uses.retained` (when `it.uses`); `weight`; `price` "Price",
     `${fmt(price.amount)} ${price.coin.label}` (when the amount is above 0).
   - `damageRows(d: WeaponDamage): { id: string; label: string; value: string }[]`: `round`
     "Per round" `fmt(per_round)`; `swings` "Swings" `String(swings)`; `chance` "Chance to hit"
     `${hit_chance}%`; `hit` "Hit" `${min_hit}-${max_hit}, average ${avg_hit}`; with `crit`:
     `crit` "Critical hit" `${chance}%, average ${avg}, at most ${max}`, and `qnd` "Quick and
     deadly" `+${quick_and_deadly}%` when above 0; with `extra`: `extra` "Extra damage"
     `${avg_hit} a hit` plus `, ${avg_swing} a swing` when the two differ; with `first_round`:
     `first` "First round" `${damage} with ${swings} swings`; with `forced_stealth`: `stealth`
     "Stealth" "assumed for this figure".
   - `damageHeading(d): string`: `d.attack.label`, plus ` at level ${at_level}` when set.
   - `castRows(it): { spell: NamedRef; chance: string; effect: string }[]` (`chance` is
     `${n}%` or `''`).
   - `propertyRows(it): { label: string; value: string }[]`, each only when it applies: "Type"
     `type.label`; "Worn on" `slot.label`; "Armour type" `armour_type.label`; "Weapon type"
     `${weapon.type.label}`; "Hands" "One" or "Two"; "Strength needed" (`weapon.str_req > 0`);
     "Level needed" (`level_req > 0`); "Weight"; "Limit" (`limit > 0`: `${limit} in the
     realm`); "Price" (amount above 0); "Uses" (`${count}`, and ", destroyed when used up"
     when not retained); "In the game" "No" (only when `in_game` is false).
   - `flagChips(it): string[]`: "Cannot be picked up", "Cannot be dropped", "Destroyed on
     death" for the flags that are true.
   - `usableNote(it): { label: string; tone: Tone } | undefined`: `usable === true` gives "You
     can use this" `positive`; `false` gives "You cannot use this" `destructive`; `null` gives
     `undefined`.
   - `ITEM_SOURCE_TITLES: Record<SourceGroup, string>`: `monsters` "Drops", `items` "Chests",
     `shops` "Shops", `scripts` "Quests", `rooms` "Rooms", `spells` "Spells", `other` "More".
   - `itemActionList(it: ItemFacts, worn: boolean): { id: 'equip' | 'backstab' | 'chest';
     label: string; primary?: boolean; pressed?: boolean }[]`: `equip` when the item is a
     weapon or has a `slot` ("Unequip" and `pressed` when `worn`, else "Equip" and `primary`);
     `backstab` "Set as backstab weapon" for a weapon; `chest` "Chest contents" when
     `it.type.code === 8`.
   - `hoverSummary(p: Pane): { damage: string; abilities: string[]; unmet: string[]; compare:
     { name: string; rows: { label: string; value: string; verdict: 'better' | 'worse' | 'same'
     }[] }[] }` for the popover: `damage` is `${fmt(per_round)} a round` or `''`; `abilities`
     the ability texts, then `Casts ${spell.name}` per cast; `unmet` is `${label}: ${need}` for
     every requirement with `met === false`; `compare` per block the worn item's name and one
     row per stat with a non-zero `diff` (`value` from the framework's `signed`, `verdict` from
     `compareVerdict`), then one row per `kinds` entry (`label` "Type" or "Slot", `value`
     `${before} to ${after}`, verdict `same`). Without `p.item` everything is empty.
2. **`web/src/lib/components/detail/item/ItemDetail.svelte`** (exported from `item/index.ts`):
   props `{ pane: Pane; ctx: DetailContext }`. Root `data-testid="item-detail"`. Without
   `pane.item` it renders `<GenericBody {pane} {ctx} />`. Otherwise, with the framework's parts
   (import each by its file, `../FactTable.svelte`, not through `../index.ts`, which would loop
   back through `DetailView`), in this order, each section only when it has content:
   a. `usableNote` as a `Badge` (`data-testid="item-usable"`), then section "Requirements":
      `RequirementList`;
   b. section "Compared with what you wear": one `CompareTable` per `item.compare` block;
   c. section `damageHeading(item.damage)`: `FactTable` of `damageRows` (`numeric`), wrapped in
      `data-testid="item-damage"`;
   d. section "Abilities": `ChipList` of the ability texts, `data-testid="item-abilities"`;
   e. section "Casts": a table `data-testid="item-casts"` with the columns "Spell"
      (`RecordLink` with `{ table: 'spells', number, section: 'spells' }`), "Chance" (`num`),
      "Effect";
   f. section "Restrictions", `data-testid="item-restrictions"`: a `FactTable`-style list of up
      to four rows, each a label and a `ChipList`: "Classes" (`classes`, chip `href`
      `recordHref('classes', number)`), "Also usable by" (`class_ok`, same links), "Races"
      (`races`, `recordHref('races', number)`), "Negates" (`negates`, spell targets). A class or
      race chip has tone `positive` when the `class` or `race` requirement is met and the
      chip's name is the requirement's `have`, no tone otherwise;
   g. section "Properties": `FactTable` of `propertyRows`, then `flagChips` as a `ChipList`,
      wrapped in `data-testid="item-facts"`.
3. **Register the kind.** `kinds/items.svelte`: `<ItemDetail {pane} {ctx} />` with the same two
   props. `kinds/items.ts`: the default export, typed `KindLogic`: `tiles: (pane) => pane.item
   ? itemTiles(pane.item) : []`; `sourceTitles: ITEM_SOURCE_TITLES`; `sourcesHeading: 'Where to
   get it'`; `actions(pane, ctx)`: nothing without `pane.item`; else `itemActionList(pane.item,
   getCharacterStore().doc.equipped.includes(pane.number))` with a `run` each:
   `equip` runs `createMenuActions().run('equip', { list: pane.item.weapon ? 'weapons' :
   'armour', number: pane.number })`; `backstab` runs `run('setBackstabWeapon', { list:
   'weapons', number: pane.number })`; `chest` does what `ExplorerView`'s `chests()` does today
   (`api.itemChest`, its `message` or "Nothing." returned as the status, else
   `dialogs.showResults` with the title `Chest contents: ${pane.header.name} (${pane.number})`,
   the columns "Chance" and "Item" and `chestRows`).
4. **`ExplorerView.svelte`.** Delete `isChest`, `chests`, `chestNote`, its reset effect, the
   toolbar block that shows the Chests button and note, and the imports only they used
   (`chestRows`, `dialogs`, the `Item` type, if nothing else in the file reads them). Nothing
   else changes there.
5. **The popover.** In `itemhover.ts` delete `paneLines`, the `Pane` import it alone used and
   the part of the file comment that says the abilities come from MME's text; `HoverLine`,
   `itemFacts`, `placeCard` and `hoveredItem` stay. In `ItemHover.svelte`
   replace the `lines` list with `hoverSummary(shown.pane)`: under the facts, the damage line
   (when not empty) as a row "Damage"; the abilities as `Badge variant="outline"` chips; each
   `unmet` entry on its own line in `text-destructive`; for each compare block a small heading
   "vs {name}" in the muted uppercase style and its rows as label and value, the value in
   `text-positive` for `better` and `text-destructive` for `worse`, both `num`. The request, the
   cache, the placement and the two status lines stay as they are.
6. **Tests.**
   - New `web/src/lib/itemdetail.test.ts`, on `SAMPLE_WEAPON_PANE`, `SAMPLE_ARMOUR_PANE` and
     copies of their `item` with fields changed (invented data only):
     `a weapon's tiles` (ids in order; at most six; no `damage` tile and no sub on `hit` when
     `damage` is null); `an armour's tiles` (ids; `level` and `limit` only when above 0);
     `another item's tiles` (a copy with `type.code` 8, `weapon` null, `uses` set: `uses`,
     `weight`, `price`); `words the damage table` (ids for a damage with and without `crit`,
     `extra`, `first_round`, `forced_stealth`; the `extra` value with equal and with different
     figures); `heads the damage with the attack and level`; `lists the properties that apply`;
     `names the flags`; `says whether the character can use it` (three cases); `offers the
     actions that fit` (weapon worn and not worn, armour, a container, a plain item gives
     none); `summarises for the popover` (damage text, abilities then casts, unmet
     requirements, only non-zero stats with their verdicts; a pane without `item` gives empty
     lists).
   - `web/src/lib/itemhover.test.ts`: delete `describe('pane')` and the `paneLines` and `Pane`
     imports; the other four `describe` blocks stay unchanged.
   - In `itemdetail.test.ts`, one more case, `registers the kind`: `kindLogic('items')`
     (imported from `./components/detail/registry`) has `tiles`, `actions` and `sourceTitles`,
     and `kindLogic('items').tiles!(SAMPLE_WEAPON_PANE, ctx)` returns the ids of `itemTiles`
     (`ctx` a hand-made `DetailContext` for `items`, `weapons`, panel mode). Import
     `./itemdetail` before the registry in this file: that is the order the layout loads them
     in, and the test then also proves there is no import cycle. The framework's own test
     files are not edited.
7. **Docs.** `docs/design.md`: in "Item popover" replace the sentence that says the abilities,
   damage line and comparison come from the pane's text with one saying they come from the
   pane's typed `item` (`hoverSummary`); in "Web UI" replace the one-line `**Item, spell,
   shop, class and race views.**` paragraph U-010b left ("Not written yet (U-031).") with
   one sentence on the item view's sections (U-033a and U-033b, which wait for this card, add
   theirs after it; U-032 writes the `**Monster view.**` paragraph beside this card, so
   touch no other paragraph of the section).

Test ids. Kept: `item-hover`, `detail` and everything the framework owns (`pane-compare` on each
compare table, `requirements`, `detail-tiles`, `detail-sources`). Removed: `chests` and
`chest-note` (now `action-chest` and the action row's `action-status`); no test or file under
`web/scripts/` names them. New: `item-detail`, `item-usable`, `item-damage`, `item-abilities`,
`item-casts`, `item-restrictions`, `item-facts`, `action-equip`, `action-backstab`,
`action-chest`. `web/scripts/detail-shots.cjs` is a local helper outside CI that already waits
for a text the weapon pane stopped showing in an earlier card; U-053 deletes it. Do not edit the
scripts.

Decisions
- The item's own numbers are tiles and a Properties table taken from `pane.item`, so the pane no
  longer depends on the request's `full_details` and the items table is not needed to show a
  record.
- The comparison sits right under the requirements: it is the question the list was opened for.
- Equip is the one primary (gold) action; it turns into a pressed "Unequip" for a worn item, as
  MME's single "Equip / Unequip Item" entry did.
- "Add to compare" stays the framework's host action (U-034a turns it into pins); the item kind
  does not add its own.
- The chest button leaves `ExplorerView.svelte`'s toolbar here; by now that toolbar is the
  filter bar's `actions` snippet (U-020b, U-021 and U-030b run before this card).
- Class and race chips link to the class and race pages; a chip is green only for the active
  character's own class or race when it is allowed.
- The popover lists changed stats only; the full table is one click away in the panel.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/itemdetail.test.ts src/lib/itemhover.test.ts src/lib/components/detail src/lib/controls.test.ts)` passes.
- `test -f web/src/lib/components/detail/kinds/items.ts && test -f web/src/lib/components/detail/kinds/items.svelte` succeeds.
- `grep -rn "paneLines\|chestNote\|isChest\|chest-note" web/src` prints nothing.
- `grep -rnE "pane\.rows|\.compare\[[^\]]*\]\.text|compare\.map\(\(c\) => c\.text" web/src/lib/itemdetail.ts web/src/lib/components/detail/item web/src/lib/components/ItemHover.svelte` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/detail/item web/src/lib/components/detail/kinds` prints nothing.
- `grep -rnE "(text|bg|border)-(red|green|blue|purple|orange|pink)-|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/detail/item web/src/lib/itemdetail.ts web/src/lib/components/ItemHover.svelte` prints nothing.
- `git diff --stat "$BASE" -- crates bin fixtures` is empty, where `BASE` is the commit this
  branch started from (`BASE=$(git rev-parse HEAD)` before the first edit; `main` is behind
  the merged cards, so do not compare with it); `tools/guard.sh` passes.
- `grep -nE "from +['\"][^'\"]*(registry|\.svelte|components/detail)['\"]" web/src/lib/itemdetail.ts`
  prints nothing (the popover's module imports no store, no component and not the kinds).
- `grep -c "Not written yet (U-031)" docs/design.md` prints `0` and `grep -c "hoverSummary" docs/design.md` prints at least `1`.

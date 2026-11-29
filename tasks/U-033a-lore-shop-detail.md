---
id: U-033a
title: Spell and shop detail
model: sonnet
phase: 7
depends: [U-030b, U-031]
touches:
  - web/src/lib/spelldetail.ts
  - web/src/lib/spelldetail.test.ts
  - web/src/lib/shopdetail.ts
  - web/src/lib/shopdetail.test.ts
  - web/src/lib/components/detail/spell/
  - web/src/lib/components/detail/shop/
  - web/src/lib/components/detail/kinds/spells.ts
  - web/src/lib/components/detail/kinds/spells.svelte
  - web/src/lib/components/detail/kinds/shops.ts
  - web/src/lib/components/detail/kinds/shops.svelte
  - web/src/lib/components/SpellEffect.svelte
  - web/src/lib/components/ShopControls.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/explorer-state.svelte.ts
  - docs/design.md
---

## Goal
A spell and a shop each have a structured detail view on U-030's framework, in the list panel and
on the record's page. A spell shows tiles, its facts as a table, whether the active character can
cast it, classes and abilities as chips, the "at caster level" picker and its actions as buttons.
A shop shows tiles and its stock with the buy and the sell price side by side at a chosen Charm,
or its training costs. The loose `SpellEffect` and `ShopControls` blocks are gone. First half of
U-033 (U-033b is classes and races); closes F5 and F8 for spells and shops.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Detail views", "Lists and filters" (blank
  means no limit).
- `tasks/U-004a-detail-api.md`, "Response shape": `SpellFacts`, `ShopFacts`, `NamedRef`,
  `CodeLabel`, `AbilityFact`, `Tone`, `Source`. `tasks/U-004b-detail-api.md`: Do steps 3 and 4
  and, in step 7, `SAMPLE_SPELL_PANE`, `SAMPLE_SHOP_PANE`, `SAMPLE_TRAINER_PANE`.
- `tasks/U-030a-detail-framework.md` (Do steps 1 to 5) and `tasks/U-030b-detail-framework.md`
  (steps 3 and 4: `RecordView`, and how `ExplorerView` passes the `before` snippet and
  children); then `web/src/lib/components/detail/`: `view.ts`, `links.ts` (`recordHref`),
  `DetailSection.svelte`, `FactTable.svelte`, `ChipList.svelte`, `RecordLink.svelte`. U-031
  is merged (this card depends on it): `web/src/lib/itemdetail.ts`,
  `detail/item/ItemDetail.svelte` and `kinds/items.*` are the model.
- `web/src/lib/components/SpellEffect.svelte` and `ShopControls.svelte` whole (what is
  replaced), and their mounts: `grep -n "SpellEffect\|ShopControls\|shopView\|shopNote\|shopLine" web/src/lib/components/ExplorerView.svelte`.
- `web/src/lib/api.ts`: `SpellEffect`, `SpellRange`, `spellEffectPath`, `ShopPrices`,
  `ShopPriceRow`, `TrainLevel`, and in `createApi` `spellEffect`, `shopPrices`, `table`.
- `web/src/lib/explorer-state.svelte.ts`: `shopView`.
- `web/src/lib/character.ts` (`EvalState.stat_values`: STR INT WIL AGL HEA CHM with bonuses)
  and `web/src/lib/character.svelte.ts` (`getCharacterStore`: `doc.learned_spells`,
  `evaluated`).
- `web/src/lib/menuactions.svelte.ts`: `createMenuActions` and in `run` the cases `learn`,
  `setCombatSpell`, `setBless`, `whatCasts`, `findCounters`.
- `web/src/lib/detail.ts`: `Pane`, `SpellFacts`, `ShopFacts`, `itemSlug`.
- `web/src/lib/components/ui/input/` (`Input`, `numeric`), `ui/button/`, `ui/badge/`.
- `bin/touchstone/tests/all/calc.rs`, `mod prices` (what `/api/shops/{n}/prices` answers; read
  only, nothing in `bin/` or `crates/` changes).

## Do
Constraints that bite here: web only. Every number and text shown is a field of a response,
unchanged; nothing reads `pane.rows` or parses `pane.text`. Svelte 5 runes, TypeScript strict,
shared controls from `components/ui/` only, colours from theme tokens only (the detail
`lint.test.ts` and `controls.test.ts` check the new files), numbers in the `num` class. A kind
registers by its two files in `kinds/`.

### Spells
1. **`web/src/lib/spelldetail.ts`** (pure). `fmt` as in `itemdetail.ts` or `monsterdetail.ts`
   (import it if either exists, else `n.toLocaleString('en-US', { maximumFractionDigits: 2 })`).
   - `rangeText(r: { min: number; max: number }): string`: `"5"` when equal, else `"5 - 9"`.
   - `spellTiles(s: SpellFacts): Tile[]`, in this order: `level` "Level",
     `String(s.req_level)`; `mana` "Mana": `String(s.cast.mana_cost)` with `sub` `${s.mana}
     each` when `s.cast`, `s.cast.casts > 1` and `s.cast.mana_cost > 0` (a spell cast more than
     once a round: the Spells list's Mana cell is that total too), else `String(s.mana)`;
     `energy` "Energy", `String(s.energy)` (only when above 0); with `s.cast`: `amount`
     "Damage" when `does_damage`, else "Heal" when `does_heal` (neither: no tile), value
     `rangeText({ min, max })`, `sub` `average ${fmt(avg)} at level ${level}`; `round` "Per
     round", `fmt(round_damage)` or `fmt(round_heal)`, whichever is above 0 (neither: no
     tile); `duration` "Duration",
     `String(duration)` with `unit` `rounds` when above 0, else `Instant`.
   - `spellFacts(s): { id: string; label: string; value: string }[]`, in this order, each only
     when it applies: `effect` "Effect" (`effect` not empty); `target` "Target"
     (`target.label`); `attack` "Attack type" (`attack_type.label`); `resist` "Resistance"
     (`resist.label`, when `resist` is not null); `difficulty` "Difficulty" (not 0 and below
     200: MME does not print the values from 200 up, they mean "cannot fail"); `cap`
     "Level cap" (above 0); `casts` "Casts per round" (`cast.casts > 1`: `fmt(cast.casts)`);
     `chance` "Chance to cast" (`cast.uses_character && cast.chance > 0`: `${chance}%`); `oom`
     "Out of mana after" (`cast.uses_character && cast.oom_rounds > 0`: `${n} rounds`); `short`
     "Short name" (not empty); `removes` "Removes" (not empty); `learnable` "Can be learned"
     "Yes" (only when true).
   - `usableNote(s): { label: string; tone: Tone } | undefined`: `true` gives "You can cast
     this" `positive`, `false` "You cannot cast this" `destructive`, `null` `undefined`.
   - `startLevel(s): number`: `s.cast.level` when `s.cast?.uses_character`, else `s.req_level`.
   - `validLevel(l: number | null): boolean`: an integer from 0 to 32767.
   - `durationText(rounds: number): string`: `${n} rounds`, or `Instant` for 0.
   - `spellActionList(learned: boolean): { id: 'learn' | 'combat' | 'bless' | 'casts' |
     'counters'; label: string; pressed?: boolean }[]`: `learn` ("Learned" and `pressed` when
     learned, else "Mark as learned"), `combat` "Set as combat spell", `bless` "Set as bless
     spell", `casts` "What casts it", `counters` "Find counters".
2. **`detail/spell/SpellDetail.svelte`** (exported from `spell/index.ts`): props `{ pane: Pane;
   ctx: DetailContext }`. Root `data-testid="spell-detail"`. Without `pane.spell` it renders
   `<GenericBody {pane} {ctx} />`. Otherwise, each section only when it has content:
   a. `usableNote` as a `Badge` (`data-testid="spell-usable"`);
   b. `DetailSection` "Details": `FactTable` of `spellFacts`, wrapped in
      `data-testid="spell-facts"`;
   c. `DetailSection` "Classes": `ChipList` of `spell.classes` (`label` the name, `href`
      `recordHref('classes', number)`), `data-testid="spell-classes"`;
   d. `DetailSection` "Abilities": `ChipList` of the ability texts,
      `data-testid="spell-abilities"`;
   e. `DetailSection` "At caster level": `<SpellLevel number={ctx.number}
      start={startLevel(pane.spell)} />`, keyed by `ctx.number` so a new record starts over.
3. **`detail/spell/SpellLevel.svelte`**: props `{ number: number; start: number }`. What
   `SpellEffect.svelte` does, on shared controls: root `data-testid="spell-effect"`; an `Input
   numeric type="number"` with `data-testid="spell-level"` (min 0, max 32767, label "Level",
   `bind:value` to a `number | null` state) holding the level, starting at `start`; for a
   `validLevel` it asks `api.spellEffect(number, level)` and drops answers that arrive out of
   order (the `ticket` pattern of the old file); a failure
   shows `<p role="alert" class="text-destructive">Could not load the spell numbers:
   {error}</p>`; the answer is a `<dl data-testid="spell-numbers">` written in this file with
   `FactTable`'s grid classes (`FactTable` cannot carry a test id per value), with the rows
   "Level used" (`${used_level} (required ${req_level}, cap ${cap})`, the cap part only when
   not 0, the row only when `used_level !== level`), "Damage / round" (`rangeText`, only when
   `damage` is not null, value `data-testid="spell-damage"`), "Heal / round" (only when `heal`
   is not null), "Duration" (`durationText`, `data-testid="spell-duration"`), "Effect" (only
   when not empty, `data-testid="spell-eq"`); number values carry the `num` class.
4. **Register.** `kinds/spells.svelte`: `<SpellDetail {pane} {ctx} />`. `kinds/spells.ts`, the
   default export typed `KindLogic`: `tiles: (pane) => (pane.spell ? spellTiles(pane.spell) :
   [])`; `sourcesHeading: 'Where it comes from'`; `actions(pane, ctx)`: nothing without
   `pane.spell`, else
   `spellActionList(getCharacterStore().doc.learned_spells.includes(ctx.number))` with a `run`
   each, all through `createMenuActions().run(id, { list: 'spells', number: ctx.number })` with
   the ids `learn`, `setCombatSpell`, `setBless`, `whatCasts`, `findCounters` in that order.
   `run`'s string ("Marked as learned", "Already a bless spell", "Nothing.") is returned, so
   the framework shows it beside the buttons. Copy details, Add to compare and Open page are
   the host's.

### Shops
5. **`web/src/lib/shopdetail.ts`** (pure):
   - `clampCharm(n: number): number`: a whole number from 0 to 999; not a number gives 0 (the
     rule of `ShopControls.svelte`).
   - `characterCharm(evaluated: { stat_values: number[] } | undefined): number`:
     `clampCharm(Math.round(evaluated.stat_values[5]))`, 0 without an evaluation.
   - `effectiveCharm(typed: number | undefined, mine: number): number`: `typed ?? mine`.
   - `shopTiles(s: ShopFacts): Tile[]`: `levels` "Levels", `${min_level}-${max_level}`;
     `markup` "Markup", `String(markup_pct)`, `unit` `%`; `stock` "Items",
     `String(stock.length)` (only when `training` is empty); `training` "Levels trained",
     `String(training.length)` (only when it is not empty); `class` "Class", `class.name` (only
     when `class` is not null).
   - `interface StockRow { item: number; name: string; max: string; regen: string; buy: string;
     buyFull: string; sell: string; sellFull: string }` and `stockRows(p: ShopPrices):
     StockRow[]` from `p.items` (`buy` is `buy_short`; `buyFull` is `buy` when it differs
     from `buy_short`, else `''`; the same for sell; `max` `String(max)`).
   - `trainingRows(p: ShopPrices): { level: string; cost: string }[]` from `p.levels`.
6. **`shopView`** in `explorer-state.svelte.ts` becomes `$state<{ charm: number | undefined
   }>({ charm: undefined })`, commented: the Charm typed into the shop view; `undefined`
   follows the active character's Charm. `buying` and `selling` are gone.
7. **`detail/shop/ShopDetail.svelte`** (exported from `shop/index.ts`): props `{ pane: Pane;
   ctx: DetailContext }`. Root `data-testid="shop-detail"`. Without `pane.shop` it renders
   `<GenericBody {pane} {ctx} />`. Otherwise:
   - `mine = characterCharm(getCharacterStore().evaluated)`, `charm =
     effectiveCharm(shopView.charm, mine)`. It asks `api.shopPrices(ctx.number, charm)` when
     the record or the Charm changes, 150 ms after the last change once prices are shown, and
     drops answers that arrive out of order. A failure shows `<p role="alert"
     class="text-destructive">Could not load the prices: {error}</p>`.
   - For a shop with stock, a `DetailSection` "Stock" with `count`: the row
     `data-testid="shop-controls"`: the label "Charm", an `Input numeric type="number"`
     `data-testid="charm"` (min 0, max 999, `value={charm}`; its `oninput` sets
     `shopView.charm = clampCharm(e.currentTarget.valueAsNumber)`), a
     `Button variant="link" size="sm" data-testid="charm-mine"` reading `Use my Charm
     (${mine})`, shown when `mine > 0` and `shopView.charm` is set and differs from `mine`,
     which sets `shopView.charm = undefined`; then `buy_note` in `data-testid="charm-note"` and
     `sell_note` in `data-testid="charm-sell-note"`, muted, each only when not empty. Under it
     the table `data-testid="price-table"`: columns "Item", "In stock", "Restocks", "Buy",
     "Sell"; the item is a `RecordLink` to `{ table: 'items', number, section }`; `buy` and
     `sell` are `num` cells, each with the full
     coin wording (`buyFull`, `sellFull`) on a second line in `text-muted-foreground text-xs`
     when it is not empty. This is the cut list's "prices show converted values inline": the
     Coin Converter is gone (U-003a) and a price shows its short form and its coins together.
     No `title` attribute is used (U-052b bans it on elements).
   - For a trainer (`prices.training`), a `DetailSection` "Training" with the table
     `data-testid="shop-training"`: "Level", "Cost" (`num`). No Charm row: MME's trainers take
     no Charm.
   - `section` for an item link: load `api.table('items')` once (the client caches it) into a
     map from number to `itemSlug(item)`; until it has loaded, and for a number it lacks, the
     name is plain text. (`pane.shop.stock[].item` is a `NamedRef` without a section, as
     U-004b built it.)
8. **Register.** `kinds/shops.svelte`: `<ShopDetail {pane} {ctx} />`. `kinds/shops.ts`:
   `tiles: (pane) => (pane.shop ? shopTiles(pane.shop) : [])`; `sourcesHeading: 'Where it
   is'`; no actions of its own.

### Host and removal
9. **`ExplorerView.svelte`.** Delete the `ShopControls` and `SpellEffect` imports, the `before`
   snippet that mounts `ShopControls`, the `SpellEffect` child, and `shopNote`; then the
   imports nothing uses any more (the `Shop` and `Spell` types of `$lib/api` when this card was
   written). The pane effect
   sends `charm: isShops ? shopCharm : undefined` and no `showSell`, where `shopCharm` is
   `$derived(effectiveCharm(shopView.charm, characterCharm(store.evaluated)))`; `rowMenu`'s
   `shop` is `{ charm: shopCharm, showSell: false }`. In `paneMenu` delete the branch for
   `part: 'shopLine'` (the shop view shows no `shop_line` rows any more); the `ref` and `line`
   branches stay, and so does the parameter's type (it is `DetailContext.onMenu`'s), so a
   `shopLine` event from `GenericBody` simply does nothing. The class and race children are
   U-033b's: leave them.
10. **Delete** `web/src/lib/components/SpellEffect.svelte` and `ShopControls.svelte`.
11. **Tests.**
    - New `web/src/lib/spelldetail.test.ts` on `SAMPLE_SPELL_PANE` and copies of its `spell`
      (invented data only): `writes a range` (equal and different ends); `builds the tiles in
      order` (with a damaging cast: `level, mana, energy, amount, round, duration`; a healing
      cast names the tile "Heal"; `cast: null` leaves `level, mana` and `energy` when above
      0); `an instant spell has no unit`; `the mana tile is the round's total for a spell cast
      more than once` (`mana` 5 with `cast.casts` 3 and `cast.mana_cost` 15 gives "15" and
      the sub "5 each"; `casts` 1, or `cast: null`, gives "5" and no sub); `lists the facts
      that apply` (ids with and without `resist`, `cap`, `removes`; `difficulty` for 40, not
      for 0 or 200; `chance` and `oom` only when the cast used the character);
      `says whether the character can cast it` (three cases); `starts the level picker at the
      character's level, else at the required level`; `validLevel` (0, 32767, 32768, 1.5,
      null); `offers the five actions` (the first is pressed and reads "Learned" when learned).
    - New `web/src/lib/shopdetail.test.ts` on `SAMPLE_SHOP_PANE`, `SAMPLE_TRAINER_PANE` and a
      hand-written `ShopPrices`: `clampCharm` (-1, 3.7, 1000, NaN); `takes the character's
      Charm when none is typed` (`characterCharm` of `stat_values[5]` 73.6 is 74; `undefined`
      gives 0; `effectiveCharm(undefined, 74)` is 74 and `effectiveCharm(0, 74)` is 0); `builds
      the tiles of a shop and of a trainer` (ids); `rows carry both prices` (`buy` the short
      text, `buyFull` the full one, and `''` when the two are the same text); `training rows`.
    - In the same two files, one case each, `registers the kind`: `kindLogic('spells')`
      (imported from `./components/detail/registry`, where U-030a put it) has `tiles` and
      `actions`; `kindLogic('shops')`
      has `tiles` and the heading "Where it is". They live here, not in the framework's
      `view.test.ts`, so the kind cards of this wave do not edit one file.
12. **Docs.** `docs/design.md`, "Web UI", at the end of the `**Item, spell, shop, class and
    race views.**` paragraph (U-031 wrote its first sentence; touch no other paragraph): one
    sentence each for the spell view and the shop view, the second saying the stock prices
    come from `GET /api/shops/{n}/prices` so buy and sell show together.

Test ids. Kept: `shop-controls`, `charm`, `charm-note`, `spell-effect`, `spell-level`,
`spell-numbers`, `spell-damage`, `spell-duration`, `spell-eq`. `price-table` is new in
`web/src` although `web/scripts/computed-shots.cjs` and `layout-shots.cjs` already wait for it
(no component has carried it since the price table left the page). With these,
`computed-shots.cjs` (Shops part) and `detail-shots.cjs` (spell part) need no change; do not
edit the scripts. Removed: none that a
test or script names (the two "Show Buying" and "Show Selling" boxes had no id). New:
`spell-detail`, `spell-usable`, `spell-facts`, `spell-classes`, `spell-abilities`,
`shop-detail`, `price-table`, `shop-training`, `charm-mine`, `charm-sell-note`, and through
the framework `action-learn`, `action-combat`, `action-bless`, `action-casts`, `action-counters`,
`tile-level`, `tile-mana`, `tile-energy`, `tile-amount`, `tile-round`, `tile-duration`,
`tile-levels`, `tile-markup`, `tile-stock`, `tile-training`, `tile-class`.

Decisions
- This card waits for U-031 although they share no logic: both take a block and its imports
  out of `ExplorerView.svelte` (U-031 the chest button and the `Item` type, this card the shop
  and spell children and the `Shop` and `Spell` types, which sit on one import line), and both
  write the same paragraph of `docs/design.md`. U-032 (monsters) still runs beside all three.
- Buy and sell are two columns at one Charm. `pane.shop.stock` carries one side per request, so
  the prices come from `GET /api/shops/{n}/prices`, which has answered with both since P4;
  `pane.shop` supplies the tiles and `pane.sources` where the shop is. This also works on the
  record page, whose request carries no Charm.
- The Charm starts at the active character's and can be typed over; "Show Buying" and "Show
  Selling" are gone because both always show.
- The typed Charm stays in memory (`shopView`), not in the address, although U-011b's decisions
  name it among the parameters later cards may add: it is an input of the detail view, not a
  list filter, it defaults to the character's own Charm, and a link to a shop should show the
  reader's prices.
- A stock row is a link to the item (its list from the cached items table, since the shop's
  typed stock has no `section`); the old right-click on a stock line (copy the line) is not
  carried over.
- A price cell shows the short text and, under it, the full coin wording: the converted value
  is visible, not a tooltip.
- The spell's tiles show the cast the pane calculated (the character's level when a character
  is used); the "At caster level" picker stays for looking at other levels and starts there.
- Spell facts are typed fields only. MME's "LVL Increases" sentence has no typed field and is
  left to Copy details; the picker shows the numbers at any level.
- A spell has one usable flag, not a requirements list, so it is one badge.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/spelldetail.test.ts src/lib/shopdetail.test.ts src/lib/components/detail src/lib/controls.test.ts)` passes.
- `test ! -e web/src/lib/components/SpellEffect.svelte && test ! -e web/src/lib/components/ShopControls.svelte` succeeds.
- `grep -rn "components/SpellEffect\|ShopControls\|shopView\.buying\|shopView\.selling\|shopNote" web/src --exclude=controls-legacy.ts` prints nothing
  (that list keeps the names of deleted files on purpose and is not edited).
- `for f in kinds/spells.ts kinds/spells.svelte kinds/shops.ts kinds/shops.svelte spell/SpellDetail.svelte spell/SpellLevel.svelte shop/ShopDetail.svelte; do test -f web/src/lib/components/detail/$f || echo "missing $f"; done` prints nothing.
- `grep -rnE "pane\.rows|pane\.text" web/src/lib/spelldetail.ts web/src/lib/shopdetail.ts web/src/lib/components/detail/spell web/src/lib/components/detail/shop` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/detail/spell web/src/lib/components/detail/shop web/src/lib/components/detail/kinds` prints nothing.
- `grep -rn 'data-testid="price-table"\|data-testid="charm"\|data-testid="spell-level"' web/src/lib/components/detail | wc -l` prints `3`.
- `git diff --stat "$BASE" -- crates bin fixtures` is empty; `tools/guard.sh` passes.
- `grep -c "/api/shops/{n}/prices" docs/design.md` prints at least `1`.

---
id: U-021
title: Monster and spell filters
model: opus
phase: 7
depends: [U-011b, U-013, U-020b, U-020c]
touches:
  - web/src/lib/monsterfilters.ts                     # new
  - web/src/lib/monsterfilters.test.ts                # new
  - web/src/lib/spellfilters.ts                       # new
  - web/src/lib/spellfilters.test.ts                  # new
  - web/src/lib/listfilters.ts                        # two registry entries
  - web/src/lib/listfilters.test.ts
  - web/src/lib/monsters.svelte.ts
  - web/src/lib/monsters.test.ts
  - web/src/lib/monsterdamage.ts
  - web/src/lib/monsterdamage.test.ts
  - web/src/lib/explorer-state.svelte.ts
  - web/src/lib/options.svelte.ts                     # only if it still names spellFilters
  - web/src/lib/options.store.test.ts
  - web/src/lib/shell.test.ts
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/MonsterParty.svelte        # new
  - web/src/lib/components/MonsterFilters.svelte      # deleted
  - web/src/lib/components/SpellFilters.svelte        # deleted
  - web/src/lib/components/DamageQuestion.svelte      # deleted
  - docs/differences.md
---

## Goal
The Monsters and Spells lists use the same filter bar as the item lists: MME's filter frames
(the monster boxes, the "Monster Filters" window, the spell boxes and the Spells combat options)
become "+ Filter" fields and pills with words for labels, blank for "no limit" and abilities
picked by name, all in the query string; Spells gets "Usable by". The "Calculate monster damage
first?" question is gone: when the list needs the damage it is calculated, with the progress
line and Cancel that exist. Closes F12 for these two lists and the cut-list row "Calculate
monster damage first?".

## Read
- `docs/ui-overhaul.md`: "Lists and filters", F12, "Cut list" (the row "Calculate monster damage
  first?").
- `tasks/U-013-filter-bar.md` "Do" items 1 and 5 (the model; `FilterBar`'s props and snippets,
  and how its "+ Filter" trigger is written with the `child` snippet)
  and `tasks/U-020b-slot-type-filters.md` "Do" items 1 and 5 (`ListFilterSpec`, `LIST_FILTERS`,
  how `ExplorerView.svelte` holds `values`, writes the address and builds the request, and
  the effect that copies the address back into `values` while `query.writing` is false).
- `web/src/lib/listfilters.ts` and `listfilters.test.ts` as U-020b and U-020c left them
  (U-020c added `vs_worn: true` and the `upgrades` def to the weapons and armour entries).
- `web/src/lib/components/ExplorerView.svelte` whole, as U-020b left it: the `<FilterBar>` and
  its `lead`, `actions` and children snippets; the request `$effect` (the `monsters: {
  ...controls, ask_damage: true }` and `spellBarOptions` / `spellFilterOptions` lines); `question`,
  `answer` and the `{#if question}` block; `MonsterFilters`, `SpellFilters`,
  `ProfileModelNotice`.
- `web/src/lib/components/MonsterFilters.svelte` whole (the boxes, `PARTY`, `LIMITS`, `FLAGS`,
  `fillParty`, every tooltip: they are the meaning of each field), `SpellFilters.svelte`,
  `DamageQuestion.svelte`, `MonsterStatus.svelte` (with U-010a's "Calculate" menu; read only).
- `web/src/lib/monsters.ts` (`MonsterControls`, `ExtraFilters`, `PartyBoxes`,
  `DEFAULT_CONTROLS`, `DEFAULT_EXTRAS`, `NO_LIMIT`), `monsters.svelte.ts`, `monsters.test.ts`.
- `web/src/lib/spelltools.ts`: `SpellBar`, `spellBarOptions`, `spellOptionsEnabled`,
  `SpellFilterBoxes`, `DEFAULT_SPELL_FILTERS`, `spellFilterOptions`, `MAGERY_NAMES`,
  `MAGERY_LEVELS`, `SPELL_ATTACK_TYPES`, `SPELL_TARGETS`; `spelltools.test.ts`.
- `web/src/lib/explorer-state.svelte.ts` (`spellBar`, `spellFilters`).
- `web/src/lib/monsterdamage.ts` (`DamagePrompt`, `damageWho`, `canCalculate`),
  `monsterdamage.svelte.ts` (`calculate`, `dismiss`, `version`, `busy`), their two test files.
- `bin/touchstone/src/evaluate.rs`: `MonsterControls`, `ExtrasBody`, `SpellControls` and the
  doc comment on `ask_damage` and `Table::prompt` (read only; the server does not change).
- `docs/differences.md`, "Monster damage actions (P4-30)" and "Monsters explorer (P4-08)".

## Do
Constraints that bite here: web only; the requests the lists send for a given choice are the
ones they send today (same `options.monsters` and `options.spells` objects, same combat options),
so every value and MME text is unchanged. Svelte 5 runes, TypeScript strict, shared controls in
new components (the control lint passes without touching `controls-legacy.ts`), colours from
theme tokens. Labels are words: no "Rgn", "Dmg", "BS", "Calc.", no 9999, no "ability number".

1. **`web/src/lib/spellfilters.ts`** (pure): `export const SPELL_FILTERS: ListFilterSpec` with
   `usableBy: true`, `abilities: true`, `facets: {}` (the server sends no counts for spells, so
   every chip is drawn) and these defs (`id` / `param` / kind / label):
   - `magery` / `magery` / facet, single, "Magery": `1` "Mage", `2` "Priest", `3` "Druid", `4`
     "Bard", `5` "Kai" → `magery`.
   - `magery_level` / `mlevel` / select "Magery level up to": `1`, `2`, `3` → `magery_level`.
   - `learnable` / `learn` / toggle "Learnable only" → `learnable_only`.
   - `attack_type` / `element` / select "Attack type": `1`..`7` labelled from
     `SPELL_ATTACK_TYPES.slice(1)` → `attack_type`.
   - `target` / `target` / select "Target": `1`..`5` from `SPELL_TARGETS.slice(1)` → `target`.
   - `ability` / `abil` / select "Has ability", `options: ctx.abilities` → `contains_ability`.
   - group "Combat": `combat` / `combat` / toggle "Calculate combat values"; `vs_mr` / `mr` /
     number "Against magic resistance" (`needs` and `pillOf` `combat`); `anti_magic` / `am` /
     toggle "Target has anti-magic" (`needs` and `pillOf` `combat`).
   `options(values)` is `{ ...spellBarOptions({ calcCombat, vsMr: String(mr ?? 0), antiMagic }),
   ...spellFilterOptions(boxes) }`: the two existing functions build the request, so it is what
   the old boxes sent. Export `spellBoxes(values): SpellFilterBoxes` for the test.
2. **`web/src/lib/monsterfilters.ts`** (pure): `export const MONSTER_FILTERS: ListFilterSpec`
   (`usableBy: false`, `abilities: true`, `facets: {}`, `options: () => ({})` because the
   monster controls travel through the store, step 3) and
   `export function monsterFilterControls(values: FilterValues): Omit<MonsterControls, 'party' |
   'ask_damage'>`. A blank field maps to the value `DEFAULT_CONTROLS` / `DEFAULT_EXTRAS` holds
   (MME's own "no limit"); `extras.enabled` is true exactly when a def of an `extras` field is
   active. Defs (`id` / `param` / kind / label → field):
   - `lair` / `lair` / toggle "By lair", `place: 'custom'` → `lair`.
   - `regen` / `regen` / number "Regen" → `regen` (text), with `regen_least` / `regenmin` /
     toggle "At least (instead of at most)" (`needs`, `pillOf` `regen`) → `regen_op: 1`. Pill:
     "Regen at most N" or "Regen at least N".
   - `hp` / `hp` / number "Hit points at most" → `hp`.
   - `exp` / `exp` / text "Experience at least", placeholder "5K, 2M", hint "By lair this is
     experience per hour" → `exp`.
   - `damage` / `dmg` / number "Damage at most" → `damage`.
   - `magic` / `magic` / number "Magic level at most" → `magic: true` and `magic_value`.
   - group "Defences" (numbers, "… at most"): `armour_class` / `ac` "Armour class at most",
     `damage_resist` / `dr` "Damage resistance at most", `magic_res` / `mr` "Magic resistance at
     most", `bs_def` / `bsdef` "Backstab defence at most", `dodge` / `dodge` "Dodge at most".
   - group "Attacks": `atk_accuracy_maj` / `accmaj` number "Usual accuracy at most",
     `atk_accuracy_max` / `accmax` number "Highest accuracy at most", and toggles
     `atk_no_poison` / `nopoison` "No poison attacks", `atk_no_confusion` / `noconf` "No
     confusion attacks", `atk_no_fear` / `nofear` "No fear attacks".
   - group "Lairs": `avg_lair_exp` / `lairexp` number "Lair experience at least", `num_lairs` /
     `lairs` number "Lairs at least", `num_mobs_gte` / `mobsmin` number "Monsters per spawn at
     least", `num_mobs_lte` / `mobsmax` number "Monsters per spawn at most", `at_least_lairs` /
     `sized` number "Lairs of that size at least" (hint "Counts lairs whose monsters per spawn
     are in the range above") → `at_least_lairs_on: true` and `at_least_lairs`.
   - group "Behaviour": `follow_gte` / `followmin` number "Follow chance at least", `follow_lte`
     / `followmax` number "Follow chance at most", `game_limit` / `limit` number "Game limit at
     most", toggles `is_undead` / `undead` "Undead only", `non_hostile_vs_evil` / `calmevil`
     "Not hostile to evil", `non_hostile_vs_ng` / `calmgood` "Not hostile to neutral or good",
     `reachable_only` / `reach` "Reachable only" (hint "Hides monsters the character cannot
     reach at its level; maps the realm on first use"), `show_all` / `all` "Show all, grey the
     ones that fail".
   - group "Drops" (toggles): `drops_cash` / `cash` "Drops cash", `drops_r` / `runic` "Drops
     runic", `drops_p` / `plat` "Drops platinum", `drops_g` / `gold` "Drops gold", `drops_s` /
     `silver` "Drops silver".
   - group "Abilities", three rows `k` = 1..3: `ab<k>` / `ab<k>` / select "Ability <k>"
     (`options: ctx.abilities`); `ab<k>_value` / `ab<k>v` / number "Value" (`needs`, `pillOf`
     `ab<k>`); `ab<k>_most` / `ab<k>max` / toggle "At most (instead of at least)" (`needs`,
     `pillOf` `ab<k>`) → `extras.abilities[k-1] = [number, most ? 0 : 1, value ?? 1]`, and `[0,
     1, 1]` for a row with no ability. Pill: the ability's name and "at least N" / "at most N".
   Number fields that hold text in `MonsterControls` (`regen`, `hp`, `damage`, `magic_value`)
   are sent as the decimal text of the number.
3. **`monsters.svelte.ts`**: add `applyFilters(part: Omit<MonsterControls, 'party' |
   'ask_damage'>)`: `controls = { ...controls, ...part }` (the party boxes are kept), then
   persist. Everything else stays; the monster pane, the damage calculation and the party fill
   keep reading `controls` from this store.
4. **`listfilters.ts`**: `LIST_FILTERS` gains `spells: SPELL_FILTERS` and `monsters:
   MONSTER_FILTERS`. Nothing else in that file changes (the weapons and armour entries are as
   U-020c left them).
5. **`monsterdamage.ts`**: `export function promptId(q: DamagePrompt): string` (`` `${q.dialog}|
   ${q.key}` ``) and `export function promptAction(q: DamagePrompt, tried: string | undefined):
   'calculate' | 'dismiss'` (`'calculate'` unless `tried === promptId(q)`).
6. **`MonsterParty.svelte`** (new): the lair/party frame of `MonsterFilters.svelte` as a
   popover. Props `{ ondamage?: (damage: number) => void }`. Trigger `Button variant="outline"
   size="sm" data-testid="mf-party-open"` (through the trigger's `child` snippet, as
   `FilterBar.svelte` writes its own) reading
   "Party" and, when `partyNames` has entries, their count; content `data-testid="mf-party"`:
   the realm picker (`party-realm`), "Fill party" (`party-realm-fill`), the note
   (`party-realm-note`) and the twelve boxes as `Input numeric` (`mf-party-<key>`), with the
   labels in words taken from the old tooltips ("Party size", "Average armour class", "Average
   damage resistance", "Average magic resistance", "Average dodge", "Average hit points",
   "Anti-magic members", "Hit points per rest tick", "Average accuracy", "Average swings",
   "Physical damage per round", "Magic damage per round"). The two damage boxes are blank while
   they hold their default (`DEFAULT_PARTY.damage_out_physical` / `damage_out_magic`, MME's "no
   limit") and a blank box writes that default back; compare with the constants, do not write
   the number. `fillParty` moves here with one change. Today it hands the party's damage to
   `store.applyParty`, which writes it into the Damage box; that box is now the list's `damage`
   filter and lives in the address, where the store's copy would be overwritten by the next
   `applyFilters`. So call `store.applyParty(r.boxes, undefined, names)` and, when `r.damage`
   is a whole number (`Number.parseInt`), `ondamage?.(n)`; the list sets its `damage` value
   from it (step 7), and the pill "Damage at most N" shows what the fill did.
7. **`ExplorerView.svelte`.**
   - Spells: nothing list-specific is left in the script. Delete the `spellBar` /
     `spellFilters` imports, the `enabledBoxes` derived value, and the two lines of the request
     that call `spellBarOptions` and `spellFilterOptions` (the spec's `options` sends them now).
     In the markup delete the inline options block (`spell-calc-combat`, `spell-vs-mr`,
     `spell-anti-magic`) and `<SpellFilters />`; the `spell-book-open` button moves into the
     bar's `actions` snippet.
   - Monsters: when the view is created, right after `values` is read from the address, and in
     the bar's `onchange` and in the Back/Forward effect (U-020b's, where it copies the address
     into `values`), call
     `monsterBoxes.applyFilters(monsterFilterControls(values))` (for `slug === 'monsters'` and
     no `list`); the request keeps sending `monsterBoxes.controls` with `ask_damage: true`.
     The bar's `lead` snippet for monsters: a `role="group" aria-label="List by"` of two `Chip`s,
     "By monster" (`mf-mob`) and "By lair" (`mf-lair`), `pressed` by `values.lair`, a click sets
     `lair` through `setValue` and writes the address; then, when by lair, `<MonsterParty
     ondamage={(n) => ...} />`, whose `ondamage` sets `damage` through `setValue`, applies the
     filters and writes the address like any other change from the bar.
     The bar's children for monsters: `<ProfileModelNotice />` and `<MonsterStatus />`. Delete
     `<MonsterFilters />`.
   - The question: delete `question`, `answer`, the `{#if question}<DamageQuestion .../>` block
     and the import. Where the response has a `prompt`: keep the list as it is (do not store the
     empty table) and run
     ```ts
     async function calculateFirst(q: DamagePrompt) {
       // a run is under way: it bumps damage.version when it ends and the list asks again
       if (damage.busy) return;
       if (promptAction(q, tried) === 'calculate') {
         tried = promptId(q);
         const who = damageWho(q.mode, store.doc.name, monsterBoxes.partyNames);
         if (await damage.calculate(store.doc, q.mode, monsterBoxes.controls.party, who)) return;
       }
       await damage.dismiss(q);
     }
     ```
     with `let tried: string | undefined` (plain, not reactive). A finished calculation bumps
     `damage.version` and the list asks again; a calculation that could not start, failed or
     was cancelled is dismissed, so the list comes back with the damage as it stands and the
     same question is not acted on twice. The guard on `damage.busy` matters because a filter
     change while the calculation runs brings the same `prompt` again: without it that second
     answer would dismiss the question in the middle of the run.
8. **`MonsterStatus.svelte` is not edited.** Its progress line, Cancel button and the "Calculate"
   menu of U-010a (recalculate by hand, the party calculation, clear) are what the automatic
   calculation shows and stay as they are.
9. **Delete** `MonsterFilters.svelte`, `SpellFilters.svelte`, `DamageQuestion.svelte`. In
   `explorer-state.svelte.ts` delete `spellBar` and `spellFilters` and the import they needed.
   `grep -rnE "\bspellBar\b|\bspellFilters\b" web/src` must then be empty: fix any other reader
   (when this card was written, `options.svelte.ts` `removeAllFilters`, which U-020b removes).
10. **`shell.test.ts`**: add the case `the old filter frames are gone`, over the file's `sources`
    (U-010a: they leave out the tests and `controls-legacy.ts`, which goes on naming the three
    deleted files; do not edit that list): no source contains `MonsterFilters`, `SpellFilters`,
    `DamageQuestion`, `damage-q-`, `data-testid="mf-more"` or `data-testid="sf-`.
11. **`web/scripts/`**: no script uses one of the removed ids (`grep -rnE
    "mf-|sf-|spell-calc-combat|spell-vs-mr|spell-anti-magic|damage-q" web/scripts` printed
    nothing when this card was reviewed), so no script is edited.
12. **`docs/differences.md`**: under "Monster damage actions (P4-30)", one bullet: the page no
    longer asks MME's "calculate the monster damage first?" question; where MME would ask, the
    page calculates and shows the progress, and a Cancel or a calculation that cannot run counts
    as MME's "No" (the server's `prompt` and `/api/monster-damage/dismiss` are unchanged). Under
    "Monsters explorer (P4-08)", one bullet: the filter boxes are fields of the list's filter
    bar; a blank field sends the value MME's `RemoveFilters` leaves in the box.
13. **Tests.**
    - `spellfilters.test.ts` (new): `nothing chosen sends nothing`; `the fields become
      options.spells` (for a mixed sample, `options(values)` equals
      `spellFilterOptions(spellBoxes(values))`, and `spellBoxes` equals a literal
      `SpellFilterBoxes`); `combat options need the switch` (`vs_mr` without `combat` sends
      nothing; with it the result equals `spellBarOptions(...)`); `params are unique and none is
      q, sort or sel`; `a link round-trips`.
    - `monsterfilters.test.ts` (new): `nothing chosen is what RemoveFilters leaves`
      (`monsterFilterControls(emptyValues(defs))` equals `DEFAULT_CONTROLS` without `party`,
      with `lair: false`); `a blank box is MME's no limit and no label says 9999` (no def's
      label, hint or placeholder contains `9999`; `armour_class: 50` gives `extras.enabled:
      true`, `extras.armour_class: 50` and every other extras field at its default);
      `regen direction`; `magic level switches the magic box on`; `experience keeps its K and M`
      (`exp: '5K'` is sent as `'5K'`); `ability rows` (name picked, value and "at most" give
      `[n, 0, value]`; an empty row is `[0, 1, 1]`); `lairs of a size`; `by lair`; `params are
      unique and none is q, sort or sel`; `a link round-trips`.
    - `monsters.test.ts`: add `applyFilters replaces the filter boxes and keeps the party`.
    - `monsterdamage.test.ts`: add `a list that needs the damage calculates once, then lists as
      it stands` (`promptAction` for a new prompt, the same prompt again, and a different key).
    - `shell.test.ts`, beside the case of step 10: `the monster list calculates instead of
      asking` (`/src/lib/components/ExplorerView.svelte` contains `calculateFirst`,
      `damage.busy` and `ondamage`, and `/src/lib/components/MonsterParty.svelte` contains
      `applyParty(` and `ondamage`).
    - `listfilters.test.ts`: add `spells and monsters are registered` and `spells have Usable
      by, monsters do not`.
    - `options.store.test.ts`: only if step 9 changed `options.svelte.ts`.
    The existing cases of `spelltools.test.ts`, `monsters.test.ts`, `monsterdamage.test.ts` and
    `monsterdamage.store.test.ts` stay and pass unchanged.

Test ids. Removed: `monster-filters`, `mf-regen-op`, `mf-regen`, `mf-hp`, `mf-exp`,
`mf-damage`, `mf-magic`, `mf-magic-value`, `mf-reset`, `mf-more`, `mf-extras`,
`mf-extras-enabled`, every `mf-x-*`, `spell-filters`, every `sf-*`, `spell-calc-combat`,
`spell-vs-mr`, `spell-anti-magic`, `damage-question`, `damage-question-text`, `damage-q-yes`,
`damage-q-no`, `damage-q-cancel` (their fields are `filter-field-<id>` now). Kept: `mf-mob`,
`mf-lair`, `mf-party` (the popover's content), `mf-party-<key>`, `party-realm`,
`party-realm-fill`, `party-realm-note`, `monster-status`, `monster-calc-*`, `damage-progress`,
`damage-cancel`, `damage-note`, `damage-error`, `damage-state`, `reach-state`,
`spell-book-open`, `title`, `count`. New: `mf-party-open`.

Decisions
- The server keeps `ask_damage`, `prompt` and the dismiss route: `prompt` is now the list's
  "this needs calculating" signal, and dismiss is how a cancelled calculation stops being asked
  for. Only the dialog is removed.
- Monster filters live in the query string like every other list's, and are written through to
  the monsters store because the pane and the damage calculation read the store. Opening
  `/monsters` with no query therefore starts with no filters; the party boxes stay per browser.
- "Use these extra filters" has no switch: the extras apply when one of them is set.
- Spell magery is a chip row (five values, scanned often); everything else is behind "+ Filter".
- The "Calculate" menu of U-010a stays for recalculating by hand, for the party and for
  clearing, as U-010a says: the automatic calculation only covers the case MME asked about
  (by lair).
- "Fill party" no longer writes the Damage box behind the list's back: the damage it works
  out becomes the list's `damage` filter, in the address, with its pill.
- Opus, like U-020b: the same surgery on `ExplorerView.svelte`, plus the calculation that
  replaces a dialog.
- This card waits for U-020c only because both edit `listfilters.ts` and its test. U-030b waits
  for this card: it swaps the detail pane in `ExplorerView.svelte` once the toolbar, the
  monster and spell blocks and the damage question are settled here.
- The spell level box of MME (`options.level`) had no control in the web UI and gets none here.
- Number fields take whole numbers (U-013's model), also for "monsters per spawn", which MME
  reads as a decimal.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/spellfilters.test.ts src/lib/monsterfilters.test.ts src/lib/listfilters.test.ts src/lib/monsters.test.ts src/lib/monsterdamage.test.ts src/lib/monsterdamage.store.test.ts src/lib/spelltools.test.ts src/lib/shell.test.ts src/lib/controls.test.ts`
  passes, with the cases named in steps 10 and 13.
- `ls web/src/lib/components/MonsterFilters.svelte web/src/lib/components/SpellFilters.svelte web/src/lib/components/DamageQuestion.svelte 2>/dev/null | wc -l`
  prints `0`.
- `grep -rnE "MonsterFilters|SpellFilters|DamageQuestion|damage-q-" web/src web/scripts --exclude=shell.test.ts --exclude=controls-legacy.ts`
  prints nothing (the lint names them, and `controls-legacy.ts` keeps the names of deleted
  files on purpose).
- `grep -rnE "\bspellBar\b|\bspellFilters\b" web/src` prints nothing.
- `grep -nE "9999|\bRgn\b|\bDmg\b|\bBS\b|Calc\." web/src/lib/monsterfilters.ts web/src/lib/spellfilters.ts web/src/lib/components/MonsterParty.svelte`
  prints nothing.
- `grep -c "applyFilters" web/src/lib/components/ExplorerView.svelte` prints at least `1`,
  `grep -c "calculateFirst" web/src/lib/components/ExplorerView.svelte` at least `2`, and
  `grep -nE "let question|answer\(" web/src/lib/components/ExplorerView.svelte` prints nothing.
- `grep -c "snippet child" web/src/lib/components/MonsterParty.svelte` prints at least `1`.
- `git diff --stat "$BASE" -- bin crates fixtures web/scripts` is empty and
  `git status --porcelain -- bin crates fixtures web/scripts` prints nothing.
- `grep -rnE "mf-(regen|hp|exp|damage|magic|reset|more|extras|x-)|sf-|spell-calc-combat|spell-vs-mr|spell-anti-magic" web/scripts`
  prints nothing.
- `tools/guard.sh` passes.

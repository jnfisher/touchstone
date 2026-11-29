---
id: U-032
title: Monster detail
model: sonnet
phase: 7
depends: [U-030b]
touches:
  - web/src/lib/monsterdetail.ts
  - web/src/lib/monsterdetail.test.ts
  - web/src/lib/components/detail/monster/
  - web/src/lib/components/detail/kinds/monsters.ts
  - web/src/lib/components/detail/kinds/monsters.svelte
  - web/src/lib/components/detail/RecordView.svelte
  - web/src/lib/monsters.ts
  - web/src/lib/monsters.test.ts
  - docs/design.md
---

## Goal
A monster's record, as the panel beside the Monsters list and as the page `/monsters/<id>`, is a
structured view on U-030's framework: six stat tiles, an attack table, the damage it deals per
round, its facts, ability chips, drops with their chances, its spawn places as grouped sources,
and its own actions as buttons. Only the sections MME calculates deep in its code (your damage
against it, the scripting estimate, lair statistics, reachability) stay lines, grouped and in
semantic tones. The VB colour table leaves the web. Closes the monster part of F5 and of F8.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Direction" (semantic colours), "Detail views".
- `tasks/U-004a-detail-api.md`, "Response shape": `Tone`, `NamedRef`, `AbilityFact`,
  `RefTarget`, `Source`, `SpellRef`, `MonsterAttackFact`, `MonsterFacts`, and the `section` and
  `tone` of `PaneLine` and `LineCell`. `tasks/U-004b-detail-api.md`: Do steps 1 and 2 (which
  lines get which `section`; a monster's `sources` are its spawn rows) and step 7
  (`SAMPLE_MONSTER_PANE`).
- `tasks/U-030a-detail-framework.md` whole and `tasks/U-030b-detail-framework.md` steps 1, 3
  and 4; then `web/src/lib/components/detail/`: `view.ts` (`Tile`, `DetailAction`,
  `DetailContext`, `KindLogic`, `toneClass`, `chanceText`, `groupLines`), `links.ts`,
  `DetailView.svelte`, `DetailSection.svelte`, `FactTable.svelte`, `ChipList.svelte`,
  `RecordLink.svelte`, `LinesTable.svelte`, `RecordView.svelte`, `host.ts`, `lint.test.ts`.
  U-031 (the item view) runs beside this card: do not wait for it, read it or import from
  it; U-030a's `GenericBody.svelte` and step 5 of its card are the model for a kind.
- `web/src/lib/detail.ts`: `Pane`, `PaneLine`, `MonsterFacts`.
  `web/src/lib/detail.samples.ts`: `SAMPLE_MONSTER_PANE`.
- `web/src/lib/monsters.ts`: only `COLOR_CLASS` and `lineColorClass` at the end.
  `web/src/lib/monsters.test.ts`: `describe('pane colours')`.
- `web/src/lib/menuactions.svelte.ts`: `createMenuActions`, `MenuTarget`, and in `run` the cases
  `hitCalc`, `findCounters`, `copyDetail`, `setWeaponCalc`, `setSpellCalc` (with
  `monsterNumbers`). `web/src/lib/handoff.svelte.ts`: `vsMob`, `VsMob`.
  `web/src/lib/routeactions.svelte.ts`: `openRoute`.
- `web/src/lib/components/ui/button/` and `ui/badge/` (their `index.ts`).
- Do not read `crates/touchstone-rules/src/detail/monster.rs`. Nothing in `crates/` or `bin/`
  changes.

## Do
Constraints that bite here: web only. Every number and text shown is a field of the response,
unchanged; nothing parses a line's text or matches on a label. Svelte 5 runes, TypeScript strict,
shared controls from `components/ui/` only, colours from theme tokens only (U-030a's
`lint.test.ts` and U-001b's `controls.test.ts` check the new files), numbers in the `num` class.
A kind registers by its two files in `kinds/`; no shared file is edited to register it.

1. **What the response gives.** `pane.header` (the framework shows it), `pane.monster`
   (`MonsterFacts`), `pane.lines[]` each with `section` and `tone`, `pane.sources` (the spawn
   rows; the framework shows them under the body). The typed parts replace the lines of the
   sections `attributes`, `drops` and `attacks`; `pane.sources` replaces `spawns`; the sections
   `damage`, `scripting`, `lair` and `reach` are shown from the lines.
2. **`web/src/lib/monsterdetail.ts`** (pure, no Svelte import):
   - `fmt(n: number): string`: `n.toLocaleString('en-US', { maximumFractionDigits: 2 })`, its
     own (U-031 runs beside this card and writes one in `itemdetail.ts`; do not import it).
   - `dodgeOf(m: MonsterFacts): number`: the `value` of the last entry of `m.abilities` whose
     `ability` is 34, else 0 (the Monsters list's Dodge cell is built the same way).
   - `monsterTiles(m): Tile[]`, in this order:
     `exp` "Exp", `fmt(m.exp)`;
     `hp` "Hit points", `fmt(m.hp)`, `sub` `+${m.hp_regen} every 18 rounds` when `hp_regen > 0`;
     `defence` "AC / DR", `${m.ac} / ${m.dr}`, `sub` `Dodge ${dodge}` when `dodgeOf(m) > 0`;
     `mr` "Magic res", `String(m.mr)`, `sub` `Backstab defence ${m.bs_defense}` when above 0;
     `damage` "Damage / round": the entry of `m.damage` with `versus` `character`, else `party`,
     else `none`; value `fmt(avg)`; `sub` "against you", "against your party" or "before
     defences", followed by `, max ${fmt(max)}` when `max` is not null; `hint` the entry's
     `note`; tone `violet` for the first two; no tile when `m.damage` is empty;
     `regen` "Regen time", `String(m.regen_hours)`, `unit` `h`, only when `regen_hours > 0`.
   - `interface AttackRow { name: string; kind: 'physical' | 'rob' | 'spell'; chance: string;
     damage: string; accuracy: string; energy: string; spell: NamedRef | null; level: number |
     null; effect: string; hitSpell: SpellRef | null }` and `attackRows(m)`: `chance`
     `chanceText(a.chance)`; `damage` `${min}-${max}` for physical and rob, `''` for a spell;
     `accuracy` `String(a.accuracy)` for physical and rob, `${a.spell.success}% success` for a
     spell; `energy` `String(a.energy)` plus ` (up to ${a.max_per_round} a round)` when
     `max_per_round` is not null; `spell`, `level`, `effect` from `a.spell` (else `null`, `null`,
     `''`); `hitSpell` is `a.hit_spell`.
   - `betweenRows(m)`: `{ chance: string; spell: NamedRef; level: number; effect: string }[]`
     from `m.between_rounds`.
   - `damageRows(m)`: `{ versus; label; avg; max; note; tone?: Tone }[]` from `m.damage`:
     labels "Before defences" (`none`), "Against you" (`character`), "Against your party"
     (`party`); `avg` `fmt(avg)`; `max` `fmt(max)` or `''`; tone `violet` unless `none`.
   - `monsterFacts(m): { id: string; label: string; value: string; numeric?: boolean }[]`, in
     this order: `hostile` "Hostile", always ("Yes", "No", "Not to evil characters" for `yes`,
     `no`, `not_to_evil`); `follow` "Follows", always (`${m.follow_pct}%`, `numeric`); `charm`
     "Charm level", always (`String(m.charm_level)`, `numeric`); `limit` "Game limit", only when
     `game_limit > 0` (`String(m.game_limit)`, `numeric`); `energy` "Energy / round", only when
     `m.attacks.length > 0` (`String(m.energy)`, `numeric`); `cash` "Cash, up to", only when
     `cash` is not null (`m.cash.text`).
   - `itemTargets(lines: PaneLine[]): Map<number, RefTarget>`: every line target whose table is
     `items`, by number (U-004a gives those targets their `section`); `itemTarget(map, n)` is
     the entry or `{ table: 'items', number: n }`. (`MonsterFacts.weapon` and `drops[].item`
     are `NamedRef`s without a section, as U-004b built them; the same items are on the pane's
     lines, whose targets carry it.)
   - `spellTarget(n: number): RefTarget`: `{ table: 'spells', number: n, section: 'spells' }`;
     `monsterTarget(n)` the same for monsters.
   - `vsMobOf(name: string, m): VsMob`: `{ name, ac: String(m.ac), dr: String(m.dr), dodge:
     String(dodgeOf(m)), mr: String(m.mr) }`.
   - `CALC_SECTIONS = ['damage', 'scripting', 'lair', 'reach']` and `calcLines(lines:
     PaneLine[]): { lines: PaneLine[]; index: number[] }`: the lines of those sections in input
     order, and for each its position in `lines`.
   - `MONSTER_SOURCE_TITLES: Partial<Record<SourceGroup, string>>`: `rooms` "Rooms and lairs",
     `monsters` "Summoned by", `scripts` "Scripts".
   - `monsterActionList(hasFacts: boolean): { id: 'hit-calc' | 'vs-weapons' | 'vs-spells';
     label: string }[]`: "Hit calculator" always; "Weapons against it" and "Spells against it"
     only with `hasFacts`.
3. **`web/src/lib/components/detail/monster/MonsterDetail.svelte`** (exported from
   `monster/index.ts`): props `{ pane: Pane; ctx: DetailContext }`. Root
   `data-testid="monster-detail"`. Nothing but the calculated lines (g) is rendered while
   `pane.monster` is undefined. `map` below is `itemTargets(pane.lines ?? [])`. In this order:
   a. `DetailSection` "Attacks" (`testid="monster-attacks-section"`), only with an attack, a
      between-rounds spell or a damage row: `<AttackTable>` (below), then the table
      `data-testid="monster-damage-in"` of `damageRows`: columns "Damage / round", "Average",
      "Max" (`num`, with `toneClass(row.tone)`), and the note in muted text.
   b. `DetailSection` "Details": a `FactTable` of `monsterFacts` in a wrapper
      `data-testid="monster-facts"`; under it, in `data-testid="monster-links"`, one row each
      for `weapon` ("Weapon", a `RecordLink` to `itemTarget(map, weapon.number)`),
      `create_spell` ("Casts when it appears") and `death_spell` ("Casts when it dies"): a
      `RecordLink` to `spellTarget(...)` and the `effect` after it in muted text.
   c. `DetailSection` "Abilities" (only with abilities or guards): a `ChipList` of the
      abilities (`label` is the ability's `text`) in `data-testid="monster-abilities"`; with
      guards, the line "Guarded by" and a `ChipList` whose items link with `monsterTarget`, in
      `data-testid="monster-guards"`.
   d. `DetailSection` "Drops" with `count`, only with drops: table
      `data-testid="monster-drops"`, columns "Item" (`RecordLink` to `itemTarget(map, drop.item.number)`) and "Chance"
      (`chanceText`, `num`).
   e. `<p role="status" data-testid="monster-note">` for the message of a "Counters" button
      (step 4), empty when there is none.
   f. nothing for sources: `DetailView` renders `pane.sources` itself.
   g. `<LinesTable lines={calc.lines} ctx={lineCtx} />` when `calc.lines` is not empty, with
      `calc = calcLines(pane.lines ?? [])` and `lineCtx` a copy of `ctx` with two members
      replaced: `onMenu` forwards to `ctx.onMenu` with a `line` event's `index` mapped through
      `calc.index` (other events unchanged), and `onRoute` is `ctx.onRoute ?? ((alt) => void
      openRoute({ monster: ctx.number, alt }))`. A right-click then still addresses the line in
      `pane.lines`, and "Reachable" opens the route on the record page too.
   `monster/AttackTable.svelte`. Props `{ attacks: AttackRow[]; between: ReturnType<typeof
   betweenRows>; oncounters: (spell: number, tag: string) => void }`. A table
   `data-testid="monster-attacks"` with the columns "Attack", "Chance", "Damage", "Accuracy",
   "Energy", "Effect". The name cell adds `Badge variant="outline"` "Rob" for `rob` and "Spell"
   for `spell`. The effect cell: for a spell attack a `RecordLink` to the spell, `level
   ${level}` in muted text and `effect`; with `hitSpell`, a second line "On hit:" with that
   spell's link and effect. When `between` is not empty, a second table
   `data-testid="monster-between-rounds"` under the sub-heading "Between rounds": "Chance",
   "Spell" (link, level), "Effect". Beside every spell link a `Button variant="ghost" size="sm"
   data-testid="monster-counters"` reading "Counters" calls `oncounters(number, tag)`; `tag` is
   `${number}@${level}` for an attack's spell and a between-rounds spell and `String(number)`
   for a hit spell.
4. **Register the kind and its actions.** `kinds/monsters.svelte`: `<MonsterDetail {pane}
   {ctx} />` with the same two props. `kinds/monsters.ts`: the default export, typed
   `KindLogic`: `tiles: (pane) => (pane.monster ? monsterTiles(pane.monster) : [])`;
   `sourcesHeading: 'Where it spawns'`; `sourceTitles: MONSTER_SOURCE_TITLES`; `actions(pane,
   ctx)`: `monsterActionList(!!pane.monster)` with a `run` each (the framework renders them as
   `action-<id>`):
   - `hit-calc`: `createMenuActions().run('hitCalc', { list: 'monsters', number: ctx.number })`.
   - `vs-weapons`: `vsMob.setWeapons(vsMobOf(pane.header.name, pane.monster))` then
     `goto('/weapons')`.
   - `vs-spells`: `vsMob.setSpells(...)` then `goto('/spells')`.
   These are what the cases `setWeaponCalc` and `setSpellCalc` of `menuactions.svelte.ts` do,
   with the numbers of `vsMobOf` (`vsMob` is in `handoff.svelte.ts`; no card before this one
   removes it).
   Copy details, Add to compare and Open page are the host's (`action-copy`, `action-compare`,
   `action-open`); the kind adds none of them.
   In `MonsterDetail`, `oncounters` awaits `createMenuActions().run('findCounters', { list:
   'monsterDetail', number: ctx.number, line: { kind: 'spell', number: spell, tag } })` and puts
   a returned string ("Nothing.") into `monster-note`; the note is cleared when `ctx.number`
   changes.
5. **Copy on the record page.** `RecordView.svelte` copies `pane.text`, which is empty for a
   monster. In its copy run, when `pane.lines?.length`, return instead
   `createMenuActions().run('copyDetail', { list: 'monsters', number, lines: pane.lines.map((l)
   => ({ text: l.label, subs: l.cells.map((c) => c.text) })) })` (the text the list's "Copy
   Details" gives). Change nothing else in that file.
6. **Remove.** In `web/src/lib/monsters.ts` delete `COLOR_CLASS`, `lineColorClass`, the
   `// ---------- pane line colours ----------` divider above them and the words "and the
   pane's line colours" of the header comment (U-030b deleted their last user, `DetailPane`;
   check with `grep -rn "lineColorClass" web/src`). `contextmenu.ts`, `menuactions.svelte.ts`
   and `ExplorerView.svelte` are not edited.
7. **Tests.**
   - New `web/src/lib/monsterdetail.test.ts`, on `SAMPLE_MONSTER_PANE`, on copies of its
     `monster` with fields changed and, where said, on hand-written `PaneLine[]` (invented data
     only; U-004b fixes only part of what the sample holds, so a case sets every field it
     asserts on):
     `builds at most six tiles in order` (a copy with `regen_hours: 2` and one `damage` entry
     gives exactly `exp, hp, defence, mr, damage, regen`);
     `the damage tile prefers the figure against the character` (three `damage` entries give
     "against you" and tone `violet`; only `none` gives "before defences"; an empty list gives
     no `damage` tile);
     `leaves the regen tile out when the monster has no regen time`;
     `words a physical and a spell attack` (damage, accuracy, energy with and without
     `max_per_round`, `spell`, `hitSpell`);
     `lists the facts that apply` (`hostile, follow, charm` always; `limit`, `energy` and
     `cash` each with and without its condition; the three wordings of `hostile`);
     `reads dodge from ability 34` (none gives 0; two entries give the last), and `vsMobOf`
     gives strings;
     `links items through the line targets` (hand-written lines: one with a target `{ table:
     'items', number: 7, section: 'weapons' }`, one with a spell target, one with `target:
     null`; `itemTarget(map, 7)` has `section` `weapons`, `itemTarget(map, 8)` is `{ table:
     'items', number: 8 }`, and the map has one entry);
     `keeps the calculated lines and their positions` (eight hand-written lines, one per
     section in the order `attributes, drops, attacks, damage, scripting, lair, reach, spawns`:
     `calcLines` returns the four of `CALC_SECTIONS` and `index` is `[3, 4, 5, 6]`);
     `offers the actions that fit` (`monsterActionList(true)` is `hit-calc`, `vs-weapons`,
     `vs-spells`; `monsterActionList(false)` is `hit-calc`);
     `registers the kind` (`kindLogic('monsters')`, imported from
     `./components/detail/registry`, where U-030a put it,
     has `tiles`, `actions` and the heading "Where it spawns", and its `tiles` for the sample
     have the ids of `monsterTiles`). The case lives here, not in the framework's
     `view.test.ts`, so the kind cards of this wave do not edit one file.
   - `web/src/lib/monsters.test.ts`: remove the `lineColorClass` import and `describe('pane
     colours')` (U-004b's `tone_of` unit test and U-030a's `toneClass` test hold that table now).
8. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Monster view.**` paragraph
   U-010b left ("Not written yet (U-032).") with one sentence that a monster shows typed
   tables for attacks, damage, facts and drops, and `LinesTable` only for the sections
   `damage`, `scripting`, `lair` and `reach`. Touch no other paragraph of the section: U-031,
   U-033a and U-033b, in flight beside this card, write the paragraph above it.

Test ids. Kept (the framework's, unchanged): `detail`, `detail-tiles`, `tile-<id>`,
`detail-sources`, `sources-<group>`, `pane-lines`, `lines-<section>`, `pane-link`,
`pane-route`, `pane-reach-compute`, `action-copy`, `action-compare`, `action-open`. New:
`monster-detail`, `monster-attacks-section`, `monster-attacks`, `monster-between-rounds`,
`monster-damage-in`, `monster-facts`, `monster-links`, `monster-abilities`, `monster-guards`,
`monster-drops`, `monster-counters`, `monster-note`, and through the framework
`action-hit-calc`, `action-vs-weapons`, `action-vs-spells`, `tile-exp`, `tile-hp`,
`tile-defence`, `tile-mr`, `tile-damage`, `tile-regen`. Gone from a monster's view:
`lines-attributes`, `lines-drops`, `lines-attacks`, `lines-spawns`. No file under `web/scripts/`
names any of these; `detail-shots.cjs` waits for a text that left the page in an earlier card
and is U-053's to rewrite.

Decisions
- The four calculated sections stay lines (U-004b keeps them as lines), shown with the
  framework's `LinesTable`; everything else is typed.
- The damage a monster deals per round is a tile and a small table from `monster.damage`; the
  `attacks` lines that say the same are not shown.
- Item links take their `section` from the line targets the response already carries, so the
  body loads no table. (A `section` on the item refs of `MonsterFacts` would be simpler, but
  U-004b is built without it; an item with no line target is plain text through `RecordLink`.)
- "Weapons against it" and "Spells against it" use the monster's own AC, DR, dodge and MR. The
  lair-average variant stays on the list's right-click menu, which has the row.
- "Find counters" is a button beside each spell of the attack tables, because the typed tables
  have no right-click menu; the right-click on the remaining lines works as before. The
  "Casts when it appears" and "Casts when it dies" rows link to the spell and carry no button:
  the spell's own view has "Find counters" (U-033a).
- `RecordView.svelte` gets one edit here (step 5): U-030b leaves the monster's copy text to
  this card. U-034a edits the same block and lists this card in its `depends`, so the two do
  not meet in a merge.
- Hostility is a fact row, not a badge: the header badges are the server's.
- The greeting textblock number (`greet_textblock`) is not shown; it is in Copy details.
- The "Reachable" route opens on the record page too; the "compute" row there stays plain
  until its host passes `onReachCompute`.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/monsterdetail.test.ts src/lib/components/detail src/lib/monsters.test.ts src/lib/controls.test.ts)` passes.
- `grep -rn "lineColorClass\|COLOR_CLASS" web/src` prints nothing.
- `grep -rnE "\.color\b|fore_color" web/src/lib/monsterdetail.ts web/src/lib/components/detail/monster web/src/lib/components/detail/kinds/monsters.ts` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/detail/monster web/src/lib/components/detail/kinds/monsters.svelte` prints nothing.
- `grep -rnE "(text|bg|border)-(red|green|blue|purple|orange|pink)-|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/detail/monster web/src/lib/monsterdetail.ts` prints nothing.
- `test -f web/src/lib/components/detail/kinds/monsters.ts && test -f web/src/lib/components/detail/kinds/monsters.svelte && test -f web/src/lib/components/detail/monster/MonsterDetail.svelte && test -f web/src/lib/components/detail/monster/AttackTable.svelte` succeeds.
- `grep -c "LinesTable" web/src/lib/components/detail/monster/MonsterDetail.svelte` prints at least `1`.
- `git diff --stat "$BASE" -- crates bin fixtures` is empty.
- `grep -c "Not written yet (U-032)" docs/design.md` prints `0`.
- `tools/guard.sh` passes.

---
id: U-032
title: Monster detail
model: sonnet
phase: 7
depends: [U-030]
touches:
  - web/src/lib/components/detail/monster/
  - web/src/lib/components/detail/
  - web/src/lib/monsterdetail.ts
  - web/src/lib/monsterdetail.test.ts
  - web/src/lib/monsters.ts
  - web/src/lib/monsters.test.ts
  - web/src/lib/components/DetailPane.svelte
  - web/src/lib/components/ExplorerView.svelte
---

## Goal
A monster's record, as the side panel of the Monsters list and as the page `/monsters/<id>`, is a
structured view on U-030's framework: six stat tiles, an attack table, the damage it deals per
round, drops, ability chips, the facts of the record, the calculated blocks (your damage against
it, exp per hour, lair, getting there) as grouped rows in semantic tones, and its own actions as
buttons. MME's list view line by line in VB colours (`pane-lines`, `lineColorClass`) is gone from
the web. Closes the monster part of F5, and of F8 and F12 for this view.

## Read
- `docs/ui-overhaul.md`: "What does not change", "Direction" (semantic colours), "Detail views".
- `tasks/U-004a-detail-api.md`, section "Response shape": `Tone`, `NamedRef`, `AbilityFact`,
  `RefTarget`, `Source`, `Pane`, and under "Monsters, spells, ..." `SpellRef`,
  `MonsterAttackFact`, `MonsterFacts` and the `section` and `tone` of `PaneLine` and `LineCell`.
  `tasks/U-004b-detail-api.md`: Do steps 1 and 2 (what `section` each line gets, where each
  field comes from, what a monster's `sources` are) and step 7 (`SAMPLE_MONSTER_PANE`).
- `tasks/U-030-*.md`, its Do section, and `web/src/lib/components/detail/` whole: the blocks of
  the framework and how a kind supplies its body. If U-031's item body is merged, read it as the
  model.
- `web/src/lib/detail.ts`: `Pane`, `PaneLine`, `LineCell`, `MonsterFacts`, `routeLine`,
  `isReachCompute`, `linkFor`, `itemSlug`. `web/src/lib/detail.samples.ts`:
  `SAMPLE_MONSTER_PANE`.
- `web/src/lib/monsters.ts`: only `COLOR_CLASS` and `lineColorClass` at the end.
  `web/src/lib/monsters.test.ts`: `describe('pane colours')`.
- `web/src/lib/menuactions.svelte.ts`: `createMenuActions`, `MenuTarget`, and in `run` the cases
  `hitCalc`, `findCounters`, `copyDetail`, `setWeaponCalc`, `setSpellCalc` (with
  `monsterNumbers`). `web/src/lib/handoff.svelte.ts`: `vsMob`, `VsMob`.
- `web/src/lib/routeactions.svelte.ts` (`openRoute`), `web/src/lib/options.svelte.ts`
  (`reachRow`); if an earlier card moved either, `grep -rn "openRoute\|reachRow" web/src/lib`.
- `web/src/lib/compare.svelte.ts`: `getCompareStore` (`has`, `toggle`).
- `web/src/lib/components/ui/`: `button`, `badge`, `chip` (their `index.ts`).
- Where the old block lives: `grep -rn "pane-lines\|lineColorClass\|onReachCompute\|part: 'line'" web/src`.
  When this card was written that was `DetailPane.svelte` (the `{#if pane?.lines?.length}` block)
  and `ExplorerView.svelte` (`paneMenu`, the `onRoute` and `onReachCompute` props); U-030 may have
  moved or replaced them.
- Do not read `crates/touchstone-rules/src/detail/monster.rs`; nothing in `crates/` or `bin/`
  changes.

## Do
Constraints that bite here: web only. Every number and text shown is a field of the response,
unchanged; nothing parses a line's text or a label. Svelte 5 runes, TypeScript strict, shared
controls from `components/ui/` only (the lint `controls.test.ts` fails on a raw `<button>` or
`border-input`), colours from theme tokens only, numbers in the `num` class.

1. **What the response gives** (U-004a/b; use these names, never the old `color`):
   `pane.header` (name, number, badges: the framework's header shows it), `pane.monster`
   (`MonsterFacts`), `pane.lines[]` each with `section` (`attributes`, `drops`, `attacks`,
   `damage`, `scripting`, `lair`, `reach`, `spawns`) and `tone`, cells with `tone`, and
   `pane.sources` (one per spawn row). The typed parts cover the sections `attributes`, `drops`
   and `attacks`; `pane.sources` covers `spawns`; the other four sections are shown from the
   lines.
2. **`web/src/lib/monsterdetail.ts`** (pure, no Svelte):
   - `fmt(n: number): string`: `n.toLocaleString('en-US', { maximumFractionDigits: 2 })`.
   - `toneClass(t: Tone | undefined): string`: `positive` `text-positive`, `destructive`
     `text-destructive`, `info` `text-info`, `warning` `text-warning`, `violet` `text-violet`,
     `muted` `text-muted-foreground`, none `''`. If `grep -rn "toneClass" web/src/lib` shows
     U-030 already exports this, import U-030's and do not write a second one.
   - `dodgeOf(m: MonsterFacts): number`: the `value` of the ability whose `ability` is 34, else 0.
   - `interface Tile { id: string; label: string; value: string; sub?: string; tone?: Tone }` (or
     U-030's tile type if it has one with these fields) and `monsterTiles(m): Tile[]`, in this
     order:
     `exp` "Exp", `fmt(m.exp)`;
     `hp` "Hit points", `fmt(m.hp)`, sub `regains ${m.hp_regen} every 18 rounds` when
     `hp_regen > 0`;
     `defence` "AC / DR", `${m.ac} / ${m.dr}`, sub `Dodge ${dodge}` when `dodgeOf(m) > 0`;
     `mr` "Magic resistance", `String(m.mr)`, sub `Backstab defence ${m.bs_defense}` when above 0;
     `damage` "Damage / round": the entry of `m.damage` with `versus` `character`, else `party`,
     else `none`; value `fmt(avg)`; sub "against you", "against your party" or "before
     defences", followed by `, max ${fmt(max)}` when `max` is not null; tone `violet` for the
     first two; no tile when `m.damage` is empty;
     `regen` "Regen time", `${m.regen_hours} h`, only when `regen_hours > 0`.
   - `interface AttackRow { name: string; kind: 'physical' | 'rob' | 'spell'; chance: string;
     damage: string; accuracy: string; energy: string; spell: NamedRef | null; level: number |
     null; effect: string; hitSpell: SpellRef | null }` and `attackRows(m)`: `chance`
     `${a.chance}%`; `damage` `${min}-${max}` for physical and rob, `''` for a spell; `accuracy`
     `String(a.accuracy)` for physical and rob, `${a.spell.success}% success` for a spell;
     `energy` `String(a.energy)` plus ` (up to ${a.max_per_round} a round)` when
     `max_per_round` is not null; `spell`, `level`, `effect` from `a.spell` (else `null`, `null`,
     `''`); `hitSpell` `a.hit_spell`.
   - `betweenRows(m)`: `{ chance: string; spell: NamedRef; level: number; effect: string }[]`
     from `m.between_rounds` (`chance` as `${n}%`).
   - `damageRows(m)`: `{ versus; label; avg; max; note; tone? }[]` from `m.damage`: labels
     "Before defences" (`none`), "Against you" (`character`), "Against your party" (`party`);
     `avg` `fmt(avg)`; `max` `fmt(max)` or `''`; tone `violet` unless `none`.
   - `interface Fact { id: string; label: string; value: string; item?: NamedRef; spell?:
     SpellRef }` and `monsterFacts(m): Fact[]`, in this order, each only when it applies:
     `hostile` "Hostile" ("Yes", "No", "Not to evil characters"); `follow` "Follows",
     `${m.follow_pct}%`; `charm` "Charm level"; `limit` "Game limit" (`game_limit > 0`);
     `energy` "Energy / round" (`m.attacks.length > 0`); `cash` "Cash, up to" (`m.cash.text`);
     `weapon` "Weapon" (`item: m.weapon`, value its name); `create_spell` "Casts when it
     appears" and `death_spell` "Casts when it dies" (`spell`, value the spell's name).
   - `vsMobOf(name: string, m): VsMob`: `{ name, ac: String(m.ac), dr: String(m.dr), dodge:
     String(dodgeOf(m)), mr: String(m.mr) }`.
   - `BLOCK_TITLES = { damage: 'Your damage against it', scripting: 'Exp per hour', lair:
     'Lair', reach: 'Getting there' }`; `interface BlockRow { label: string; cells: LineCell[];
     tone?: Tone; bold: boolean; gapBefore: boolean; target: RefTarget | null; action?: 'route' |
     'route_alt' | 'reach_compute' }`; `interface Block { id: keyof typeof BLOCK_TITLES; title:
     string; rows: BlockRow[] }`; `lineBlocks(lines: PaneLine[]): Block[]`: only lines whose
     `section` is a key of `BLOCK_TITLES`; blocks in the order their section first appears; a
     blank line (no label and no cell with text) is not a row, it sets `gapBefore` on the next
     row of the same block (never on a block's first row); `action` from `routeLine(l.kind)`
     (`alt` gives `route_alt`) and `isReachCompute(l.kind)`.
   - `SOURCE_TITLES: Record<SourceGroup, string>` for a monster's sources: `rooms` "Rooms and
     lairs", `monsters` "Summoned by", `scripts` "Scripts", `items` "Items", `spells` "Spells",
     `shops` "Shops", `other` "Other".
3. **Components** in `web/src/lib/components/detail/monster/`, exported from `index.ts`:
   - `MonsterDetail.svelte`: the body for kind `monsters`, with the props U-030 gives a kind's
     body (the pane at least). Root `data-testid="monster-detail"`. It renders nothing typed
     while `pane.monster` is undefined. Through the framework's blocks, in this order:
     a. own actions (step 4);
     b. the tiles of `monsterTiles`;
     c. section "Attacks" (only with an attack, a between-rounds spell or a damage row):
        `<AttackTable>`, then the table `data-testid="monster-damage-in"` of `damageRows` with
        the columns "Damage / round", "Average", "Max" and the note in muted text;
     d. section "Details": `monsterFacts` as a two-column list, `data-testid="monster-facts"`; a
        fact with `item` or `spell` shows the name as a record link (step 5), and a spell's
        `effect` after it in muted text;
     e. section "Abilities" (when there are any): one `Badge variant="outline"` per ability with
        its `text`, `data-testid="monster-abilities"`; under it, when `guards` is not empty, a
        line "Guarded by" with a record link per guard, `data-testid="monster-guards"`;
     f. section "Drops" (when there are any): table `data-testid="monster-drops"`, columns
        "Item" (record link) and "Chance" (`${chance}%`, `num`);
     g. one section per block of `lineBlocks(pane.lines ?? [])`, titled `block.title`:
        `<LineBlock {block} ... />`;
     h. the framework's sources list for `pane.sources`, with `SOURCE_TITLES` if it takes group
        titles. The `spawns` lines are not rendered.
   - `AttackTable.svelte`. Props `{ attacks: AttackRow[]; between: ReturnType<typeof
     betweenRows>; oncounters: (spell: number, tag: string) => void }`. A table
     `data-testid="monster-attacks"` with the columns "Attack", "Chance", "Damage", "Accuracy",
     "Energy", "Effect". The name cell adds `Badge variant="outline"` "Rob" for `rob` and "Spell"
     for `spell`. The effect cell: for a spell attack the spell as a record link, `level
     ${level}` in muted text and `effect`; with `hitSpell`, a second line "On hit:" with that
     spell's link and effect. When `between` is not empty, a second table
     `data-testid="monster-between-rounds"` under the sub-heading "Between rounds": "Chance",
     "Spell" (record link, level), "Effect". Beside every spell link a `Button variant="ghost"
     size="sm" data-testid="monster-counters"` reading "Counters" that calls `oncounters(number,
     tag)`; `tag` is `${number}@${level}` for an attack's spell and a between-rounds spell,
     `String(number)` for a hit spell.
   - `LineBlock.svelte`. Props `{ block: Block; onlink?: (t: RefTarget) => void; onroute: (alt:
     boolean) => void; onreachcompute: () => void }`. Root `data-testid="monster-block-{id}"`, a
     two-column grid: the label in `text-muted-foreground` (plus `toneClass(row.tone)`,
     `font-semibold` when `bold`), then the cells one per line, each with `toneClass(cell.tone)`
     and `font-semibold` when `cell.bold`. `gapBefore` adds `mt-2` to the row. The first cell is
     a `Button variant="link"`: `data-testid="monster-route"` calling `onroute(false)` for
     action `route`, `monster-route-alt` calling `onroute(true)` for `route_alt`,
     `monster-reach-compute` calling `onreachcompute()` for `reach_compute`; a record link when
     the row has a `target` and no action.
4. **Actions.** Pin to compare, Open page and Copy details are the framework's standard actions.
   Check `grep -rn "getCompareStore" web/src/lib/components/detail`: if the framework does not
   pin for monsters, add to this body's actions a `Button size="sm" data-testid="detail-pin"`
   with `aria-pressed={pinned}`, `variant={pinned ? 'default' : 'outline'}`, reading "Pinned" or
   "Pin to compare", where `pinned = getCompareStore().has('monsters', number)` and a click
   calls `getCompareStore().toggle('monsters', number)`. If the framework's Copy does not cover
   a pane whose `text` is empty, give it for monsters `createMenuActions().run('copyDetail', {
   list: 'monsters', number, lines: pane.lines.map((l) => ({ text: l.label, subs:
   l.cells.map((c) => c.text) })) })`.
   The monster's own actions, `Button variant="outline" size="sm"`, in this order:
   - "Hit calculator", `data-testid="monster-hit-calc"`: `run('hitCalc', { list: 'monsters',
     number })`.
   - "Weapons against it", `data-testid="monster-vs-weapons"`: `vsMob.setWeapons(vsMobOf(
     pane.header.name, m))` then `goto('/weapons')`.
   - "Spells against it", `data-testid="monster-vs-spells"`: `vsMob.setSpells(...)` then
     `goto('/spells')`.
   If `vsMob` is no longer in `handoff.svelte.ts`, do what the cases `setWeaponCalc` and
   `setSpellCalc` of `menuactions.svelte.ts` do at that time, with the numbers of `vsMobOf`.
   `oncounters` runs `run('findCounters', { list: 'monsterDetail', number, line: { kind:
   'spell', number: spell, tag } })`. A string that `run` resolves to ("Nothing.", a copy
   message) is shown in `<p role="status" data-testid="monster-note">` under the actions and
   cleared when the record changes. `onroute` and `onreachcompute` call what the old block
   called (`openRoute({ monster: number, alt })` and `getOptionsStore().reachRow()` when this
   card was written).
5. **Links.** Every record link uses the framework's link for a `RefTarget` (the one its sources
   list uses). A spell is `{ table: 'spells', number, section: 'spells' }`, a guard `{ table:
   'monsters', number, section: 'monsters' }`. An item fact has no section: resolve it with
   `itemSlug` over `api.table('items')` (the client caches the table), as `linkFor` does, and
   render the plain name until the table has loaded.
6. **Mount and remove.** Kind `monsters` renders `MonsterDetail` where the framework picks a
   kind's body. Delete the generic line-by-line rendering of `pane.lines` (the `pane-lines`
   block), the `onRoute` and `onReachCompute` props that fed it, and the `part: 'line'` branch of
   the pane context menu with its `'line'` member of the `onMenu` type. In `monsters.ts` delete
   `COLOR_CLASS`, `lineColorClass` and the words "and the pane's line colours" of the header
   comment. `contextmenu.ts` and `menuactions.svelte.ts` are not edited (U-034 edits them in the
   same wave).
7. **Tests.**
   - New `web/src/lib/monsterdetail.test.ts`, on `SAMPLE_MONSTER_PANE` and on copies of its
     `monster` with fields changed (invented data only):
     `maps each tone to its token class`; `builds at most six tiles in order` (ids);
     `the damage tile prefers the figure against the character` (three `damage` entries give
     "against you" and tone `violet`; only `none` gives "before defences"; an empty list gives
     no `damage` tile); `leaves the regen tile out for a lair monster` (`regen_hours: 0`);
     `words a physical and a spell attack` (damage, accuracy, energy with and without
     `max_per_round`, `spell`, `hitSpell`); `lists the facts that apply` (ids for a monster with
     and without cash, weapon and spells); `reads dodge from ability 34` and `vsMobOf` gives
     strings; `groups the calculated lines by section` (the sample's `attributes`, `attacks` and
     `spawns` lines are in no block; blocks follow first appearance; a blank line becomes
     `gapBefore`, never a row); `keeps the route actions` (lines of kind `reach_route`,
     `reach_route_alt`, `reach_compute` give `route`, `route_alt`, `reach_compute`).
   - `web/src/lib/monsters.test.ts`: remove the `lineColorClass` import and `describe('pane
     colours')`.
   - `web/src/lib/detail.test.ts` is unchanged (`route lines of the monster pane` still holds).
8. **Test ids.** Removed: `pane-lines`, `pane-link`, `pane-route`, `pane-reach-compute` (no file
   under `web/scripts/` or `web/src/**/*.test.ts` names them). Kept: everything the framework
   owns (`detail` and its own ids). New: `monster-detail`, `monster-attacks`,
   `monster-between-rounds`, `monster-damage-in`, `monster-facts`, `monster-abilities`,
   `monster-guards`, `monster-drops`, `monster-block-{damage|scripting|lair|reach}`,
   `monster-route`, `monster-route-alt`, `monster-reach-compute`, `monster-counters`,
   `monster-hit-calc`, `monster-vs-weapons`, `monster-vs-spells`, `monster-note`, and
   `detail-pin` if step 4 added it. `web/scripts/detail-shots.cjs` already waits for a text that
   left the page in an earlier card; U-053 owns the scripts, do not edit it.

Decisions
- The calculated sections stay rows (label, cells, tone) grouped under four headings, because
  U-004b keeps them as lines; the typed tables are attacks, damage per round, drops and facts.
- The per-round damage the monster deals is a tile and a small table from `monster.damage`; the
  `attacks` lines that say the same are not shown.
- The server's `tone` is the only colour source; the VB colour table leaves the web.
- "Weapons against it" and "Spells against it" use the monster's own AC, DR, dodge and MR. The
  lair-average variant stays on the list's right-click menu, which still has the row.
- The old pane's right-click on a line (copy the line, add its record to a saved list) is not
  carried over: a line's record is a link now and is pinned from its own page. "Find counters"
  stays, as a button beside each spell.
- The greeting textblock number (`greet_textblock`) is not shown; it is in Copy details.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/monsterdetail.test.ts src/lib/monsters.test.ts src/lib/detail.test.ts src/lib/controls.test.ts)` passes.
- `grep -rn "lineColorClass\|COLOR_CLASS\|pane-lines\|pane-reach-compute\|pane-route" web/src` prints nothing.
- `grep -rnE "\.color\b" web/src/lib/components/detail/monster web/src/lib/monsterdetail.ts` prints nothing.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/detail/monster` prints nothing.
- `grep -rnE "(text|bg|border)-(red|green|blue|purple|orange|pink)-|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/detail/monster web/src/lib/monsterdetail.ts` prints nothing.
- `grep -c "MonsterDetail" web/src/lib/components/detail/monster/index.ts` prints at least `1`, and `grep -rln "MonsterDetail" web/src/lib/components/detail --include=*.svelte | grep -v "/monster/"` prints the framework file that mounts it.
- `git diff --stat main -- crates bin fixtures` is empty.
- `tools/guard.sh` passes.

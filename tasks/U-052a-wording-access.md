---
id: U-052a
title: Words for columns and labels
model: sonnet
phase: 7
depends: [U-051, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044]
touches:
  - web/src/lib/wording.ts
  - web/src/lib/wording.test.ts
  - web/src/lib/evaluate.ts
  - web/src/lib/evaluate.test.ts
  - web/src/lib/grid/
  - web/src/lib/
  - web/src/lib/components/
  - web/src/routes/
  - web/scripts/
  - web/vite.config.ts      # only if the fs.allow fallback of step 5 is needed
---

## Goal
Nobody needs to know MME to read the app: list headers are words (an abbreviation that stays has
a tooltip), labels drop MME's shorthand ("Rgn", "Armr Type", "BSAccu", "Calc.", "LVL", "Dmg"),
help says what a control does instead of "works as in MME", and a source lint keeps the
shorthand out. The server's column headers and every line of MME text stay exactly as they are;
the words live in the web. Closes F12. (Accessibility is U-052b.)

## Read
- `docs/ui-overhaul.md`: "What does not change", F12, "Lists and filters" (headers are words;
  blank means no limit; abilities by name).
- `bin/touchstone/src/evaluate.rs`: `fn columns`, `fn monster_columns`, `fn to_table` (the
  `{id, header, numeric}` each list sends; `header` is MME's `ColumnHeaders.Add` text), and the
  two places a header is swapped (`cast_header` gives "Cast" for spell column 6; the Monsters
  list renames columns 11 and 12). Read only; this card changes no Rust.
- `crates/touchstone-rules/src/filters/monsters.rs` lines 452-475 (the header pairs
  "Exp/Hour" + "Lair Exp" or "Resting %", and "Exp/(Dmg+HP)" + "Lair Exp").
- `web/src/lib/evaluate.ts`: `EvalColumn`, `EvalTab`, `toColDefs`; `web/src/lib/evaluate.test.ts`.
- The grid wrapper `web/src/lib/grid/DataGrid.svelte`: where the copied text's header line is
  built (today `copySelected`, which reads `headerName`) and where widths are measured
  (`sizeColumns`).
- `web/src/lib/controls.test.ts` (U-001b) as the model for a source lint with
  `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`.
- The label sites, found by step 4's lint. When this card was written they included
  `web/src/lib/character.ts` (`DERIVED_STAT_NAMES`; U-040c removed the find-best groups),
  `paste.ts`,
  `weaponsim.ts` (`headerName` values), `monsters.ts`, `contextmenu.ts`, `realm.ts` (the cause
  texts), `options.svelte.ts`, and the calculator, filter, settings and character components.

## Do
1. `web/src/lib/wording.ts` (pure):
   - `export interface Wording { label: string; hint?: string }`
   - `export const COLUMN_WORDS: Record<EvalTab, Record<string, Wording>>`, by column `id`:

     | Tab | id (MME header) → label; hint |
     |---|---|
     | every tab | `num` (`#`, `Number`) → `No.`; "Record number". `name` → `Name`. |
     | weapons | `type` → `Type`. `min` → `Min`; "Lowest damage of one swing". `max` → `Max`; "Highest damage of one swing". `speed` → `Speed`; "Weapon speed; lower swings more often". `lvl` (`LVL`) → `Level`; "Level needed to use it". `str` (`Str`) → `Strength`; "Strength needed to use it". `enc` (`Enc`) → `Weight`; "Encumbrance". `ac` → `AC`; "Armour class it adds". `acc` (`Acc`) → `Accuracy`. `bs` (`BS`) → `Backstab`; "Backstab accuracy". `crits` → `Crits`; "Critical hit bonus". `limit` → `Limit`; "How many can exist in the realm; 0 is no limit". `dmg_spd` (`Dmg/Spd`) → `Damage per speed`; "Damage of one swing for each point of weapon speed, times 1,000". `swings` (`#Swings`) → `Swings`; "Swings a round". `xswings` (`xSwings`) → `Swing damage`; "Damage a round from the swings themselves (the average hit for a backstab)". `extra` → `Extra damage`; "Damage a round that the weapon adds on a hit". `dmg_rnd` (`Dmg/Rnd`) → `Damage per round`. `dmg_1st` (`Dmg/1st`) → `First round`; "Damage in the first round". `ability` → `Ability`. |
     | armour | `worn` → `Slot`; "Where it is worn". `type` (`Armr Type`) → `Armour type`. `level` → `Level`; "Level needed to wear it". `enc` → `Weight`; "Encumbrance". `ac_dr` (`AC/DR`) → `AC / DR`; "Armour class and damage resistance". `acc` → `Accuracy`. `crits` → `Crits`; "Critical hit bonus". `limit` → `Limit`; as weapons. `ac_enc` (`AC/Enc`) → `AC per weight`; "Armour class for each point of encumbrance". `ability` → `Ability`. |
     | spells | `short` → `Command`; "What you type to cast it". `magery` → `Magery`; "The kind and level of magic it needs". `lvl` → `Level`; "Level needed to learn it". `mana` → `Mana`. `diff` (`Diff`) → `Difficulty`. `dmg` (`Dmg`) → `Damage`. `dmg_m` (`Dmg/M`) → `Damage per mana`. `heal` → `Heal`. `heal_m` (`Heal/M`) → `Heal per mana`. `detail` → `Detail`. |
     | monsters | `rgn` (`Rgn`) → `Regen`; "Regeneration time". `exp` → `Exp`; "Experience for a kill". `hp` → `HP`; "Hit points". `ac_dr` → `AC / DR`; "Armour class and damage resistance". `dodge` → `Dodge`. `mr` → `MR`; "Magic resistance". `acc` (`Acc (Maj/Mx)`) → `Accuracy`; "Accuracy of its attacks: the most common value, then the highest when they differ". `damage` → `Damage`; "Damage it deals a round". `exp_dmg_hp` → `Exp value`; "Exp divided by its damage plus hit points". `lair_exp` → `Lair exp`; "Exp of its average lair". `lairs` → `Lairs`; "Lairs it spawns in". `mobs` → `Mobs`; "Monsters in its average lair, with the spawn chance where the data has it". `magic` (`Mag.`) → `Magic level`; "Magic level a weapon needs to hit it". `bs_def` (`BS Defense`) → `Backstab defence`. `undead` → `Undead`. `spell_atk` (`Spell Atk.`) → `Spell attacks`. |
     | items | `type` → `Type`. `enc` → `Weight`; "Encumbrance". `limit` → `Limit`; as weapons. |
     | races | `exp` → `Exp`; "Experience adjustment". `hp` → `HP`; "Hit point bonus". `str`, `int`, `wis`, `agi`, `hea`, `cha` → `Str`, `Int`, `Wil`, `Agi`, `Hea`, `Cha`; hints "Strength range", "Intellect range", "Willpower range", "Agility range", "Health range", "Charm range". `abilities` → `Abilities`. |
     | classes | `exp` → `Exp`; "Experience adjustment". `weapon` → `Weapons`; "Weapons the class can use". `armour` → `Armour`; "Armour the class can wear". `magic` → `Magic`. `cmbt` (`Cmbt`) → `Combat`; "Combat level". `hp` → `HP`; "Hit points gained a level". `abilities` → `Abilities`. |
     | shops | `type` → `Type`. |

   - `export const HEADER_WORDS: Record<string, Wording>` for the headers the server swaps in,
     keyed `"<tab>:<header>"`: `spells:Cast` → `Cast %`; "Your chance to cast it".
     `monsters:Exp/Hour` → `Exp per hour`. `monsters:Resting %` → `Resting %`; "Share of the
     time spent resting". `monsters:Script Value` → `Script value`. `monsters:#Mobs` → `Mobs`;
     "Monsters in its average lair".
   - `export function columnWording(tab: EvalTab, col: { id: string; header: string }):
     Wording`: `HEADER_WORDS["<tab>:<header>"]`, else `COLUMN_WORDS[tab][col.id]`, else `{
     label: col.header }`.
   - `export function copyHeader(def: { headerName?: string; colId?: string; context?: unknown
     }): string`: `context.mmeHeader` when `context` is an object whose `mmeHeader` is a string,
     else `headerName`, else `colId`, else `''`.
   - `export const BANNED_TERMS: { pattern: RegExp; use: string }[]` (step 4).
2. `web/src/lib/evaluate.ts` `toColDefs`: take the tab as a new leading parameter, `tab:
   EvalTab` (its other parameters, `sort` and the `opts` of U-012 and U-020b, keep their order
   after it), and pass it from every caller (`grep -rn "toColDefs(" web/src`; the function of
   the same name in `grid/columns.ts` is a different one and does not change). For each server
   column set `headerName` to the wording's label, `headerTooltip` to its hint when there is
   one, and `context: { mmeHeader: c.header }`. Columns that earlier cards add in the web
   ("Unlocks at", the "vs worn" group) keep their definitions, except that a vs-worn child whose
   id is a key of `COLUMN_WORDS` for the tab takes that label, so one column has one name.
   `EvalColumn` and the request are unchanged. Every other place that shows an
   `EvalColumn.header` as a label (`grep -rnE "\.header\b" web/src --include=*.svelte
   --include=*.ts`; the Compare table's row labels from U-034b are one) shows
   `columnWording(tab, col).label` instead.
3. The grid wrapper's copy function builds its header line with `copyHeader(c.getColDef()) ||
   c.getColId()` in place of `c.getColDef().headerName ?? c.getColId()`, so text copied from a
   list still starts with MME's own header line. Column width measuring keeps using
   `headerName` (the label is what is drawn).
4. **The lint and the sweep.** `BANNED_TERMS`, each with the words to use instead:
   `\bRgn\b` (Regen), `\bArmr\b` (Armour), `\bBSAccu\b` and `\bBS\b` (Backstab), `\bAccy\b`
   (Accuracy), `\bCalc\.` (Calculate), `\bDmg\b` and `\bDMG\b` (Damage), `\bLVL\b` and `\bLvl\b`
   (Level), `\bEnc\b` (Weight, or Encumbrance in a sentence), `\bCmbt\b` (Combat), `\bMag\.`
   (Magic), `\bQTY\b` (Quantity), `\bChar\.` (Character), `\bMME\b` (say what the thing does;
   "MMUD Explorer" in full is allowed where the app credits it), `works as in`, `ability number`
   (case-insensitive; abilities are named), `\*[A-Z][a-z]+\*` (a starred title for a filtered
   list). In `wording.test.ts` the case `no MME shorthand in visible text` loads every source
   with `import.meta.glob('/src/**/*.{svelte,ts}', { query: '?raw', import: 'default', eager:
   true })`, skips `*.test.ts`, `*.fixture.ts`, `/src/lib/map-fixtures/`, `/src/lib/wording.ts`
   and `/src/lib/components/ui/`, and checks:
   - in a `.svelte` file: the markup, that is the file with `<script>` and `<style>` blocks and
     `<!-- -->` comments removed and with every `{...}` expression (matched by brace depth,
     outside quotes) cut out, against every pattern, plus `/\b9{4,}\b/` (no "9999 is no limit"
     in text, placeholders or tooltips). What is left is text nodes and quoted attribute values;
     `data-testid="..."` attributes are removed before matching;
   - in a `.ts` file, in a `.svelte` file's `<script>` and in the `{...}` expressions cut out of
     the markup: the contents of string literals (single, double and backtick quoted) on lines
     that are not comments, against every pattern. Code is not text: a number such as `9999` or
     an identifier such as `form.bsMin` in an expression is not checked.
   The failure message lists file, term and the words to use. Then fix every hit:
   - a label or header: use the words (`'Punch Accy'` becomes `'Punch accuracy'`, `'BS Min
     Damage'` becomes `'Backstab min damage'`, a `headerName` of `'Dmg/Rnd'` becomes `'Damage
     per round'`, `'Lvl'` becomes `'Level'`); where the full words would not fit a narrow
     numeric column keep a short label that is not banned and add the full words as the
     tooltip (`headerTooltip`, or the `hint`/`tip`/`help` field the table already has);
   - a sentence that explains a control by pointing at MME ("works as in MME", "as MME does",
     "MME keeps 100", "MME limits each box to 0..1000"): rewrite it to say what the control
     does, from the code beside it; if the code does not make that clear, delete the sentence;
   - a comparison with the game's stored values (the cause texts in `realm.ts`): "MME" becomes
     "touchstone" or "the calculation" ("the game stores 0; touchstone works a figure out for
     every class");
   - a column that shows the averaged formula beside a simulation (the Weapon Simulator's
     `MME` column): label `Formula`, tooltip "The averaged damage formula for the same attack".
   Identifiers, property names, test ids, wire field names and comments are not text: do not
   rename them (`weaponAccy`, `bs_def`, `data-testid="mf-x-bs_def"` stay), and comments keep
   naming MME procedures (CLAUDE.md rule 3). A string literal that is compared with or sent as
   server text (not shown) keeps its value and gets the trailing comment `// wire text` on its
   line; the lint skips lines that end with that comment.
5. **Tests.**
   - `web/src/lib/wording.test.ts` (new):
     - `every server column has words`: the test reads `bin/touchstone/src/evaluate.rs` as text
       (`import rs from '../../../bin/touchstone/src/evaluate.rs?raw'`), collects every id
       matching `/(?:col|tagged)\(\s*"([a-z0-9_]+)"/g`, and expects each to be a key of
       `COLUMN_WORDS` for at least one tab; no label or hint in `COLUMN_WORDS` or `HEADER_WORDS`
       matches a banned pattern. The `?raw` import of a file outside `web/` works under
       Vitest: its module runner loads through Vite's server-side environment, which skips the
       dev server's `server.fs.allow` check. Should the import be refused all the same ("Denied
       ID"), add `server: { fs: { allow: ['../bin/touchstone/src'] } }` beside the proxy in
       `web/vite.config.ts`; do not add `@types/node` or read with `node:fs` (the web's type
       check has no Node types).
     - `words for MME headers` (the line above each expectation names `fn columns` or `fn
       monster_columns` of `bin/touchstone/src/evaluate.rs` as the source of the header):
       armour `{id: 'type', header: 'Armr Type'}` gives `Armour type`; monsters `{id: 'rgn',
       header: 'Rgn'}` gives `Regen`; weapons `{id: 'lvl', header: 'LVL'}` gives `Level`;
       spells `{id: 'diff', header: 'Cast'}` gives `Cast %` and `{id: 'diff', header: 'Diff'}`
       gives `Difficulty`; monsters `{id: 'exp_dmg_hp', header: 'Exp/Hour'}` gives `Exp per
       hour`; an unknown `{id: 'zz', header: 'Zed'}` gives `Zed`.
     - `copyHeader keeps MME's header`: with `context.mmeHeader` it wins over `headerName`;
       without it `headerName`, then `colId`.
     - `no MME shorthand in visible text` (step 4).
   - `web/src/lib/evaluate.test.ts`: the `toColDefs` cases pass the tab (`'weapons'`). The
     file's sample column `{ id: 'dmg', header: 'Dmg/1st', numeric: true }` becomes the real
     `{ id: 'dmg_1st', header: 'Dmg/1st', numeric: true }`, and one new case expects for it
     `headerName` `First round`, `headerTooltip` `Damage in the first round` and
     `context.mmeHeader` `Dmg/1st`.
   - Any other test that pins a reworded label (`chests.test.ts`, `weaponsim.test.ts` and the
     like) is updated to the new words; no test is deleted.

Constraints that bite here:
- No Rust changes. `Column.header`, every cell text and every MME line in a detail response stay
  byte for byte; "Copy details" and the list copy keep MME's text.
- data-testid attributes are unchanged (they are not visible text). Some `web/scripts/*.cjs`
  wait on visible text (`grep -nE "getByText|hasText|name: '|label: '" web/scripts/*.cjs`; when
  this card was written: `calc-shots.cjs`, `computed-shots.cjs`, `detail-shots.cjs`,
  `settings-shots.cjs`, `spell-tools-shots.cjs`); if a string they match is reworded here,
  update the script's string in the same commit (the scripts run only in the manual tools
  workflow).
- Text the server sends is not reworded here. If a server-sent string shown in the UI contains a
  banned term, list it under `## Follow-ups` in the PR body with the Rust file that produces it.
- U-050 and U-051 ran before this card and U-052b runs after it (the four sweeps of this wave
  are chained through `depends`); change only strings. The texts U-050 wrote in
  `web/src/lib/states.ts` and `components/state/` fall under the lint like any other.
- The lint is absolute, so this card runs after every card that writes labels (hence the long
  `depends`, which adds U-021, U-022, U-032, U-034b, U-044 and, for the order of the sweeps,
  U-051 to the brief's list). A card of phase 8 that merges later (A-003b, A-003c) is checked
  by it like any other.

Decisions
- The words live in the web, keyed by tab and column id, instead of a new server field: the
  server's `header` is MME text that fixtures pin, and nothing but this UI needs the words.
- Game vocabulary stays abbreviated with a tooltip (AC, DR, HP, MR, Exp, the six stat names);
  MME's own shorthand is spelled out. "Wis" becomes "Wil": the stat is Willpower.
- The copied header line stays MME's, carried on the column as `context.mmeHeader`, so pasted
  lists still line up with MME's.
- `\b9{4,}\b` is checked in markup only: stores still send MME's "no limit" numbers on the wire.
- Hints describe what a column holds in plain words; where the rules code leaves the meaning
  open the hint stays general rather than guess.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/wording.test.ts src/lib/evaluate.test.ts` passes.
- `grep -rnE "Armr|BSAccu|Calc\. |works as in MME" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts" | grep -vE "^\S+:[0-9]+:\s*(//|\*|/\*|<!--)" | grep -v "lib/wording.ts" | grep -v "// wire text"` prints nothing.
- `grep -c "mmeHeader" web/src/lib/evaluate.ts` and `grep -c "copyHeader" web/src/lib/grid/DataGrid.svelte` are each at least `1`.
- `git diff --name-only "$BASE" -- crates bin fixtures` prints nothing.
- `cargo test -p touchstone --test all evaluate::columns_follow_the_list_views` still passes (the
  server's headers are untouched).
- `tools/guard.sh` passes.

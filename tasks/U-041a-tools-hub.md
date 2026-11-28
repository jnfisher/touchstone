---
id: U-041a
title: Tools hub, /tools routes and one tool frame
model: sonnet
phase: 7
depends: [U-010]
touches:
  - web/src/lib/tools.ts
  - web/src/lib/tools.test.ts
  - web/src/lib/calc.ts
  - web/src/lib/calc.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/params/tool.ts
  - web/src/params/calc.ts
  - web/src/routes/tools/
  - web/src/routes/calc/
  - web/src/routes/+layout.svelte      # only the links to the tools
  - web/src/lib/components/            # only U-010's rail and bottom bar files that link to /calc/
  - web/src/lib/components/calc/ToolFrame.svelte
  - web/src/lib/components/calc/ToolCharacter.svelte
  - web/src/lib/components/calc/CalcFrame.svelte
  - web/src/lib/components/calc/UseCharacter.svelte
  - web/src/lib/components/calc/PlanHeader.svelte
  - web/src/lib/components/calc/ExpCalc.svelte
  - web/src/lib/components/calc/HitCalc.svelte
  - web/src/lib/components/calc/MonsterSimCalc.svelte
  - web/src/lib/components/calc/WeaponSimCalc.svelte
  - web/src/lib/components/calc/GearPlanCalc.svelte
  - web/scripts/calc-shots.cjs
  - docs/design.md
---

## Goal
The five tools (Weapon Simulator, Gear Planner, Hit Calculator, Exp Calculator, Monster Attack
Simulator) live at `/tools/<slug>`, are listed with a sentence each on a hub at `/tools`, and all
sit in one frame: the same header, the same line saying which character the tool is using, the same
inputs-beside-results body. `/calc` and `/calc/<name>` redirect. Closes the Tools part of F7 (tools
get stable addresses) and F10 (no Calculators dropdown); U-041b then restyles the controls inside.

## Read
- `docs/ui-overhaul.md`: "Navigation" (the Tools row) and "Cut list".
- `web/src/lib/calc.ts`: `CALCULATORS`, `CalcSlug`, `isCalc`, `createCalcClient` (after U-003a the
  list is `exp`, `hit`, `monster-sim`, `weapon-sim`, `gear-plan`).
- `web/src/routes/calc/+page.ts`, `web/src/routes/calc/[name=calc]/+page.svelte`, `web/src/params/calc.ts`.
- `web/src/lib/components/ui/switch/index.ts` and `ui/button/index.ts` (U-001b), and the lint
  `web/src/lib/controls.test.ts` with its list `web/src/lib/controls-legacy.ts`.
- `web/src/lib/components/calc/`: `CalcFrame.svelte`, `UseCharacter.svelte`, `PlanHeader.svelte`,
  `CharacterDropdown.svelte`, `styles.ts`, `current.svelte.ts` (`CurrentCharacter`: `use`,
  `active`, `character`, `source`, `override`, `overrideError`, `realmAvailable`, `choices`,
  `attackName`, `useAnother`, `clearOverride`, `openSheet`), and the first lines of the markup of
  `ExpCalc`, `HitCalc`, `MonsterSimCalc` (`<CalcFrame ...>`, where `<UseCharacter>` sits) and of
  `WeaponSimCalc`, `GearPlanCalc` (the root `<div>` and `<PlanHeader ...>`).
- The shell U-010 built: run `grep -rnE "/calc/|CALCULATORS|isCalc|calc-menu|calc-link" web/src`
  and read each file it names.

## Do
Constraints: web only. No request a tool sends and no number it shows changes. Svelte 5 runes,
TypeScript strict, colours from theme tokens only. The component directory stays
`web/src/lib/components/calc/` and the five tool components keep their file names (other cards
import them).

1. **Registry: `web/src/lib/tools.ts`.**
   ```ts
   export const TOOLS = [
     { slug: 'weapon-sim', label: 'Weapon Simulator', group: 'plan',
       blurb: 'Ranks the weapons a character could wield by simulated damage a round against a target.' },
     { slug: 'gear-plan', label: 'Gear Planner', group: 'plan',
       blurb: 'Fills each worn slot with the gear that does most for a goal, and says where to get it.' },
     { slug: 'hit', label: 'Hit Calculator', group: 'calculate',
       blurb: 'The chance one side hits the other: a character, a monster, or numbers you type.' },
     { slug: 'exp', label: 'Exp Calculator', group: 'calculate',
       blurb: 'The experience each level needs for a class and race.' },
     { slug: 'monster-sim', label: 'Monster Attack Simulator', group: 'calculate',
       blurb: "Runs a monster's attacks against a defender for many rounds and totals the damage." }
   ] as const;
   export const TOOL_GROUPS = [{ id: 'plan', label: 'Plan' }, { id: 'calculate', label: 'Calculate' }] as const;
   export type ToolSlug = (typeof TOOLS)[number]['slug'];
   export function isTool(s: string): s is ToolSlug
   export function toolFor(slug: ToolSlug)            // the TOOLS entry
   export function toolHref(slug: ToolSlug): string   // `/tools/${slug}`
   /** Where an old `/calc/<name>` address goes: the tool, or the hub for a name that is no tool (coin, swing, backstab). */
   export function legacyCalcPath(name: string | undefined): string
   ```
   Delete `CALCULATORS`, `CalcSlug` and `isCalc` from `calc.ts`; the client's `post` name type
   becomes `'exp' | 'hit' | 'monster-sim' | 'monster-sim/defender'`. Replace every other use of the
   three (the grep in Read) with `TOOLS`, `ToolSlug`, `isTool`.
2. **Routes.**
   - `web/src/params/tool.ts`: `match = (p) => isTool(p)`. Delete `web/src/params/calc.ts`.
   - `web/src/routes/tools/+page.svelte`: the hub. Root `data-testid="tools-hub"`, an `<h1>` "Tools",
     then per `TOOL_GROUPS` entry a heading and a grid (one column, two from `sm`, three from `xl`)
     of links: each an `<a href={toolHref(t.slug)} data-testid="tool-card-{t.slug}">` styled as a
     panel (`cardCls` from `styles.ts` plus `hover:bg-accent`), holding the label and the blurb in
     `text-muted-foreground`.
   - `web/src/routes/tools/[slug=tool]/+page.svelte`: today's `[name=calc]/+page.svelte` with
     `page.params.slug`, keyed by slug, one branch per tool.
   - `web/src/routes/calc/+page.ts`: `redirect(307, '/tools')`.
   - `web/src/routes/calc/[name]/+page.ts` (new, no matcher):
     `export const load = ({ params, url }) => { redirect(307, legacyCalcPath(params.name) + url.search); };`
     Delete `web/src/routes/calc/[name=calc]/`.
3. **`ToolCharacter.svelte`** replaces `UseCharacter.svelte` and the character half of
   `PlanHeader.svelte`. Props `{ current: CurrentCharacter; toggle?: boolean; ready?: boolean; prefix?: string }`
   (`toggle` false and `ready` true by default). One row, `data-testid="use-character"`:
   - with `toggle`: "Use current character" as a `Switch` (`$lib/components/ui/switch`) inside
     its `<label>`, `data-testid="use-character-toggle"`, `checked={current.use}`,
     `onCheckedChange={(v) => (current.use = v)}`, disabled while `current.character === undefined`;
   - the note, `data-testid="use-character-note"`, in this order of cases: no character and an
     override pending: "Loading {name}..."; no character: "No character is loaded. Pick one in the
     top bar, or give the Sandbox a class and race."; with `toggle` and not `current.active`: "Off:
     type the numbers in yourself."; otherwise (and, without `toggle`, only when `ready`) the who
     text "{name}, {kind}, level {level}" in a span with
     `data-testid={prefix ? `${prefix}-who` : 'use-character-who'}`, " (chosen for this tool)" for an
     override, and for a realm character with `current.attackName` the sentence "Attack assumed:
     {attackName} (a realm character has no saved attack)." exactly as `UseCharacter` words it;
   - "Open sheet" (`Button variant="link" class="h-auto p-0"`, `data-testid="use-character-sheet"`,
     `current.openSheet((p) => void goto(p))`) whenever the who text shows;
   - when `current.realmAvailable`: `<CharacterDropdown characters={current.choices} selected=...
     label="Use another character" testid={prefix ? `${prefix}-use-another` : 'use-another'}
     onpick={([id]) => void current.useAnother(id)} />`, "Back to the active character"
     (`Button variant="outline" size="sm"`, `data-testid="use-another-reset"`) while an override is
     set, and `current.overrideError` as a `role="alert"` span.
   The files this card creates are not in `LEGACY_CONTROL_FILES` (`web/src/lib/controls-legacy.ts`),
   so `controls.test.ts` checks them: no raw `<input>`, `<select>`, `<textarea>` or `<button>` and
   no `border-input` in `ToolCharacter.svelte`, `ToolFrame.svelte` or the two route pages.
4. **`ToolFrame.svelte`** replaces `CalcFrame.svelte` and the title half of `PlanHeader.svelte`.
   Props:
   `{ slug: ToolSlug; testid: string; current?: CurrentCharacter; toggle?: boolean; ready?: boolean; prefix?: string; layout?: 'split' | 'stack'; class?: string; inputs?: Snippet; results?: Snippet; children?: Snippet }`
   (`layout` is `'split'` by default). Markup:
   - root `<div data-testid={testid}>` with `flex h-full min-h-0 flex-col gap-2`, plus
     `overflow-auto` for `split`, or the `class` prop for `stack`;
   - header (`data-testid="tool-header"`): a link "Tools" to `/tools` (`data-testid="tool-back"`),
     the tool's label as `<h1 data-testid="tool-title">` (`text-base font-semibold`), its blurb in
     `text-muted-foreground text-sm`, and, when `current` is given, `<ToolCharacter>` with
     `toggle`, `ready`, `prefix` passed on;
   - `split`: the grid `CalcFrame` has today (`lg:grid-cols-[23rem_minmax(0,1fr)]`), the two
     sections keeping `aria-label="Inputs"` and `aria-label="Results"` and gaining
     `data-testid="tool-inputs"` and `data-testid="tool-results"`;
   - `stack`: `{@render children?.()}` directly inside the root, after the header.
5. **Move the five tools onto the frame.**
   - `ExpCalc`: `<ToolFrame slug="exp" testid="calc-exp">`, snippets unchanged.
   - `HitCalc`: `<ToolFrame slug="hit" testid="calc-hit" {current} toggle>`; delete the
     `<UseCharacter {current} />` line inside `inputs`.
   - `MonsterSimCalc`: `<ToolFrame slug="monster-sim" testid="calc-monster-sim" {current} toggle>`;
     delete the `<UseCharacter {current} />` line inside the Defender block.
   - `WeaponSimCalc`: the root `<div ... data-testid="calc-weapon-sim">` and its `<PlanHeader>`
     become `<ToolFrame slug="weapon-sim" testid="calc-weapon-sim" layout="stack" {current}
     ready={charBody !== undefined} prefix="wsim">`; the rest of the markup is the frame's children.
   - `GearPlanCalc`: the same with `slug="gear-plan"`, `testid="calc-gear-plan"`, `prefix="gear"`
     and `class="overflow-auto lg:overflow-hidden"`. It also gains the prop
     `let { embedded = false }: { embedded?: boolean } = $props();`: when true it renders its
     children in a plain `<div data-testid="calc-gear-plan" class="flex min-h-0 flex-col gap-2">`
     with `<ToolCharacter {current} ready={charBody !== undefined} prefix="gear" />` on top and no
     frame header (U-040 embeds it in the character sheet). Write the body once as a snippet and
     render it in either wrapper.
   - Delete `CalcFrame.svelte`, `UseCharacter.svelte`, `PlanHeader.svelte`.
   - The two "No character is loaded" cards (`wsim-no-character`, `gear-no-character`) say "Pick one
     in the top bar, or give the Sandbox a class and race, and ..." (no "header", no "Character tab").
6. **Links.** `menuactions.svelte.ts`, case `hitCalc`: `await go(toolHref('hit'))`. In the shell
   files the Read grep named: the Tools group links to `/tools`, and its tool links are
   `TOOLS.map` with `toolHref`; remove any Calculators dropdown that is left (`calc-menu`,
   `calc-link-*`). A tools link is marked active when `page.url.pathname` starts with `/tools`.
7. **Tests.** New `web/src/lib/tools.test.ts`:
   - 'lists the five tools, planners first': the slugs are
     `['weapon-sim', 'gear-plan', 'hit', 'exp', 'monster-sim']` and every tool's group is in `TOOL_GROUPS`;
   - 'recognises tool slugs': `isTool('hit')` true; `isTool('coin')`, `isTool('weapons')` false;
   - 'builds tool addresses': `toolHref('gear-plan')` is `/tools/gear-plan`;
   - 'sends old calculator addresses to the tool or the hub': `legacyCalcPath('hit')` is
     `/tools/hit`; `'swing'`, `'coin'`, `'backstab'`, `''` and `undefined` give `/tools`.
   In `calc.test.ts` delete 'knows the calculator slugs' and 'is in the calculators menu' (their
   subject moved) and the `CALCULATORS`/`isCalc` imports.
8. **Script.** `web/scripts/calc-shots.cjs`: every `calc-menu` click followed by a `calc-link-<x>`
   click becomes `await page.goto(`${base}/tools/<x>`)`. `use-character-toggle` is now a switch:
   read it with `getAttribute('aria-checked')` and change it with `.click()` wherever the script
   used `.isChecked()`, `.uncheck()` or the element's `checked` property.
9. **Docs.** `docs/design.md`, "Web UI": add that the tools are `/tools` (hub) and `/tools/<slug>`,
   listed in `web/src/lib/tools.ts`, all in `ToolFrame`, and that `/calc/*` redirects.

Test ids. New: `tools-hub`, `tool-card-<slug>`, `tool-header`, `tool-back`, `tool-title`,
`tool-inputs`, `tool-results`. Kept: `calc-exp`, `calc-hit`, `calc-monster-sim`, `calc-weapon-sim`,
`calc-gear-plan`, `use-character`, `use-character-toggle`, `use-character-note`,
`use-character-who`, `use-character-sheet`, `use-another`, `use-another-reset`, `wsim-who`,
`gear-who`, `wsim-use-another`, `gear-use-another`, and every id inside the five tools. Removed:
`calc-menu`, `calc-link-*`.

Decisions
- Planners come first on the hub and in the rail: the brief calls them the front of the app.
- The character line moves into the frame header for every tool; in the Monster Attack Simulator
  it used to sit inside the Defender block.
- `cardCls` and `headingCls` from `styles.ts` are still used here; U-041b removes the control
  classes, and `styles.ts` itself stays while files outside `components/calc/` import it.
- No per-tool page titles: the layout owns `<title>`.
- `/calc/<name>` keeps the query string when it redirects, so a link shared before U-011 put state
  in the query still lands with it.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/tools.test.ts src/lib/calc.test.ts src/lib/controls.test.ts)` passes.
  `tools/guard.sh` passes.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/calc/ToolFrame.svelte web/src/lib/components/calc/ToolCharacter.svelte web/src/routes/tools/+page.svelte "web/src/routes/tools/[slug=tool]/+page.svelte"` prints nothing.
- `grep -rnE "CalcFrame|UseCharacter\b|PlanHeader|CALCULATORS|isCalc|calc-menu|calc-link" web/src web/scripts` prints nothing.
- `grep -rnE "['\"\`]/calc/" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts"` prints nothing.
- `test -f web/src/routes/tools/+page.svelte && test -f "web/src/routes/tools/[slug=tool]/+page.svelte" && test -f "web/src/routes/calc/[name]/+page.ts" && ! test -e "web/src/routes/calc/[name=calc]"` succeeds.
- `grep -c "<ToolFrame" web/src/lib/components/calc/{ExpCalc,HitCalc,MonsterSimCalc,WeaponSimCalc,GearPlanCalc}.svelte` prints `1` for each file.
- `grep -n "tool-card-" web/src/routes/tools/+page.svelte` prints one line.
- `git diff --stat main -- bin crates` is empty.

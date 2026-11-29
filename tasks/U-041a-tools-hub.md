---
id: U-041a
title: Tools hub, /tools routes and one tool frame
model: sonnet
phase: 7
depends: [U-010b, U-011a, U-030b]
touches:
  - web/src/lib/tools.ts
  - web/src/lib/tools.test.ts
  - web/src/lib/calc.ts
  - web/src/lib/calc.test.ts
  - web/src/lib/nav.ts                 # the Tools group: the hub and the /tools/<slug> links
  - web/src/lib/nav.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/params/tool.ts
  - web/src/params/calc.ts             # deleted
  - web/src/routes/tools/
  - web/src/routes/calc/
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
inputs-beside-results body. `/calc` and `/calc/<name>` redirect, and the rail's Tools group gains
the hub and points at the new addresses. Closes the Tools part of F7 (tools get the addresses the
brief gives them); U-041b then restyles the controls inside.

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
  `WeaponSimCalc`, `GearPlanCalc` (the root `<div>` and `<PlanHeader ...>`). U-011a, which this
  card depends on, has already changed the link functions in the scripts of `GearPlanCalc` and
  `WeaponSimCalc` (`recordPath`, `pathForTarget`) and the `lookUpMonster` case of
  `menuactions.svelte.ts`, and U-030b has put `<DetailView>` where `WeaponSimCalc` had
  `<DetailPane>` and deleted its `follow`: keep them.
- The shell U-010b built: `web/src/lib/nav.ts` whole (`NavItem`, `NAV_GROUPS`, `isActive`,
  `activeItem`, `activeGroup`: the Tools group is one item per `CALCULATORS` entry,
  `id: 'tool-<slug>'`, `href: '/calc/<slug>'`) and `nav.test.ts`. `Rail.svelte` and
  `BottomBar.svelte` under `web/src/lib/components/shell/` draw `NAV_GROUPS` with `isActive` and
  need no edit here. Then run `grep -rnE "/calc/|CALCULATORS|CalcSlug|isCalc" web/src web/scripts`:
  when this card was written the hits outside tests were `calc.ts`, `nav.ts`, `params/calc.ts`,
  `routes/calc/` and `menuactions.svelte.ts` (case `hitCalc`).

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
   - `web/src/routes/calc/[name]/+page.ts` (new, no matcher; a `+page.ts` alone is a page here,
     as `routes/+page.ts` and `routes/calc/+page.ts` already are):
     ```ts
     import { redirect } from '@sveltejs/kit';
     import { legacyCalcPath } from '$lib/tools';
     import type { PageLoad } from './$types';
     export const load: PageLoad = ({ params, url }) => {
       redirect(307, legacyCalcPath(params.name) + url.search);
     };
     ```
     Delete `web/src/routes/calc/[name=calc]/`.
3. **`ToolCharacter.svelte`** replaces `UseCharacter.svelte` and the character half of
   `PlanHeader.svelte`. Props `{ current: CurrentCharacter; toggle?: boolean; ready?: boolean; prefix?: string }`
   (`toggle` false and `ready` true by default). One row, `data-testid="use-character"`:
   - with `toggle`: "Use current character" as a `Switch` (`$lib/components/ui/switch`) inside
     its `<label>`, `data-testid="use-character-toggle"`,
     `bind:checked={() => current.use, (v) => (current.use = v)}`, disabled while
     `current.character === undefined`;
   - the note, `data-testid="use-character-note"`. Let `src = current.source` and
     `has = toggle ? current.character !== undefined : ready` (a calculator needs the evaluated
     character, a planner only a class and race, which is what `PlanHeader` tested). Cases, first
     match wins:
     1. not `has` and `current.override !== undefined`: "Loading {src.name}...";
     2. not `has`, with `toggle`: "No character is loaded. Pick one in the top bar, or give the
        Sandbox a class and race."; without `toggle`: nothing (the planner's own
        `*-no-character` card says it);
     3. `toggle` and not `current.active`: "Off: type the numbers in yourself.";
     4. otherwise the who text "{src.name}, {src.kind}, level {src.level}" (the kind and its comma
        left out while `src.kind` is empty) in a span with
        `data-testid={prefix ? `${prefix}-who` : 'use-character-who'}`, then " (chosen for this
        tool)" when `src.via === 'override'`, and, when `src.realmId !== undefined` and
        `current.attackName` is set, the sentence "Attack assumed: {attackName} (a realm character
        has no saved attack)." exactly as `UseCharacter` words it;
   - "Open sheet" (`Button variant="link" class="h-auto p-0"`, `data-testid="use-character-sheet"`,
     `current.openSheet((p) => void goto(p))`) whenever the who text shows;
   - when `current.realmAvailable`: `<CharacterDropdown characters={current.choices}
     selected={current.override === undefined ? [] : [current.override]}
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
     frame header (U-040c embeds it in the character sheet). Write the body once as a snippet and
     render it in either wrapper.
   - Delete `CalcFrame.svelte`, `UseCharacter.svelte`, `PlanHeader.svelte`.
   - The two "No character is loaded" cards (`wsim-no-character`, `gear-no-character`) say "Pick one
     in the top bar, or give the Sandbox a class and race, and ..." (no "header", no "Character tab").
6. **Links.** `menuactions.svelte.ts`, case `hitCalc`: `await go(toolHref('hit'))`. In `nav.ts`:
   - `NavItem` gains `exact?: boolean`; `isActive(item, pathname)` answers, for an `exact` item,
     only whether the path is the `href` itself (a trailing slash ignored); other items are
     unchanged (the `href` or a path under it).
   - The Tools group's items become, in this order:
     `{ id: 'tools', label: 'All tools', href: '/tools', exact: true }`, then
     `TOOLS.map((t) => ({ id: `tool-${t.slug}`, label: t.label, href: toolHref(t.slug) }))`.
     `nav.ts` imports `TOOLS` and `toolHref` from `./tools` and no longer imports `./calc`
     (`tools.ts` imports neither `nav.ts` nor `calc.ts`).
   So `/tools` marks "All tools", `/tools/hit` marks only "Hit Calculator", and both belong to the
   Tools group. `Rail.svelte` and `BottomBar.svelte` are not edited: they draw whatever
   `NAV_GROUPS` holds, which gives the new ids `rail-tools` and `bar-link-tools` and keeps
   `rail-tool-<slug>` and `bar-link-tool-<slug>`.
7. **Tests.** In `nav.test.ts`: 'lists a link per calculator' becomes 'lists the hub and a link per
   tool' (the Tools items' hrefs are `['/tools', ...TOOLS.map((t) => toolHref(t.slug))]`, and the
   first has `exact`); in 'marks the item a path belongs to' the tool lines read
   `activeItem('/tools/hit')?.id` is `tool-hit`, `activeItem('/tools')?.id` is `tools`,
   `activeGroup('/tools/hit')?.id` and `activeGroup('/tools')?.id` are `tools`, and
   `isActive` of the `tools` item is false for `/tools/hit`. U-020b, merged before this
   card, deleted the global-filter case, so no other line of the file names `/calc/hit`.
   New `web/src/lib/tools.test.ts`:
   - 'lists the five tools, planners first': the slugs are
     `['weapon-sim', 'gear-plan', 'hit', 'exp', 'monster-sim']` and every tool's group is in `TOOL_GROUPS`;
   - 'recognises tool slugs': `isTool('hit')` true; `isTool('coin')`, `isTool('weapons')` false;
   - 'builds tool addresses': `toolHref('gear-plan')` is `/tools/gear-plan`;
   - 'sends old calculator addresses to the tool or the hub': `legacyCalcPath('hit')` is
     `/tools/hit`; `'swing'`, `'coin'`, `'backstab'`, `''` and `undefined` give `/tools`.
   In `calc.test.ts` delete 'knows the calculator slugs' and 'is in the calculators menu' (their
   subject moved) and the `CALCULATORS`/`isCalc` imports.
8. **Script.** `web/scripts/calc-shots.cjs` reaches each tool by clicking `rail-tool-<x>` (U-010b),
   which still works; leave those clicks. `use-character-toggle` is now a switch: read it with
   `(await toggle.getAttribute('aria-checked')) === 'true'` and change it with `.click()` wherever
   the script used `.isChecked()`, `.uncheck()` or the element's `checked` property. Fix the
   header comment's "Use current character" sentence if it no longer fits.
9. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Tools.**` paragraph U-010b
   left ("Not written yet (U-041a).") and touch no other paragraph of the section. It says
   that the tools are `/tools` (hub) and `/tools/<slug>`,
   listed in `web/src/lib/tools.ts`, all in `ToolFrame`, and that `/calc/*` redirects.

Test ids. New: `tools-hub`, `tool-card-<slug>`, `tool-header`, `tool-back`, `tool-title`,
`tool-inputs`, `tool-results`, and through `nav.ts` `rail-tools` and `bar-link-tools`. Kept:
`rail-tool-<slug>`, `bar-link-tool-<slug>`, `calc-exp`, `calc-hit`, `calc-monster-sim`,
`calc-weapon-sim`, `calc-gear-plan`, `use-character`, `use-character-toggle`,
`use-character-note`, `use-character-who`, `use-character-sheet`, `use-another`,
`use-another-reset`, `wsim-who`, `gear-who`, `wsim-use-another`, `gear-use-another`, and every id
inside the five tools. Removed: none (`calc-menu` and `calc-link-*` went in U-010b).

Decisions
- Planners come first on the hub and in the rail: the brief calls them the front of the app.
- The rail keeps a link per tool and gains "All tools" for the hub, rather than one "Tools" link:
  the brief lists both the hub and each tool under the Tools group. The hub item is `exact` so a
  tool page marks one rail item, not two.
- The character line moves into the frame header for every tool; in the Monster Attack Simulator
  it used to sit inside the Defender block.
- `cardCls` and `headingCls` from `styles.ts` are still used here; U-041b removes the control
  classes, and `styles.ts` itself stays while files outside `components/calc/` import it.
- No per-tool page titles: the layout owns `<title>`.
- `/calc/<name>` keeps the query string when it redirects, so an old link lands with whatever it
  carried.
- This card waits for U-011a (the brief's table has only U-010 before the tools): both edit
  `GearPlanCalc.svelte`, `WeaponSimCalc.svelte` and `menuactions.svelte.ts`. It waits for
  U-030b because that card swaps the detail block of `WeaponSimCalc.svelte` and deletes its
  `follow`, and through U-030b for U-020b, which deletes `showsGlobalFilter` from `nav.ts`
  and its case from `nav.test.ts`. U-034a (the compare functions of
  `menuactions.svelte.ts`) and U-042 (`nav.ts`) wait for this card.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/tools.test.ts src/lib/nav.test.ts src/lib/calc.test.ts src/lib/shell.test.ts src/lib/controls.test.ts)` passes.
  `tools/guard.sh` passes.
- `grep -c "toolHref" web/src/lib/nav.ts` prints at least `1`, and `grep -n "exact" web/src/lib/nav.ts` prints at least two lines (the field and the hub item).
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/calc/ToolFrame.svelte web/src/lib/components/calc/ToolCharacter.svelte web/src/routes/tools/+page.svelte "web/src/routes/tools/[slug=tool]/+page.svelte"` prints nothing.
- `grep -rnE "CalcFrame|UseCharacter\.svelte|<UseCharacter|PlanHeader|CALCULATORS|CalcSlug|isCalc" web/src web/scripts --exclude=controls-legacy.ts | grep -v "\.test\.ts"` prints nothing
  (test files are left out because `shell.test.ts` names banned strings on purpose, and
  `controls-legacy.ts` keeps the names of deleted files on purpose and is not edited).
- `ls web/src/lib/components/calc/CalcFrame.svelte web/src/lib/components/calc/UseCharacter.svelte web/src/lib/components/calc/PlanHeader.svelte web/src/params/calc.ts 2>/dev/null | wc -l` prints `0`.
- `grep -rnE "['\"\`]/calc/" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts"` prints nothing.
- `test -f web/src/routes/tools/+page.svelte && test -f "web/src/routes/tools/[slug=tool]/+page.svelte" && test -f "web/src/routes/calc/[name]/+page.ts" && ! test -e "web/src/routes/calc/[name=calc]"` succeeds.
- `grep -c "<ToolFrame" web/src/lib/components/calc/{ExpCalc,HitCalc,MonsterSimCalc,WeaponSimCalc,GearPlanCalc}.svelte` prints `1` for each file.
- `grep -n "tool-card-" web/src/routes/tools/+page.svelte` prints one line.
- `git diff --stat "$BASE" -- bin crates` is empty.
- `grep -c "Not written yet (U-041a)" docs/design.md` prints `0`.

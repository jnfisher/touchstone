---
id: U-040c
title: Gear Planner on the character sheet in place of Find Best
model: sonnet
phase: 7
depends: [U-040b, U-041a, U-041b]
touches:
  - web/src/lib/gearplan.ts
  - web/src/lib/gearplan.test.ts
  - web/src/lib/character.ts
  - web/src/lib/character.test.ts
  - web/src/lib/components/calc/current.svelte.ts
  - web/src/lib/components/calc/current.store.test.ts
  - web/src/lib/components/calc/GearPlanCalc.svelte
  - web/src/lib/components/character/SheetPlanner.svelte
  - web/src/lib/components/character/SandboxSheet.svelte
  - web/src/lib/components/character/RealmSheet.svelte
  - bin/touchstone/src/equip.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/tests/all/find_best.rs        # deleted
  - bin/touchstone/tests/all/main.rs
  - docs/design.md
  - docs/differences.md
---

## Goal
Both character sheets carry a "Gear Planner" section: the planner of `/tools/gear-plan`, planning
for the character on the sheet, with "Wear this set" in the Sandbox and "Try this set in the
Sandbox" on a realm character. It replaces MME's Find Best, Next Best, Hold and Exclude (the
planner's goal, "Next best", lock and "planned without" do those jobs), whose client code, API
route, handler and endpoint test are removed; the rules module stays. Third of four cards for
U-040; closes the cut-list row "Find Best, Next Best, Hold, Exclude".

## Read
- `docs/ui-overhaul.md`: "What does not change", "Cut list" (its first paragraph and the Find
  Best row).
- `web/src/lib/components/calc/GearPlanCalc.svelte` whole, as U-041a and U-041b left it (the
  frame and `ToolCharacter`, then every control a shared one): the `embedded` prop, the body
  snippet, `current`, `charBody`, `plan`, `changes`, `nextBest`, the row button
  `gear-next-{slot}`, the summary row with `gear-where`.
- `web/src/lib/components/calc/current.svelte.ts`: `createCurrentCharacter`,
  `useCurrentCharacter`, `useAnother`, `clearOverride`; `current.store.test.ts` (`setup`).
- `web/src/lib/gearplan.ts`: `GearPlanResult`, `PlanSlot` (`slot`, `suggested`, `changed`),
  `changedSlots`; `gearplan.test.ts` (the hand-written plan in `describe('lists')`).
- `web/src/lib/character.svelte.ts`: `getSandboxStore`, `getActiveCharacter`, `copyToSandbox`,
  `ActiveChoice`. `web/src/lib/characters.ts` (U-040b: `characterPath`; the Sandbox sheet is
  `/character/sandbox`).
- `web/src/lib/components/character/SandboxSheet.svelte`, `RealmSheet.svelte`,
  `SheetSection.svelte` (U-040a).
- `web/src/lib/character.ts`: the block from `// ---------- find best ----------` to
  `toggleExcluded`, and `findBest` in `createCharacterClient`; `character.test.ts`,
  `describe("find best menu")`.
- `bin/touchstone/src/equip.rs`: everything from `LastFindDto` to the end of the file, and the
  imports only that part uses. `bin/touchstone/src/api.rs`: the `/api/character/find-best`
  route. `bin/touchstone/tests/all/find_best.rs` and `main.rs`.
  `crates/touchstone-rules/tests/all/find_best.rs` (the fixture test that stays; do not edit).

## Do
Constraints that bite here: the planner's request and every number it shows are unchanged
(`gearPlanRequest` and `/api/calc/gear-plan` are not edited). `crates/` is not edited:
`touchstone_rules::find_best` and its fixture test stay. Only the `bin/touchstone` handler, its
route and its endpoint test go. Svelte 5 runes, TypeScript strict, shared controls for what
this card adds, colours from theme tokens. `GearPlanCalc.svelte` keeps its file name, its
`embedded` prop and every existing test id (U-044 edits it next).

1. **`gearplan.ts`**: `planEquipped(equipped: readonly number[], plan: Pick<GearPlanResult,
   'slots'>, only?: number): number[]`: a copy of `equipped` (padded to 20 with 0) where every
   slot of the plan with `changed` gets `suggested?.number ?? 0`; with `only` given, just that
   slot.
2. **`current.svelte.ts`**: `useCurrentCharacter(opts?: { store?: CharacterStore })`. With
   `opts.store` that store is read in place of the active character's (`activeRealmId` is then
   `() => undefined`, and `openLastCharacter` is called on it as today). Nothing else changes;
   every existing caller passes nothing.
3. **`GearPlanCalc.svelte`.** New props beside `embedded`: `who?: ActiveChoice` and `onwear?:
   (equipped: number[]) => void` and `wearLabel = 'Wear this set'`.
   - `const current = useCurrentCharacter(who?.kind === 'sandbox' ? { store: getSandboxStore()
     } : undefined)` (the prop is read once; the sheet keys the component by character).
   - An `$effect` for a realm `who`: when `who.id !== getActiveCharacter().realmId` and
     `current.override !== who.id`, `void current.useAnother(who.id)`; when it is the active
     realm character and `current.override !== undefined`, `current.clearOverride()`.
   - With `who` given the embedded wrapper does not render `ToolCharacter` (the sheet already
     says whose it is) and the `gear-no-character` card reads "Pick a class and race, and the
     gear that suits this character best is planned here."
   - With `onwear` given: in the summary row, before `gear-where`, `Button size="sm"
     data-testid="gear-wear-all" disabled={changes.length === 0}` reading `wearLabel`, calling
     `onwear(planEquipped($state.snapshot(current.doc.equipped), plan))`; and in the
     "Suggested" cell of every changed row (`s.changed`, also one whose suggestion is to wear
     nothing), after the item and before the `{#if s.suggested}` block that holds
     `gear-next-{slot}`, `Button size="sm" variant="outline" data-testid="gear-wear-{slot}"`
     "Wear", calling `onwear(planEquipped($state.snapshot(current.doc.equipped), plan,
     s.slot))` with `stopPropagation` as the neighbouring button does.
4. **`character/SheetPlanner.svelte`** (new). Props `{ who: ActiveChoice; input?: CharacterDoc
   }` (`input` is the realm character's mapped document, `realm.input`).
   - Sandbox: `<GearPlanCalc embedded {who} onwear={(eq) => getSandboxStore().edit((d) =>
     (d.equipped = eq))} />`.
   - Realm: `<GearPlanCalc embedded {who} wearLabel="Try this set in the Sandbox" onwear={...}
     />` where `onwear` is offered only once `input` is there and does `await
     copyToSandbox(getSandboxStore(), { ...input, equipped: eq })`, then
     `goto(characterPath({ kind: 'sandbox' }))`; a failure shows in a `role="alert"` line under
     the planner.
   Wrap the planner in `{#key}` on `who.kind === 'realm' ? who.id : 'sandbox'`.
5. **The two sheets.** In `SandboxSheet.svelte`, after the two-column grid and before "All
   numbers": `<SheetSection title="Gear Planner" testid="sheet-planner" collapsible
   bind:open={plannerOpen}><SheetPlanner who={{ kind: 'sandbox' }} /></SheetSection>` with
   `plannerOpen` false at first, so no plan is asked for until the section is opened. In
   `RealmSheet.svelte` the same after "Gear", with `who={{ kind: 'realm', id: detail.id }}` and
   `{input}`. In `SandboxGear.svelte` nothing changes.
6. **Find Best, client.** In `character.ts` delete the find-best block (`FindBestCriterion`,
   `FindBestLast`, `FindBestRequest`, `FindBestResponse`, `FindBestEntry`, `FindBestGroup`,
   `FIND_BEST_MENU` and its helpers, `findBestLabel`, `toggleExcluded`) and `findBest` from the
   client. In `character.test.ts` delete `describe("find best menu")`.
7. **Find Best, server.** In `equip.rs` delete `LastFindDto`, `FindBestBody`, `WinnerDto`,
   `FindBestResponse`, `criterion_of`, `combo_lists`, `find_best`, `find_best_route` and the
   imports only they used; fix the module comment. In `api.rs` delete the
   `/api/character/find-best` route. Delete `bin/touchstone/tests/all/find_best.rs` and its
   `mod find_best;` line in `main.rs`. `equip`, `equip_state` and their tests stay.
8. **Tests.**
   - `gearplan.test.ts`: 'wears the suggested set, or one slot of it' (a plan with two changed
     slots, one of them to nothing, and one unchanged: `planEquipped` changes exactly the two;
     with `only` exactly the one; a short `equipped` is padded to 20; the input array is not
     modified).
   - `current.store.test.ts`: 'reads a given store instead of the active character'
     (`createCurrentCharacter` with `store: s.sandbox` and `activeRealmId: () => undefined`
     while a realm character is active: `name` is the sandbox's and `source.realmId` is
     undefined). This is the path `useCurrentCharacter({ store })` takes.
9. **Docs.** `docs/design.md`, "Gear Planner (G-001)": the planner is also a section of both
   character sheets, planning for that sheet's character; "Wear this set" writes the Sandbox's
   slots, on a realm character it copies the character to the Sandbox wearing the set. Write
   it as a new last paragraph of that section (U-044 adds its own after it); "Server and API"
   does not list the find-best endpoint and is not edited.
   `docs/differences.md`, "Find Best (P4-18)": add a first line saying that since U-040c the
   web UI and the endpoint are gone, the rules module and its fixture test remain, and the
   Gear Planner is what the sheet offers instead; leave the notes (they describe the module).
   Edit no other section of either file: U-042 and A-003a may be in flight beside this card
   and write elsewhere in both.

Test ids. Kept: every `gear-*` id of the planner, `calc-gear-plan`. New: `sheet-planner`,
`sheet-planner-toggle`, `gear-wear-all`, `gear-wear-{slot}`. Removed: none in this card (the
Find Best ids left with U-040a's panel).

Decisions
- One planner component serves the tool page and both sheets; the sheet tells it whose gear to
  plan (`who`) instead of the tool's "use another character" line.
- A realm character planned from a sheet that is not the active one is read through the
  planner's own borrowed, read-only copy (the mechanism "use another character" already has),
  so opening a sheet never changes the active character.
- "Wear" writes the slots directly: the plan was scored wearing exactly that set, and it
  already closes the off-hand under a two-handed weapon.
- The section starts closed: a plan is a server search, and most visits to a sheet do not want
  one.
- Hold is the planner's lock, Exclude and Next Best are its "Next best" and "Planned without"
  chips, the menu's criteria are its goals. MME's single-ability criteria (one resistance, one
  stat) have no goal of their own; the slot popover of U-040a and the Armour list's ability
  filter answer those.
- The endpoint goes with the UI, as the cut list's first paragraph says for removed features;
  parity for the rule itself stays pinned by the rules crate's fixture test.
- This card waits for U-041b as well as U-041a (the brief's table has neither): all three edit
  `GearPlanCalc.svelte`, and the buttons added here are shared controls from the start. U-044
  edits the same file after this card.
- `bin/touchstone/src/api.rs` and `tests/all/main.rs` are also edited by A-003a, which may be
  in flight beside this card: here only the `/api/character/find-best` route line and the
  `mod find_best;` line go; A-003a adds two route lines above `/api/{table}` and `mod art;`
  under `mod api;`. The `use crate::{..}` list of `api.rs` is not edited (`equip` is still
  used).

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass; `cargo test -p touchstone-rules --test all find_best`
  still runs its fixture test.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/gearplan.test.ts src/lib/character.test.ts src/lib/components/calc/current.store.test.ts src/lib/controls.test.ts)` passes.
- `grep -rnE "find-best|find_best|findBest|FIND_BEST|FindBest" web/src web/scripts bin/touchstone` prints nothing.
- `test ! -e bin/touchstone/tests/all/find_best.rs` succeeds; `git diff --name-only "$BASE" -- crates/ fixtures/`
  and `git status --porcelain -- crates/ fixtures/` print nothing.
- `git diff "$BASE" -- web/src/lib/gearplan.ts | grep -c '^-[^-]'` prints `0` (the planner's
  request and wording are only added to), and `git diff --name-only "$BASE" -- bin/touchstone/src/gear_plan.rs`
  prints nothing.
- `grep -c "<SheetPlanner" web/src/lib/components/character/SandboxSheet.svelte web/src/lib/components/character/RealmSheet.svelte`
  prints `1` for each file.
- `grep -c "gear-wear-all" web/src/lib/components/calc/GearPlanCalc.svelte` prints `1`, and
  `grep -c "gear-ignore-level\|gear-levels-ahead" web/src/lib/components/calc/GearPlanCalc.svelte`
  prints at least `1` (the "Which items" group is untouched).

---
id: U-044
title: "Gear Planner: levels ahead"
model: sonnet
phase: 7
depends: [U-020b, U-040c, U-041b]
touches:
  - bin/touchstone/src/usable.rs
  - bin/touchstone/src/gear_plan.rs
  - bin/touchstone/tests/all/gear_plan.rs
  - web/src/lib/gearplan.ts
  - web/src/lib/gearplan.test.ts
  - web/src/lib/components/calc/GearPlanCalc.svelte
  - docs/design.md
---

## Goal
The Gear Planner can plan for the character's level plus X: items that unlock within the next X
levels join the pool, each marked with the level it needs. It replaces the all-or-nothing "Ignore
level" tick with a number, and uses the same wording as the lists' "Usable by ... +X levels"
(`docs/ui-overhaul.md`, "Lists and filters", Levels ahead). Asked for by John on 2026-11-28.

## Read
- `docs/ui-overhaul.md`: "Lists and filters" (Levels ahead) and "What does not change".
- `bin/touchstone/src/usable.rs`: `Allow`, `Verdict`, `level_req`, `offered`. This is the one rule
  that decides whether a tool may offer an item; the Weapon Simulator shares it.
- `bin/touchstone/src/gear_plan.rs`: `GearPlanReq` (flattens `Allow`), `ItemJson` (`level`,
  `needs_level`), `GearPlanJson`, and how a bad request is refused.
- `bin/touchstone/tests/all/gear_plan.rs`: `test_app`, `character`, `run`, `suggested`, and the
  tests `switches_locks_and_the_weapon_decide_what_is_offered` and `bad_requests_are_refused`.
- `web/src/lib/gearplan.ts`: `GearPlanForm`, its defaults, the function that builds the request
  body (`ignore_level: form.ignoreLevel`), `itemNote`; and `web/src/lib/gearplan.test.ts`.
- `web/src/lib/components/calc/GearPlanCalc.svelte`: the "Which items" group and the
  `gear-ignore-level` checkbox, as U-041b (shared controls) and U-040c (the `who` and `onwear`
  props; the same component is the Gear Planner section of both character sheets) left it.
- `tasks/U-020b-slot-type-filters.md`, "Do" step 4 (the "Levels ahead" row of the Usable by
  popover: a numeric input, quick picks +5 and +10, the hint text) and step 3
  (`usableByLabel`: "+1 level", "+N levels"): the wording this control copies.
- `docs/design.md`, section "Gear Planner (G-001)".

## Do
Constraints that bite here: with `level_ahead` 0 (the default) every answer of the planner and
of the Weapon Simulator is what it is today; `crates/` is not edited. Svelte 5 runes,
TypeScript strict, shared controls only, colours from theme tokens. In `docs/design.md` only
the "Gear Planner (G-001)" section is edited (U-040d may be in flight beside this card and
writes in "Web UI").

1. `usable.rs`: add `pub level_ahead: i32` to `Allow` with `#[serde(default)]` (0). In `offered`,
   the level the minimum-level rule is lifted to becomes `who.level.max(level_req(item))` when
   `allow.ignore_level` is set **or** `level_req(item) <= who.level + allow.level_ahead`; otherwise
   it stays `who.level`. Nothing else in `offered` changes, so with `level_ahead` 0 every existing
   answer is the same, for the planner and for the Weapon Simulator. Update the doc comment on
   `ignore_level` to say it means "any level".
2. `gear_plan.rs`: refuse `level_ahead` below 0 or above 1000 with the same 400 as the other bad
   requests. Echo the value in `GearPlanJson` as `level_ahead` so the summary can name it. No
   other field changes; `ItemJson.level` and `needs_level` already tell the UI which items are
   ahead.
3. `gearplan.ts`: replace `ignoreLevel: boolean` in `GearPlanForm` with
   `levelsAhead: number | 'any'` (default 0). The request sends `level_ahead` (0 when 'any') and
   `ignore_level: form.levelsAhead === 'any'`. The form is component state only
   (`$state(structuredClone(GEAR_PLAN_DEFAULTS))` in `GearPlanCalc.svelte`; nothing stores
   it), so there is no saved value to migrate. Add `levelsAheadLabel(form, level)` returning
   "" for 0, "for level 35 (5 ahead)" for a number and "for any level" for 'any'.
4. `GearPlanCalc.svelte`: in "Which items", replace the "Ignore level" checkbox with a "Levels
   ahead" control: a numeric input (`data-testid="gear-levels-ahead"`, blank or 0 means none) and
   three quick picks, +5, +10 and Any (`gear-levels-ahead-5`, `gear-levels-ahead-10`,
   `gear-levels-ahead-any`), built from the shared controls of U-001b (`Input numeric`, `Button
   variant="outline" size="sm"`). Keep the existing tooltip's
   point in the help text, as a visible muted line under the control, not a `title` attribute: the stats still use the character's level as it is now. Show
   `levelsAheadLabel` in the summary line (`gear-summary`). Item notes already read
   "level 35 (+5)" through `itemNote`; leave them.
5. `web/scripts/`: no script uses the `gear-ignore-level` test id (checked when this card was
   reviewed; the "Done when" grep proves it), so no script is edited.
6. `docs/design.md`, "Gear Planner (G-001)": one new last paragraph (after the one U-040c
   added) on levels ahead and on `ignore_level` now meaning any level.
7. Tests:
   - `bin/touchstone/tests/all/gear_plan.rs`: add `levels_ahead_admits_items_up_to_that_level`.
     With the test world's level-gated armour, a character below the requirement gets it with
     `level_ahead` equal to the gap and with `ignore_level`, and does not get it with
     `level_ahead` one short; the offered item has `needs_level` true and `level` equal to the
     requirement. Add a `level_ahead: -1` and a `level_ahead: 1001` case to
     `bad_requests_are_refused`. If the test world has no item with a level requirement, add one
     with the file's own `armour` helper and ability 135.
   - `web/src/lib/gearplan.test.ts`: the request body for 0, 5 and 'any' (`level_ahead` 0, 5
     and 0; `ignore_level` false, false and true); `levelsAheadLabel` for 0, 5 and 'any'.

Decisions
- `depends` names the last card of each chain the brief lists (U-020, U-040, U-041): U-020b for
  the wording, U-040c and U-041b because both edit `GearPlanCalc.svelte` before this card.
- The Weapon Simulator accepts `level_ahead` because it shares `Allow`, but its UI is not changed
  here.
- The planner judges sets by the character's sheet at its current level. Projecting stats to the
  later level is out of scope.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings` and
  `cargo test --workspace` pass, including `levels_ahead_admits_items_up_to_that_level`.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -rn "gear-ignore-level" web/src web/scripts` prints nothing, and
  `grep -n "ignoreLevel" web/src/lib/gearplan.ts web/src/lib/gearplan.test.ts web/src/lib/components/calc/GearPlanCalc.svelte`
  prints nothing (the Weapon Simulator keeps its own `ignoreLevel` in `weaponsim.ts`).
- `grep -c "gear-levels-ahead" web/src/lib/components/calc/GearPlanCalc.svelte` prints at least `2`
  (the input and the quick picks).
- `cargo test -p touchstone --test all gear_plan` passes and
  `(cd web && npx vitest run src/lib/gearplan.test.ts src/lib/weaponsim.test.ts src/lib/controls.test.ts)` passes.
- With `BASE` the commit this card started from (`BASE=$(git rev-parse HEAD)` before the first
  edit): `git diff --stat "$BASE" -- crates fixtures bin/touchstone/src/weapon_sim.rs web/scripts`
  is empty.
- `grep -n "level_ahead" bin/touchstone/src/usable.rs bin/touchstone/src/gear_plan.rs web/src/lib/gearplan.ts`
  shows the field in all three.
- `tools/guard.sh` passes.

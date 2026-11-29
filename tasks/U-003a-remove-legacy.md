---
id: U-003a
title: Remove the Coin, Swing and Backstab calculators
model: sonnet
phase: 7
depends: []
touches:
  - web/src/lib/calc.ts
  - web/src/lib/calc.test.ts
  - web/src/lib/handoff.svelte.ts
  - web/src/lib/contextmenu.ts
  - web/src/lib/contextmenu.test.ts
  - web/src/lib/menuactions.svelte.ts
  - web/src/lib/menuactions.test.ts
  - web/src/lib/navhistory.test.ts
  - web/src/lib/components/calc/CoinCalc.svelte
  - web/src/lib/components/calc/SwingCalc.svelte
  - web/src/lib/components/calc/BackstabCalc.svelte
  - web/src/routes/calc/[name=calc]/+page.svelte
  - web/scripts/calc-shots.cjs
  - bin/touchstone/src/api.rs
  - bin/touchstone/src/calc.rs
  - bin/touchstone/tests/all/calc.rs
  - docs/design.md
---

## Goal
The Coin Converter, Swing Calculator and Backstab Calculator are gone: their pages, their entries in
the Calculators menu, the two weapon context-menu items that opened them, their four API routes and
the handlers and tests behind those routes. The Exp Calculator, Hit Calculator, Monster Attack
Simulator, Weapon Simulator and Gear Planner are untouched. First of the U-003 cut-list cards
(`docs/ui-overhaul.md`, "Cut list"); it closes part of F12 (three MME windows nobody needs).

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Cut list".
- `web/src/lib/calc.ts` whole (`CALCULATORS`, `isCalc`, `createCalcClient`).
- `web/src/routes/calc/[name=calc]/+page.svelte`, `web/src/lib/handoff.svelte.ts` (`calcPrefill`).
- `web/src/lib/contextmenu.ts` (`ActionId`, `itemsMenu`), `web/src/lib/menuactions.svelte.ts`
  (`run`, cases `calcSwings` and `calcBackstab`).
- `bin/touchstone/src/api.rs` (`router`), `bin/touchstone/src/calc.rs` from the comment
  `// ---------- calculator windows` to `mod hit`.
- `bin/touchstone/tests/all/calc.rs`: the module list (`grep -n "^mod " bin/touchstone/tests/all/calc.rs`).

## Do
Constraints: nothing in `crates/` changes (the rules modules and `fixtures/rules/calculators.json`
stay, with their own tests). No value any remaining endpoint returns changes.

1. **Server routes.** In `api.rs` delete the four routes `/api/calc/coin`, `/api/calc/swing`,
   `/api/calc/mega-stat` and `/api/calc/backstab`.
2. **Server handlers.** In `calc.rs` delete `CoinReq`, `gold_coin`, `CoinJson`, `CharmJson`,
   `charm_button`, `apply_charm`, `coin_row`, `weight_label`, `calc_coin`; `SwingReq` and its default
   functions (`average_combat`, `swing_encum`, `swing_max_encum`, `swing_level`, `hundred`,
   `normal_speed`), `SwingJson`, `calc_swing`; `MEGA_INCOMPLETE`, `MegaReq`, `MegaJson`,
   `calc_mega_stat`; `BsReq`, `bs_level`, `BsJson`, `calc_backstab`. Keep `Body`, `Text`, `text`,
   `vb_error_text`, `find_weapon` (the hit calculator uses it), everything of shop prices, the exp
   table, `calc_exp` and `mod hit`/`calc_hit`. Then delete the imports and helpers the compiler
   reports as unused. Update the section comment to name only `exp` and `hit`.
3. **Server tests.** In `bin/touchstone/tests/all/calc.rs` delete the modules `calc_coin`,
   `calc_swing`, `calc_backstab`, `calc_swing_true_average`, `calc_mega_stat` and `calc_coin_charm`,
   and any world-building helper only they used. Add:
   ```
   mod removed {
       // U-003a: the coin, swing and backstab windows have no endpoint any more
       #[tokio::test]
       async fn removed_calculators_answer_404() { ... }
   }
   ```
   which POSTs `{}` to each of the four removed paths with the file's `post` helper and asserts
   `StatusCode::NOT_FOUND` for each.
4. **Web library.** In `web/src/lib/calc.ts`:
   - `CALCULATORS` becomes, in this order: `exp`, `hit`, `monster-sim`, `weapon-sim`, `gear-plan`
     (labels unchanged).
   - Delete `CoinResult`, `CharmButton`, `SwingResult`, `BackstabResult`, `COINS`, `coinIndex`,
     `CoinForm`, `COIN_DEFAULTS`, `coinTypedRequest`, `coinButtonRequest`, `COMBAT_LEVELS`,
     `SPEED_OPTIONS`, `SwingForm`, `MegaBoxes`, `MEGA_EMPTY`, `megaFromFields`, `MegaResult`,
     `SWING_DEFAULTS`, `swingRequest`, `withSpeedOption`, `BackstabForm`, `BACKSTAB_DEFAULTS`,
     `backstabRequest`, `swingFromCharacter`, `backstabFromCharacter`, `coinCharm`, `afterLabel`,
     the local `positive` helper if nothing else uses it, and the client methods `coin`, `swing`,
     `megaStat`, `backstab`. The `post` name type loses `'mega-stat'`.
   - Keep `weaponChoices` (with `backstabOnly`), `BS_ACCURACY`, `filterWeapons`, `WeaponChoice`,
     `CalcCharacter` and `calcCharacter` exactly as they are (the Hit Calculator, the Weapon
     Simulator and `current.svelte.ts` use them). Fix the file's header comment.
5. **Web pages.** Delete `CoinCalc.svelte`, `SwingCalc.svelte`, `BackstabCalc.svelte`. In
   `routes/calc/[name=calc]/+page.svelte` drop their imports and branches. `/calc/coin`,
   `/calc/swing` and `/calc/backstab` then fail the `calc` param matcher and are SvelteKit's
   not-found page; `/calc` still redirects to `/calc/exp`.
6. **Hand-off.** In `handoff.svelte.ts`, `CalcPrefill` keeps only `monster` and `side`; `calcPrefill.set`
   and `.take` take `'hit'` only.
7. **Context menu.** In `contextmenu.ts` remove `'calcSwings'` and `'calcBackstab'` from `ActionId`
   and their two entries from `itemsMenu` (the weapon block keeps `setBackstabWeapon`). In
   `menuactions.svelte.ts` delete the two cases.
8. **Web tests.**
   - `calc.test.ts`: delete the tests of what step 4 removed ('converts the box that was typed in',
     'converts a clicked row from the coin it held, in its own box', 'maps the swing form to the
     body', 'ticks Slowness with the Slow speed option only', 'maps the backstab form to the body',
     the `captions` block's `afterLabel` test, the swing, backstab and coin tests in 'filling the
     calculators', and the whole 'MegaMUD paste' block). 'knows the calculator slugs' asserts
     `isCalc('hit')` is true and `isCalc('swing')`, `isCalc('coin')`, `isCalc('backstab')` are
     false. 'is the sixth entry of the calculators menu' is renamed 'is in the calculators menu' and
     expects `['exp', 'hit', 'monster-sim', 'weapon-sim', 'gear-plan']`. 'turns a 400 into an error
     carrying the reason' uses `c.exp(expRequest(EXP_DEFAULTS))` and a reason of your choice.
   - `contextmenu.test.ts`: the weapons menu is now six items (rename the test 'weapons get the
     weapon items, in MME order'): Equip / Unequip Item, Add/Remove Save List, Copy Name(s) to
     Clipboard, Copy Details to Clipboard, Set Combat Backstab Weapon, Add to Item Manager. In
     'compare lists can only remove' check for 'Set Combat Backstab Weapon' instead of 'Calculate
     Swings'.
   - `menuactions.test.ts`: in 'opens the calculators and the combat setup with what MME passes
     them' remove the `calcSwings` and `calcBackstab` steps; keep the `setBackstabWeapon` and
     `setCombatSpell` steps and rename the test 'opens the combat setup with what MME passes it'.
   - `navhistory.test.ts`: the one path `'/calc/swing'` becomes `'/calc/hit'`.
9. **Script.** In `web/scripts/calc-shots.cjs` delete `charShots` and its `char` mode, the coin,
   swing and backstab blocks of the default run, the `pick` and `manual` helpers if nothing uses
   them, and fix the header comment. The `hit`, `monster-sim` and exp parts stay.
10. **Docs.** `docs/design.md`, "Server and API": the calculator line reads
    `POST /api/calc/{exp,hit,monster-sim}` (and `monster-sim/defender`): the three MME calculator
    windows that are kept.

Test ids. Removed: `calc-link-coin`, `calc-link-swing`, `calc-link-backstab`, every `coin-*`,
`swing-*` and `bs-*` id, `calc-swing`, `menu-calcSwings`, `menu-calcBackstab`. Kept: `calc-menu`,
`calc-link-{exp,hit,monster-sim,weapon-sim,gear-plan}`, `calc-exp`, `calc-hit`, `calc-monster-sim`,
`calc-weapon-sim`, `calc-gear-plan`, `weapon-input`, `use-character*`.

Decisions
- Shop price lines already carry the copper figure and the coin text (`PriceRow.copper_buy`, `buy`,
  `buy_short`), so removing the converter needs no new field; showing them side by side is U-033's.
- `/api/calc/mega-stat` goes with the Swing Calculator: only its MegaMUD paste box called it.
- `CalcCharacter` keeps the fields only the removed windows read (`combat`, `encum`, `charm`, ...):
  trimming it would touch `current.svelte.ts` and its tests for no visible gain.
- The removed pages are a plain not-found, not a redirect; U-041a adds the `/calc/*` redirects.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `tools/guard.sh` pass; `cargo test -p touchstone removed_calculators_answer_404` passes.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -rnE "calc/(coin|swing|backstab|mega-stat)" bin/touchstone/src web/src web/scripts` prints nothing.
- `grep -rnE "calcSwings|calcBackstab|CoinCalc|SwingCalc|BackstabCalc|megaStat|swingRequest|backstabRequest|coinTypedRequest" web/src` prints nothing.
- `ls web/src/lib/components/calc | grep -cE "^(Coin|Swing|Backstab)Calc"` prints `0`.
- `git diff --stat main -- crates fixtures` is empty.

---
id: U-054
title: Clear the browser check's known findings
model: opus
phase: 7
depends: [U-053]
touches:
  - web/src/
  - web/scripts/ui-check-known.json
  - docs/ui-overhaul.md                # the token table, only if a token value changes
  - docs/design.md                     # "Web UI" paragraphs for what this card changes
---

## Goal
`web/scripts/ui-check-known.json` is empty and `tools/ui-check.sh` passes: every accessibility
finding the screenshot check tolerates today is fixed in the app, together with the
accessibility loose ends the reviewers of U-051 and U-052b left open. Nobody has to look at a
screen to know the result; the check and the lints say so.

## Read
- `docs/ui-overhaul.md` ("Direction", the token table, "What does not change"), `docs/testing.md`
  (the browser check), `tasks/STATUS.md` "Follow-ups noted", the bullet "Phase 7 build notes,
  eighth lot".
- `web/scripts/ui-check.cjs`, `web/scripts/ui-check-known.json`, `tools/ui-check.sh`.
- `web/src/lib/tokens.test.ts`, `web/src/lib/a11y.test.ts`, `web/src/lib/controls.test.ts`.
- `web/src/lib/components/ui/hint/`, `ui/tooltip/`, `ui/dialog/`, `ui/dropdown-menu/`.

## Do
1. **The seven known findings.** Fix each in the app, then delete its entry:
   - Weapon Simulator (`calc/WeaponSimCalc.svelte`): the tab list holds no `role="tab"` children.
     Make it a real tab list (tabs with `aria-selected`, roving focus with the arrow keys, a
     `tabpanel` it controls) or, if it only switches a view of one panel, a pressed-button group
     with no tab roles. Pick the one that matches what it does.
   - Hit Calculator (`calc/HitCalc.svelte`): the five damage boxes get an accessible name each;
     the caption of the disabled group must reach 4.5:1 (do not dim text with opacity; mark the
     group disabled and use a token that passes).
   - Exp Calculator: the scrolling result list is reachable and scrollable by keyboard
     (`tabindex="0"`, a `role="region"` or `group` with a name, the focus ring).
   - Dark theme, character sheet: 11 px muted text under 4.5:1. Find which token pair fails and
     fix it at the token or by not using a fainter variant of `--muted-foreground` for text.
   - Light theme: badge text on its tint (positive, primary, warning, destructive) is 4.0 to
     4.4:1. Fix it so every badge variant passes 4.5:1 on `--background`, `--card` and
     `--muted` in both themes. A token value may change; if it does, change the row in the
     brief's token table and add the pair to `tokens.test.ts`. Keep the look: gold stays gold.
2. **Loose ends from the reviews**, each verified first (skip one that is already right, and say
   so):
   - The layout's tooltip provider has no delay, so every hint opens the moment the pointer
     crosses it. Give it a delay of about 400 ms on hover; keyboard focus still shows it at once.
   - A link or control in the first column of a table inside an `overflow-x-auto` wrapper has
     its focus ring clipped. Fix it once for all the wrappers (a shared wrapper component or a
     shared class), not twenty times by hand.
   - Below 768 px a list row opens the detail sheet only on click or tap. Enter (and Space) on
     the focused row opens it too. At wider widths Enter keeps what it does today.
   - After the last paste question is answered, focus falls to the body. Return it to a sensible
     control in the paste dialog.
   - Hint sites that set `onclick` after spreading the trigger's props replace the trigger's
     handler. Make `Hint` robust to this (merge handlers inside the component) so sites do not
     need to care.
   - The `data-open:` / `data-closed:` animation classes in `ui/dialog`, `ui/dropdown-menu` and
     `ui/tooltip` never apply (bits-ui sets `data-state`). Make them apply, keep the animations
     short (150 ms or less) and off under `prefers-reduced-motion`.
   - `ConfirmDialog` must show above any other open dialog.
3. **Lints.** Where a fix can be pinned by a source lint or a token test, add the case, so the
   finding cannot come back without a browser.
4. Run `tools/ui-check.sh <scratch dir>` (Chromium and Playwright are preinstalled; install
   `@axe-core/playwright` with `npm install --no-save` after the web build; never commit the
   screenshots). It must end with 0 failed and 0 known.

## Done when
- `web/scripts/ui-check-known.json` has an empty `known` list and `tools/ui-check.sh` exits 0.
- `(cd web && npm ci && npm run check && npm test && npm run build)` and `tools/guard.sh` pass.
- The PR body lists each item above as fixed, already right, or left with the reason.

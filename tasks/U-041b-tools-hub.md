---
id: U-041b
title: Shared controls in the tools
model: sonnet
phase: 7
depends: [U-041a]
touches:
  - web/src/lib/components/calc/Field.svelte
  - web/src/lib/components/calc/WeaponPicker.svelte
  - web/src/lib/components/calc/CharacterDropdown.svelte
  - web/src/lib/components/calc/ExpCalc.svelte
  - web/src/lib/components/calc/HitCalc.svelte
  - web/src/lib/components/calc/MonsterSimCalc.svelte
  - web/src/lib/components/calc/WeaponSimCalc.svelte
  - web/src/lib/components/calc/GearPlanCalc.svelte
  - web/scripts/calc-shots.cjs
---

## Goal
Every text box, select, checkbox, radio and button inside the five tools is one of the shared
controls from `web/src/lib/components/ui/`, and every number in a box, tile or table is set in the
mono face with tabular figures. No `.svelte` file under `web/src/lib/components/calc/` contains a
raw control element or a hand-written control class. Closes F11 (hand-written class strings, native
blue checkboxes and selects) for the tools.

## Read
- `docs/ui-overhaul.md`: "Direction" (the paragraphs **Type** and **Controls**).
- `tasks/U-001b-theme-tokens.md`, "Do" items 1 to 6 and 10: the props of `Input` (`numeric`),
  `Checkbox`, `Switch`, `RadioGroup`/`RadioGroupItem`, `SimpleSelect` (string values, an `options`
  list, `onValueChange`) and the `link` button variant; then the files themselves under
  `web/src/lib/components/ui/{button,input,checkbox,radio-group,select}/`.
- `web/src/lib/controls.test.ts` (the two patterns it bans) and `web/src/app.css` (the `num` utility).
- `web/src/lib/components/calc/styles.ts` (`inputCls` is the class string being retired here).
- Every `.svelte` file in `web/src/lib/components/calc/`, as U-041a left them (U-011a changed
  the links in `GearPlanCalc` and `WeaponSimCalc` before that, and U-030b put `<DetailView>`
  where `WeaponSimCalc` had `<DetailPane>`; the `wsim-open-weapon` button inside that block's
  `before` snippet is still a raw `<button>` and is converted here). U-040c and U-044 edit the
  same components after this card and wait for it. List what to convert with
  `grep -nE "inputCls|border-input|<(input|select|textarea|button)" web/src/lib/components/calc/*.svelte`.

## Do
Constraints: web only; markup and classes only. No state, request or label text changes, and every
`data-testid` stays on the control that carries it today (pass it to the shared component, which
forwards it to its interactive element). Colours come from theme tokens. Do not edit `styles.ts`
(files outside this directory still import it) or `controls-legacy.ts`.

1. **Text boxes.** Every `<input>` that is a text or search box becomes `Input` from
   `$lib/components/ui/input`, with `numeric` when it holds a number (it replaces `tabular-nums`
   and right-aligns). `Field.svelte` is the main one: it keeps its props, its `{testid}-note` span
   and `inputmode="decimal"`, and passes `numeric`. The `!w-16`, `!w-28`, `!w-44` width overrides
   become `class="w-16"` and so on.
2. **Selects.** Every native `<select>` becomes `SimpleSelect` from `$lib/components/ui/select`.
   Its values are strings, so bind numbers through a function binding and build the options list
   in the script:
   ```svelte
   <SimpleSelect
     data-testid="exp-class"
     options={[{ value: '0', label: 'custom' }, ...classes.map((c) => ({ value: String(c.number), label: c.name }))]}
     bind:value={() => String(form.classNumber), (v) => (form.classNumber = Number(v))}
     onValueChange={() => (form.table = null)} />
   ```
   A select whose value can be `null` (`hit-char-class`, `sim-class`) maps `null` to `''` and back.
   The nine selects: `exp-class`, `exp-race`, `hit-char-class`, `hit-char-strike`, `sim-class`,
   `wsim-candidates`, `wsim-rounds`, `gear-goal`, `gear-order`. A native `onchange` becomes
   `onValueChange`, `disabled` stays `disabled`, and the `title` on `gear-goal` is passed as a
   prop (it lands on the trigger). A select that is the control of a wrapping `<label>` keeps
   that label; where it had none, give the trigger an `aria-label` with the visible caption.
3. **Checkboxes.** Every `<input type="checkbox">` becomes `Checkbox` from
   `$lib/components/ui/checkbox` with the same `bind:checked`, or `checked` plus
   `onCheckedChange` where the markup has a change handler today, and the same `disabled`. It stays
   inside its `<label>` so the text still toggles it.
4. **Radios.** The Hit Calculator's `radios` snippet (parameters `name`, `options`, `current`,
   `pick`, and the optional `disabled`) gains a parameter `label: string` right after `name`, and
   its three call sites pass the text of the `<legend>` above them (`radios('type', 'Calculate',
   ...)`, `'attacker', 'Attacker'`, `'defender', 'Defender'`); the `<fieldset>` and `<legend>`
   stay. The snippet renders a `RadioGroup` from `$lib/components/ui/radio-group`
   (`value={current}`, `onValueChange={(v) => pick(v as T)}`, `aria-label={label}`,
   `class="flex flex-wrap gap-x-4 gap-y-1 text-sm"`) with one `RadioGroupItem` per option
   (`value={o.value}`, `disabled={disabled(o.value)}`, `data-testid="hit-{name}-{o.value}"`), each
   in a `<label>` with the option text (bold when chosen and dimmed when disabled, as today). The
   native `name` attribute goes.
5. **Buttons.** Every `<button>` becomes `Button` from `$lib/components/ui/button`:
   - bordered actions (a `border` class today: `sim-reset`, `wsim-reroll` and the like):
     `variant="outline" size="sm"`;
   - a button that is `bg-primary` today (`sim-run` is the only one): `size="sm"`, default
     variant. `gear-where` and `gear-where-close` are already `Button`s and do not change;
   - text links (`class="text-primary underline"`, the `link` class string in `GearPlanCalc`, "Open
     in Weapons", "Allow all again"): `variant="link" class="h-auto p-0"`; delete the `link` constant;
   - the Hit Calculator's arrow buttons: `variant="outline" size="icon-sm"`;
   - rows of a list (the option rows of `WeaponPicker.svelte` and `CharacterDropdown.svelte`, the
     Gear Planner's skipped-item chips and per-row buttons): `variant="ghost" size="sm"` with
     `class="h-auto w-full justify-between px-2 py-1"` where the row spans the list;
   - the Weapon Simulator's two `role="tab"` buttons: `Button variant={on ? 'secondary' : 'ghost'} size="sm"`
     keeping `role="tab"` and `aria-selected`; delete the `tab` class helper.
6. **Pickers.** `WeaponPicker.svelte` and `CharacterDropdown.svelte` keep their structure, props,
   keyboard handling and ids; the trigger is `Button variant="outline" size="sm"`, the search or
   text box `Input`, the rows as in step 5. Their panels keep `bg-popover text-popover-foreground
   rounded-md border shadow-md`.
7. **Numbers.** Everywhere else in these files, an element that has `tabular-nums` gets the `num`
   utility instead when it is a table cell or a right-aligned figure, or `font-mono tabular-nums`
   when it must stay left-aligned or centred (the big figures of `hit-stats` and `sim-summary`).
   No bare `tabular-nums` is left.
8. **Imports.** Remove `inputCls` from every `styles` import in this directory; `labelCls`,
   `cardCls` and `headingCls` stay (they are layout, not controls).
9. **Script.** `web/scripts/calc-shots.cjs`: a select is no longer a native element, so each
   `getByTestId(id).selectOption({ label })` becomes a click on the trigger followed by
   `page.getByRole('option', { name: label }).click()`; radios (`hit-type-backstab`,
   `hit-defender-monster`) are clicked instead of `.check()`ed; `.check()` and `.fill()` on
   checkboxes and inputs stay.

Test ids. None added, none removed.

Decisions
- Selects become `SimpleSelect` although it changes how a script picks an option: U-001b offers no
  native-select wrapper, and one look for every select is the point of this card.
- List rows become ghost `Button`s rather than staying raw: the lint will ban raw `<button>` in
  these files once U-052b empties the legacy list.
- The pickers are not rebuilt on `popover` or `command`: their keyboard handling works and the
  Monsters tab's party picker shares `CharacterDropdown`.
- `labelCls`, `cardCls` and `headingCls` stay until the last importer of `styles.ts` outside this
  directory is converted (U-040a, U-042); U-052b step 8 deletes `styles.ts`.
- If a shared control lacks something this card needs, write `## Blocked` in the PR body naming the
  control and the prop; do not write a local replacement.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/controls.test.ts)` passes. `tools/guard.sh` passes.
- `grep -rnE "<(input|select|textarea|button)([ >/]|$)" web/src/lib/components/calc --include=*.svelte` prints nothing.
- `grep -rnE "inputCls|border-input" web/src/lib/components/calc --include=*.svelte` prints nothing.
- `grep -rn "tabular-nums" web/src/lib/components/calc --include=*.svelte | grep -v "font-mono"` prints nothing.
- The ids are all still there:
  `comm -23 <(git diff "$BASE" -- web/src/lib/components/calc | grep -E '^-' | grep -oE 'testid="[^"{]+"' | sort -u) <(git diff "$BASE" -- web/src/lib/components/calc | grep -E '^\+' | grep -oE 'testid="[^"{]+"' | sort -u)`
  prints nothing (no scratch file is written).
- `git diff --stat "$BASE" -- bin crates web/src/lib/components/calc/styles.ts web/src/lib/controls-legacy.ts` is empty.

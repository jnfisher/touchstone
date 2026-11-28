---
id: U-052b
title: Accessibility pass and the last hand-written controls
model: sonnet
phase: 7
depends: [U-052a, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044]
touches:
  - web/package.json
  - web/src/lib/a11y.test.ts
  - web/src/lib/controls-legacy.ts
  - web/src/lib/components/ui/hint/
  - web/src/lib/components/
  - web/src/routes/
  - web/src/app.css
  - web/scripts/
---

## Goal
The app is usable by keyboard and screen reader and stays that way: the Svelte compiler's
accessibility warnings fail the build, icon buttons are named, hints are real tooltips instead of
`title` attributes, every dialog is the shared one, the page has landmarks and a skip link, and
the legacy list of hand-written controls is empty. Closes the rest of F11 ("hand-written class
strings instead of shared controls") and the accessibility half of this card pair.

## Read
- `docs/ui-overhaul.md`: "Direction" (Controls), "Navigation" (keyboard shortcuts), "Detail
  views".
- `web/package.json` (`scripts.check`), `web/src/app.css` (the `prefers-reduced-motion` rule of
  U-001a).
- `web/src/lib/controls.test.ts` and `web/src/lib/controls-legacy.ts` (U-001b: the lint and the
  files it still excuses).
- `web/src/lib/components/ui/tooltip/` (all files), `ui/dialog/`, `ui/button/button.svelte`
  (sizes `icon`, `icon-xs`, `icon-sm`, `icon-lg`).
- `web/src/routes/+layout.svelte` (the shell of U-010b: both `<nav aria-label="Sections">`, the
  `<header>` and `<main id="main" tabindex="-1">` are already there; U-042 removed the bare
  layout `/map` used).
- The sites, found by step 1. When this card was written there were 83 `title=` attributes (69
  on HTML elements in 21 components, 2 on shared controls, the rest component props), 12
  hand-built `role="dialog"` overlays (`MenuDialogs.svelte`, `ResultsDialog`,
  `RouteDialog`, `map/LeadsHereDialog`, `map/PresetEditDialog`, `map/MapLegend`, and others) and
  7 `svelte-ignore a11y_*` comments (`SplitPane.svelte`, `map/MapGrid.svelte`,
  `map/MapView.svelte`, `calc/GearPlanCalc.svelte`, `calc/MonsterSimCalc.svelte`,
  `settings/SettingsDialog.svelte`, `map/PresetEditDialog.svelte`). Earlier cards have removed
  many; the greps are the truth.

## Do
1. **Survey** (keep the counts for the PR body):
   `cd web && npx svelte-check --tsconfig ./tsconfig.json --fail-on-warnings`,
   `grep -rn "svelte-ignore a11y" web/src`,
   `grep -rnE "<[a-z][a-z0-9]*[^>]*\stitle=" web/src --include=*.svelte | grep -v "components/ui/"`
   (a tag split over several lines escapes this grep; the test of step 10 finds those),
   `grep -rn 'role="dialog"' web/src --include=*.svelte | grep -v "components/ui/"`,
   and the list in `web/src/lib/controls-legacy.ts`.
2. **Warnings fail.** `web/package.json`: `"check": "svelte-kit sync && svelte-check --tsconfig
   ./tsconfig.json --fail-on-warnings"` (CI runs `npm run check`). Fix every warning at its
   cause:
   - a `<div>` or `<span>` with `onclick`: make it a `Button` (`variant="ghost"` or `link`), or,
     for a row or cell that must stay a container, give it `role`, `tabindex="0"` and an
     `onkeydown` that acts on Enter and Space;
   - a `<label>` without a control: wrap the control or use `for`/`id`;
   - an image or icon that carries meaning: `alt` or `aria-label`; a decorative one:
     `aria-hidden="true"`.
   `--fail-on-warnings` fails on every compiler warning, not only the a11y ones: fix the others
   at their cause too (an unused CSS selector is deleted; `state_referenced_locally` keeps the
   `svelte-ignore` it has today where reading the first value is the intent).
   A `svelte-ignore a11y_*` comment may stay in two cases only, each with the reason in
   parentheses inside the comment:
   - a scrollable region that must take focus to scroll by keyboard (a log, a long table):
     `a11y_no_noninteractive_tabindex`;
   - a surface whose keyboard path already exists and must not be doubled or moved: the map (its
     `<svg>` takes the mouse, the element around it takes the keys) and the split pane's
     `role="separator"` resize handle. These may name `a11y_no_noninteractive_tabindex`,
     `a11y_no_noninteractive_element_interactions`, `a11y_no_static_element_interactions` and
     `a11y_click_events_have_key_events`. Do not restructure them to silence the compiler:
     behaviour does not change in this card.
   No other a11y rule is ignored anywhere, and at most 6 such comments remain in `web/src`
   (4 when this card was written, once the dialogs of step 5 are rebuilt).
3. **Icon buttons are named.** Every `<Button>` whose `size` is `icon`, `icon-xs`, `icon-sm` or
   `icon-lg` has an `aria-label` that says what it does ("Close", "Reload the game data",
   "Remove filter").
4. **Hints.** New `web/src/lib/components/ui/hint/hint.svelte` and `index.ts` (`Root`, `Hint`):
   props `text: string`, `side: 'top' | 'right' | 'bottom' | 'left' = 'top'`, and a `children`
   snippet that receives the trigger props. It renders `Tooltip.Root`, `Tooltip.Trigger` with
   its `child` snippet calling `children(props)`, and `Tooltip.Content {side}` with the text.
   Use: `<Hint text="Reload the game data">{#snippet children(props)}<Button {...props}
   ...>...</Button>{/snippet}</Hint>`. `Hint` relies on the `Tooltip.Provider` the layout
   already wraps the app in. Then replace every `title=` attribute that reaches the DOM outside
   `ui/`: on an HTML element, on a shared control (`Button`, `Input`, `Textarea`, `Checkbox`,
   `Switch`, `SimpleSelect`, `Badge`, `Chip`, which spread it onto their element) and on a
   namespaced part (`<Tabs.Trigger title=...>`, `<Select.Trigger title=...>`):
   - on a control (button, input, chip, switch, select trigger, link): wrap it in `Hint`;
   - on a `<label>` or a table header that explains a field: move the text into a visible
     `text-muted-foreground text-xs` line under the control, or a `Hint` on the control;
   - on plain text that is only decoration or repeats the visible text: delete it.
   `title` as a prop of any other component (`<EmptyState title=...>`, `<Mark title=...>`,
   a tool frame's heading) and the `<title>` element are not affected.
5. **Dialogs.** Every hand-built overlay (`role="dialog"` outside `ui/`) is rebuilt on
   `ui/dialog` (`Dialog.Root` with `open` bound, `Dialog.Content`, `Dialog.Title`, and
   `Dialog.Description` or `aria-describedby={undefined}`), which brings the focus trap, Escape
   and focus return. Each keeps its `data-testid` on `Dialog.Content`. A window-level `keydown`
   handler that only closed such an overlay on Escape is deleted. A panel that is not modal (it
   has no backdrop and sits in the page beside what it explains: the map legend,
   `data-testid="map-legend"`) is not a dialog and does not become one: its root becomes
   `<section aria-label="...">` with the same label and test id, and its close control a
   `Button`.
6. **Skip link.** In `+layout.svelte` the first focusable element becomes `<a href="#main"
   class="bg-background text-foreground sr-only focus:not-sr-only focus:fixed focus:top-2
   focus:left-2 focus:z-[80] focus:rounded-md focus:border focus:px-3 focus:py-1.5">Skip to
   content</a>`. The landmarks themselves are U-010b's and are not rewritten here: check that
   `<main id="main" tabindex="-1">`, the two `<nav aria-label="Sections">` and the top bar's
   `<header>` are still there (the test of step 10 does), and put back one that a later card
   dropped.
7. **Counts are announced.** Every element with `data-testid="count"` (the "n of m" beside a
   list) gets `aria-live="polite"`.
8. **The last hand-written controls.** Set `LEGACY_CONTROL_FILES` in
   `web/src/lib/controls-legacy.ts` to `[]`, run `npx vitest run src/lib/controls.test.ts`, and
   migrate every file it names to the shared controls: `<input>` to `Input` (`numeric` for a
   number box), `<textarea>` to `Textarea`, `<select>` to `SimpleSelect` (option values as
   strings), `<input type="checkbox">` to `Checkbox` inside a `<label class="flex items-center
   gap-1.5">`, `<input type="radio">` groups to `RadioGroup`, `<button>` to `Button` (`outline`
   `sm` for a plain button, `link` for a text link, `ghost` `icon-sm` for an icon), and any
   class string containing `border-input` to the component that replaces it. Delete
   `web/src/lib/components/calc/styles.ts`'s `inputCls` (and the file, if nothing else in it is
   still imported: U-041b left `labelCls`, `cardCls` and `headingCls` for the files outside
   `components/calc/` that this step converts). Keep every `data-testid`, `aria-label` and `disabled` condition on the
   replacement.
9. **Motion.** Confirm `app.css` still has the `prefers-reduced-motion` rule of U-001a; add it
   back (same text as in `tasks/U-001a-theme-tokens.md` step 6) if a later card dropped it.
10. **Test** `web/src/lib/a11y.test.ts` (new source lint; sources through
    `import.meta.glob('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true })`,
    skipping `/src/lib/components/ui/`, with `<!-- -->` comments removed except in the first
    case). It needs a tag scanner, because attributes hold `=>` and `{...}`: from a `<Name`
    start, read to the `>` that closes the tag at brace depth 0 and outside quotes. Cases:
    - `a11y ignores are rare and explained`: every `svelte-ignore a11y` comment in any file
      names only rules from the four of step 2 and contains a `(` reason `)`, and there are at
      most 6 of them.
    - `icon buttons have a name`: every `<Button` tag with `size="icon`... has `aria-label`.
    - `no title attribute on elements`: no tag whose name starts with a lower-case letter,
      contains a `.` (a namespaced part) or is one of `Button`, `Input`, `Textarea`,
      `Checkbox`, `Switch`, `SimpleSelect`, `Badge`, `Chip` has a `title=` attribute.
    - `dialogs are the shared dialog`: no file contains `role="dialog"`.
    - `the shell has landmarks`: `/src/routes/+layout.svelte` contains `href="#main"`,
      `id="main"` and `aria-label="Sections"`.
    - `counts are live`: every tag with `data-testid="count"` has `aria-live`.
    - `reduced motion is honoured`: `app.css` (through `../app.css?raw`, which gives the
      source because of the `test.css.include` line U-001a put in `web/vite.config.ts`;
      without that line Vitest hands back an empty string) contains `prefers-reduced-motion`.
    - `no legacy controls left`: `LEGACY_CONTROL_FILES` has length 0.

Constraints that bite here:
- Behaviour, values and MME text do not change; this card changes markup, names and focus.
- data-testid: every existing id is kept on the element that replaces the old one (a dialog's id
  moves to `Dialog.Content`; a native control's id goes to the shared control, which passes it
  through). `web/scripts/*.cjs` that drive a migrated native `<select>` with `selectOption`
  (grep `selectOption` under `web/scripts/`) are changed to click the trigger by its test id
  and then the option by role and name; those scripts run only in the manual tools workflow.
- Shared controls, theme tokens, Svelte 5 runes, TypeScript strict. No new dependency.
- U-050, U-051 and U-052a ran before this card (the sweeps of this wave are chained through
  `depends`), so their components (`components/state/`, the sheet mode of `SplitPane`) are part
  of what is checked here: keep each edit to the element it concerns.
- If the legacy list of step 8 names more than 25 files, migrate them in the list's order, stop
  at 25, leave the rest in `LEGACY_CONTROL_FILES`, skip the `no legacy controls left` case with
  `it.todo`, and write `## Blocked` in the PR body with the remaining files (docs/plan.md, "How
  agents work").

Decisions
- The compiler's own a11y lints are the gate (`--fail-on-warnings`), not a browser audit: PR CI
  has no browser, and a rule that runs on every PR does more than one audit.
- `title` attributes go: they do not show on keyboard focus or touch. One `Hint` wrapper keeps
  the replacement to three lines a site.
- The only a11y ignores allowed are the focusable scroll region and the two surfaces whose
  keyboard path lives on another element (the map, the resize handle): correct practice that
  the compiler cannot see, and rebuilding them here would change behaviour. The cap of 6 keeps
  the exception from spreading.
- The map legend stops claiming to be a dialog instead of becoming a modal one: a modal legend
  would cover the map it is the key to.
- The absolute lints (no `title=`, no hand-built dialog, no legacy control) need every card
  that writes UI merged first, hence `depends` adds U-021, U-022, U-032, U-034b and U-044 to
  the brief's list. The phase 8 cards that touch the web (A-003b, A-003c) may merge later and
  are held to the same lints.
- Token values are not changed here. The build notes in `tasks/STATUS.md` record that the
  control border (`--input`) is about 1.3:1 against the page; the brief fixes that token's
  value, so changing it is John's call (list it under `## Follow-ups`, do not edit
  `tokens.test.ts`).
- Sign or icon beside a better/worse colour, and met/unmet marks, belong to the detail and
  filter cards (U-020c, U-030a, U-031, U-032) that draw them; this card does not re-audit them.
- An axe run in a real browser belongs with the screenshot check (U-053, manual workflow).

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass, with `check` now
  failing on warnings (`grep -c "fail-on-warnings" web/package.json` prints `1`).
- `cd web && npx vitest run src/lib/a11y.test.ts src/lib/controls.test.ts src/lib/wording.test.ts` passes.
- `grep -rn 'role="dialog"' web/src --include=*.svelte | grep -v "components/ui/"` prints nothing.
- `grep -rnE "<[a-z][a-z0-9]*[^>]*\stitle=" web/src --include=*.svelte | grep -v "components/ui/"` prints nothing.
- `grep -rn "border-input" web/src --include=*.svelte --include=*.ts | grep -v "components/ui/"` prints nothing.
- `grep -rn "svelte-ignore a11y" web/src --include=*.svelte | grep -v "("` prints nothing, and
  `grep -rn "svelte-ignore a11y" web/src --include=*.svelte | wc -l` prints at most `6`.
- `grep -rnE "<(Button|Input|Textarea|Checkbox|Switch|SimpleSelect|Badge|Chip|[A-Z][A-Za-z]*\.[A-Za-z]+)\b[^>]*\stitle=" web/src --include=*.svelte | grep -v "components/ui/"` prints nothing.
- `tools/guard.sh` passes.

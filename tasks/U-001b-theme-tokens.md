---
id: U-001b
title: Shared form controls and the control lint
model: sonnet
phase: 7
depends: [U-001a]
touches:
  - web/src/lib/components/ui/input/
  - web/src/lib/components/ui/textarea/
  - web/src/lib/components/ui/checkbox/
  - web/src/lib/components/ui/switch/
  - web/src/lib/components/ui/radio-group/
  - web/src/lib/components/ui/select/
  - web/src/lib/components/ui/badge/
  - web/src/lib/components/ui/chip/
  - web/src/lib/components/ui/skeleton/
  - web/src/lib/components/ui/button/button.svelte
  - web/src/lib/controls.test.ts
  - web/src/lib/controls-legacy.ts
---

## Goal
The form half of the shared control set exists under `web/src/lib/components/ui/` (input,
textarea, checkbox, switch, radio-group, select, badge, chip, skeleton), and a Vitest lint fails
when a component outside `ui/` writes a raw `<input>`, `<select>`, `<textarea>` or `<button>` or
a hand-written control class, with today's offenders listed as legacy. Second third of U-001
(overlays are U-001c); closes the "native blue checkboxes and selects, hand-written class
strings" part of F11 for new code.

## Read
- `docs/ui-overhaul.md`: "Direction" (Controls, Type), "Lists and filters" (what chips are for).
- `web/src/lib/components/ui/button/button.svelte` and `index.ts`: the house pattern (module
  script with `tv` variants, `cn`, `WithElementRef`, `data-slot`, `...restProps`, index that
  exports `Root` and a named alias).
- `web/src/lib/components/ui/tabs/tabs-trigger.svelte` and
  `ui/dropdown-menu/dropdown-menu-content.svelte`: how a bits-ui primitive is wrapped.
- `web/src/lib/utils.ts` (`cn`, `WithElementRef`, `WithoutChildrenOrChild`).
- `web/node_modules/bits-ui/dist/bits/{checkbox,switch,radio-group,select}/components/*.d.ts`
  for prop types, and `web/node_modules/bits-ui/dist/internal/attrs.js`: the primitives set
  `data-state="checked" | "unchecked" | "open" | "closed"`, so state styles are written
  `data-[state=checked]:...`.
- `web/src/lib/components/calc/styles.ts` and `calc/Field.svelte`: the hand-written classes this
  replaces (do not edit them here).

## Do
Every component: Svelte 5 runes, TypeScript strict, colours only from theme tokens, `ref =
$bindable(null)`, `class` merged with `cn`, a `data-slot` attribute named after the file, and
`...restProps` spread onto the interactive element so `data-testid`, `aria-*` and event handlers
passed by a caller land on it. Control height is `h-8` (the default button), radius `rounded-md`,
focus is `focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3`, disabled is
`disabled:cursor-not-allowed disabled:opacity-50`. Each directory has an `index.ts` exporting
`Root` plus the named aliases given below. Hand-write the files (the shadcn-svelte CLI needs a
registry the session may not reach).

1. `ui/input/input.svelte`, `index.ts` (`Root`, `Input`). Props: `HTMLInputAttributes` with
   `value = $bindable()`, plus `numeric?: boolean` (adds the `num` class from U-001a: mono,
   tabular, right-aligned). Classes: `border-input bg-background placeholder:text-muted-foreground
   aria-invalid:border-destructive h-8 w-full min-w-0 rounded-md border px-2 text-sm outline-none
   dark:bg-input/30` plus the shared focus and disabled classes.
2. `ui/textarea/textarea.svelte`, `index.ts` (`Root`, `Textarea`). `HTMLTextareaAttributes`,
   `value = $bindable()`. As the input with `min-h-16 py-1.5` and no fixed height.
3. `ui/checkbox/checkbox.svelte`, `index.ts` (`Root`, `Checkbox`). Wraps bits-ui
   `Checkbox.Root`; `checked = $bindable(false)`, `indeterminate = $bindable(false)`. A `size-4`
   box, `rounded-[4px] border border-input bg-background`; checked and indeterminate are
   `bg-primary text-primary-foreground border-primary`. The mark is
   `@lucide/svelte/icons/check` (or `minus` when indeterminate) at `size-3`.
4. `ui/switch/switch.svelte`, `index.ts` (`Root`, `Switch`). bits-ui `Switch.Root` and
   `Switch.Thumb`; `checked = $bindable(false)`. Track `h-[1.15rem] w-8 rounded-full`,
   `bg-input` unchecked and `bg-primary` checked; thumb `size-4 rounded-full bg-background`,
   `bg-primary-foreground` when checked, moved with `translate-x`.
5. `ui/radio-group/radio-group.svelte`, `radio-group-item.svelte`, `index.ts` (`Root`, `Item`,
   `RadioGroup`, `RadioGroupItem`). bits-ui `RadioGroup.Root` (`value = $bindable('')`, `grid
   gap-2`) and `RadioGroup.Item`: a `size-4 rounded-full border border-input` circle whose
   checked state shows a `size-2 rounded-full bg-primary` dot and `border-primary`.
6. `ui/select/`: `select-trigger.svelte`, `select-content.svelte`, `select-item.svelte`,
   `select-group.svelte`, `select-group-heading.svelte`, `select-separator.svelte`,
   `simple-select.svelte`, `index.ts`. The index exports `Root` (bits-ui `Select.Root`
   re-exported), `Trigger`, `Content`, `Item`, `Group`, `GroupHeading`, `Separator`,
   `SimpleSelect`. `Group` and `GroupHeading` wrap `Select.Group` and `Select.GroupHeading`
   (heading `px-2 py-1 text-xs font-medium text-muted-foreground`). bits-ui 2.20 has no
   `Select.Separator`: `select-separator.svelte` is a plain `<div data-slot="select-separator"
   aria-hidden="true">` with `bg-border -mx-1 my-1 h-px`.
   - Trigger: looks like the input (`h-8`, border, `px-2`, `text-sm`, `justify-between`) with
     `@lucide/svelte/icons/chevron-down` (`size-4 text-muted-foreground`) at the end; prop
     `size?: 'default' | 'sm'` (`sm` is `h-7 text-xs`).
   - Content: inside `Select.Portal`, `bg-popover text-popover-foreground rounded-md border
     shadow-md z-50 max-h-(--bits-select-content-available-height)
     min-w-(--bits-select-anchor-width) overflow-y-auto p-1`, with `Select.ScrollUpButton`,
     `Select.Viewport` and `Select.ScrollDownButton` inside; `sideOffset = 4`.
   - Item: `rounded-sm px-2 py-1 text-sm data-highlighted:bg-accent
     data-highlighted:text-accent-foreground data-disabled:opacity-50`, a `check` icon at the end
     when selected (the `selected` snippet argument of `Select.Item`).
   - `SimpleSelect` is the drop-in for a native `<select bind:value>`. Props:
     `value = $bindable('')` (string), `options: { value: string; label: string; disabled?:
     boolean }[]`, `placeholder?: string` (default `''`), `disabled?: boolean`, `size?: 'default'
     | 'sm'`, `class?: string` (the trigger's), `onValueChange?: (value: string) => void`; every
     other prop (`aria-label`, `data-testid`, `id`) goes to the trigger. It renders
     `Root type="single"`, the trigger showing the selected option's label (or the placeholder in
     `text-muted-foreground`), and one `Item` per option.
7. `ui/badge/badge.svelte`, `index.ts` (`Root`, `Badge`, `badgeVariants`). A `<span>` (an `<a>`
   when `href` is given), `inline-flex h-5 items-center gap-1 rounded-md border px-1.5 text-xs
   font-medium whitespace-nowrap`. `variant`: `default` (`bg-muted text-foreground
   border-transparent`), `outline` (`text-muted-foreground`), `streak` (`bg-primary/15
   text-primary border-primary/40`), `positive`, `destructive`, `info`, `warning` (each
   `bg-<token>/15 text-<token> border-transparent`).
8. `ui/chip/chip.svelte`, `index.ts` (`Root`, `Chip`). The pill of the filter bar. Props:
   `HTMLButtonAttributes` plus `pressed?: boolean`, `count?: number`, `onremove?: () => void`,
   `removeLabel?: string` (default `'Remove'`), `children`.
   - Without `onremove` it is one `<button type="button" data-slot="chip"
     aria-pressed={pressed}>`: `inline-flex h-7 items-center gap-1.5 rounded-full border
     px-2.5 text-xs font-medium`, `border-border bg-background text-foreground hover:bg-muted`
     at rest, `border-primary bg-primary/15 text-foreground` when pressed. `count`, when
     defined, follows the label in a `<span data-slot="chip-count">` with `num
     text-muted-foreground`.
   - With `onremove` the root is a `<span data-slot="chip">` with the same pill classes holding
     the label button (it takes `restProps` and `children`) and a second `<button type="button"
     data-slot="chip-remove" aria-label={removeLabel}>` with `@lucide/svelte/icons/x` at
     `size-3` that calls `onremove` and stops the click from reaching the label button.
9. `ui/skeleton/skeleton.svelte`, `index.ts` (`Root`, `Skeleton`). A `<div
   data-slot="skeleton" aria-hidden="true">` with `bg-muted animate-pulse rounded-md`; size comes
   from the caller's `class`.
10. `ui/button/button.svelte`: the `link` variant becomes `text-info underline-offset-4
    hover:underline` (links to records are `--info`; the streak is for selected and primary).
    Nothing else in the file changes.
11. **The lint.** `web/src/lib/controls-legacy.ts` exports
    `export const LEGACY_CONTROL_FILES: readonly string[] = [...]`, sorted paths in the form
    `/src/lib/components/CompareTab.svelte`. `web/src/lib/controls.test.ts` loads every source
    with `import.meta.glob('/src/**/*.{svelte,ts}', { query: '?raw', import: 'default', eager:
    true })`, drops `*.test.ts`, everything under `/src/lib/components/ui/` and the two lint
    files themselves, strips `<!-- ... -->` comments, and has three cases:
    - `no raw controls outside ui/`: no `.svelte` file that is not in `LEGACY_CONTROL_FILES`
      matches `/<(input|select|textarea|button)[\s>/]/`. The failure message lists the files.
    - `no hand-written control classes outside ui/`: no file (`.svelte` or `.ts`) that is not in
      `LEGACY_CONTROL_FILES` contains `border-input`.
    - `the shared controls exist`: `Object.keys(import.meta.glob('/src/lib/components/ui/*/index.ts'))`
      includes an index for each of `button`, `input`, `textarea`, `checkbox`, `switch`,
      `radio-group`, `select`, `badge`, `chip`, `skeleton` (U-001c checks its own directories in
      its own test file; do not list them here).
    Fill `LEGACY_CONTROL_FILES` by running the test with an empty list and listing exactly the
    files it names (42 `.svelte` files and `calc/styles.ts` when this card was written; cards
    merged since may have removed some). Each failure message ends with "use the shared controls
    in $lib/components/ui". The glob gives source
    text: vite-plugin-svelte leaves `?raw` requests to Vite, and `@sveltejs/kit` already pulls
    in the `vite/client` types for `import.meta.glob`.

Constraints that bite here:
- Do not migrate any existing component in this card. Each later card rebuilds its own area on
  these controls; U-052b empties `LEGACY_CONTROL_FILES`. A later card never needs to edit the
  list: a listed file that is deleted or cleaned simply stays listed until then.
- No raw colours (`bg-black`, hex, `rgb(`) in the new files.
- No data-testid is added or removed; the new components pass a caller's `data-testid` through.
  No existing test changes.

Decisions
- `textarea` and `radio-group` are added to the brief's list: the lint bans raw `<textarea>`
  and `<input type="radio">`, so a shared version of each has to exist.
- `SimpleSelect` exists so that a card can replace a native `<select bind:value>` in one line;
  option values are strings (callers convert numbers).
- `chip` is not a shadcn component; its shape is fixed here (facet toggle with a count, or a
  removable pill) because U-013 and U-020 both build on it.
- The lint keys on raw elements and `border-input`, not on class counts: it has no false
  positives on layout classes and needs no per-file numbers that parallel cards would fight
  over.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/controls.test.ts` passes with the three cases.
- `for d in input textarea checkbox switch radio-group select badge chip skeleton; do test -f web/src/lib/components/ui/$d/index.ts || echo "missing $d"; done` prints nothing.
- `grep -rnE "bg-black|bg-white|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/ui/{input,textarea,checkbox,switch,radio-group,select,badge,chip,skeleton}` prints nothing.
- `grep -c 'link: "text-info underline-offset-4 hover:underline"' web/src/lib/components/ui/button/button.svelte`
  prints `1`, and `git diff main -- web/src/lib/components/ui/button/button.svelte | grep -c "^[-+][^-+]"`
  prints `2` (one line out, one line in: the `default` variant's `text-primary-foreground` stays).
- `git diff --name-only main -- web/src/lib/components ':!web/src/lib/components/ui'` prints nothing.
- `tools/guard.sh` passes.

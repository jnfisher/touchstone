---
id: U-013
title: Filter bar component
model: sonnet
phase: 7
depends: [U-001b, U-001c]
touches:
  - web/src/lib/components/filter/model.ts            # new
  - web/src/lib/components/filter/model.test.ts       # new
  - web/src/lib/components/filter/FilterBar.svelte    # new
  - web/src/lib/components/filter/FacetChips.svelte   # new
  - web/src/lib/components/filter/FilterPills.svelte  # new
  - web/src/lib/components/filter/FilterFields.svelte # new
  - web/src/lib/components/filter/index.ts            # new
  - web/src/lib/components/filter/filter.test.ts      # new
---

## Goal
One toolbar that every list will use, under `web/src/lib/components/filter/`: title and count,
quick search, facet chips with counts, a "+ Filter" popover, each active filter as a removable
pill, and "Clear all". It is driven by a list of filter definitions and a plain values object,
and the same definitions turn the values into a query string and back. Nothing is mounted here:
U-020b mounts it on the item lists and U-021 on monsters and spells. Closes the component half of
F3 and the `*Title*` part of F12.

## Read
- `docs/ui-overhaul.md`: "Lists and filters" (all of it), "Navigation" (the last paragraph: query
  string, the `/` shortcut), "Direction" (**Controls**).
- `tasks/U-010b-app-shell.md` "Do" items 7 and 8 (the `/` key and `data-list-filter`) and
  `tasks/U-011b-record-urls.md` "Do" items 1 and 5 (`q`, `sort` and `sel` are the list's own
  parameters; a filter def's `param` must not be one of them).
- `tasks/U-001b-theme-tokens.md` "Do" items 1, 4, 6 and 8 and `tasks/U-001c-theme-tokens.md` "Do"
  item 1: the props of `Input` (`numeric`), `Switch`, `SimpleSelect`, `Chip` (`pressed`, `count`,
  `onremove`, `removeLabel`) and `Popover` (`Root`, `Trigger`, `Content`). Then the files
  themselves under `web/src/lib/components/ui/{input,switch,select,chip,popover,button}/`.
- `web/src/lib/controls.test.ts` (U-001b): the lint that fails on a raw `<input>`, `<select>`,
  `<textarea>` or `<button>` and on `border-input` outside `ui/`. The new files must pass it
  without being added to `controls-legacy.ts`.
- `web/src/lib/components/ExplorerView.svelte`: only the toolbar markup that starts at `<h2 ...
  data-testid="title">` (the title, the `count` span and the search input, whose `data-testid`s
  `title` and `count` this component takes over). Do not edit the file.
- `web/src/lib/map.test.ts` lines 1-40: how a component is rendered to HTML in Vitest with
  `render` from `svelte/server`.

## Do
Constraints that bite here: web only; Svelte 5 runes; TypeScript strict; shared controls only (no
raw control elements, no hand-written control classes); colours from theme tokens; labels are
words (no MME shorthand, no `*Title*`, no 9999). Do not edit any existing file.

1. **`model.ts`** (pure TypeScript, no Svelte, no DOM). Exactly these exports:
   ```ts
   export type FilterValue = boolean | number | string | string[] | null;
   export type FilterValues = Record<string, FilterValue>;
   export interface FilterOption { value: string; label: string }
   export interface FilterDef {
     id: string;                       // key in FilterValues, unique in a list
     param: string;                    // query-string key, unique in a list
     kind: 'facet' | 'toggle' | 'number' | 'select' | 'text';
     label: string;
     hint?: string;                    // one line under the field in the popover
     group?: string;                   // heading in the popover; defs without one come first
     options?: FilterOption[];         // facet and select
     multiple?: boolean;               // facet only: several values at once
     min?: number;                     // number only
     max?: number;
     placeholder?: string;             // number and text; the default for number is 'no limit'
     needs?: string;                   // id of a def that must be active for this one to count
     pillOf?: string;                  // id of the def whose pill shows this one (no pill of its own)
     place?: 'bar' | 'custom';         // 'custom': not drawn or cleared by the bar; its owner draws it
     pill?: (value: FilterValue, values: FilterValues) => string;
   }
   ```
   The value that filters nothing ("off") is fixed by kind: facet with `multiple` `[]`, facet
   without `''`, toggle `false`, number `null`, select `''`, text `''`.
   - `offValue(def): FilterValue`; `emptyValues(defs): FilterValues` (every def at off).
   - `isActive(defs, values, id): boolean`: the value is not off (arrays compare by content, a
     text of only spaces is off) and, when the def has `needs`, that def is active too.
   - `setValue(defs, values, id, value): FilterValues`: a new object with that value normalised:
     number is truncated to a whole number and clamped to `min`/`max` (a string is trimmed and
     read with `Number`; `NaN`, `''`, a blank string and `null` give `null`, so `0` is a value
     and blank is "no limit"); select and single facet keep the value only if `options` is
     empty or lists it, `''` otherwise; a multiple facet keeps listed values in `options` order
     (every value when `options` is empty); toggle is `value === true`; text keeps a string as
     typed and turns anything else into `''`. An unknown `id` returns `values` unchanged.
   - `toggleFacet(def, current, value): FilterValue`: single: `value` or `''` when it was already
     chosen; multiple: add or remove, in `options` order.
   - `pills(defs, values): { id: string; text: string }[]`: one per active def whose kind is not
     `facet`, that has no `pillOf` and whose `place` is not `'custom'`, in `defs` order. Text is
     `def.pill(value, values)` when given, else by kind: toggle `label`; number `` `${label}
     ${value}` ``; select `` `${label}: ${option label}` ``; text `` `${label}: ${value}` ``.
   - `clearOne(defs, values, id)`: that def and every def whose `pillOf` or `needs` is `id` go
     back to off. `clearAll(defs, values)`: every def whose `place` is not `'custom'` goes back to
     off; custom ones keep their value.
   - `activeCount(defs, values)`: active defs whose `place` is not `'custom'` and that have no
     `pillOf`.
   - `toQuery(defs, values): Record<string, string>`: one entry per active def, keyed by `param`:
     toggle `'1'`, number `String(n)`, select the value, text the trimmed value, single facet
     the value, multiple facet the values joined with `,`. Inactive defs give no entry.
   - `fromQuery(defs, get: (param: string) => string | null): FilterValues`: the inverse, through
     `setValue`, so a damaged or foreign value falls back to off: a missing param is off; a
     toggle is on only for `'1'`; a multiple facet splits on `,`; number, select, single facet
     and text hand the string to `setValue`. `fromQuery(defs, (p) =>
     new URLSearchParams(q).get(p))` is how a page calls it.
   - `ownParams(defs): string[]`: the `param` of every def (a page removes exactly these before
     writing the new ones, so `q`, `sort` and whatever else U-011 keeps in the URL survive).
2. **`FacetChips.svelte`.** Props `{ def: FilterDef; value: FilterValue; counts?: Record<string,
   number>; onchange: (value: FilterValue) => void }`. A `<div role="group" aria-label={def.label}
   data-testid="facet-{def.id}">` of `Chip`s: first "All" (`data-testid="facet-{def.id}-all"`,
   pressed when the value is off, click sets off), then one per option
   (`data-testid="facet-{def.id}-{option.value}"`, `pressed`, `count={counts?.[option.value]}`,
   click calls `onchange(toggleFacet(...))`). When `counts` is given, an option whose count is 0
   or missing is not drawn unless it is chosen. `flex flex-wrap items-center gap-1.5`.
3. **`FilterPills.svelte`.** Props `{ pills: { id: string; text: string }[]; onremove: (id:
   string) => void }`. One `Chip` per pill with `onremove`, `removeLabel="Remove filter: {text}"`
   and `data-testid="filter-pill-{id}"`. Draws nothing when `pills` is empty.
4. **`FilterFields.svelte`** (the popover's content). Props `{ defs: FilterDef[]; values:
   FilterValues; onchange: (id: string, value: FilterValue) => void }`. It draws the defs whose
   kind is not `facet` and whose `place` is not `'custom'`, grouped by `group` in first-seen order
   (ungrouped first, then each group under a `text-xs font-medium text-muted-foreground` heading),
   in a `grid gap-2` inside `max-h-[70vh] overflow-y-auto`. Each field is a `<label
   data-testid="filter-field-{id}">` with the def's label, the control, and the hint in
   `text-xs text-muted-foreground`: toggle `Switch`; number `Input numeric inputmode="numeric"`
   with the placeholder (blank is "no limit"; the field sends `null` for blank); select
   `SimpleSelect` with `placeholder="Any"` and a first option `{ value: '', label: 'Any' }`
   before the def's own (choosing it is how a select goes back to off); text `Input`. Each
   control shows the value from `values` and calls `onchange(def.id, ...)` with what was typed
   or chosen (`oninput` for the inputs, `onCheckedChange` for the switch, `onValueChange` for
   the select); normalising is the bar's job, through `setValue`. A def whose `needs` is not
   active is drawn `disabled`.
5. **`FilterBar.svelte`.** Props:
   ```ts
   {
     title: string; shown: number; total: number;
     ready?: boolean;                               // default true; the count is drawn only when ready
     search?: string;                               // $bindable('')
     onsearch?: (text: string) => void;             // every keystroke in the search box
     onclear?: () => void;                          // "Clear all" was pressed (after the values were cleared)
     defs?: FilterDef[];                            // default []
     values?: FilterValues;                         // default {}
     counts?: Record<string, Record<string, number> | undefined>;   // by facet def id
     onchange?: (next: FilterValues) => void;
     lead?: Snippet; actions?: Snippet; children?: Snippet;
   }
   ```
   Root `<div data-testid="filter-bar" data-active={activeCount(...) > 0} class="flex flex-col
   gap-1.5">`.
   - Row one (`flex flex-wrap items-center gap-x-3 gap-y-1`): `<h2 data-testid="title"
     class="text-base font-semibold">{title}</h2>` (never starred); `<span data-testid="count"
     class="num text-sm text-muted-foreground">` reading `` `${shown.toLocaleString('en-US')} of
     ${total.toLocaleString('en-US')}` `` when `ready`, empty otherwise (two scripts read this
     text); the quick search `Input type="search" placeholder="Search..." aria-label="Search
     {title}" data-testid="list-search" data-list-filter class="w-56"` showing `search`, whose
     `oninput` sets `search` and calls `onsearch` (the bare `data-list-filter` attribute is what
     the shell's `/` shortcut focuses, U-010b; the placeholder stays `Search...` because five
     scripts under `web/scripts/` find the box by it); `{@render lead?.()}`; when a def
     that `FilterFields` would draw exists, a `Popover` whose trigger is `Button variant="outline"
     size="sm" data-testid="filter-add"` reading "+ Filter" and whose content
     (`data-testid="filter-popover"`, `align="start"`, `class="w-80"`) is `FilterFields`. Write
     the trigger with the `child` snippet (`<Popover.Trigger>{#snippet child({ props })}<Button
     {...props} ...>+ Filter</Button>{/snippet}</Popover.Trigger>`), the way
     `web/src/lib/components/character/EquipPanel.svelte` writes its dropdown trigger: without
     it the trigger renders its own button around the `Button`. Then
     `FilterPills`; when `activeCount(...) > 0` or `search` is not empty, a `Button
     variant="ghost" size="sm" data-testid="filter-clear"` "Clear all" that empties `search`
     (calling `onsearch('')`), calls `onchange(clearAll(...))` and then `onclear`; then `<div
     class="ml-auto flex items-center gap-2">{@render actions?.()}</div>`.
   - Row two, only when a facet def exists: one `FacetChips` per facet def, in a `flex flex-wrap
     items-center gap-x-4 gap-y-1.5`, each given `counts?.[def.id]`.
   - `{@render children?.()}` last.
   - Every change calls `onchange` with the whole next values object (`setValue`, `clearOne`,
     `clearAll`); the component keeps no copy of the values.
   - Keys: Escape inside the search input clears it when it has text (and calls `onsearch('')`).
     The `/` shortcut is the shell's (U-010b): it focuses the element that carries
     `data-list-filter`, so this component adds no window listener.
6. **`index.ts`** exports `FilterBar`, `FacetChips`, `FilterPills`, `FilterFields` and everything
   from `model.ts`.
7. **Tests.**
   - `model.test.ts`, with one sample `defs` holding every kind (a multiple facet `slot`, a single
     facet `kind`, a toggle, a number with `min: 0, max: 999`, a select, a text, a select with
     `needs` and `pillOf` pointing at the number, and a `place: 'custom'` number `ahead`):
     `everything starts off`; `setValue clamps numbers and drops unknown options`; `a select with
     no options yet keeps its value` (options arrive later from the server); `a def that needs
     another is inactive until that one is active`; `toggleFacet toggles single and multiple`;
     `pills use the def's wording or the default by kind` (and no pill for facets, `pillOf` and
     custom defs); `clearOne also clears what hangs on it`; `clearAll leaves custom defs alone`;
     `toQuery writes only active defs` (exact object for a mixed sample); `fromQuery reads them
     back` (`fromQuery(defs, get)` of `toQuery`'s result equals the values, for the sample) and
     `fromQuery survives junk` (`slot=nope,head` gives `['head']`; `max=abc` and `max=` give
     `null`; `max=-5` gives `0`, the clamp; `max=0` gives `0`; a toggle with `yes` is off; an
     unknown param changes nothing); `zero is a value, blank is no limit` (`setValue` with `0`,
     `'0'`, `''`, `'  '`, `null`); `text keeps what was typed and the address gets it trimmed`;
     `ownParams lists every param`.
   - `filter.test.ts`: with `render` from `svelte/server`: `facet chips show counts and hide
     empty options` (HTML of `FacetChips` contains `facet-slot-all`, `facet-slot-head`, the count
     `41`, and not `facet-slot-eyes` when its count is 0); `pills carry remove buttons` (HTML of
     `FilterPills` contains `filter-pill-max` and `Remove filter:`; an empty list renders no
     `filter-pill-`). And one source check: the text of
     `./FilterBar.svelte?raw` contains each of `data-testid="filter-bar"`, `data-testid="title"`,
     `data-testid="count"`, `data-testid="list-search"`, `data-list-filter`,
     `data-testid="filter-add"` and `data-testid="filter-clear"`, and does not contain
     `*{title}*` or `svelte:window`. (If `svelte-check` cannot type `?raw`, add
     `/// <reference types="vite/client" />` as the first line.)

Decisions
- The bar holds no state and knows no list: definitions and values in, the next values out. The
  list (U-020b, U-021) owns the values, the query string and the request.
- A facet's choice shows on its chips, so facets make no pill; "Clear all" clears them too.
- Counts are given by the caller (the server counts them, U-020a), and an option with no rows is
  hidden rather than drawn disabled.
- `place: 'custom'` exists for "Usable by" and its levels ahead (U-020b): they are in the query
  string but are drawn by their own pill and are not removed by "Clear all".
- "Clear all" clears the list's filters and the search box, and tells the list (`onclear`) so
  it can drop the grid's column filters too; it takes over from the "Clear all filters" button
  U-010a put on the global filter bar.
- The search box is not debounced here; the list decides when the text reaches the address
  (U-011b's 200 ms timer).
- `FilterBar` itself is checked by source text, not rendered, because its popover is a bits-ui
  portal; the two pure pieces are rendered.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/components/filter src/lib/controls.test.ts` passes, with the
  cases named in step 7.
- `ls web/src/lib/components/filter` lists the eight files of `touches`.
- `grep -rnE "<(input|select|textarea|button)[ >/]|border-input" web/src/lib/components/filter`
  prints nothing.
- `grep -rnE "#[0-9a-fA-F]{6}\b|rgba?\(|bg-(black|white)" web/src/lib/components/filter` prints
  nothing.
- `grep -c 'placeholder="Search\.\.\."' web/src/lib/components/filter/FilterBar.svelte` prints
  `1`, and `grep -c "snippet child" web/src/lib/components/filter/FilterBar.svelte` prints `1`.
- `git diff --name-only "$BASE" | grep -v "^web/src/lib/components/filter/"` and
  `git status --porcelain -- web bin crates docs fixtures | grep -v " web/src/lib/components/filter/"`
  print nothing.
- `tools/guard.sh` passes.

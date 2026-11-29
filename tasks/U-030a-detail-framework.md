---
id: U-030a
title: Detail framework (the view and its parts)
model: opus
phase: 7
depends: [U-004a, U-004b, U-001b, U-011a]
touches:
  - web/src/lib/components/detail/
  - docs/design.md
---

## Goal
One anatomy for every record exists as components under `web/src/lib/components/detail/`: a
`DetailView` that lays out header, action row, stat tiles, sections and grouped sources from the
typed fields of `/api/detail`, the parts it is made of, and a registry that lets each kind add its
own tiles, actions and sections by dropping two files into `kinds/`. Nothing is mounted yet
(U-030b does that). First half of U-030; with U-030b it closes the framework part of F5 and F8.

## Read
- `docs/ui-overhaul.md`: "Detail views", "Direction" (accent, semantic colours, Type, Controls),
  "Navigation" (record URLs).
- `tasks/U-004a-detail-api.md`: "Response shape" only.
- `web/src/lib/detail.ts` whole (`Pane`, `PaneKind`, `PaneRow`, `PaneLine`, `LineCell`,
  `RefTarget`, `Source`, `SourceGroup`, `CompareBlock`, `Requirement`, `Tone`, `Badge`,
  `DetailHeader`, `groupRows`, `routeLine`, `isReachCompute`) and
  `web/src/lib/detail.samples.ts` (the sample panes the tests use).
- `web/src/lib/components/DetailPane.svelte` whole: what the current pane renders and its
  callbacks (`onLink`, `onMenu`, `onRoute`, `onReachCompute`, the `before` and `children`
  snippets). The new view takes over all of it.
- `web/src/lib/components/ui/button/` (`Button`, `href`, `variant`, `size`), `ui/badge/`
  (`Badge`, its variants), `ui/tooltip/`.
- `web/src/lib/sections.ts` (`SectionSlug`) and `web/src/lib/recordurl.ts` (U-011a:
  `recordPath`, `roomPath`).
- `web/src/lib/controls.test.ts` (U-001b): the control lint the new files must pass, and the
  pattern for a source lint with `import.meta.glob(..., { query: '?raw', import: 'default',
  eager: true })`.
- `web/vite.config.ts` (Vitest runs `src/**/*.test.ts` in Node; there is no DOM, so logic lives
  in `.ts` files and components are checked by `npm run check` and the source lint).

## Do
Constraints that bite here: Svelte 5 runes, TypeScript strict; shared controls from `ui/` only (no
raw `<button>`, `<input>`, `<select>`, no `border-input`); every colour from a theme token (no hex,
no `rgb(`, no `text-red-*`); every number in a tile or table carries the `num` class. Server text
is shown unchanged. No server change, no new dependency. This card adds files only: it edits
nothing outside `web/src/lib/components/detail/` except the docs paragraph.

1. **`view.ts`** (pure: it imports from `$lib/detail` and `$lib/sections` only, never a file
   under `kinds/` and never `registry.ts`, so a kind's logic can import it without an import
   cycle), exporting:
   ```ts
   export interface Tile {
     id: string; label: string; value: string;
     unit?: string;      // after the value, muted ("/ round")
     sub?: string;       // a second, smaller line under the value
     hint?: string;      // tooltip
     tone?: Tone;
   }
   export interface DetailAction {
     id: string; label: string;
     href?: string;                                   // a link; otherwise run
     run?: () => Promise<string | void> | string | void;   // a returned string is shown as a status
     pressed?: boolean; primary?: boolean;
     disabled?: string;                               // shown but off; the text says why
   }
   export interface DetailContext {
     kind: PaneKind; slug: SectionSlug; number: number;
     mode: 'panel' | 'page';
     hasCharacter: boolean;       // the request carried a character: met/unmet and "vs worn" are its
     hideNumbers: boolean;        // the "hide record numbers" setting
     // for a target with no URL (a room list); `from` is the row it was on
     onLink?: (t: RefTarget, from?: { label: string; chance: string }) => void;
     onMenu?: (e: { part: 'line' | 'shopLine' | 'ref'; index: number }) => void;
     onRoute?: (alt: boolean) => void;
     onReachCompute?: () => void;
   }
   export interface KindLogic {
     tiles?(pane: Pane, ctx: DetailContext): Tile[];
     actions?(pane: Pane, ctx: DetailContext): DetailAction[];
     sourceTitles?: Partial<Record<SourceGroup, string>>;
     sourcesHeading?: string;
   }
   ```
   and the functions:
   - `linkFrom(ref: RefRow | undefined): { label: string; chance: string } | undefined`: what
     the old pane handed to a link's handler, which the room-list caption is built from
     (MME text, so it must not change): `undefined` without a row; for a row with cells
     `{ label: ref.cells[0].text, chance: ref.text.trim() }`; else `{ label: ref.text,
     chance: '' }`.
   - `SOURCE_ORDER: SourceGroup[]` = `monsters, items, shops, scripts, rooms, spells, other` and
     `DEFAULT_SOURCE_TITLES` = "Monsters", "Items", "Shops", "Scripts", "Rooms", "Spells",
     "More".
   - `groupSources(sources: Source[]): { group: SourceGroup; rows: { source: Source; index:
     number }[] }[]`: groups in `SOURCE_ORDER`, empty groups left out, `index` the position in
     the input (the context menu and `references` use it).
   - `RELATION_LABEL` = `learn: 'teaches it'`, `casts: 'cast by it'`, `buys_only: 'buys only'`,
     `no_restock: 'does not restock'`.
   - `chanceText(n: number | null): string`: `''` for null, else the number and `%` (`0.5%`,
     `12%`).
   - `LINE_SECTIONS` = `attributes, drops, attacks, damage, scripting, lair, reach, spawns` with
     `LINE_SECTION_TITLE` = "Attributes", "Drops", "Attacks", "Damage", "Scripting", "Lair",
     "Reachability", "Spawns"; `groupLines(lines: PaneLine[]): { section: string; rows: { line:
     PaneLine; index: number }[] }[]`: consecutive lines of one section form a group (a line
     without `section` counts as `attributes`), blank lines (no label and no cell text) are
     dropped, `index` is the position in the input.
   - `toneClass(tone: Tone | undefined): string`: `text-positive`, `text-destructive`,
     `text-info`, `text-warning`, `text-violet`, `text-muted-foreground`, `''`.
   - `badgeVariant(tone: Tone | undefined)`: `muted` gives `'outline'`; `positive`,
     `destructive`, `info`, `warning` give the variant of the same name; anything else
     `'default'`.
   - `compareVerdict(id: string, diff: number): 'better' | 'worse' | 'same'`: `same` for 0 and
     for ids not listed; higher is better for `min`, `max`, `accuracy`, `ac`, `dr`; lower is
     better for `speed`, `weight`, `str_req`.
   - `signed(n: number): string`: `+3`, `-2`, `0`.
   - `metState(r: Requirement): 'met' | 'unmet' | 'unknown'`.

   **`registry.ts`** (the only file that loads the kinds): `kindLogic(kind: PaneKind):
   KindLogic`, the default export of `./kinds/<kind>.ts`, found with
   `import.meta.glob<KindLogic>(['./kinds/*.ts', '!./kinds/*.test.ts'], { eager: true, import:
   'default' })`; `{}` when the kind has no file. It lives apart from `view.ts` on purpose: a
   kind's file imports its logic module (`$lib/itemdetail` and the like), that module imports
   helpers from `view.ts`, and the item popover in the layout imports the logic module first;
   with the glob inside `view.ts` that is a cycle in which `kinds/<kind>.ts` runs before the
   constants it reads exist. Only `DetailView.svelte` and tests import `registry.ts`.
2. **`links.ts`** (pure; it imports `recordPath` and `roomPath` from `$lib/recordurl`, U-011a,
   so the app has one builder of record addresses): `recordHref(slug: SectionSlug, id: number |
   string): string` is `recordPath` under the name the detail parts use (`export { recordPath
   as recordHref } from '$lib/recordurl'`), so `/<slug>/<id>` for a section with a record page;
   `targetHref(t: RefTarget | null): string | undefined`: for table `rooms`,
   `roomPath(map, room)` when `key` is exactly `<digits>/<digits>` (with or without a
   `section`) and `undefined` for any other key (a room list with `|` or `-`); for the other
   tables `recordPath(section, number)` when the target has a `section`, else `undefined`;
   `undefined` for `null`.
3. **Parts** (one component per file, props typed, exported from `index.ts`, which also
   re-exports everything of `view.ts` and `links.ts` but not `registry.ts`). Inside this
   directory import a part by its file (`./FactTable.svelte`), not through `index.ts`. Two type
   names of `$lib/detail` are also component names here: import them as
   `type DetailHeader as HeaderData` and `type Badge as BadgeData`.
   - `RecordLink.svelte`: props `target: RefTarget | null`, `onLink?: (t: RefTarget) => void`,
     `children: Snippet`. With a `targetHref` it is `<a href class="text-info hover:underline"
     data-testid="pane-link" data-item={target.table === 'items' ? target.number :
     undefined}>`; with a target but no href and an `onLink` it is `Button variant="link"` with
     the same test id that calls `onLink(target)`; otherwise the children in a `<span>`.
   - `DetailHeader.svelte`: props `header: DetailHeader`, `mode`, `hideNumber: boolean`,
     `media?: Snippet` (art, used by A-003b). Root `<header data-testid="detail-header">`,
     sticky at the top with `bg-card` and a bottom border. The name is `<svelte:element
     this={mode === 'page' ? 'h1' : 'h3'} data-testid="detail-name" class="font-display ...
     truncate" title={header.name}>`; the number is `<span data-testid="detail-number"
     class="text-muted-foreground num text-xs">#{header.number}</span>`, not rendered when
     `hideNumber`; the badges are `Badge`s (`badgeVariant`) in a `data-testid="detail-badges"`
     row.
   - `DetailActions.svelte`: props `actions: DetailAction[]`. Root `data-testid="detail-actions"`,
     a wrapping row; renders nothing for an empty list. Each action is `Button size="sm"`
     (`variant="default"` when `primary`, else `"outline"`), `href`, `aria-pressed={pressed}`,
     `disabled={!!disabled}` inside a wrapper with `title={disabled}`,
     `data-testid="action-{id}"`. A click awaits `run`; a returned string, or a thrown error's
     message, is shown for four seconds in `<span role="status" data-testid="action-status"
     class="text-muted-foreground text-xs">` at the end of the row.
   - `StatTiles.svelte`: props `tiles: Tile[]`. Root `data-testid="detail-tiles"`, `grid gap-2`
     with `grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr))`; nothing for an empty
     list. A tile (`data-testid="tile-{id}"`, `bg-muted rounded-md px-2.5 py-1.5`,
     `title={hint}`) is the label (`text-muted-foreground text-[11px] font-medium tracking-wide
     uppercase`) over the value (`num text-base font-medium` plus `toneClass`, left-aligned
     with `text-left`) with the unit after it in `text-muted-foreground text-xs`, and `sub`,
     when set, under it in `text-muted-foreground text-xs`.
   - `DetailSection.svelte`: props `title: string`, `count?: number`, `testid = 'detail-section'`,
     `children: Snippet`. `<section data-testid={testid} class="mb-4">` with an `<h4>` in the
     small uppercase muted style and the count after it in `num`.
   - `FactTable.svelte`: props `rows: { label: string; value: string; tone?: Tone; numeric?:
     boolean }[]`, `onMenu?: (index: number) => void`. A `<dl>` grid
     `grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-0.5`; a row with an empty label spans
     both columns; `numeric` adds `num text-left`; a right-click on a row's label or value
     calls `onMenu(index)` (without preventing the default).
   - `ChipList.svelte`: props `items: { label: string; target?: RefTarget | null; href?:
     string; tone?: Tone; title?: string }[]`. `Badge`s (`badgeVariant(tone)`) in a wrapping
     row; an item with an `href`, or else with a `targetHref`, passes it as the badge's `href`
     (and `data-item` for an item target).
   - `RequirementList.svelte`: props `requirements: Requirement[]`. Root
     `data-testid="requirements"`; one row each with `data-met={metState(r)}`: an icon
     (`@lucide/svelte/icons/check` in `text-positive`, `x` in `text-destructive`, `minus` in
     `text-muted-foreground`) with an `aria-label` of "met", "not met" or "not checked", the
     label, the need, and "you: {have}" in muted text when `have` is not null.
   - `CompareTable.svelte`: props `block: CompareBlock`. Root `data-testid="pane-compare"`. A
     heading "vs {against.name}" then a `<table>` with the columns "", "Worn", "This", "Change":
     one row per stat (`before`, `after` and `signed(diff)` in `num` cells; the change cell is
     `text-positive` for `better`, `text-destructive` for `worse`, by `compareVerdict`), then
     one row per `kinds` entry (`before` then `after`, the change cell empty), then the
     `changes` as a `FactTable` (label, text; an empty label reads "Other").
   - `SourcesTable.svelte`: props `sources: Source[]`, `titles?: Partial<Record<SourceGroup,
     string>>`, `heading = 'Where it is found'`, `onLink?: (t: RefTarget, index: number) =>
     void`, `onMenu?: (index: number) => void`.
     Root `data-testid="detail-sources"`; nothing for an empty list. For each group of
     `groupSources` a `DetailSection` (`testid="sources-{group}"`, title from `titles` then
     `DEFAULT_SOURCE_TITLES`, the row count) holding a `<table class="w-full">`: the name cell
     (`RecordLink` around `label`, then the `RELATION_LABEL` as a `Badge variant="outline"`,
     then "in {via}" and the `note` in muted text), the chance cell (`chanceText`, `num`, fixed
     narrow width), and for the `shops` group two more `num` cells, `buy` and `sell`, under the
     column heads "Buy" and "Sell". The `heading` is shown once, above the first group, in the
     section-title style. A row calls `onMenu(index)` on `contextmenu` (without preventing the
     default). Its `RecordLink` gets `onLink={onLink ? (t) => onLink(t, index) : undefined}`
     (`index` is the source's position in the input, which is also its row in
     `pane.references`).
   - `LinesTable.svelte`: props `lines: PaneLine[]`, `ctx: DetailContext`. Root
     `data-testid="pane-lines"`. For each group of `groupLines` a `DetailSection`
     (`testid="lines-{section}"`, `LINE_SECTION_TITLE`) with the two-column `<dl>` of today's
     pane: the label (bold when `bold`, `toneClass(line.tone)`), then the cells, each on its own
     line with `toneClass(cell.tone)`. As today: on a line whose kind is `reach_compute` the
     first cell is a `Button variant="link"` with `data-testid="pane-reach-compute"` calling
     `ctx.onReachCompute`; on a `routeLine(kind)` line it is one with `data-testid="pane-route"`
     calling `ctx.onRoute(alt)`; on a line with a target it is a `RecordLink` (its `onLink`
     forwards to `ctx.onLink(target)` with no second argument, as the old pane did for a
     line); a right-click on a line calls `ctx.onMenu({ part: 'line', index })`.
   - `GenericBody.svelte`: props `pane: Pane`, `ctx: DetailContext`. What a kind without its own
     body shows: each group of `groupRows(pane.rows)` as a `DetailSection`
     (`testid="pane-group"`) with a `FactTable` (for the group of `shop_line` rows its `onMenu`
     calls `ctx.onMenu({ part: 'shopLine', index })`; a group holds one kind, so the index in
     the group is the index among the `shop_line` rows);
     `pane.lines`, when there are any, as a `LinesTable`; every `pane.item?.compare` block as a
     `CompareTable`.
4. **`DetailView.svelte`**. Props: `kind: PaneKind`, `slug: SectionSlug`, `number: number`,
   `pane?: Pane`, `error?: string`, `mode: 'panel' | 'page' = 'panel'`, `title?: string` (the
   name to show until the pane arrives), `hasCharacter = false`, `hideNumbers = false`,
   `openHref?: string`, `extraActions: DetailAction[] = []`, `onLink?`, `onMenu?`, `onRoute?`,
   `onReachCompute?`, `media?: Snippet`, `before?: Snippet`, `children?: Snippet`.
   - It builds `ctx: DetailContext` from its props and `logic = kindLogic(kind)` (from
     `./registry`); the kind's body component is the default export of `./kinds/<kind>.svelte`,
     found with `import.meta.glob<Component<{ pane: Pane; ctx: DetailContext }>>(
     './kinds/*.svelte', { eager: true, import: 'default' })`, else `GenericBody`. Kind bodies
     receive `{ pane, ctx }`.
   - Root: `<article data-testid="detail" data-kind={kind} data-mode={mode}>`; in `panel` mode
     it is `bg-card h-full overflow-auto rounded-md border text-[13px] leading-5`, in `page`
     mode `mx-auto max-w-4xl text-sm` with no border.
   - Order: `DetailHeader` (the pane's header, or `{ name: title ?? '', number, badges: [] }`
     while there is none); `DetailActions` with the kind's actions, then `extraActions`, then,
     when `openHref` is given, `{ id: 'open', label: 'Open page', href: openHref }`; then, with
     no pane, either `<p role="alert" class="text-destructive">Could not load the details:
     {error}</p>` or `<p data-testid="pane-loading" class="text-muted-foreground">Loading
     details...</p>`; with a pane: `StatTiles` (the kind's tiles), the `before` snippet, the
     body in `<div data-testid="detail-body">`, the `children` snippet, and `SourcesTable`
     (`titles` and `heading` from the kind, `onMenu` forwarding as `{ part: 'ref', index }`,
     `onLink` forwarding as `ctx.onLink(t, linkFrom(pane.references[index]))`, and no `onLink`
     at all when the view was given none, so an unlinkable target is then plain text).
     Everything under the header sits in a `p-3` column with `gap-3`.
5. **`kinds/`**: create the directory with `kinds/.gitkeep` only. U-031, U-032, U-033a and
   U-033b add
   `kinds/items.ts` + `kinds/items.svelte` and so on; no shared file is edited to register a
   kind.
6. **Tests** (Vitest, Node):
   - `view.test.ts`: `groupSources(SAMPLE_WEAPON_PANE.sources)` keeps `SOURCE_ORDER`, drops
     empty groups and keeps input indexes; `chanceText` for `null`, `0.5`, `12`; `groupLines`
     on `SAMPLE_MONSTER_PANE.lines` gives the sections in input order, drops blank lines and
     keeps indexes, and puts a line without `section` in `attributes`; `toneClass` and
     `badgeVariant` for every tone and `undefined`; `compareVerdict` for a better, a worse, a
     neutral (`limit`) and a zero difference; `signed`; `metState` for true, false, null;
     `linkFrom` for `undefined`, for a percent row (`{ text: '12% ', cells: [{ text:
     'Room cmd x: Alley', tag: '1/2|1/3' }] }` gives label 'Room cmd x: Alley', chance '12%')
     and for a one-column row (its text, chance `''`).
   - `registry.test.ts`: `kindLogic('nope' as PaneKind)` is `{}`, and for each of the six pane
     kinds `kindLogic(kind)` is an object (the kind cards add their own cases in their own test
     files, so this file is not edited again).
   - `links.test.ts`: `recordHref('weapons', 12)` is `/weapons/12`; `targetHref` for an item
     with `section: 'armour'` (`/armour/7`), a monster with its section, a room key `1/405`
     with and without `section` (`/rooms/1/405`), a room list key (`1/405|1/406`, `undefined`),
     an item without `section` (`undefined`), and `null`.
   - `lint.test.ts` (source lint over `/src/lib/components/detail/**/*.svelte` with `<!-- -->`
     comments removed): no file matches `/<(input|select|textarea|button)[\s>/]/`; none contains
     `border-input`; none matches `/#[0-9a-fA-F]{3,8}\b|rgb\(|oklch\(/`; none matches
     `/\b(text|bg|border)-(red|green|blue|yellow|purple|pink|orange|gray|slate|zinc|neutral)-\d/`;
     the component files named in steps 3 and 4 all exist; `DetailView.svelte` contains
     `data-testid="detail"` and `DetailHeader.svelte` contains `data-testid="detail-name"`.
     One more case reads `view.ts` and `links.ts` as text (`?raw`) and fails when either
     matches `/import\.meta\.glob|from\s+['"][^'"]*(kinds\/|registry)/` (the cycle step 1
     describes; a comment may still name the files).
7. **Docs.** `docs/design.md`, under "Web UI": replace the one-line `**Detail views.**`
   paragraph U-010b left ("Not written yet (U-030a).") and touch no other paragraph of the
   section (the kind views have paragraphs of their own, written by U-031 and U-032). It
   is a paragraph naming the directory,
   the order of the anatomy, the rule that a kind adds `kinds/<kind>.ts` (`KindLogic`) and
   `kinds/<kind>.svelte` (its sections) and nothing else, and that `registry.ts` alone loads
   the kinds while `view.ts` stays free of them.

Test ids. Kept from `DetailPane.svelte` (same meaning): `detail`, `pane-loading`, `pane-lines`,
`pane-link`, `pane-route`, `pane-reach-compute`, `pane-group`, `pane-compare`. New:
`detail-header`, `detail-name`, `detail-number`, `detail-badges`, `detail-actions`,
`action-<id>`, `action-status`, `detail-tiles`, `tile-<id>`, `detail-body`, `detail-section`,
`requirements`, `detail-sources`, `sources-<group>`, `lines-<section>`. `pane-references` and
`compare-toggle` have no successor (U-030b removes the old pane); no file under `web/scripts/`
uses either.

Decisions
- `DetailView` is given its pane; it does not fetch. The explorer and the Weapon Simulator
  already hold the request logic, and a controlled view also serves a full page and a popover.
- A kind registers by file name through `import.meta.glob`, so the three kind cards that run in
  parallel never edit the same file. Logic (`.ts`) and sections (`.svelte`) are separate files
  so the logic is testable in Node. `kindLogic` is exported from `registry.ts`, not from
  `view.ts` or `index.ts`: the kind cards (U-031, U-032, U-033a, U-033b) import it from
  `$lib/components/detail/registry` in their tests.
- A link's handler gets the reference row's own text (`linkFrom`), not the typed source: the
  Rooms list builds MME's caption for a list of rooms from it.
- The record's name is an `h3` in a panel (the smoke script reads `[data-testid=detail] h3`) and
  an `h1` on a page.
- The compare toggle is gone: a comparison is a table that is simply there when the character
  wears something in that slot.
- Which way is "better" for a stat is decided in the web (`compareVerdict`); `limit` and the
  type rows are neutral.
- Action results show beside the buttons, not as toasts, because the toaster is mounted by a
  later card (U-050 may move them).
- "Open page" is offered only when the host passes `openHref`.
- `links.ts` adds no second way to build an address: `recordHref` is U-011a's `recordPath`
  (hence the dependency), kept under this name because the kind cards and U-034b import it from
  here.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/components/detail/view.test.ts src/lib/components/detail/registry.test.ts src/lib/components/detail/links.test.ts src/lib/components/detail/lint.test.ts src/lib/controls.test.ts` passes.
- `for f in DetailView DetailHeader DetailActions StatTiles DetailSection FactTable ChipList RequirementList CompareTable SourcesTable RecordLink LinesTable GenericBody; do test -f web/src/lib/components/detail/$f.svelte || echo "missing $f"; done` prints nothing.
- `grep -rnE "<(button|input|select)[ >]|border-input" web/src/lib/components/detail --include=*.svelte` prints nothing.
- `grep -nE "import\.meta\.glob|from +['\"][^'\"]*(kinds/|registry)" web/src/lib/components/detail/view.ts web/src/lib/components/detail/links.ts` prints nothing.
- `git diff --name-only "$BASE" -- web/src ':!web/src/lib/components/detail'` prints nothing,
  where `BASE` is the commit this branch started from (`BASE=$(git rev-parse HEAD)` before the
  first edit; `main` is behind the merged cards, so do not compare with it).
- `grep -c "Not written yet (U-030a)" docs/design.md` prints `0`.
- `tools/guard.sh` passes.

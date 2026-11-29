---
id: U-010b
title: "App shell: rail, top bar, status control"
model: opus
phase: 7
depends: [U-001b, U-001c, U-002, U-010a]
touches:
  - web/src/routes/+layout.svelte
  - web/src/lib/nav.ts
  - web/src/lib/nav.test.ts
  - web/src/lib/shortcuts.ts
  - web/src/lib/shortcuts.test.ts
  - web/src/lib/sections.ts
  - web/src/lib/sections.test.ts
  - web/src/lib/info.ts
  - web/src/lib/info.test.ts
  - web/src/lib/shell.test.ts
  - web/src/lib/components/shell/
  - web/src/lib/components/ProfileBadge.svelte
  - web/src/lib/components/RefreshButton.svelte
  - web/src/lib/components/InfoPopover.svelte
  - web/src/lib/components/character/ActivePicker.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/chests/ChestsTab.svelte
  - web/scripts/smoke.cjs
  - web/scripts/header-shots.cjs
  - web/scripts/profile-shots.cjs
  - web/scripts/calc-shots.cjs
  - docs/design.md
  - docs/differences.md
---

## Goal
The app has its new frame: a grouped left rail from 1024 px, a bottom bar with the five groups
(each opening a sheet) below that, and one top bar holding the active character and a single
data-source status control that replaces the profile badge, the refresh button and the info
popover. The tab strip, the Calculators dropdown, the header theme button and the F1 to F11 keys
are gone; `/` focuses the list filter. Second half of U-010; closes F1, F2 and the rest of F10,
and gives U-011, U-022, U-041 and U-043 the frame they build on (which is why this card is opus).

## Read
- `docs/ui-overhaul.md`: "Direction", "Navigation" (the group table), "Mascot and brand" (where
  Basil may appear), "Cut list".
- `web/src/routes/+layout.svelte` whole, as U-010a left it.
- `web/src/lib/sections.ts` and `sections.test.ts`; `web/src/lib/calc.ts` lines 1 to 25
  (`CALCULATORS`: after U-003a it is `exp`, `hit`, `monster-sim`, `weapon-sim`, `gear-plan`).
- `web/src/lib/info.ts` whole (`infoLines`, `profileLines`, `profileBadge`, `profileBadgeTitle`,
  `isQuicksilver`), `web/src/lib/info.svelte.ts` (`getInfoStore`: `current`, `error`, `refresh`,
  `reload`, `reloading`, `reloadError`, `use`; `isLive`), `web/src/lib/info.test.ts` (the `base`,
  `qs`, `stock` samples).
- `web/src/lib/components/ProfileBadge.svelte`, `RefreshButton.svelte`, `InfoPopover.svelte`
  (the behaviour the status control takes over), `character/ActivePicker.svelte`.
- `web/src/lib/navhistory.svelte.ts` (`getNavStore`: `canBack`, `canForward`, `back`, `forward`,
  `shown`): it stays until U-011b.
- `web/src/lib/theme.svelte.ts` (`ThemeStore`), `web/src/lib/options.svelte.ts` (`openSettings`).
- The shared controls: `web/src/lib/components/ui/{button,popover,sheet,tooltip}/` (U-001b,
  U-001c: `Popover.Root/Trigger/Content`, `Sheet.Root/Content/Header/Title` with
  `side="bottom"`), `web/src/lib/components/brand/index.ts` (U-002: `Wordmark`, `Mark`, `Basil`,
  `type Pose`), and the lint `web/src/lib/controls.test.ts` with `controls-legacy.ts`.
- `web/src/lib/shell.test.ts` (U-010a: its `sources` leave out the tests and
  `controls-legacy.ts`, which goes on naming `ProfileBadge.svelte` after this card deletes it;
  do not edit that list), `web/src/lib/grid/DataGrid.svelte` `onKeydown` only (it
  listens in the capture phase on the grid and swallows single keys; do not edit it).
- `web/scripts/smoke.cjs`, `header-shots.cjs`, `profile-shots.cjs`, `calc-shots.cjs`.

## Do
Constraints that bite here: web only; Svelte 5 runes, TypeScript strict; every colour from a
theme token; the new files are not in `LEGACY_CONTROL_FILES`, so no raw `<button>`, `<input>`,
`<select>`, `<textarea>` and no `border-input` in them (links are plain `<a href>`); icon-only
buttons carry an `aria-label`. Navigation is real links, so every section opens in a new browser
tab. The bare layout of `/map` (`data-testid="popout-main"`) keeps working. `/` still redirects
to `/weapons`.

1. **`web/src/lib/nav.ts`** (pure, no Svelte import):
   ```ts
   export type NavGroupId = 'gear' | 'world' | 'lore' | 'you' | 'tools';
   export interface NavItem { id: string; label: string; href: string }
   export interface NavGroup { id: NavGroupId; label: string; items: readonly NavItem[] }
   export const NAV_GROUPS: readonly NavGroup[];
   export function isActive(item: NavItem, pathname: string): boolean;   // the href itself, or a path under it
   export function activeItem(pathname: string): NavItem | undefined;
   export function activeGroup(pathname: string): NavGroup | undefined;
   export function showsGlobalFilter(pathname: string): boolean;
   ```
   Groups and items, in order (item `id` is the section slug, `href` is `/<slug>`):
   Gear: Weapons, Armour, Items, Chests. World: Monsters, Shops, "Rooms and map" (`rooms`).
   Lore: Spells, Classes, Races. You: "Characters" (`character`), Compare. Tools: one item per
   `CALCULATORS` entry, `id: 'tool-<slug>'`, its label, `href: '/calc/<slug>'` (U-041a moves
   them to `/tools`). `showsGlobalFilter` is true when the first path segment is one of
   `weapons`, `armour`, `items`, `spells`, `monsters`, `shops`, `classes`, `races`, `compare`.
2. **`web/src/lib/shortcuts.ts`** (pure):
   ```ts
   export type Shortcut = 'search' | 'filter';
   export interface KeyLike { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
   export function isEditable(t: { tagName?: string; isContentEditable?: boolean } | null | undefined): boolean;
   export function shortcutFor(e: KeyLike, editable: boolean): Shortcut | undefined;
   /** What `/` focuses: the list's quick-search box carries this attribute. */
   export const LIST_FILTER_ATTR = 'data-list-filter';
   ```
   `isEditable`: `INPUT`, `TEXTAREA`, `SELECT` or content-editable. `shortcutFor`: `k` or `K`
   with exactly one of Ctrl and Meta and no Alt gives `'search'` (also inside a text field); `/`
   with no Ctrl, Meta or Alt and not `editable` gives `'filter'`; anything else `undefined`.
3. **`sections.ts`.** Delete `NO_KEY`, `KEYED`, `sectionForKey`, `keyForSection`, `MME_KEY`,
   `KeyLine`, `keyLines`. `SECTIONS`, `SectionSlug` and `isSection` stay as they are (the route
   matcher and other modules use them); the comment on `SECTIONS` no longer mentions keys.
4. **`info.ts`**: add, beside the existing functions (none of which changes):
   ```ts
   export type StatusState = 'loading' | 'ok' | 'reloading' | 'error';
   export function statusState(s: { info: Info | undefined; error: string | undefined; reloading: boolean; reloadError: string | undefined }): StatusState;
   export function statusLabel(info: Info | undefined, state: StatusState): string;
   export function sourceLabel(info: Info): string;
   ```
   `statusState`: `reloading` first; then no `info` gives `'error'` with an `error` and
   `'loading'` without; then a `reloadError` gives `'error'`; else `'ok'`. `statusLabel`:
   `profileBadge(info)` when there is an `info`, else "Connecting..." for `loading` and "No
   data" for `error`. `sourceLabel`: "Live realm" for `source.kind === 'silvermere'`, else
   "Database file".
5. **`web/src/lib/components/shell/`** (new directory):
   - `icons.ts`: `export const GROUP_ICON: Record<NavGroupId, Component>` from
     `@lucide/svelte/icons/`: `sword` (gear), `map` (world), `book-open` (lore), `user` (you),
     `wrench` (tools).
   - `Rail.svelte`, props `{ theme: ThemeStore }`. A column `flex h-full flex-col`: at the top
     `<a href="/" aria-label="touchstone, home" data-testid="rail-home">` holding `<Wordmark />`;
     then, scrolling on its own (`min-h-0 flex-1 overflow-y-auto`), each group as a heading
     (`text-muted-foreground px-3 text-[11px] font-medium tracking-wide uppercase`,
     `data-testid="rail-group-<id>"`) and its items as `<a href data-testid="rail-<item id>">`
     (`rail-weapons`, `rail-tool-hit`, ...): `flex h-8 items-center rounded-md px-3 text-sm`,
     `text-muted-foreground hover:bg-muted hover:text-foreground` at rest; the active one
     (`isActive(item, page.url.pathname)`, `page` from `$app/state`) has
     `aria-current="page"` and `bg-muted text-foreground font-medium` with a streak marker
     (`border-l-2 border-primary`, the others `border-l-2 border-transparent`). Footer row
     (`border-t p-2`): `Button variant="ghost" size="icon-sm" aria-label="Settings"
     data-testid="settings-button"` (`@lucide/svelte/icons/settings`,
     `getOptionsStore().openSettings()`) and `Button variant="ghost" size="icon-sm"
     data-testid="theme-toggle"` with `aria-label` "Switch to light theme" or "Switch to dark
     theme" (`sun` when dark, `moon` when light; `theme.toggle()`).
   - `BottomBar.svelte`, props `{ theme: ThemeStore }`. A row of five
     `Button variant="ghost"` (`h-14 flex-1 flex-col gap-0.5 rounded-none text-[11px]`), one per
     group: its `GROUP_ICON` and label, `data-testid="bar-<group id>"`, `aria-haspopup="dialog"`,
     `aria-current="page"` and `text-primary` when `activeGroup(pathname)` is that group.
     A click sets `open` to the group id. One `Sheet.Root` (open while `open` is set; closing
     clears it) with `Sheet.Content side="bottom" data-testid="bar-sheet"`: `Sheet.Title` is the
     group's label, then its items as `<a href data-testid="bar-link-<item id>">`
     (`flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-muted`, `aria-current` and
     `bg-muted` when active) whose click clears `open`. In the You sheet only, after a
     `border-t` line: `Button variant="ghost" class="min-h-11 justify-start"` "Settings"
     (`data-testid="bar-settings"`, `openSettings()` then clear `open`) and the theme toggle
     as a text button ("Light theme" / "Dark theme", `data-testid="bar-theme"`).
   - `StatusControl.svelte`, no props. Reads `getInfoStore()` (`onMount(() => store.use())`).
     `state = statusState({...})`, `label = statusLabel(info, state)`. A `Popover.Root` whose
     `onOpenChange` calls `store.refresh()` on open. Trigger (through the `child` snippet):
     `Button variant="outline" size="sm" data-testid="status-control" data-state={state}
     aria-label="Data source: {label}"` holding a dot (`size-2 rounded-full`; `bg-positive`
     ok, `bg-muted-foreground` loading, `bg-primary animate-pulse` reloading,
     `bg-destructive` error) and `<span data-testid="profile-badge"
     data-profile={info?.profile?.name ?? 'stock'} class="hidden sm:inline">{label}</span>`.
     Content: `Popover.Content align="end" class="w-80 max-w-[calc(100vw-1rem)]"
     data-testid="info-popover"`: a head row with `<Basil size={48} pose=...>` (`assaying` ok,
     `working` loading and reloading, `stumped` error), the heading "Data source" and under it
     `sourceLabel(info)` and `profileBadgeTitle(info)` in `text-muted-foreground text-xs`;
     the "Database" `<dl>` of `infoLines(info)` and, when `profileLines(info)` is not empty,
     the "Rules profile" `<dl data-testid="profile-lines">`, both laid out as `InfoPopover`
     lays them out with numbers in the `num` class; with no `info`, the store's `error` in
     `text-destructive` with `role="alert"`, or "Loading...". For a live source
     (`isLive(info)`): `Button variant="outline" size="sm" data-testid="refresh-button"
     disabled={store.reloading}` "Reload game data" (`refresh-cw` icon, spinning while
     reloading) running the logic of `RefreshButton.svelte`, and the outcome in
     `<span role="status" data-testid="refresh-note">`: "Game data reloaded", "No changes since
     the last load", or "Reload failed: ..." in `text-destructive` from `store.reloadError`. The
     "Keys" block is not carried over.
   - `TopBar.svelte`, no props; the content of the top bar, left to right:
     `<a href="/" class="lg:hidden" aria-label="touchstone, home"><Mark size={24} /></a>` (the
     rail has the wordmark from 1024 px); the Back and Forward buttons exactly as the layout has
     them today (`nav-back`, `nav-forward`, their tooltips, `getNavStore()`), wrapped in
     `hidden sm:flex`; `<div class="min-w-0 flex-1" data-testid="top-search"></div>` (U-022 puts
     the search field here); `<ActivePicker />`; `<StatusControl />`.
6. **`ActivePicker.svelte`** (class changes only, every test id kept): the root is
   `relative min-w-0`; the trigger button's `max-w-80` becomes `max-w-full sm:max-w-80`; the
   "Active" caption span gets `hidden sm:inline`. The panel (`active-picker-panel`) is anchored
   to the picker's left edge today, which was right while the picker sat at the left of the
   header; at the right end of the top bar a 384 px panel anchored there runs off the screen.
   Its `left-0` becomes `right-0` and its `max-w-[90vw]` becomes `max-w-[calc(100vw-5rem)]`
   (at 390 px the panel then starts inside the left edge).
7. **`+layout.svelte`.** The non-bare branch becomes:
   ```svelte
   <div class="flex h-dvh">
     <nav aria-label="Sections" data-testid="rail" class="bg-card hidden w-52 shrink-0 border-r lg:block"><Rail {theme} /></nav>
     <div class="flex min-w-0 flex-1 flex-col">
       <header data-testid="top-bar" class="flex h-12 shrink-0 items-center gap-2 border-b px-3"><TopBar /></header>
       {#if showsGlobalFilter(page.url.pathname)}<GlobalFilterBar />{/if}
       <main id="main" tabindex="-1" class="min-h-0 flex-1 p-2 outline-none sm:p-4">{@render children()}</main>
       <nav aria-label="Sections" data-testid="bottom-bar" class="bg-card flex shrink-0 border-t lg:hidden"><BottomBar {theme} /></nav>
     </div>
   </div>
   ```
   The bare branch's `h-screen` becomes `h-dvh`. Delete the old `<header>` (the `<h1>`, the
   theme button), the whole `<nav data-testid="tabs">` (tab strip, Calculators dropdown,
   badge, refresh, info, settings button) and the imports they alone used (`Tabs`,
   `DropdownMenu`, `CALCULATORS`, `SECTIONS`, `keyForSection`, `sectionForKey`, `Button`, the
   arrow and settings icons, `ProfileBadge`, `InfoPopover`, `RefreshButton`), and `current` and
   `calcName`. Keys: replace `<svelte:window onkeydown>` with an `$effect` that adds one
   `keydown` listener on `window` in the capture phase (`addEventListener('keydown', onKey,
   true)`, removed in the cleanup), so it runs before the grid's own capture listener. `onKey`:
   Alt+Left and Alt+Right as today (until U-011b); then
   `shortcutFor(e, isEditable(e.target as HTMLElement))`: for `'filter'`, find
   `document.querySelector<HTMLElement>('[data-list-filter]')` and, when there is one,
   `preventDefault()`, `stopPropagation()` and `focus()` it; `'search'` is left for U-022. No
   F-key handling. With the F keys and the tab strip gone nothing in the layout calls `goto`:
   drop that import too. Add `onMount(() => void getSettingsStore().load())` (import
   `getSettingsStore` from `$lib/settings.svelte`): U-010a's card asked for this line but the
   card was built without it, and `menuactions.svelte.ts` (`jump_to_compare`), `RoomsTab.svelte`
   and U-011a's record page read `settings.current` without loading it. The stores, the
   `load_count` effect, the nav history effect, the title,
   `<MenuDialogs />`, `<ItemHover />`, the `options.notice` box, `<SettingsDialog>`,
   `<SpellBookDialog />` and the paste dialog stay as they are.
8. **List filter hook.** Add the bare attribute `data-list-filter` to the quick-search
   `<input type="search">` of `ExplorerView.svelte` and of `chests/ChestsTab.svelte`. Nothing
   else in those two files changes.
9. **Delete** `ProfileBadge.svelte`, `RefreshButton.svelte`, `InfoPopover.svelte`.
10. **Tests.**
    - New `nav.test.ts`: 'groups the sections as the brief does' (group ids are
      `['gear','world','lore','you','tools']`; the first four groups' hrefs are
      `/weapons /armour /items /chests`, `/monsters /shops /rooms`, `/spells /classes /races`,
      `/character /compare`); 'every section is in the rail once' (each `SECTIONS` slug is the
      `id` of exactly one item); 'lists a link per calculator' (the Tools items' hrefs are
      `CALCULATORS` mapped to `/calc/<slug>`); 'marks the item a path belongs to'
      (`activeItem('/weapons')` and `activeItem('/weapons/12')` are Weapons,
      `activeItem('/rooms/1/224')` is `rooms`, `activeItem('/calc/hit')?.id` is `tool-hit`,
      `activeGroup('/calc/hit')?.id` is `tools`, `activeItem('/')` is undefined); 'shows the
      global filter on the lists only' (`/weapons`, `/monsters/5`, `/compare` true;
      `/character`, `/rooms`, `/chests`, `/calc/hit`, `/` false).
    - New `shortcuts.test.ts`: Ctrl+K and Meta+K give `search`, also with `editable` true;
      Ctrl+Alt+K and plain `k` give nothing; `/` gives `filter`, and nothing when `editable` or
      with Ctrl; `F5` and `F11` give nothing; `isEditable` for `{ tagName: 'INPUT' }`,
      `{ tagName: 'DIV', isContentEditable: true }`, `{ tagName: 'DIV' }` and `null`.
    - `sections.test.ts`: delete 'maps F1..F11 to the eleven MME tabs; Chests has no key' and
      'lists the keys as bound, with the MME key of each tab'; add 'lists the twelve sections,
      Chests beside Items' (length 12; `chests` directly after `items`). 'recognises slugs'
      stays.
    - `info.test.ts`: add 'reads the state of the data source' (`statusState` for: reloading;
      no info and an error; no info and no error; an info with a reload error; an info and
      nothing else) and 'labels the status control' (`statusLabel(qs, 'ok')` is
      `profileBadge(qs)`, `statusLabel(undefined, 'loading')` is "Connecting...",
      `statusLabel(undefined, 'error')` is "No data"; `sourceLabel(base)` is "Database file" and
      "Live realm" for `source.kind: 'silvermere'`).
    - `shell.test.ts`: add 'the layout has its landmarks' (`/src/routes/+layout.svelte` contains
      `data-testid="rail"`, `data-testid="bottom-bar"`, `data-testid="top-bar"`, `id="main"`,
      and `aria-label="Sections"` twice); 'the old chrome is gone' (no source contains
      `ProfileBadge`, `InfoPopover`, `RefreshButton`, `calc-menu`, `calc-link-`,
      `data-testid="tabs"`, `info-button` or `h-screen`); 'no section keys' (no source matches
      `/sectionForKey|keyForSection|keyLines/`); 'the rail and the bar draw the same groups'
      (`Rail.svelte` and `BottomBar.svelte` both contain `NAV_GROUPS`).
11. **Scripts** (local helpers, not run in CI; keep them working by test id):
    - `smoke.cjs`: `page.keyboard.press('F<n>')` becomes
      `page.getByTestId(`rail-${tab}`).click()`, the final `F1` press becomes a click on
      `rail-weapons`, and the comment about F-keys goes.
    - `header-shots.cjs`: wait for `status-control` instead of `profile-badge`; at 1280 and 1440
      assert `[data-testid=rail]` has a width above 0 and `[data-testid=bottom-bar]` has none;
      add a 390 by 844 run asserting the reverse, and that the right edge of
      `[data-testid=active-picker]` is not past the left edge of
      `[data-testid=status-control]`; all three assert `documentElement.scrollWidth <= w`, then
      click `active-picker-button` and assert that `[data-testid=active-picker-panel]` lies
      between 0 and `w` (left and right edge) and that `scrollWidth <= w` still holds. The
      tab-strip check goes. Screenshots are the whole viewport, `shell-<w>.png`.
    - `profile-shots.cjs`: `info-button` becomes `status-control`.
    - `calc-shots.cjs`: delete each `calc-menu` click and turn each `calc-link-<x>` click into
      a click on `rail-tool-<x>`.
12. **Docs.** `docs/design.md`, "Web UI": the section is one paragraph today. Rewrite it as
    an opening paragraph followed by fourteen named paragraphs, each starting with its name
    in bold and each separated from the next by one blank line. The cards after this one
    (several of them in flight at the same time) each write a paragraph of their own, so
    their merges never meet in this section (`docs/ui-overhaul.md`, "Shared files").
    - The opening paragraph keeps the sentences about SvelteKit, AG Grid and "Dark by default
      with a light toggle" and the closing "Columns, filters and the meaning of each value
      copy MME one to one; the look is modern."; the sentence "Layout follows MME: one tab
      per explorer (...), keyboard shortcuts F1 to F11, a detail pane beside each list, and a
      compare pane." goes.
    - `**Shell.**`, this card's text: a left rail of five groups (Gear, World, Lore, You,
      Tools) from 1024 px and a bottom bar with the same groups below it, both drawn from
      `web/src/lib/nav.ts`; one top bar with the active character and the data-source status
      control; no F-key bindings, `/` focuses the list filter.
    - Thirteen one-line paragraphs for the cards to come, in this order, each exactly
      `**<Name>.** Not written yet (<card>).`: `Addresses` (U-011a), `Lists and filters`
      (U-020b), `Search` (U-022), `Detail views` (U-030a), `Item, spell, shop, class and
      race views` (U-031), `Monster view` (U-032), `Compare` (U-034a), `Characters` (U-040a),
      `Tools` (U-041a), `Rooms and map` (U-042), `Settings` (U-043), `Screen widths` (U-051),
      `Browser check` (U-053).

    `docs/differences.md`,
    "## Options menu and shell (P4-31)": add a bullet that MME's F1 to F12 tab keys are not
    bound (U-010b: F5 and F11 belong to the browser), reword the "info popover" bullet to
    say the data version, row counts and the reload of a live database are in the top bar's
    status control, and in the first bullet turn "The header's refresh button" into "The status
    control's Reload game data button".

Test ids. Removed: `tabs`, `tab-key`, `calc-menu`, `calc-link-*`, `info-button`,
`profile-badge-tip`, `refresh-tip`, `key-map`. New: `rail`, `rail-home`, `rail-group-<id>`,
`rail-<section>`, `rail-tool-<slug>`, `bottom-bar`, `bar-<group>`, `bar-sheet`,
`bar-link-<item id>`, `bar-settings`, `bar-theme`, `top-bar`, `top-search`, `status-control`,
`refresh-note`, `theme-toggle`. Kept: `settings-button` (now in the rail, exactly one in the
source), `nav-back`, `nav-forward`, `active-picker` and its ids, `profile-badge` (with
`data-profile`), `info-popover`, `profile-lines`, `refresh-button`, `popout-main`,
`options-notice`, `global-filter` and the `gf-*` ids.

Decisions
- The two `<nav>` landmarks, the `<header>` and `<main id="main">` are written in
  `+layout.svelte` itself, with the components inside them: U-052b's lint looks for them there.
- The rail has no icons per item and does not collapse: twelve short labels and five tools fit
  208 px, and group icons are kept for the bottom bar where there is no room for words alone.
- The rail lists each calculator under Tools, because there is no hub page until U-041a.
- Settings and the theme switch sit in the rail's footer, and in the You sheet on a phone. The
  top bar holds only what the brief gives it.
- The global filter bar is mounted only on pages whose list or panel reads it (F10: "also shows
  where it does nothing"); U-020 folds it away entirely.
- `/` is handled on `window` in the capture phase rather than by editing `DataGrid.svelte`,
  which U-012 restyles in the same wave.
- Back and Forward stay in the top bar until U-011b removes the history store they drive.
- The theme and view stores are still created in the layout and passed down; U-043 turns them
  into shared getters.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/nav.test.ts src/lib/shortcuts.test.ts src/lib/sections.test.ts src/lib/info.test.ts src/lib/shell.test.ts src/lib/controls.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty.
- `ls web/src/lib/components/shell` lists `BottomBar.svelte`, `Rail.svelte`, `StatusControl.svelte`, `TopBar.svelte`, `icons.ts`.
- `ls web/src/lib/components/ProfileBadge.svelte web/src/lib/components/RefreshButton.svelte web/src/lib/components/InfoPopover.svelte 2>/dev/null | wc -l` prints `0`.
- `grep -rnE "sectionForKey|keyForSection|keyLines|calc-menu|calc-link-|info-button|data-testid=\"tabs\"|keyboard\.press\(.F" web/src web/scripts --exclude=shell.test.ts` prints nothing
  (the lint itself names them).
- `grep -c "getSettingsStore().load()" web/src/routes/+layout.svelte` prints `1` (the line step 7 adds), and
  `grep -c "right-0" web/src/lib/components/character/ActivePicker.svelte` prints at least `1`.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/shell/*.svelte` prints nothing.
- `grep -c 'aria-label="Sections"' web/src/routes/+layout.svelte` prints `2`; `grep -c 'id="main"' web/src/routes/+layout.svelte` prints `1`.
- `grep -rn "settings-button" web/src --include=*.svelte | wc -l` prints `1`.
- `grep -c "data-list-filter" web/src/lib/components/ExplorerView.svelte web/src/lib/components/chests/ChestsTab.svelte` prints `1` for each file.
- `for f in smoke header-shots profile-shots calc-shots; do node --check web/scripts/$f.cjs || echo "bad $f"; done` prints nothing.
- `for n in "Shell" "Addresses" "Lists and filters" "Search" "Detail views" "Item, spell, shop, class and race views" "Monster view" "Compare" "Characters" "Tools" "Rooms and map" "Settings" "Screen widths" "Browser check"; do grep -q "^\*\*$n\.\*\* " docs/design.md || echo "missing $n"; done`
  prints nothing, `grep -c "Not written yet (" docs/design.md` prints `13`, and
  `grep -c "keyboard shortcuts F1 to F11" docs/design.md` prints `0`.

---
id: U-030b
title: Detail framework (mount it, retire the old pane)
model: sonnet
phase: 7
depends: [U-030a, U-011b, U-021]
touches:
  - web/src/lib/components/detail/
  - web/src/lib/components/DetailPane.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/calc/WeaponSimCalc.svelte
  - web/src/lib/detail.ts
  - web/src/lib/detail.test.ts
  - web/src/routes/[section=section]/
  - docs/design.md
---

## Goal
Every place that showed `DetailPane` shows `DetailView` (U-030a): the panel beside each list, the
Compare tab's lists and the Weapon Simulator. A record can also be shown on its own, as the full
page at its URL, through a self-loading `RecordView`. Copy details and Add to compare are buttons
in the action row, record links are real links, and `DetailPane.svelte` is deleted. Second half of
U-030; closes the framework part of F5 and F8 and the "links" part of F7 for detail views.

## Read
- `docs/ui-overhaul.md`: "Navigation" (record URLs), "Detail views".
- `tasks/U-030a-detail-framework.md` whole, and `web/src/lib/components/detail/` as it left it
  (`DetailView.svelte` props, `view.ts` with `linkFrom`, `links.ts`, `index.ts`).
- What U-011a and U-011b left: `web/src/routes/[section=section]/[id=int]/+page.svelte` and
  `+page.ts` (the record page, written in the route file around `DetailPane` so that this card
  replaces it), `web/src/lib/recordurl.ts` (`listPath`, `hasRecordPage`, `parseRecordId`),
  `web/src/lib/follow.ts` (`pathForTarget`), and in `ExplorerView.svelte` how the selected
  record is read and set (`picked`, `select`, the `sel` query parameter) and its `follow`
  (a room-list branch, then `pathForTarget` and `goto`).
- `web/src/lib/components/ExplorerView.svelte` whole. The names below are from the file as it
  was when this card was written (`store`, `bar`, `settings`, `kind`, `pane`, `paneError`,
  `livePane`, `compare`, `compareKind`, `cmp`, `actions`, `LIST_OF`, `pick`, `evalRows`,
  `rowMenu`, `paneMenu`, `runMenu`, `follow`); the cards merged since (U-011a, U-011b, then
  U-020b and U-021, which this card waits for) changed the selection, `follow`, the toolbar
  (now the filter bar's `actions` snippet) and the monster and spell blocks: keep to what the
  file has, and where a step names something that is gone, skip that part.
- `web/src/lib/components/DetailPane.svelte` (to be deleted) and its three users, found with
  `grep -rn "DetailPane" web/src --include=*.svelte`: `ExplorerView.svelte`,
  `calc/WeaponSimCalc.svelte` and the record page of U-011a. (`web/src/lib/controls-legacy.ts`
  also names the file; that list is never edited and a deleted file may stay on it.)
- `web/src/lib/components/calc/WeaponSimCalc.svelte`: the block around `<DetailPane` (its
  `before` snippet) and `follow`.
- `web/src/lib/detail.ts`: `paneKind`, `paneBody`, `paneClient`, `PaneError`, `refColumns`,
  `refCells`. `web/src/lib/detail.test.ts`.
- `web/src/lib/contextmenu.ts` (`menuKind`, `MenuList`, `ActionId`),
  `web/src/lib/menuactions.svelte.ts` (`createMenuActions`: `run`, `addToCompare`;
  `MenuTarget`), `web/src/lib/clipboard.ts` (`writeClipboard`).
- `web/src/lib/rooms.ts` (`isRoomList`), `web/src/lib/explorer-state.svelte.ts` (`roomsView`).

## Do
Constraints that bite here: web only; Svelte 5 runes, TypeScript strict, shared controls from
`ui/`, colours from theme tokens. The pane request (`paneBody`, the debounce, what triggers a
re-fetch) keeps its behaviour. The right-click menus keep working: they are shortcuts to the same
actions as the buttons.

1. **`host.ts`** in `web/src/lib/components/detail/` (pure):
   - `openHrefFor(pathname: string, slug: SectionSlug, id: number | string): string | undefined`:
     `recordHref(slug, id)`, or `undefined` when `pathname` already is that path.
   - `copyActionId(list: MenuList): 'copyDetail' | 'copyDetails'`: `copyDetail` when
     `menuKind(list) === 'aux'`, else `copyDetails`.
   - `compareAction(on: boolean, run: () => unknown): DetailAction`: `{ id: 'compare', label: on
     ? 'Remove from compare' : 'Add to compare', pressed: on, run }` (`run` wrapped so nothing
     is returned).
   - `copyAction(run: () => Promise<string | void> | string | void): DetailAction`: `{ id:
     'copy', label: 'Copy details', run }`.
   - `roomListOf(t: RefTarget, from?: { label: string; chance: string }): { key: string;
     rowText: string; percent: string } | undefined`: for `t.table === 'rooms'` with a key
     that `isRoomList` accepts, `{ key: t.key, rowText: from?.label ?? '', percent:
     from?.chance ?? '' }` (the three values MME's room-list caption is built from, exactly as
     the old pane's `follow` passed them); `undefined` for anything else.
2. **`pane.svelte.ts`** in the same directory: `createPaneLoader(client = paneClient)`
   returning `{ readonly pane: Pane | undefined; readonly error: string | undefined; readonly
   status: number | undefined; load(request: { kind: PaneKind; number: number; body:
   PaneRequest } | undefined): void; cancel(): void }` over `$state` fields. `load(undefined)`
   clears all three. `load(request)` aborts the fetch in flight, waits 0 ms when no pane is
   shown and 150 ms when one is, then fetches; failure sets `error` and `status` (a
   `PaneError`'s status), success clears them. `pane` reads `undefined` unless its `kind` and
   `number` are those of the last request. The module has no `$effect`: the component calls
   `load` from its own effect and `cancel` on teardown, so the logic runs in Node tests.
3. **`RecordView.svelte`** in the same directory, exported from `index.ts`: props `slug:
   SectionSlug`, `number: number`, `mode: 'panel' | 'page' = 'page'`. It works out
   `paneKind(slug)`, loads settings and the last character as `ExplorerView` does on mount, and
   in an `$effect` calls the loader's `load` (returning `cancel`) with the body
   `ExplorerView`'s pane effect builds for the same record, without the shop's Charm (U-033a's
   shop view asks for its prices itself): `paneBody(doc, filter, { shopsFirst: kind === 'items'
   && <the shops-first setting>, keepCharacter: kind === 'monsters', options: kind ===
   'monsters' ? { monsters: $state.snapshot(getMonsterFilterStore().controls) } : undefined })`.
   The monster boxes are sent as the record page of U-011a sent them: the monster pane's
   damage and lair lines depend on the party boxes, and the page must show what the panel
   shows (U-021 keeps that store filled). It renders `DetailView` with
   `pane`, `error`, `mode`, `hideNumbers` from the settings, `hasCharacter` (the body has a
   `character`), `onLink` (for a target `roomListOf` accepts: `roomsView.list = <that>` and
   `void goto('/rooms')`, as the record page of U-011a did; else `pathForTarget` and `goto`)
   and `extraActions={[copyAction(...)]}` where the run is `writeClipboard(pane.text)`
   answering "Copied to the clipboard", "Copy blocked by the browser" or, for an empty text,
   "Nothing to copy". When `status` is 404 it renders instead `<p data-testid="not-found"
   class="text-muted-foreground">No {slug} record {number}.</p>`; a slug with no pane kind
   renders the same line.
4. **`ExplorerView.svelte`.**
   - Replace `<DetailPane ...>` with `<DetailView kind={kind} {slug} number={Number(selectedId)}
     pane={livePane} error={paneError} title={groups[0]?.title} mode="panel"
     hideNumbers={...} hasCharacter={...} openHref={...} extraActions={hostActions}
     onLink={followUnlinked} onMenu={paneMenu} onRoute={...} onReachCompute={...}>` with the
     same `before` snippet and children as before (the shop controls; the spell effect; the
     class and race builder and exp table). `onRoute` and `onReachCompute` keep their current
     expressions. `hideNumbers` is the hide-record-numbers setting; `hasCharacter` is whether
     the body the pane effect last sent had a `character` (keep it in a `$state` set where the
     body is built); `openHref` is `openHrefFor(page.url.pathname, slug, selectedId)` (`page`
     from `$app/state`).
   - Delete the `compare` state and the `canCompare` prop (the toggle is gone).
   - `hostActions` (`$derived`): `copyAction(copySelected)` always; `compareAction(on, () =>
     actions.addToCompare(compareKind, Number(selectedId)))` when the tab has a `compareKind`
     and is not a Compare list (`list` unset). Delete the toolbar button with
     `data-testid="compare-add"` if the toolbar still has it; `compare-remove` and
     `compare-clear` stay.
   - Split `rowMenu` into `rowTarget(row): MenuTarget | undefined` (what it builds today) and
     `rowMenu(row) { ctx = rowTarget(row) }`; split `runMenu` into `runFor(t: MenuTarget, id:
     ActionId)` (today's body: merge the live pane's text, references and lines when the pane
     is the row's, then `actions.run`) and `runMenu(id)` calling it with `ctx`.
     `copySelected()`: with the selected record's row in `evalRows`, `runFor(rowTarget(row),
     copyActionId(target.list))`; without one (a list the server does not build),
     `writeClipboard(livePane.text)` with the three messages of step 3.
   - `follow` becomes `followUnlinked(t: RefTarget, from?: { label: string; chance: string })`
     with the same two branches it has today: for a target `roomListOf(t, from)` accepts, set
     `roomsView.list` to that and go to the Rooms section the way the file does; otherwise
     `pathForTarget(t)` and `goto`. A target with a URL never reaches it (`RecordLink` renders
     a real link), so the second branch is only the fallback for a target the server gave no
     `section`. The caption values now come from `from` (`DetailView` fills it with
     `linkFrom`), which are the same strings the old pane's row carried.
   - `paneMenu` is unchanged: `index` for `part: 'ref'` still addresses `pane.references`
     (`sources` has the same order), for `'line'` `pane.lines`, for `'shopLine'` the
     `shop_line` rows.
5. **`WeaponSimCalc.svelte`.** Replace `<DetailPane groups={...} pane={livePane}
   error={paneError} onLink=...>` with `<DetailView kind="items" slug="weapons"
   number={r.number} title={r.name} pane={livePane} error={paneError} hasCharacter
   openHref={recordHref('weapons', r.number)}>` keeping its `before` snippet as it is (the
   request there always carries the character). Delete `follow` and the imports only it used
   (a list of rooms is plain text here, as nothing in this tool opens the Rooms list).
6. **The record page.** `web/src/routes/[section=section]/[id=int]/+page.svelte` (U-011a) loads
   the table and the pane itself and renders `DetailPane`. Rewrite it around `RecordView`: keep
   its root `<div data-testid="record-page" ...>`, its "Show in {section}" link
   (`data-testid="record-list-link"`, `listPath(slug, number)`) and its `not-found` line for a
   slug without `hasRecordPage`; replace the table load, the pane effect, its `follow` and the
   `<DetailPane>` with `<RecordView {slug} {number} mode="page" />`. `+page.ts` (the chests
   redirect) is not touched. The panel's "Open page" button leads here; on this page
   `RecordView` passes no `openHref`, so the button is not shown.
7. **Remove.** Delete `web/src/lib/components/DetailPane.svelte`. In `detail.ts` delete
   `refColumns` and `refCells` and nothing else (`linkFor`, `itemSlug` and `groupRows` have
   other users). `web/src/lib/controls-legacy.ts` keeps its `DetailPane.svelte` line.
8. **Tests.**
   - New `web/src/lib/components/detail/host.test.ts`: `openHrefFor('/weapons', 'weapons', 12)`
     is `/weapons/12` and `openHrefFor('/weapons/12', 'weapons', 12)` is `undefined`;
     `copyActionId('weapons')` is `copyDetails`, `copyActionId('shops')` and
     `copyActionId('monsters')` are `copyDetail`; `compareAction(true, f)` is pressed and reads
     "Remove from compare", `compareAction(false, f).run()` calls `f` and returns nothing;
     `copyAction(f).id` is `copy`; `roomListOf` for a room-list key with a `from` (key, the
     label as `rowText`, the chance as `percent`), for the same key without one (two empty
     strings), for a single room key `1/405` and for an item target (both `undefined`).
   - New `web/src/lib/components/detail/pane.store.test.ts` (fake timers as in
     `web/src/lib/monsterdamage.store.test.ts`, a fake client object): `load` fetches once and
     exposes the pane; a second `load` before the first resolves aborts it (the fake sees the
     signal aborted) and only the second pane shows; a client that throws `new PaneError(404,
     'no item 9')` sets `error` and `status`; after `load` for another number the earlier pane
     is not exposed; `load(undefined)` clears everything.
   - `web/src/lib/detail.test.ts`: remove 'lays reference rows out in as many columns as the
     widest row' and the `refCells`, `refColumns` imports. Every other test stays.
   - `web/src/lib/components/detail/lint.test.ts` gains a case: no `.svelte` file under `/src/`
     and no `.ts` file other than tests and `/src/lib/controls-legacy.ts` contains the old
     pane's name (build the name in the test as `'Detail' + 'Pane'`).
9. **Docs.** At the end of the `**Detail views.**` paragraph of `docs/design.md`, "Web UI"
   (U-030a's; no other paragraph of the section), add where the view is mounted
   (the list panel, the Weapon Simulator, the record page through `RecordView`) and that
   `DetailPane` is gone.

Test ids. Kept: `detail` on the view's root and the record's name in an `h3` inside it in a
panel (so `web/scripts/smoke.cjs`, `screenshots.cjs`, `layout-shots.cjs` and
`detail-shots.cjs`, which use `[data-testid=detail]` and its `h3`, need no change),
`pane-loading`, `toggle-detail`, `compare-remove`, `compare-clear`, `chests`, `row-menu`,
`menu-<id>`, and on the record page `record-page`, `record-list-link` and `not-found`. Removed:
`compare-add` (now `action-compare`), `compare-toggle`, `pane-references` (now
`detail-sources`); no test or script names them. New: `action-copy`, `action-compare`,
`action-open`. On the record page the name is now an `h1` (U-011a had it in the old pane's
`h3`); no script reads it there.

Decisions
- `ExplorerView` and the Weapon Simulator keep their own pane requests (they depend on the shop
  and monster boxes and on the simulated row); only the new record page uses the loader.
- This card runs after U-021 (the brief's table has only U-004 and U-011 before the detail
  framework): U-020b and U-021 rebuild the toolbar and the monster and spell blocks of
  `ExplorerView.svelte` and are written against the old pane's buttons; swapping the pane first
  would leave them describing a file that no longer exists.
- `RecordView`'s copy action copies `pane.text`, which is empty for a monster; U-032 gives the
  monster its copy text (its step 5), so that one edit is not made twice.
- "Copy details" from the action row copies what the list's right-click "Copy Details" copies
  when the record has a list row, so the two stay one action; a record with no list row copies
  the pane's MME text.
- A record page shows the framework's parts only; a kind's extras (the spell level picker, the
  shop's charm box, the class and race builder) come with the kind's own card.
- A link to a list of rooms has no URL and still goes through the Rooms tab's list state.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/components/detail src/lib/detail.test.ts src/lib/controls.test.ts` passes.
- `test ! -e web/src/lib/components/DetailPane.svelte` succeeds, `grep -rn "DetailPane" web/src --include=*.svelte` prints nothing, and `grep -rln "DetailPane" web/src --include=*.ts` prints only `web/src/lib/controls-legacy.ts`.
- `grep -rn "refCells\|refColumns\|compare-toggle\|compare-add\|pane-references" web/src web/scripts` prints nothing.
- `grep -c "DetailView" web/src/lib/components/ExplorerView.svelte web/src/lib/components/calc/WeaponSimCalc.svelte` prints a count of at least 1 for both files, and `grep -c "RecordView" "web/src/routes/[section=section]/[id=int]/+page.svelte"` prints at least 1.
- `git diff --stat "$BASE" -- crates bin fixtures` is empty, where `BASE` is the commit this
  branch started from (`BASE=$(git rev-parse HEAD)` before the first edit; `main` is behind
  the merged cards, so do not compare with it); `tools/guard.sh` passes.
- `grep -c "RecordView" docs/design.md` prints at least `1`.

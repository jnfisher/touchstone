---
id: U-030b
title: Detail framework (mount it, retire the old pane)
model: sonnet
phase: 7
depends: [U-030a, U-011]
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
  (`DetailView.svelte` props, `view.ts`, `links.ts`, `index.ts`).
- The U-011 card (`ls tasks/U-011*`) and what it left: `ls -R "web/src/routes/[section=section]"`,
  and in `ExplorerView.svelte` how the selected record is read and set (in the file as written
  for this card: `selection.get(selKey)`, `selection.set(...)`, `goto(...)`).
- `web/src/lib/components/ExplorerView.svelte` whole. The names below are from the file as it
  was when this card was written (`store`, `bar`, `settings`, `kind`, `pane`, `paneError`,
  `livePane`, `compare`, `compareKind`, `cmp`, `actions`, `LIST_OF`, `pick`, `evalRows`,
  `rowMenu`, `paneMenu`, `runMenu`, `follow`, `itemIndex`); cards in between may have renamed
  some: keep to what the file has.
- `web/src/lib/components/DetailPane.svelte` (to be deleted) and its two users:
  `grep -rn "DetailPane" web/src`.
- `web/src/lib/components/calc/WeaponSimCalc.svelte`: the block around `<DetailPane` and
  `follow`.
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
   `ExplorerView`'s pane effect builds for a record with no shop or monster boxes: `paneBody(doc, filter, { shopsFirst: kind === 'items' && <the
   shops-first setting>, keepCharacter: kind === 'monsters' })`. It renders `DetailView` with
   `pane`, `error`, `mode`, `hideNumbers` from the settings, `hasCharacter` (the body has a
   `character`) and `extraActions={[copyAction(...)]}` where the run is `writeClipboard(pane.text)`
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
   - `follow` becomes `followUnlinked(t: RefTarget, from?: { label: string; chance: string })`:
     only the room-list branch is left (`t.table === 'rooms' && t.key && isRoomList(t.key)`: set
     `roomsView.list = { key: t.key, rowText: from?.label ?? '', percent: from?.chance ?? '' }`
     and go to the Rooms section the way the file does today). Everything else is a real link
     now (`RecordLink`), so delete `itemIndex`, the `linkFor` call and the `api.table('items')`
     load that fed it.
   - `paneMenu` is unchanged: `index` for `part: 'ref'` still addresses `pane.references`
     (`sources` has the same order), for `'line'` `pane.lines`, for `'shopLine'` the
     `shop_line` rows.
5. **`WeaponSimCalc.svelte`.** Replace `<DetailPane groups={...} pane={livePane}
   error={paneError} onLink=...>` with `<DetailView kind="items" slug="weapons"
   number={r.number} title={r.name} pane={livePane} error={paneError}
   openHref={recordHref('weapons', r.number)}>` keeping its children. Delete `follow`, its
   `linkFor` import and anything only they used.
6. **The record page.** Look at the route U-011 made for `/<section>/<id>`:
   - If its page renders the list (`ExplorerView`) with that record selected, the panel is the
     record's view: change nothing there.
   - If its page shows the record without the list (a placeholder, or its own markup), make it
     render `<RecordView {slug} number={Number(id)} mode="page" />` for every slug with a pane
     kind and leave the other slugs as they are.
   - If there is no such route, create `web/src/routes/[section=section]/[id]/+page.svelte`
     that reads `page.params.section` and `page.params.id` and renders `RecordView` as above
     for a slug with a pane kind and an all-digit id, and the `not-found` line of step 3
     otherwise.
   In the last two cases the panel's "Open page" button now leads to a different page; in the
   first `openHrefFor` returns `undefined` and the button is not shown.
7. **Remove.** Delete `web/src/lib/components/DetailPane.svelte`. In `detail.ts` delete
   `refColumns` and `refCells` and, if `grep -rn "linkFor" web/src` shows no user left,
   nothing else: `linkFor`, `itemSlug` and `groupRows` have other users and stay.
8. **Tests.**
   - New `web/src/lib/components/detail/host.test.ts`: `openHrefFor('/weapons', 'weapons', 12)`
     is `/weapons/12` and `openHrefFor('/weapons/12', 'weapons', 12)` is `undefined`;
     `copyActionId('weapons')` is `copyDetails`, `copyActionId('shops')` and
     `copyActionId('monsters')` are `copyDetail`; `compareAction(true, f)` is pressed and reads
     "Remove from compare", `compareAction(false, f).run()` calls `f` and returns nothing;
     `copyAction(f).id` is `copy`.
   - New `web/src/lib/components/detail/pane.store.test.ts` (fake timers as in
     `web/src/lib/monsterdamage.store.test.ts`, a fake client object): `load` fetches once and
     exposes the pane; a second `load` before the first resolves aborts it (the fake sees the
     signal aborted) and only the second pane shows; a client that throws `new PaneError(404,
     'no item 9')` sets `error` and `status`; after `load` for another number the earlier pane
     is not exposed; `load(undefined)` clears everything.
   - `web/src/lib/detail.test.ts`: remove 'lays reference rows out in as many columns as the
     widest row' and the `refCells`, `refColumns` imports. Every other test stays.
   - `web/src/lib/components/detail/lint.test.ts` gains a case: no file under `/src/` contains
     `DetailPane`.
9. **Docs.** In the "Detail views" paragraph of `docs/design.md` add where the view is mounted
   (the list panel, the Weapon Simulator, the record page through `RecordView`) and that
   `DetailPane` is gone.

Test ids. Kept: `detail` on the view's root and the record's name in an `h3` inside it (so
`web/scripts/smoke.cjs` and `web/scripts/detail-shots.cjs`, which use `[data-testid=detail]` and
its `h3`, need no change), `pane-loading`, `toggle-detail`, `compare-remove`, `compare-clear`,
`chests`, `row-menu`, `menu-<id>`. Removed: `compare-add` (now `action-compare`),
`compare-toggle`, `pane-references` (now `detail-sources`); no test or script names them. New:
`action-copy`, `action-compare`, `action-open`, `not-found`.

Decisions
- `ExplorerView` and the Weapon Simulator keep their own pane requests (they depend on the shop
  and monster boxes and on the simulated row); only the new record page uses the loader.
- "Copy details" from the action row copies what the list's right-click "Copy Details" copies
  when the record has a list row, so the two stay one action; a record with no list row copies
  the pane's MME text.
- A record page shows the framework's parts only; a kind's extras (the spell level picker, the
  shop's charm box, the class and race builder) come with the kind's own card.
- A link to a list of rooms has no URL and still goes through the Rooms tab's list state.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/components/detail src/lib/detail.test.ts src/lib/controls.test.ts` passes.
- `test ! -e web/src/lib/components/DetailPane.svelte` succeeds and `grep -rn "DetailPane" web/src` prints nothing.
- `grep -rn "refCells\|refColumns\|compare-toggle\|compare-add\|pane-references" web/src web/scripts` prints nothing.
- `grep -c "DetailView" web/src/lib/components/ExplorerView.svelte web/src/lib/components/calc/WeaponSimCalc.svelte` prints a count of at least 1 for both files.
- `grep -n "itemIndex" web/src/lib/components/ExplorerView.svelte` prints nothing.
- `git diff --stat main -- crates bin fixtures` is empty; `tools/guard.sh` passes.

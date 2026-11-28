---
id: U-050
title: Empty, loading and error states
model: sonnet
phase: 7
depends: [U-001b, U-001c, U-002, U-021, U-022, U-030b, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044]
touches:
  - web/src/lib/components/state/
  - web/src/lib/states.ts
  - web/src/lib/states.test.ts
  - web/src/lib/notify.ts
  - web/src/lib/notify.test.ts
  - web/src/lib/confirm.svelte.ts
  - web/src/lib/confirm.store.test.ts
  - web/src/routes/+error.svelte
  - web/src/routes/+layout.svelte
  - web/src/routes/
  - web/src/lib/components/
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
---

## Goal
Every place that waits, has nothing to show or has failed uses one of three components
(`LoadingState`, `EmptyState`, `ErrorState`), with Basil where the brief puts him (dozing when
nothing is selected, stumped for no results, not found and an unreachable server, working while
a calculation runs). Floating notices become toasts and the browser's `confirm()` becomes a
themed dialog. A source lint keeps it that way. Closes the states part of F11 (no identity) and
the "question and message box" leftovers of F10.

## Read
- `docs/ui-overhaul.md`: "Mascot and brand" (poses, where Basil may and may not appear), "Detail
  views", "Navigation" (record URLs).
- `web/src/lib/components/brand/index.ts`, `Basil.svelte` (U-002: `Basil` with `pose` and
  `size`, `type Pose`).
- `web/src/lib/components/ui/skeleton/`, `ui/sonner/` (`Toaster`, `toast`), `ui/dialog/`,
  `ui/button/` (U-001b, U-001c).
- `web/src/lib/components/detail/` (U-030a, U-030b: the detail framework; `DetailView.svelte`
  has the `pane-loading` paragraph and a `role="alert"` paragraph, `RecordView.svelte` the
  `not-found` line).
- `web/src/routes/+layout.svelte` (the theme store `theme`, where dialogs are mounted, and, if it
  is still there, the `options.notice` box with `data-testid="options-notice"`).
- `web/src/lib/info.svelte.ts` (`createInfoStore`: `current`, `error`, `refresh`; the layout
  holds the shared one from `getInfoStore()`, named `infoStore` when this card was written):
  `error` set while `current` is undefined means the server cannot be reached. The store keeps
  polling every 30 seconds, so the state clears by itself when the server answers.
- `web/src/lib/controls.test.ts` (U-001b) as the model for a source lint with
  `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`.
- The sites, found by step 1's greps. After the cards this one depends on they are expected
  in: list loading in `ExplorerView.svelte`, `chests/ChestsTab.svelte`,
  `character/CharacterTab.svelte` (U-040b; `pick-hint`), `compare/ComparePage.svelte` (U-034b)
  and the record page (`data-testid="loading"`); `detail/DetailView.svelte` (`pane-loading`);
  inline "Loading ..." or "Looking..." in `ItemHover.svelte`, `shell/StatusControl.svelte`
  (U-010b), `calc/ToolCharacter.svelte` (U-041a), `calc/HitCalc.svelte`,
  `character/ActivePicker.svelte`, `character/CombatDialog.svelte`,
  `character/SlotCandidates.svelte` (U-040a), `search/SearchPalette.svelte` (U-022:
  `search-loading`, `search-empty`); the `role="alert"` paragraphs the cards of waves 2 to 5
  were told to write; `confirm()` in `compare/ComparePage.svelte`,
  `character/SandboxSheet.svelte` (U-040a: `carried-clear`) and `character/SandboxView.svelte`;
  `notice` in `options.svelte.ts`. The greps are the truth.

## Do
1. **Survey.** Run and keep the output for the PR body:
   `grep -rnE "\bLoading\b|Working\.\.\.|Calculating\.\.\." web/src --include=*.svelte`,
   `grep -rn 'role="alert"' web/src --include=*.svelte`,
   `grep -rnE "Could not (load|build)" web/src --include=*.svelte`,
   `grep -rnE "(^|[^.\w])(confirm|alert)\(" web/src --include=*.svelte --include=*.ts`,
   `grep -rnE "notice|dismissNotice" web/src/lib/options.svelte.ts web/src/routes/+layout.svelte`,
   `grep -rnE 'data-testid="[a-z0-9-]*-(empty|errors?)"' web/src --include=*.svelte`.
2. **Wording** in `web/src/lib/states.ts` (pure, no Svelte):
   - `article(noun)`: `'an'` before a vowel, else `'a'`.
   - `listEmpty(noun: string, filtered: boolean)`: filtered gives `{ title: 'No <noun> match',
     text: 'Remove a filter or clear the search.' }`; unfiltered gives `{ title: 'No <noun>',
     text: 'This database has none.' }`. `noun` is the plural in lower case (`weapons`).
   - `pickOne(noun: string)`: `{ title: 'Nothing selected', text: 'Pick <article> <noun> to see
     its details.' }` (singular noun).
   - `loadFailed(what: string)`: `'Could not load <what>.'`
   - `notFound(kind: string, id: string)`: `{ title: 'No <kind> <id>', text: 'It is not in this
     database.' }`; `PAGE_NOT_FOUND = { title: 'Page not found', text: 'Nothing lives at this
     address.' }`.
   - `UNREACHABLE = { title: 'The server is not answering', text: 'touchstone keeps trying.
     Check that the service is running.' }`.
3. **Components** in `web/src/lib/components/state/` (Svelte 5 runes; shared controls only;
   theme tokens only), exported from `state/index.ts`. `LoadingState`, `EmptyState` and
   `ErrorState` each also take `class?: string`, merged onto the root with `cn`, so a site keeps
   its own margin or text size (`class="mt-2 text-xs"`):
   - `LoadingState.svelte`. Props: `label: string`, `verb: string = 'Loading'`, `shape: 'rows' |
     'panel' | 'inline' = 'rows'`, `rows: number = 8`, `working: boolean = false`, `testid:
     string = 'loading'`. Root: `role="status" aria-live="polite" aria-busy="true"
     data-slot="loading-state" data-testid={testid}`. The text is always `{verb} {label}`.
     `rows`: `rows` `Skeleton` bars of `h-6 w-full` with `gap-1`, text `sr-only`. `panel`: a
     `h-6 w-1/2` bar, a four-column grid of `h-14` tiles, three `h-4` lines, text `sr-only`.
     `inline`: a `<span>` with `@lucide/svelte/icons/loader-circle` (`size-3.5 animate-spin`)
     and the visible text in `text-muted-foreground text-sm`. With `working`, whatever the
     shape, it is a centred column of `<Basil pose="working" size={72} />` and the visible text.
   - `EmptyState.svelte`. Props: `title: string`, `text?: string`, `pose: Pose | 'none' =
     'dozing'`, `size: 'sm' | 'md' = 'md'`, `testid: string = 'empty'`, `children?: Snippet`
     (action buttons). Root: `data-slot="empty-state" data-testid={testid}`, a centred column
     (`py-10` for `md`, `py-4` for `sm`); Basil at 96 px (`md`) or 56 px (`sm`) unless `pose`
     is `'none'`; title `text-sm font-medium`; text `text-muted-foreground max-w-sm text-sm`;
     then the children in a `flex gap-2` row.
   - `ErrorState.svelte`. Props: `error: string`, `what?: string`, `title?: string`, `text?:
     string` (a muted line under the heading), `onretry?: () => void`, `inline: boolean = false`, `pose: Pose | 'none' = 'stumped'`, `testid: string
     = 'error'`. Root has `role="alert" data-slot="error-state" data-testid={testid}`. Block
     form: Basil (72 px) unless `pose` is `'none'`, the heading `title ?? loadFailed(what)`
     (just "Something went wrong." when neither is given), the message `error` in
     `text-muted-foreground font-mono text-xs break-words`, and with `onretry` a `Button
     variant="outline" size="sm" data-testid="{testid}-retry"` reading "Try again". `inline`
     form: one `<p class="text-destructive text-sm">` reading `title ? '{title}: {error}' :
     error`, no mascot, no button.
   - `ConfirmDialog.svelte`: renders `confirmer.pending` (step 5) with `ui/dialog`:
     `data-testid="confirm-dialog"`, the title, the text, a cancel `Button variant="outline"
     data-testid="confirm-cancel"` and a confirm `Button data-testid="confirm-ok"`
     (`variant="destructive"` when the request says `destructive`). Escape and closing the
     dialog answer `false`.
4. **Toasts.** `web/src/lib/notify.ts`: `export interface Notifier { info(text: string): void;
   success(text: string): void; error(text: string): void }`, `export const notify: Notifier`
   that forwards to the current sink, and `export function setNotifier(n: Notifier): () =>
   void` (returns a function that restores the previous sink). The module imports nothing from
   `svelte-sonner`; the default sink drops messages, so stores that call `notify` stay testable
   in Node. In `+layout.svelte`: mount `<Toaster theme={theme.current} />` from `ui/sonner`
   once (skip if an earlier card already mounted it) and call `setNotifier({ info: (t) =>
   toast(t), success: (t) => toast.success(t), error: (t) => toast.error(t) })` in the script.
5. **Confirm.** `web/src/lib/confirm.svelte.ts`: `export interface ConfirmRequest { title:
   string; text?: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean }`
   (labels default to "OK" and "Cancel"), and `export const confirmer = { get pending():
   ConfirmRequest | undefined; ask(req: ConfirmRequest): Promise<boolean>; answer(ok: boolean):
   void }`. `ask` while a request is pending answers the earlier one `false`. Mount
   `<ConfirmDialog />` once in `+layout.svelte`.
6. **Apply the rules** to every site of step 1 (outside `components/state/` and
   `components/ui/`):
   - A list or page waiting for its first data: `<LoadingState label={plural noun}
     shape="rows" />`. A detail panel waiting: `shape="panel"`. A word inside a button, a
     picker or a popover: `shape="inline"`. A calculation that takes seconds (monster damage,
     reachability, a simulation, a plan): `working verb="Calculating"`.
   - A request that failed: `<ErrorState what=... error={...} />`, with `onretry` when the
     component already holds a function that sends the same request again. A message that
     belongs to a form or to a result (a validation message, a save error, MME's own error text
     in a calculator result): `<ErrorState inline error={...} />`.
   - Nothing matches the filters: `<EmptyState pose="stumped" {...listEmpty(noun, true)}>` with
     a "Clear filters" button when the list has a clear function. Nothing selected in a
     list-and-detail view: `<EmptyState {...pickOne(noun)} />`. "Nothing here" inside a table,
     a tile, a popover or a dialog: `<EmptyState size="sm" pose="none" ... />` (Basil never
     appears inside lists, tiles or tables).
   - The server cannot be reached (the layout's info store has `error` set and `current`
     undefined): the layout shows `<ErrorState title={UNREACHABLE.title}
     text={UNREACHABLE.text} error={infoStore.error} onretry={() => void infoStore.refresh()}
     testid="unreachable" />` where it renders the page's `children` (U-042 removed the
     bare `/map` layout, so there is one place); the rail and top bar stay.
   - A record URL whose id the server does not know (the `data-testid="not-found"` lines that
     U-011a and U-030b put on the record page and in the detail view): `<EmptyState
     pose="stumped" {...notFound(kind, id)} testid="not-found" />`, keeping whatever link back
     to the list the line had as a `Button variant="outline" size="sm"` child.
   - `web/src/routes/+error.svelte` (new): `<EmptyState pose="stumped" {...PAGE_NOT_FOUND}
     testid="not-found">` with a `Button href="/"` reading "Go to Weapons" for status 404, and
     `<ErrorState error={page.error?.message ?? ''} />` otherwise (`page` from `$app/state`).
   - Every `confirm(...)` becomes `await confirmer.ask({ title, text, confirmLabel,
     destructive })`: the old question is the title, the confirm label is the verb ("Delete",
     "Replace", "Clear"), and deleting or clearing is `destructive: true`. There is no
     `alert(...)` left afterwards.
   - A floating notice (`options.notice` and the box with `data-testid="options-notice"` in
     the layout, if they still exist): the store calls `notify.error(...)` (or `notify.info`
     for news that is not a failure) where it set `notice`; remove `notice`, `dismissNotice`
     and the box. A notice that sits beside the form it is about (`data-testid="notice"` on
     Rooms, `map-notice` on the map) stays where it is, as plain muted text.
7. **Test ids.** Every existing id is kept by passing it as `testid`: `loading`, `pane-loading`,
   and each `*-error`, `*-errors` and `*-empty` id found in step 1 (for example `gear-error`,
   `wsim-error`, `sim-error`, `hit-errors`, `map-error`, `equip-error`, `char-save-error`,
   `char-eval-error`, `compare-empty`, `room-empty`, `map-empty`, `wsim-empty`). `not-found`
   (U-011a, U-030b) is kept the same way. Removed: `options-notice`. New: `empty`, `error`,
   `unreachable`, `<id>-retry`, `confirm-dialog`, `confirm-ok`, `confirm-cancel`. When this card
   was written no file under `web/scripts/` referred to any of these; confirm with
   `grep -nE "loading|not-found|options-notice|-(error|errors|empty)\b" web/scripts/*.cjs` and,
   if a script waits on text or an element this card replaced, list it under `## Follow-ups`
   (the scripts are outside this card).
8. **Tests.**
   - `web/src/lib/states.test.ts`: `article`, both branches of `listEmpty`, `pickOne('item')`
     reads "Pick an item to see its details.", `loadFailed`, `notFound`.
   - `web/src/lib/notify.test.ts`: messages go to the sink set by `setNotifier`; the returned
     function restores the previous sink; with no sink set nothing throws.
   - `web/src/lib/confirm.store.test.ts`: `ask` resolves `true` or `false` by `answer`;
     `pending` is cleared afterwards; a second `ask` answers the first `false`.
   - `web/src/lib/options.store.test.ts` (only if the options store still has the reachability
     action): the three `x.opts.notice` assertions become assertions on a fake `Notifier` set
     with `setNotifier` (`error` called with the same text; not called on success).
   - `web/src/lib/components/state/sweep.test.ts` (new source lint). Over every `.svelte` file
     under `/src/` except `components/state/` and `components/ui/`, with `<!-- -->` comments
     removed:
     - `no hand-written loading text`: with `<script>` blocks removed, no match for
       `/\bLoading\b/` or `/\b(Working|Calculating)(\.\.\.|…)/`.
     - `errors go through ErrorState`: no `role="alert"`; with `<script>` blocks removed no
       match for `/Could not (load|build)/`; no element other than `<ErrorState` carries a
       `data-testid` ending in `-error` or `-errors`.
     - `no browser dialogs`: no match for `/(^|[^.\w$])(confirm|alert)\s*\(/m` in any `.svelte`
       or non-test `.ts` file under `/src/`.
     - `no floating notice`: no file contains `options-notice` or `dismissNotice`.

Constraints that bite here:
- Text the server sends (MME's error text, calculator messages) is shown unchanged; only the
  frame around it changes.
- Svelte 5 runes, TypeScript strict, shared controls from `ui/` only (no raw `<button>`; the
  control lint of U-001b applies to the new files), colours from theme tokens.
- No server change. No new dependency.
- U-051, U-052a and U-052b sweep many of the same components and run after this card, in that
  order (each lists the one before it in `depends`): keep each edit to the state markup
  itself.
- The sweep lint is absolute, so this card runs after every card that writes UI (hence the long
  `depends`): the cards of waves 2 to 5 are told to write `role="alert"` paragraphs and
  "Loading..." lines, and would fail `npm test` if they merged after it.

Decisions
- Errors are one component with an `inline` form, so `role="alert"` has exactly one owner and
  the lint can be absolute.
- Retry is offered only where a retry function already exists; this card adds none to stores.
- `notify` has an injectable sink instead of importing the toast library, because Vitest runs
  the stores in Node.
- A confirm is a promise-returning store plus one mounted dialog, independent of the older
  `dialogs.ask` (which earlier cards may have removed).
- Basil's `working` pose is tied to calculations, not to ordinary loading, which uses
  skeletons: a mascot on every list load would be noise.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/states.test.ts src/lib/notify.test.ts src/lib/confirm.store.test.ts src/lib/components/state/sweep.test.ts src/lib/controls.test.ts` passes.
- `grep -rn 'role="alert"' web/src --include=*.svelte | grep -v "components/state/"` prints nothing.
- `grep -rnE "(^|[^.[:alnum:]_])(confirm|alert)\(" web/src --include=*.svelte --include=*.ts | grep -v "\.test\.ts"` prints nothing.
- `grep -rn "options-notice\|dismissNotice" web/src` prints nothing.
- `grep -c "Toaster" web/src/routes/+layout.svelte` is at least `1`; `grep -c "ConfirmDialog" web/src/routes/+layout.svelte` is at least `1`; `test -f web/src/routes/+error.svelte` succeeds.
- `tools/guard.sh` passes.

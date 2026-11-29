---
id: U-001c
title: Shared overlay controls (popover, sheet, toasts, command)
model: sonnet
phase: 7
depends: [U-001a]
touches:
  - web/src/lib/components/ui/popover/
  - web/src/lib/components/ui/sheet/
  - web/src/lib/components/ui/sonner/
  - web/src/lib/components/ui/command/
  - web/src/lib/components/ui/dialog/dialog-overlay.svelte
  - web/src/lib/overlays.test.ts
  - web/package.json
  - web/package-lock.json
---

## Goal
The overlay half of the shared control set exists under `web/src/lib/components/ui/`: `popover`
(filter popovers, the status control), `sheet` (the phone navigation and the detail panel on
small screens), `sonner` (toasts) and `command` (the Ctrl K search palette). Last third of U-001;
with U-001b it completes the control list of `docs/ui-overhaul.md` (F11). Nothing is mounted or
migrated here: the shell (U-010), the filter bar (U-013), search (U-022) and the states card
(U-050) use them.

## Read
- `docs/ui-overhaul.md`: "Direction" (Controls), "Navigation".
- `web/src/lib/components/ui/dialog/` (all eight files): the pattern for a portalled bits-ui
  overlay, and what `sheet` and the command dialog reuse.
- `web/src/lib/components/ui/dropdown-menu/dropdown-menu-content.svelte`: a floating content
  element with `sideOffset`, `align`, `portalProps`.
- `web/src/lib/components/ui/button/button.svelte` and `index.ts`: the house pattern for
  `data-slot`, `cn`, `...restProps` and the index exports.
- `web/src/lib/utils.ts`.
- `web/node_modules/bits-ui/dist/bits/{popover,dialog,command}/components/*.d.ts` for prop
  types; `web/node_modules/bits-ui/dist/internal/attrs.js` (open and closed are
  `data-state="open" | "closed"`).
- `web/src/lib/theme.svelte.ts` (`Theme` is `'dark' | 'light'`; the store lives in
  `web/src/routes/+layout.svelte`, which this card does not edit).

## Do
Every component: Svelte 5 runes, TypeScript strict, colours only from theme tokens, `ref =
$bindable(null)` where the primitive has one, `class` merged with `cn`, a `data-slot` attribute
named after the file, `...restProps` spread on the element so a caller's `data-testid` and
`aria-*` land on it. Hand-write the files (the shadcn-svelte CLI needs a registry the session may
not reach). Floating surfaces are `bg-popover text-popover-foreground border shadow-md z-50`.

1. `ui/popover/`: `popover-trigger.svelte`, `popover-content.svelte`, `index.ts`. The index
   exports `Root` (bits-ui `Popover.Root`), `Close` (bits-ui `Popover.Close`), `Trigger`,
   `Content`, and the aliases `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverClose`.
   Content renders inside `Popover.Portal`; props `sideOffset = 4`, `align = 'center'`,
   `portalProps`; classes `w-72 rounded-md p-3 outline-none
   origin-(--bits-popover-content-transform-origin)` plus the floating-surface classes.
2. `ui/sheet/`: `sheet-overlay.svelte`, `sheet-content.svelte`, `sheet-header.svelte`,
   `sheet-footer.svelte`, `sheet-title.svelte`, `sheet-description.svelte`, `index.ts`. Built on
   bits-ui `Dialog`. The index exports `Root`, `Trigger`, `Close`, `Portal` (the bits-ui parts
   re-exported), `Overlay`, `Content`, `Header`, `Footer`, `Title`, `Description`.
   - Overlay: `fixed inset-0 z-50 bg-background/80`.
   - Content: prop `side: 'top' | 'right' | 'bottom' | 'left' = 'right'` and `showClose = true`.
     `fixed z-50 flex flex-col gap-3 bg-popover text-popover-foreground p-4 shadow-lg
     outline-none`, plus by side: right `inset-y-0 right-0 h-full w-3/4 max-w-sm border-l`; left
     `inset-y-0 left-0 h-full w-3/4 max-w-sm border-r`; top `inset-x-0 top-0 border-b`; bottom
     `inset-x-0 bottom-0 max-h-[85vh] rounded-t-xl border-t`. With `showClose` it ends with a
     `Dialog.Close` holding `@lucide/svelte/icons/x`, `aria-label="Close"`, at `absolute top-3
     right-3`.
   - Header `flex flex-col gap-1`; Footer `mt-auto flex justify-end gap-2`; Title `text-base
     font-semibold`; Description `text-muted-foreground text-sm`.
3. `ui/sonner/sonner.svelte`, `index.ts`. In `web/`: `npm install svelte-sonner` (1.x, Svelte 5;
   goes in `dependencies`). `sonner.svelte` wraps svelte-sonner's `Toaster`: props are its
   `ToasterProps` with `theme` required (`'dark' | 'light'`, passed by whoever mounts it from the
   theme store), defaults `position = 'bottom-right'` and `closeButton = true`, and
   `style="--normal-bg: var(--popover); --normal-text: var(--popover-foreground);
   --normal-border: var(--border);"`. The index exports `Toaster` and re-exports `toast` from
   `svelte-sonner`. Do not add `mode-watcher`.
4. `ui/command/`: `command.svelte`, `command-dialog.svelte`, `command-input.svelte`,
   `command-list.svelte`, `command-empty.svelte`, `command-group.svelte`, `command-item.svelte`,
   `command-link-item.svelte`, `command-separator.svelte`, `command-shortcut.svelte`,
   `index.ts`. Built on bits-ui `Command`. The index exports `Root`, `Dialog`, `Input`, `List`,
   `Empty`, `Group`, `Item`, `LinkItem`, `Separator`, `Shortcut`.
   - Root (`command.svelte`): `value = $bindable('')`; `bg-popover text-popover-foreground flex
     h-full w-full flex-col overflow-hidden rounded-md`.
   - Dialog: `open = $bindable(false)`, `title = 'Search'`, `description = 'Search every
     record'`; it renders `ui/dialog` `Root` and `Content` (class `overflow-hidden p-0
     max-w-xl`) with `ui/dialog`'s `Title` and `Description` (both `class="sr-only"`) and the
     command `Root` inside, passing `children` through.
   - Input: a row `flex h-10 items-center gap-2 border-b px-3` with
     `@lucide/svelte/icons/search` (`size-4 text-muted-foreground`) and bits-ui `Command.Input`
     (`value = $bindable('')`, `h-10 w-full bg-transparent text-sm outline-none
     placeholder:text-muted-foreground`).
   - List: `max-h-80 overflow-y-auto overflow-x-hidden p-1`. Empty: `py-6 text-center text-sm
     text-muted-foreground`. Group: prop `heading?: string`, rendered with
     `Command.GroupHeading` (`px-2 py-1 text-xs font-medium text-muted-foreground`) above
     `Command.GroupItems`. Item and LinkItem: `flex items-center gap-2 rounded-sm px-2 py-1.5
     text-sm data-selected:bg-accent data-selected:text-accent-foreground
     data-disabled:opacity-50`. Separator: `-mx-1 h-px bg-border`. Shortcut: a `<span>` with
     `num ml-auto text-xs text-muted-foreground`.
5. `ui/dialog/dialog-overlay.svelte`: replace `bg-black/60` with `bg-background/80` (the one raw
   colour left in `ui/`). Nothing else in the dialog directory changes.
6. `web/src/lib/overlays.test.ts` (new), two cases:
   - `the overlay controls exist`: `Object.keys(import.meta.glob('/src/lib/components/ui/*/index.ts'))`
     includes an index for each of `popover`, `sheet`, `sonner`, `command`.
   - `ui/ uses theme tokens only`: every file of
     `import.meta.glob('/src/lib/components/ui/**/*.svelte', { query: '?raw', import: 'default',
     eager: true })` matches none of `/\b(bg|text|border|ring|fill|stroke)-(black|white)\b/`,
     `/#[0-9a-fA-F]{6}\b/`, `/rgba?\(/`. The glob gives source text (vite-plugin-svelte leaves
     `?raw` requests to Vite).

Constraints that bite here:
- Do not edit `web/src/routes/+layout.svelte` or any component outside `ui/`. Mounting the
  `Toaster` is U-050's step; the palette is U-022's.
- U-001b runs in parallel and owns the other `ui/` directories, `controls.test.ts` and
  `controls-legacy.ts`: do not create or edit those.
- No data-testid is added or removed. No existing test changes.

Decisions
- `Toaster` takes `theme` as a prop instead of reading `mode-watcher`: the app already has one
  theme store and the `.dark` class is its only output.
- The sheet's `bottom` side is rounded and height-capped because the phone navigation (five
  groups, each opening its sections) is its main use.
- The dialog overlay's black becomes a token here rather than in a later sweep, so the "tokens
  only" test can cover all of `ui/` from now on.

## Done when
- `cd web && npm ci && npm run check && npm test && npm run build` pass.
- `cd web && npx vitest run src/lib/overlays.test.ts` passes with the two cases.
- `for d in popover sheet sonner command; do test -f web/src/lib/components/ui/$d/index.ts || echo "missing $d"; done` prints nothing.
- `grep -c '"svelte-sonner"' web/package.json` prints `1`; `grep -c "mode-watcher" web/package.json` prints `0`.
- `grep -rn "bg-black" web/src/lib/components/ui` prints nothing.
- `git diff --name-only main -- web/src/routes web/src/lib/components ':!web/src/lib/components/ui'` prints nothing.
- `tools/guard.sh` passes.

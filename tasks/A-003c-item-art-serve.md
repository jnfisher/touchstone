---
id: A-003c
title: Item art in the character's slot grid
model: sonnet
phase: 8
depends: [A-003b, U-040a]
touches:
  - web/src/lib/components/character/SlotGrid.svelte
  - web/src/lib/art.test.ts
  - docs/design.md
---

## Goal
Each tile of the character sheet's slot grid shows the worn item's picture, or the glyph of the
slot when the item has no picture or the slot is empty, in the square U-040a left for it. Last
part of A-003 in `docs/ui-overhaul.md` ("Item art (phase 8)", "Storage": the detail header, the
item popover and the character's slot grid).

## Read
- `tasks/U-040a-character-sheet.md`: "Do" step 5 (`SlotGrid.svelte`: its props, the tile, and
  the placeholder `<span data-slot="slot-art" ...>` it says this card fills).
- `web/src/lib/components/character/SlotGrid.svelte` as it is now.
- `tasks/A-003b-item-art-serve.md`: "Do" steps 2 (`slotKind`, `glyphFor`, `ART_SIZES`) and 4
  (`ItemArt`: props, the two things it renders, `size="sm"` is `size-9`), then
  `web/src/lib/art.ts` and `web/src/lib/components/ItemArt.svelte` as they are now.
- `web/src/lib/art.test.ts`: `describe('wiring')` (how it reads a component's source).

## Do
Constraints that bite here: web only; one component changes. Svelte 5 runes, TypeScript strict,
colours from theme tokens, no raw control and no `border-input` (`controls.test.ts`). The tile
keeps its size: `ItemArt` at `sm` is the same 36 px square as the placeholder. The tile's
`data-testid="slot-{index}"`, its `data-item` (the item popover answers to it) and
`data-flagged` are not touched. The sweeps of phase 7 (U-050 to U-052b) are merged before this
card (through A-003b and A-001a), so their source lints cover `SlotGrid.svelte`; `npm test`
runs them, and the one element added here has no `title` and no control.

1. In `SlotGrid.svelte`, replace the placeholder
   `<span data-slot="slot-art" aria-hidden="true" class="bg-muted size-9 shrink-0 rounded-md"></span>`
   with `<span data-slot="slot-art" class="shrink-0"><ItemArt number={item} kind={slotKind(index)} size="sm" /></span>`,
   where `item` is the tile's worn item number (0 for an empty slot, which has no image and so
   shows the slot's glyph) and `index` the slot index, in whatever names the file uses for
   them. Import `ItemArt` from `$lib/components/ItemArt.svelte` and `slotKind` from `$lib/art`.
   Nothing else in the file changes. If the placeholder is not there in that form, put the same
   element where the file draws the tile's leading square and say so in the report.
2. In `web/src/lib/art.test.ts`, `describe('wiring')`: add `SlotGrid.svelte` to the sources read
   and a case 'the slot grid shows art for every slot': the source contains `<ItemArt`,
   `slotKind(` and `data-slot="slot-art"`, and `size="sm"`.
3. `docs/design.md`, "Item art": add the slot grid to the places that show art (the item's
   image, else the glyph of the slot).

Test ids: none added, none removed. `slot-grid`, `slot-{index}` and every other id of U-040a
stay. The art inside a tile is found as `[data-testid="slot-3"] [data-testid="item-art"]`. No
script under `web/scripts/` is edited.

Decisions
- The glyph in a tile is the slot's, not the item's type: the grid knows the slot of every tile
  without loading the items table, and for worn gear the two agree.
- The wrapper keeps `data-slot="slot-art"` so anything keyed on U-040a's placeholder still
  finds it.
- The candidate list inside a tile's popover gets no art: it is a dense pick list, and the item
  popover over each row already shows the picture.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/art.test.ts src/lib/sheet.test.ts src/lib/controls.test.ts)`
  passes.
- `grep -c "<ItemArt" web/src/lib/components/character/SlotGrid.svelte` prints `1`, and
  `grep -c 'data-slot="slot-art"' web/src/lib/components/character/SlotGrid.svelte` prints `1`.
- `git diff --stat "$BASE" -- web/src` lists only `SlotGrid.svelte` and `art.test.ts`, and
  `git diff --stat "$BASE" -- crates bin fixtures tools` prints nothing
  (`BASE=$(git rev-parse HEAD)` before the first edit); `tools/guard.sh` passes.

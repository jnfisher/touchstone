---
id: A-003b
title: Show item art (ItemArt, detail header, item popover)
model: sonnet
phase: 8
depends: [A-001b, A-003a, U-031]
touches:
  - web/src/lib/api.ts
  - web/src/lib/api.test.ts
  - web/src/lib/art.ts
  - web/src/lib/art.test.ts
  - web/src/lib/art.svelte.ts
  - web/src/lib/art.store.test.ts
  - web/src/lib/components/ItemArt.svelte
  - web/src/lib/components/detail/DetailView.svelte
  - web/src/lib/components/detail/item/ItemDetail.svelte
  - web/src/lib/components/ItemHover.svelte
  - docs/design.md
---

## Goal
An item's picture appears where the item is shown: in the header of its detail view (panel and
page) and in the item popover, through one component, `ItemArt`, that shows the generated image
when the server has one and a glyph for the item's type or slot when it does not. The item view
also shows the item's description text. The browser asks `GET /api/art/index` once and never
requests an image that is not listed. Web half of A-003 in `docs/ui-overhaul.md` ("Detail
views", point 1: "art when there is any"; "Item art (phase 8)", "Storage"); A-003c adds the
character's slot grid.

## Read
- `docs/ui-overhaul.md`: "Direction" (tokens, semantic colours), "Detail views", "Item art
  (phase 8)".
- `tasks/A-003a-item-art-serve.md`: "Do" steps 3 and 4 (the two routes and their JSON).
- `tasks/A-001b-item-descriptions.md`: "Do" steps 3 and 4 (`Pane.description`,
  `Item.description`).
- `tasks/U-030a-detail-framework.md`: "Do" step 3, `DetailHeader.svelte` (its `media?: Snippet`
  prop, kept for this card), and step 4, `DetailView.svelte` (its props, among them `kind`,
  `number`, `pane`, `mode` and `media`). Then the two files as they are now:
  `web/src/lib/components/detail/DetailView.svelte` and `DetailHeader.svelte`.
- `tasks/U-031-item-detail.md`: "Do" step 2 (the order of `ItemDetail`'s sections) and step 5
  (the popover), then `web/src/lib/components/detail/item/ItemDetail.svelte` and
  `web/src/lib/components/ItemHover.svelte` as they are now.
- `web/src/lib/detail.ts`: `Pane`, `ItemFacts` (`type`, `slot`, `weapon`), `CodeLabel`.
- `web/src/lib/api.ts`: `Item`, `createApi` (`getJson`, how a method is added, for example
  `itemChest`). `web/src/lib/api.test.ts`: `res` and 'fetches shop prices fresh each time'.
- `web/src/lib/info.svelte.ts`: the end of the file (`let shared` and `getInfoStore`, the
  pattern for a shared store) and `web/src/lib/info.store.test.ts` (how a store is tested with
  a fake client).
- `web/src/lib/character.ts`: `EQUIP_SLOTS`, `WEAPON_SLOT`. `web/src/lib/enums.ts`: `wornType`,
  `itemType`, `weaponType` (the codes).
- `web/src/lib/components/ui/checkbox/checkbox.svelte`: how a lucide icon is imported
  (`import CheckIcon from '@lucide/svelte/icons/check'`).
- `web/src/lib/controls.test.ts` and `web/src/lib/components/detail/lint.test.ts`: the source
  lints the new and edited files must pass.

The detail framework and the item view were written by cards that ran after this one was
written. Where a name below is not in the file any more, keep to what the file has and make the
same change in its terms.

## Do
Constraints that bite here: web only (`crates/`, `bin/`, `fixtures/` do not change). Svelte 5
runes, TypeScript strict. Every colour from a theme token (`bg-muted`, `text-muted-foreground`,
`border`); no hex, no `rgb(`, no palette classes. No raw `<button>`, `<input>`, `<select>` and no
`border-input`. An image is decoration beside a name that is already text: it has `alt=""`. No
image is requested unless the index lists it. No image file is added to the repository.
This card runs after the whole of phase 7 (it waits for A-001b, and A-001a waits for U-053),
so the files it edits are as the sweeps U-050, U-051, U-052a and U-052b left them and their
lints are in `npm test` (`components/state/sweep.test.ts`, `phone.test.ts`, `wording.test.ts`,
`a11y.test.ts`). The markup written here must pass them as it stands: no `title=` attribute, no
`role="alert"`, no hand-written "Loading" text, no fixed width above the phone's, and `npm run
check` without warnings.

1. **`web/src/lib/api.ts`.** `export interface ArtIndexJson { items: [number, number][] }` (item
   number, version) and, in `createApi`, `async artIndex(): Promise<ArtIndexJson> { return
   getJson('/api/art/index'); }`.
2. **`web/src/lib/art.ts`** (pure: type imports from `./detail` only, no Svelte):
   - `export interface ArtKind { item_type: number; weapon_type: number; worn: number }`.
   - `export const GLYPHS = ['hammer', 'gavel', 'sword', 'swords', 'shield', 'sparkles',
     'crown', 'hand', 'gem', 'footprints', 'biceps-flexed', 'backpack', 'ribbon', 'columns-2',
     'link', 'shirt', 'watch', 'ear', 'glasses', 'venetian-mask', 'target', 'signpost',
     'apple', 'flask-round', 'flame', 'key-round', 'package', 'scroll', 'box'] as const;` and
     `export type Glyph = (typeof GLYPHS)[number];` (each is the name of an icon of
     `@lucide/svelte`).
   - `glyphFor(kind: ArtKind | undefined): Glyph`: `undefined` gives `box`. Item type 1 (a
     weapon) by `weapon_type`: 0 `hammer`, 1 `gavel`, 2 `sword`, 3 `swords`, anything else
     `sword`. Item type 0 (armour) by `worn`: 1 `sparkles`, 2 `crown`, 3 `hand`, 4 and 13 `gem`,
     5 `footprints`, 6 `biceps-flexed`, 7 `backpack`, 8 `ribbon`, 9 `columns-2`, 10 `link`,
     11 `shirt`, 12 `shield`, 14 and 17 `watch`, 15 `ear`, 16 `sparkles`, 18 `glasses`,
     19 `venetian-mask`, anything else (0 included) `shield`. Other item types: 2 `target`,
     3 `signpost`, 4 `apple`, 5 `flask-round`, 6 `flame`, 7 `key-round`, 8 `package`,
     9 `scroll`, 10 `sparkles`, anything else `box`.
   - `slotKind(slot: number): ArtKind | undefined`: for the 20 `EQUIP_SLOTS` indexes, the kind
     of what is worn there: slot 16 (`WEAPON_SLOT`) is `{ item_type: 1, weapon_type: -1, worn:
     0 }`; the others are `{ item_type: 0, weapon_type: -1, worn }` with `worn` from
     `[2, 15, 8, 7, 11, 6, 14, 14, 3, 4, 4, 10, 9, 5, 16, 12, 0, 18, 19, 1]` by index;
     `undefined` outside 0 to 19. (A-003c uses it.)
   - `kindOfFacts(item: ItemFacts | undefined): ArtKind | undefined`: `{ item_type:
     item.type.code, weapon_type: item.weapon?.type.code ?? -1, worn: item.slot?.code ?? 0 }`.
   - `parseArtIndex(json: unknown): Map<number, number>`: the pairs of `json.items` whose two
     members are numbers and whose first is a positive integer; anything else (not an object,
     no `items`, a malformed pair) is skipped without throwing.
   - `artUrl(index: ReadonlyMap<number, number>, n: number): string | undefined`:
     `/api/art/items/${n}?v=${version}` when the index has `n`, else `undefined`.
   - `export const ART_SIZES = { sm: 36, md: 64, lg: 96, xl: 160 } as const;` and
     `export type ArtSize = keyof typeof ART_SIZES;` (CSS pixels).
3. **`web/src/lib/art.svelte.ts`.** `createArtStore(client: { artIndex(): Promise<ArtIndexJson>
   } = api)` returning `{ readonly index: ReadonlyMap<number, number>; readonly loaded: boolean;
   ensure(): Promise<void>; refresh(): Promise<void>; url(n: number): string | undefined }`.
   `index` is `$state.raw`, empty at first. `refresh` fetches and parses; concurrent callers
   share one request; a failure (an older server answers 404) leaves an empty index and sets
   `loaded`, and never throws. `ensure` does nothing once `loaded`, otherwise `refresh`. `url`
   is `artUrl(index, n)`. `export type ArtStore`, `let shared`, `export function
   getArtStore()`, as `info.svelte.ts` does. No timer: the index is read once per page load.
4. **`web/src/lib/components/ItemArt.svelte`.** Props `{ number: number; kind?: ArtKind; size?:
   ArtSize; class?: string }` (`size` defaults to `'md'`). It calls `getArtStore().ensure()` in
   an `$effect`. A `const ICONS: Record<Glyph, typeof Box>` maps every glyph to its icon,
   imported one by one (`import Hammer from '@lucide/svelte/icons/hammer'` and so on, `Box`
   being the `box` icon; all 29 files exist in the installed `@lucide/svelte`), so
   `npm run check` fails if a glyph has no icon. The icon is rendered as
   `{@const Icon = ICONS[glyph]}<Icon class="size-1/2" strokeWidth={1.5} />`. The size classes are written out (`sm`
   `size-9`, `md` `size-16`, `lg` `size-24`, `xl` `size-40`). It renders one of:
   - with a URL from the store and no load error for this `number`:
     `<img src={url} alt="" width={px} height={px} loading="lazy" decoding="async"
     data-testid="item-art" data-art="image" class="bg-muted shrink-0 rounded-md object-cover
     {sizeClass} {className}" onerror={...}>`; `onerror` remembers the number so the glyph
     shows instead (a file removed after the index was read);
   - otherwise `<span data-testid="item-art" data-art="glyph" data-glyph={glyph}
     aria-hidden="true" class="bg-muted text-muted-foreground inline-grid shrink-0
     place-items-center rounded-md {sizeClass} {className}">` holding the icon at half the
     box (`class="size-1/2"`, `strokeWidth={1.5}`).
   The remembered error is cleared when `number` changes.
5. **Detail header.** In `DetailView.svelte`, add a snippet that renders `<ItemArt {number}
   kind={kindOfFacts(pane?.item)} size={mode === 'page' ? 'xl' : 'lg'} />` and hand it to
   `DetailHeader` as `media` when `kind === 'items'` and the host passed no `media` of its own;
   a host's `media` still wins, and other kinds get none. `DetailHeader.svelte` is not edited:
   it already places `media`. While the pane is loading, `kindOfFacts` gives `undefined` and
   the glyph is `box`.
6. **Description.** In `item/ItemDetail.svelte`, as the first thing of the item branch (above
   the usable note and the requirements): `{#if pane.description}<p
   data-testid="item-description" class="text-muted-foreground mb-3 italic">{pane.description}</p>{/if}`.
   Plain text, no heading.
7. **Popover.** In `ItemHover.svelte` the title line becomes a row (`flex items-start gap-3`):
   `<ItemArt number={shown.item.number} kind={shown.item} size="md" />`, then the name and
   number as they are now. Nothing else in the popover changes; its width, placement, request
   and cache stay.
8. **Tests.**
   - New `web/src/lib/art.test.ts`: `describe('glyphs')`: every weapon type 0 to 3 and an
     unknown one; every `worn` code 0 to 19 (4 and 13 the same, 14 and 17 the same); every item
     type 2 to 10 and 99; `undefined` gives `box`; every value returned for those inputs is in
     `GLYPHS`. `describe('slots')`: `slotKind` for 0 to 19 gives a kind whose glyph is not
     `box`, slot 16 gives `sword`, slots 6 and 7 the same glyph, slots 9 and 10 the same,
     `slotKind(20)` and `slotKind(-1)` are `undefined`. `describe('facts')`: `kindOfFacts` on
     `SAMPLE_WEAPON_PANE.item` and `SAMPLE_ARMOUR_PANE.item` (`web/src/lib/detail.samples.ts`)
     gives a weapon glyph and an armour glyph, and `undefined` for `undefined`.
     `describe('index')`: `parseArtIndex({ items: [[7, 100], [12, 200]] })` has two entries;
     `null`, `{}`, `{ items: 'x' }` and `{ items: [[7], ['a', 1], [0, 5], [1.5, 5], [9, 300]] }`
     give 0, 0, 0 and 1 entries; `artUrl` gives `/api/art/items/7?v=100` and `undefined` for a
     number that is not listed.
   - New `web/src/lib/art.store.test.ts`: `ensure` called three times before the answer
     arrives makes one request, then `loaded` is true and `url(7)` is the versioned path; a
     later `ensure` makes no request; `refresh` makes one and picks up a changed version; a
     client that rejects leaves `loaded` true, an empty index, `url(7)` `undefined` and no
     unhandled rejection.
   - `web/src/lib/api.test.ts`, in `describe('computed endpoints')`: 'reads the art index'
     (`createApi(f).artIndex()` requests `/api/art/index` and returns the body).
   - In `art.test.ts`, `describe('wiring')`, on the source text of three files read as
     `controls.test.ts` reads sources (`import.meta.glob` with `query: '?raw'`):
     `ItemArt.svelte` contains `loading="lazy"`, `alt=""` and one icon import for every entry
     of `GLYPHS` (`@lucide/svelte/icons/<glyph>`); `DetailView.svelte` and `ItemHover.svelte`
     contain `<ItemArt`.
   No existing test is changed or removed. The detail directory's `lint.test.ts` (U-030a)
   looks only for raw controls, colour literals and two test ids in `DetailView.svelte`, so
   the new snippet passes it as written; if a test there fails all the same, the fix is in
   this card's markup, not in that test (it is outside this card's `touches`).
9. **Docs.** `docs/design.md`: in "Item art" (written by A-003a) add how the web shows it: the
   index is read once per page load into the art store, `ItemArt` shows the image or the
   glyph for the item's type or slot, and it sits in the detail header and the item popover; in
   "Item popover" add that the card shows the item's art.

Test ids. New: `item-art` (with `data-art="image"` or `"glyph"`), `item-description`. Kept and
not renamed: `item-hover`, `detail`, `detail-header`, `detail-name`, `detail-number`,
`detail-badges`, `item-detail` and every other id of U-030a and U-031. Nothing under
`web/scripts/` names the new ids; do not edit the scripts.

Decisions
- The art is added inside `DetailView` for kind `items`, not by each host, so the list panel,
  the record page, the Compare lists and the Weapon Simulator all get it from one place.
- A glyph is always shown when there is no image (popover included), so layouts do not shift
  when art arrives later.
- Glyphs are lucide icons chosen by weapon type, worn slot or item type; they are stand-ins,
  not brand art (Basil stays out of lists and tiles, per the brief).
- The description is shown in the item view only, as one muted paragraph above the
  requirements; the popover stays compact.
- The index is read once per page load. After copying new images, reloading the page shows
  them; there is no polling.
- An image that fails to load falls back to the glyph instead of a broken-image icon.
- A-003 is split in three (server, this card, the slot grid) because the slot grid comes from
  U-040a, which the brief's dependencies for A-003 do not include.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `(cd web && npx vitest run src/lib/art.test.ts src/lib/art.store.test.ts src/lib/api.test.ts src/lib/controls.test.ts src/lib/components/detail)`
  passes.
- `grep -c "<ItemArt" web/src/lib/components/detail/DetailView.svelte web/src/lib/components/ItemHover.svelte`
  prints at least 1 for both files.
- `grep -n 'data-testid="item-description"' web/src/lib/components/detail/item/ItemDetail.svelte`
  prints one line.
- `grep -rn "api/art/items" web/src --include=*.svelte` prints nothing and
  `grep -rln "api/art/items" web/src --include=*.ts | sort` prints only
  `web/src/lib/art.test.ts`, `web/src/lib/art.store.test.ts` (if it names the path) and
  `web/src/lib/art.ts` (image URLs are built in one place, from the index).
- `grep -nE "(text|bg|border)-(red|green|blue|purple|orange|pink|slate|gray|zinc)-|#[0-9a-fA-F]{6}|rgb\(" web/src/lib/components/ItemArt.svelte web/src/lib/art.ts`
  prints nothing.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/ItemArt.svelte`
  prints nothing.
- `git diff --name-only --diff-filter=A "$BASE" | grep -ciE '\.(webp|png|jpg|jpeg|gif)$'`
  prints `0` (no image file is added), and
  `git diff --stat "$BASE" -- crates bin fixtures tools` prints nothing
  (`BASE=$(git rev-parse HEAD)` before the first edit); `tools/guard.sh` passes.

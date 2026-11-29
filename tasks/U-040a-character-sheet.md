---
id: U-040a
title: Character sheet layout, slot grid and slot candidates
model: opus
phase: 7
depends: [U-020c, U-031, U-034a]
touches:
  - web/src/lib/sheet.ts
  - web/src/lib/sheet.test.ts
  - web/src/lib/realm.svelte.ts
  - web/src/lib/active.store.test.ts
  - web/src/lib/components/character/SheetSection.svelte
  - web/src/lib/components/character/SheetHeader.svelte
  - web/src/lib/components/character/SlotGrid.svelte
  - web/src/lib/components/character/SlotCandidates.svelte
  - web/src/lib/components/character/SandboxGear.svelte
  - web/src/lib/components/character/SandboxSheet.svelte
  - web/src/lib/components/character/SandboxView.svelte
  - web/src/lib/components/character/RealmSheet.svelte
  - web/src/lib/components/character/RealmView.svelte
  - web/src/lib/components/character/DerivedPanel.svelte
  - web/src/lib/components/character/EquipPanel.svelte      # deleted
  - docs/design.md
---

## Goal
A realm character and the Sandbox show the same sheet: a header with the actions, stat tiles,
then sections, with the gear first as a grid of the twenty slots. A slot opens a popover of the
items that fit it, each with its difference from what is worn there (the server's `vs_worn`), and
in the Sandbox one click wears it. The twenty text boxes with Hold and Exclude, the Find Best menu
and the stat-totals column are gone from the page. First of four cards for U-040 (U-040b the list
and addresses, U-040c the embedded Gear Planner, U-040d the Spells section); closes the layout
half of F9 and the character part of F8.

## Read
- `docs/ui-overhaul.md`: "What does not change", F9, "Direction" (accent, semantic colours,
  Controls), "Detail views" (the anatomy the sheet borrows), "Cut list" (the Find Best row).
- `web/src/lib/components/character/`: `SandboxView.svelte`, `EquipPanel.svelte`,
  `ItemPicker.svelte`, `RealmSheet.svelte`, `RealmView.svelte`, `DerivedPanel.svelte` whole;
  the first lines (props) of `IdentityPanel`, `StatsPanel`, `VitalsPanel`, `BlessPanel`,
  `QuestPanel`. Earlier cards changed some of them (U-003c and U-003d took the `.mmec` buttons
  and the Item Manager out of `SandboxView`, U-010a added `char-clear-spells` and `char-reset`,
  U-011a changed `RealmSheet`'s links, U-034a, which this card depends on, renamed the
  `equip-add-compare` button "Pin what is worn" and gave it `pinEquipped`): the files are the
  truth.
- `web/src/lib/character.ts`: `CharacterDoc`, `EvalState` (`stats`, `encum`), `EQUIP_SLOTS`,
  `WEAPON_SLOT`, `EquipStateDoc`, `flaggedSlots`, `equippableChoices`, `characterClient.equip`
  and `.equipState`. `web/src/lib/character.svelte.ts`: `CharacterStore` (`doc`, `options`,
  `evaluated`, `edit`), `getActiveCharacter`.
- `web/src/lib/realm.ts`: `RealmDetail`, `RealmWorn` (`mme_slot`), `wornLines`, `sheetGroups`,
  `storedOnly`, `unexplained`, `fullName`, `realmClient.input`. `web/src/lib/realm.svelte.ts`
  whole, and the test 'realm store' in `web/src/lib/active.store.test.ts`.
- `web/src/lib/evaluate.ts` as U-020b and U-020c left it: `EvalOptions.armour`, `vs_worn`,
  `EvalRow.vs_worn`, `EvalTable.vs_worn`, `evaluateBody`, `evaluateClient`, `deltaText`,
  `VS_WORN_WORDS`. `web/src/lib/globalfilter.ts`: `DEFAULT_FILTER`.
  `tasks/U-020a-slot-type-filters.md` "Do" item 5 (what `vs_worn` holds and which slot a paired
  item is compared with).
- `web/src/lib/components/detail/index.ts` and `view.ts` (U-030a): `StatTiles`, `Tile`.
  `web/src/lib/recordurl.ts` (U-011a): `recordPath`.
- `web/src/lib/components/ui/`: `popover`, `button`, `switch`, `input`, `badge` (their
  `index.ts`), and `web/src/lib/controls.test.ts` with `controls-legacy.ts`.

## Do
Constraints that bite here: web only (nothing under `bin`, `crates` or `fixtures` changes). Every
number and text on the sheet is a field of a server response, shown unchanged; nothing is
calculated in the browser. Svelte 5 runes, TypeScript strict, colours from theme tokens, numbers
in the `num` class. The files this card creates use the shared controls only (the control lint
must pass without adding a file to `controls-legacy.ts`); the five panels that are only moved
(`IdentityPanel`, `StatsPanel`, `VitalsPanel`, `BlessPanel`, `QuestPanel`) and `ItemPicker` keep
their markup and every test id (U-052b converts their controls). The gold accent marks only the
active character and the one primary action.

1. **`web/src/lib/sheet.ts`** (pure, no Svelte import):
   - `SLOT_ORDER: readonly number[]` = `[16, 15, 0, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
     12, 13, 14, 19]` (weapon and off-hand first, then head to feet, then Worn and Everywhere).
   - `SLOT_FILTER: Record<number, string | null>`: the equipment slot index to the `armour.slot`
     key of U-020a: 0 `head`, 1 `ears`, 2 `neck`, 3 `back`, 4 `torso`, 5 `arms`, 6 and 7
     `wrist`, 8 `hands`, 9 and 10 `finger`, 11 `waist`, 12 `legs`, 13 `feet`, 14 `worn`, 15
     `off_hand`, 16 `null` (the weapon list), 17 `eyes`, 18 `face`, 19 `everywhere`.
   - `slotRequest(slot: number, doc: CharacterDoc, minItemLevel = 0): { tab: 'weapons' |
     'armour'; body: EvalRequest }`: `body` is `evaluateBody(doc, { ...DEFAULT_FILTER,
     use_character: true, min_item_level: minItemLevel }, options)` with `options` `{ vs_worn:
     true }` for slot 16 and `{ armour: { slot: SLOT_FILTER[slot] }, vs_worn: true }`
     otherwise. `minItemLevel` is the character store's `options.min_item_level`, the value
     `POST /api/character/equip` applies for a slot, so the popover never lists an item that
     "Wear" would then refuse for its level.
   - `carriedRows(doc: Pick<CharacterDoc, 'carried' | 'stash'>, name: (n: number) => string |
     undefined): { where: 'carried' | 'stash'; item: number; name: string; qty: number }[]`: the
     `carried` stacks, then the `stash` stacks, in stored order; `name` falls back to `Item
     {n}`; a missing list is empty.
   - `interface Candidate { number: number; name: string; worn: boolean; upgrade: boolean;
     deltas: { id: string; label: string; text: string; verdict: 'better' | 'worse' }[] }` and
     `candidates(table: EvalTable, here: number): { against: string; rows: Candidate[] }`:
     one candidate per row with `number > 0`; `name` is the text of the cell under the column
     whose `id` is `name`; `worn` is `number === here`; `upgrade` is `row.vs_worn?.upgrade ===
     true`; `deltas` holds only the non-zero entries of `row.vs_worn.deltas`, in the order of
     `table.vs_worn.columns`, `label` from `VS_WORN_WORDS[id]?.label ?? header`, `text` from
     `deltaText`, `verdict` `better` when the sign agrees with the column's `better`. A row
     without `vs_worn` (the weapon list's punch row has none) gets `deltas: []` and `upgrade:
     false`. `against` names what the rows that are not worn were compared with: take the
     `vs_worn.slot` of the first row whose `vs_worn.worn` is not its own `number` (a worn item
     is compared with itself, so with both fingers filled the two worn rows carry different
     slots); when every row that has `vs_worn` is a worn one, the slot of the first of them.
     `against` is the `name` of the `table.vs_worn.worn` entry with that `slot`, or `'nothing'`
     when there is no such entry or no row has `vs_worn`. Order: the worn item (`number ===
     here`) first, then upgrades, then the rest; inside each group by the first compared
     column's delta in its better direction (a row without `vs_worn` counts as 0), then by
     name.
   - `sheetTiles(ev: EvalState): Tile[]` (`Tile` of `components/detail/view`), ids and labels
     in this order, values quoted from `ev.stats` (the indexes of `DERIVED_STAT_NAMES`): `hp`
     "Hit points" `stats[5]`; `mana` "Mana" `stats[6]`; `defence` "AC / DR" `${stats[2]} /
     ${stats[3]}`; `damage` "Damage" `${stats[30]} - ${stats[11]}`; `accuracy` "Accuracy"
     `stats[10]`; `encum` "Encumbrance" `${ev.encum.current} / ${ev.encum.max}` with `sub`
     `ev.encum.tag ?? undefined`.
   - `wornSlots(d: Pick<RealmDetail, 'worn' | 'weapon'>): { item: number; name: string }[]`:
     twenty entries (`{ item: 0, name: '' }` when empty), each `worn` entry at its `mme_slot`
     (an `mme_slot` outside 0 to 19 is skipped), the weapon at 16 when `weapon.mapped`.
2. **`realm.svelte.ts`.** The store also holds the selected character's mapped input: `let
   input = $state.raw<CharacterDoc>()`, exposed as `get input()`. `loadDetail` asks
   `client.input(selected)` together with `client.detail(selected)` (`Promise.allSettled`, same
   ticket); a failed input read leaves `input` undefined and is not an error; `select` and a
   dropped character clear it.
3. **`SheetSection.svelte`.** Props `{ title: string; testid: string; count?: number;
   collapsible?: boolean; open?: boolean; actions?: Snippet; children: Snippet }` (`open` is
   `$bindable(true)`). `<section data-testid={testid} class="bg-card text-card-foreground
   rounded-lg border p-3">`; a header row (`mb-2 flex items-center gap-2`) with the title as
   `<h3 class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">` (the
   classes of `headingCls` in `calc/styles.ts` without its `mb-2`; write them out, do not
   import it) and the count after it in `num`; with `collapsible` the `<h3>` holds a `Button
   variant="ghost" size="sm"` that reads the title, has `aria-expanded={open}` and
   `data-testid="{testid}-toggle"` and flips `open`; `actions` at the end of the row
   (`ml-auto`); the children are rendered only while `open` (always, without `collapsible`).
4. **`SheetHeader.svelte`.** Props `{ name: string; line: string; kind: 'sandbox' | 'realm';
   active: boolean; onActive: () => void; actions?: Snippet }`. The name in `<h2
   data-testid="sheet-name" class="font-display text-lg font-semibold">`, `line` under it in
   muted text (`data-testid="sheet-line"`), a `Badge variant="outline"
   data-testid="sheet-kind"` reading "Sandbox" or "Realm, read-only", and an action row
   (`data-testid="sheet-actions"`): `Button size="sm" data-testid="make-active"`, `variant`
   `default` and the text "Make active" when not `active`, `variant="secondary"`, `disabled`
   and "Active character" when it is; then the `actions` snippet.
5. **`SlotGrid.svelte`.** Props `{ slots: { item: number; name: string }[]; flags?: boolean[];
   doc: CharacterDoc | undefined; editable: boolean; minItemLevel?: number; onpick?: (slot:
   number, item: number) => void }` (`minItemLevel` is 0 by default and handed on to
   `SlotCandidates`). Root `<div data-testid="slot-grid" class="grid grid-cols-2 gap-2 sm:grid-cols-3
   xl:grid-cols-4">`, one tile per `SLOT_ORDER` entry. A tile is a `Popover.Root` (one open at
   a time: keep the open slot index in state, `open={openSlot === index}` and
   `onOpenChange={(o) => (openSlot = o ? index : undefined)}`) whose trigger is a `Button
   variant="outline"`, written with the trigger's `child` snippet (`<Popover.Trigger>{#snippet
   child({ props })}<Button {...props} ...>`, as `components/filter/FilterBar.svelte` writes
   its "+ Filter" trigger) so the button is the trigger and not a button inside one. It has
   `data-testid="slot-{index}"`, `data-item={item || undefined}` (the item popover of
   `ItemHover` answers to it), `data-flagged={flags?.[index] ?? false}`, classes `h-auto w-full
   justify-start gap-2 px-2 py-1.5 text-left` and, when flagged, `border-destructive`. Inside:
   `<span data-slot="slot-art" aria-hidden="true" class="bg-muted size-9 shrink-0
   rounded-md"></span>` (A-003 puts the art or glyph there), then a column with the slot's
   label (`EQUIP_SLOTS[index].label`, `text-muted-foreground text-[11px]`) over the item's name
   (`truncate`, `text-destructive` when flagged) or "Empty" in muted text. The
   `Popover.Content` (`class="w-96"`, `align="start"`) holds `<SlotCandidates>` and is rendered
   only while that tile is open; a pick closes it.
6. **`SlotCandidates.svelte`.** Props `{ slot: number; doc: CharacterDoc | undefined; worn:
   number; editable: boolean; minItemLevel?: number; onpick: (item: number) => void }`. Root
   `data-testid="slot-candidates"`.
   - Without a doc, or with `doc.class === null || doc.race === null`: the muted line "Pick a
     class and race to see what fits here." and nothing else.
   - Otherwise it asks `evaluateClient.evaluate(tab, body, signal)` with `slotRequest(slot,
     $state.snapshot(doc), minItemLevel)` once on mount (aborted on destroy) and shows "Looking..." (muted),
     the error in `role="alert"`, or the list.
   - Head: the slot's label and "compared with {against}" in muted text
     (`data-testid="slot-against"`); an `Input` quick filter (`data-testid="slot-search"`,
     placeholder "Filter by name", every word must be in the name); a `Switch` "Upgrades only"
     (`data-testid="slot-upgrades"`, off at first).
   - With `editable` and `worn > 0`: `Button variant="outline" size="sm"
     data-testid="slot-clear"` "Take off" calling `onpick(0)`.
   - The rows of `candidates(table, worn)` after the two filters, at most 60, in a `max-h-80
     overflow-y-auto` list (`data-testid="slot-rows"`): each row
     `data-testid="slot-row-{number}"` with the name as `<a href={recordPath(tab, number)}
     data-item={number} class="text-info hover:underline">`, a `Badge variant="streak"` "worn"
     on the worn item, the deltas as `label text` pairs in `num text-xs` (`text-positive` for
     `better`, `text-destructive` for `worse`), and, with `editable` and not `worn`, `Button
     size="sm" variant="outline" data-testid="slot-wear-{number}"` "Wear" calling
     `onpick(number)`. When more than 60 pass: the muted line "{n} more: narrow the filter or
     open the full list." No row: "Nothing this character can use fits here."
   - Foot: `Button variant="link" data-testid="slot-open-list"` "Open the full list" with
     `href` `/weapons` for slot 16 and `/armour?slot={SLOT_FILTER[slot]}` otherwise (`slot` is
     U-020b's query parameter for the slot chip).
7. **`SandboxGear.svelte`** replaces `EquipPanel.svelte`. Props `{ store: CharacterStore;
   items: Item[] }`. It keeps, from `EquipPanel`: the debounced `characterClient.equipState`
   request (only its `flags` are read now), `act(item, opts)`, `messages`, `problem`, `use2nd`,
   `toggleOff`, the "equip any item" `ItemPicker` (`equip-anywhere`) with its `equip-toggle`
   box, and the lines `equip-flags`, `equip-message`, `equip-error`. It drops everything about
   Find Best (`findBest`, `hold`, `noLimited`, `excluded`, `last`, `lastLabel`, the menu, Next
   Best), the per-slot pickers and the stat totals. Markup: a wrapping row of the switches and
   buttons, as shared controls with their ids kept (`equip-filter` "Only items this character
   can use" as a `Switch` showing `store.doc.global_filter` and writing it through
   `store.edit((d) => (d.global_filter = v))` (it stays: it is MME's "use character" tick,
   which the character's calculation reads and the server's slot rule obeys);
   `equip-2nd-wrist` as a `Switch`; `equip-add-compare` as `Button variant="outline"
   size="sm"` with the label, title and handler U-034a gave it in `EquipPanel.svelte` ("Pin
   what is worn", `getCompareStore().pinEquipped(...)`); `equip-clear` as `Button
   variant="outline" size="sm"`); then `<SlotGrid slots={...} flags={flags}
   doc={store.doc} editable minItemLevel={store.options.min_item_level} onpick={(slot, item) =>
   void act(item, { slot })} />` where
   `slots` maps `store.doc.equipped` to `{ item, name }` with the name from `items` (`Item
   {n}` for a number that is not in the table); then the anywhere search and the three lines.
   Root keeps `data-testid="equip-panel"`. Delete `EquipPanel.svelte`.
8. **`SandboxSheet.svelte`** (new; the sections of the Sandbox). Props `{ store:
   CharacterStore; classes: ClassRec[]; races: Race[]; items: Item[] }`. Root
   `data-testid="sandbox-sheet"`, a column with `gap-3`:
   - `SheetHeader` with `name` `store.doc.name || 'Unnamed character'`, `line` the race and
     class names and `level {n}` (or "Pick a class and race"), `kind="sandbox"`, `active`
     `getActiveCharacter().choice.kind === 'sandbox'`, `onActive` selecting `{ kind: 'sandbox'
     }`.
   - `<StatTiles tiles={store.evaluated ? sheetTiles(store.evaluated) : []} />`.
   - A grid `grid items-start gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`. Left column:
     `SheetSection title="Character" testid="sheet-identity"` with `IdentityPanel`;
     `SheetSection title="Gear" testid="sheet-gear"` with `SandboxGear`; and, only while
     `carriedRows(store.doc, ...)` is not empty, `SheetSection title="Carried and stashed"
     testid="sheet-carried" count={rows.length}`: the muted line "From an imported inventory.
     Carried items count for weight and abilities.", then a list (`data-testid="carried-rows"`)
     of the rows, each the name in a `<span data-item={item}>` (the item popover answers to
     it), "stashed" in muted text for a `stash` row and the quantity in `num`; its `actions`
     snippet holds `Button variant="outline" size="sm" data-testid="carried-clear"` "Clear",
     which after `confirm('Clear the carried and stashed items?')` (U-050 turns `confirm` into
     a dialog) runs `store.edit((d) => { d.carried = []; d.stash = []; })`. Names come from the
     `items` prop. Right column:
     `SheetSection title="Stats" testid="sheet-stats"` with `StatsPanel`; `title="Vitals"
     testid="sheet-vitals"` with `VitalsPanel`; `title="Bless" testid="sheet-bless"` with
     `BlessPanel`; `title="Quests" testid="sheet-quests"` with `QuestPanel`.
   - Under the grid `SheetSection title="All numbers" testid="sheet-derived" collapsible`
     (closed at first) with `DerivedPanel`.
   The moved panels each print their own small heading today: delete that `<h3>` from
   `DerivedPanel` only (the section titles it); leave the other five files untouched, their
   inner heading is removed by U-052b's pass.
9. **`SandboxView.svelte`.** Keep the toolbar row and the error lines as they are. Delete the
   `sandbox-inactive` paragraph (the header's `make-active` replaces `sandbox-make-active`) and
   the whole panel grid with its four `<section>`s; render `<SandboxSheet {store} {classes}
   {races} {items} />` in their place. The `CombatDialog` block stays.
10. **`RealmSheet.svelte`.** New props `{ detail: RealmDetail; input: CharacterDoc |
    undefined; isActive: boolean; onActive: () => void; onCopy: () => void }`; `RealmView`
    passes `input={realm.input}`. Rebuilt with the same parts, root `data-testid="realm-sheet"`:
    - `SheetHeader` (`name` `fullName(id)`, `line` as today's second line, `kind="realm"`), its
      `actions` snippet holding `Button variant="outline" size="sm"
      data-testid="copy-to-sandbox"` "Copy to sandbox".
    - `StatTiles` from `detail.sheet` when there is one.
    - `SheetSection title="Gear" testid="sheet-worn"`: `<SlotGrid slots={wornSlots(detail)}
      doc={input} editable={false} />`.
    - `SheetSection title="About" testid="sheet-about"`: today's `<dl>` of exp, alignment,
      gang, lives, last on, CP, coins, the assumed attack and the location link
      (`sheet-location`).
    - The `sheet-unmapped` box and the `sheet-error` line as they are.
    - `SheetSection title="Touchstone beside the game" testid="sheet-compare"`: the summary
      (`differs-summary`), the three tables (their `sheet-<group>` ids kept) and the "Also
      stored by the game" line.
    - `SheetSection`s "Inventory" (`sheet-inventory`), "Spellbook" (`sheet-spellbook`), "Active
      spells and abilities" (`sheet-active`), contents as today.
    - `SheetSection title="All numbers" testid="sheet-derived" collapsible` (closed) with
      `DerivedPanel`.
    The item, spell and room links keep the handlers U-011a gave them.
11. **Scripts.** No file under `web/scripts/` uses one of the removed ids (checked when this
    card was reviewed; the "Done when" grep over `web/scripts` proves it), so no script is
    edited here.
12. **Tests.**
    - New `web/src/lib/sheet.test.ts` (invented data only): 'orders the twenty slots, weapon
      first' (`SLOT_ORDER` is a permutation of 0 to 19 that starts 16, 15); 'maps each slot to
      the list filter' (the table of step 1 written out; 16 is null; no slot maps to
      `nowhere`); 'asks the list for the slot, compared with what is worn' (slot 0: tab
      `armour`, `options` exactly `{ armour: { slot: 'head' }, vs_worn: true }`,
      `global_filter.use_character` true, `global_filter.min_item_level` 0, `character` the doc;
      slot 16: tab `weapons`, `options` `{ vs_worn: true }`; slots 9 and 10 send the same body;
      `slotRequest(0, doc, 15)` sends `min_item_level` 15); 'lists what is carried, then what
      is stashed' (`carriedRows` for two carried stacks and one stashed, one number without a
      name giving `Item {n}`; a document without either list gives none); 'reads the candidates
      from the answer' (a hand-written table with `vs_worn`: the worn item first, then the
      upgrade, zero deltas left out, `verdict` follows `better: 'lower'` for a weight column,
      `against` is the worn entry's name, and `'nothing'` for a table whose `vs_worn.worn` is
      empty; a row with `number` 0 is left out; a row without `vs_worn` has no deltas and is
      not an upgrade); 'names the item the unworn rows are compared with' (both fingers
      filled: the table's first row is the item in slot 10 with `vs_worn: { slot: 10, worn:
      <itself>, ... }`, then the item in slot 9 with slot 9, then a third finger row with
      `slot: 9`; `candidates(table, <the slot 10 item>).against` is the name of the `worn`
      entry of slot 9); 'tiles quote the sheet' (the six ids in
      order; each value contains the `stats` strings unchanged); 'lays worn gear on the twenty
      slots' (two worn items and a mapped weapon land on their `mme_slot` and 16; an unmapped
      weapon does not).
    - `active.store.test.ts`, 'realm store': after `select(3)` `s.realm.input?.name` is
      `'Cormac'`; after the refresh that drops the character it is undefined. Add 'a failed
      input read still shows the sheet' (`client.input` rejects once: `detail` is set, `input`
      undefined, `detailError` undefined).
13. **Docs.** `docs/design.md`, "Web UI": replace the one-line `**Characters.**` paragraph
    U-010b left ("Not written yet (U-040a).") and touch no other paragraph of the section. It
    describes the character sheet: one layout for both
    kinds (`SheetHeader`, tiles from `sheetTiles`, `SheetSection`s), the slot grid, and that a
    slot's candidates are `POST /api/evaluate/{armour|weapons}` with the slot and `vs_worn`
    for that character, whatever the lists' "Usable by" pill says.

Test ids. Kept: `sandbox-view` and the toolbar's ids, `char-name`, `char-class`, `char-race`,
`char-level`, `char-alignment`, `char-stat-*`, `char-cps`, `char-vitals` and the ids inside it,
`char-bless-*`, `char-quest-*`, `char-derived`, `char-derived-{i}`, `equip-panel`,
`equip-filter`, `equip-2nd-wrist`, `equip-anywhere`, `equip-toggle`, `equip-add-compare`,
`equip-clear`, `equip-flags`, `equip-message`, `equip-error`, `realm-view` and the list's ids,
`realm-sheet`, `sheet-name`, `make-active`, `copy-to-sandbox`, `sheet-location`,
`sheet-unmapped`, `sheet-error`, `differs-summary`, the comparison tables `sheet-stats`,
`sheet-vitals-and-skills` and `sheet-bonuses`, `sheet-worn`, `sheet-inventory`,
`sheet-spellbook`, `sheet-active`. New: `sandbox-sheet`, `sheet-line`, `sheet-kind`,
`sheet-actions`, `sheet-identity`, `sheet-gear`, `sheet-vitals`, `sheet-bless`, `sheet-quests`,
`sheet-derived`, `sheet-derived-toggle`, `sheet-about`,
`sheet-compare`, `sheet-carried`, `carried-rows`, `carried-clear`, `slot-grid`, `slot-{index}`,
`slot-candidates`, `slot-against`, `slot-search`,
`slot-upgrades`, `slot-clear`, `slot-rows`, `slot-row-{number}`, `slot-wear-{number}`,
`slot-open-list`. Removed: `char-equip-{i}`, `equip-hold-{i}`, `equip-exclude-{i}`,
`find-best-menu`, `find-best-group-*`, `find-best-*`, `next-best`, `find-best-no-unique`,
`find-best-last`, `equip-totals`, `equip-total-{i}`, `sandbox-inactive`, `sandbox-make-active`.
`sheet-stats` names the Sandbox's Stats section and the realm sheet's first comparison table;
the two never share a page.

Decisions
- Find Best leaves the page with the equipment panel in this card; its client code and server
  route are removed in U-040c, which puts the Gear Planner in its place. Until then the planner
  is one click away under Tools.
- A slot's candidates come from the list endpoint with the slot filter and `vs_worn`, not from
  `equip-state`'s pick lists: the same rows, numbers and differences as the Armour and Weapons
  lists, and nothing new on the server. `equip-state` is still asked, for the red flags.
- The candidates are always "usable by this character" at its own level; levels ahead belongs
  to the lists and the planner.
- For the paired slots the difference is against the slot the server compares with (the first
  empty finger, else the first; always the first wrist); the popover names the item it compared
  with, so Finger 2 never claims a comparison it did not make.
- "Wear" goes through `POST /api/character/equip` with the slot, as the old pick lists did. If
  the server refuses the item for that slot, its reason shows in `equip-error` and nothing
  changes. The candidates are asked with the same minimum item level the equip call uses.
- The Sandbox lists what a character carries and has stashed, with one "Clear": since U-003d
  removed the Item Manager a pasted inventory still counts for weight and abilities, and this
  is the only place that shows it or takes it away again. There is no per-item editing.
- A realm sheet gets the same popover without "Wear": names link to the item pages. Trying
  gear on is the Sandbox's job ("Copy to sandbox").
- The stat-totals column is replaced by the six tiles; every one of its numbers is still under
  "All numbers".
- The five editing panels are moved, not rewritten, to keep this card to the layout; their
  controls are U-052b's.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/sheet.test.ts src/lib/active.store.test.ts src/lib/controls.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty and
  `git status --porcelain -- bin crates fixtures` prints nothing.
- `test ! -e web/src/lib/components/character/EquipPanel.svelte` succeeds and
  `grep -rn "EquipPanel" web/src --exclude=controls-legacy.ts` prints nothing (that list keeps
  the names of deleted files on purpose and is not edited).
- `grep -rnE "char-equip-|find-best|next-best|equip-hold|equip-exclude|equip-total|sandbox-make-active" web/src/lib/components web/src/routes web/scripts`
  prints nothing.
- `grep -nE "<(input|select|textarea|button)([ >/]|$)|border-input" web/src/lib/components/character/{SheetSection,SheetHeader,SlotGrid,SlotCandidates,SandboxGear,SandboxSheet,RealmSheet}.svelte`
  prints nothing.
- `grep -c "<SlotGrid" web/src/lib/components/character/SandboxGear.svelte web/src/lib/components/character/RealmSheet.svelte`
  prints `1` for each file; `grep -c "<SheetHeader" web/src/lib/components/character/SandboxSheet.svelte web/src/lib/components/character/RealmSheet.svelte`
  prints `1` for each.
- `git diff --name-only "$BASE" -- web/src/lib/controls-legacy.ts web/scripts` prints nothing.
- `grep -c "Not written yet (U-040a)" docs/design.md` prints `0`.

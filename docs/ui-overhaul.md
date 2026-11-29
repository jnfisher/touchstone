# UI overhaul (phase 7) and item art (phase 8)

The brief for the `U-` and `A-` cards. It records what was reviewed, what John decided, and the
shared names every card uses, so that cards written and run in parallel fit together. A card's own
text wins where it is more specific; this file wins where two cards disagree.

## What does not change

- **Calculated values.** Every number and every line of MME text the server produces today stays
  as it is (CLAUDE.md rule 4). Server changes in these phases are additive: typed fields beside the
  text, new filter inputs passed to filters that are already ported, new endpoints. A test pins each
  typed field against the text it mirrors.
- **The rules crates.** `touchstone-rules`, `touchstone-vb6` and `touchstone-model` keep their
  modules, including the ones whose UI is removed. Only `bin/touchstone` handlers and the web lose
  code.
- **CI.** Under five minutes, no browsers in PR CI (CLAUDE.md rule 7). Browser checks live in the
  manual tools workflow.
- **No manual testing** (rule 5). Every "Done when" is a command.

## What was reviewed

touchstone 0.6.0 on the stock v1.11p database: all 12 tabs, the 8 calculators, the map, every menu
and dialog, dark, light and 390 px wide. Realm views were read from code. Findings, most severe
first; cards cite them as F1 to F12.

| # | Finding | Where |
|---|---|---|
| F1 | At 390 px the section tabs shrink to nothing: a phone cannot change section, and the theme button overlaps the character picker. | `web/src/routes/+layout.svelte` |
| F2 | F1 to F11 are bound to tabs with the default suppressed: F5 opens Shops instead of reloading, F11 opens Compare instead of fullscreen. | `web/src/lib/sections.ts`, `+layout.svelte` |
| F3 | No slot or type filter in the UI. `ArmourFilter` (`types`, `no_limit`, `non_magic`, `worn`) and `WeaponFilter` (`include_limited`, `max_speed_text`, `handed`, `max_str_text`, `min_dmg_text`, `magic_level`, `non_magic`, `backstab_only`) are ported and tested, but the evaluate endpoint leaves them at `default()`. | `bin/touchstone/src/evaluate.rs` (`fn weapons`, `fn armour`), `crates/touchstone-rules/src/filters.rs` |
| F4 | Item panes omit the item's own stats: an armour pane is one abilities line and a source list. | `web/src/lib/explorers.ts` (`titleOnly`), `DetailPane.svelte` |
| F5 | Details are MME text: weapon damage is one sentence, the monster pane is MME's list view line by line in its VB colours, sources are strings with an unlabelled percent column. | `bin/touchstone/src/panes.rs`, `web/src/lib/detail.ts` |
| F6 | Lists show four or five columns: 42 px rows, generous widths, right-aligned numeric headers over left-aligned values, a permanent filter icon on every header. | `web/src/lib/grid/` |
| F7 | Nothing is linkable: routes stop at `/monsters`; selection and filters live in memory, so the app carries its own Back and Forward. | `web/src/routes/`, `navhistory*`, `explorer-state.svelte.ts` |
| F8 | Useful actions exist only in the right-click menu. | `web/src/lib/contextmenu.ts` |
| F9 | The Sandbox sheet is one long form (bless and quests before gear, half the width empty, 20 slot text boxes with Hold and Exclude). With no realm the tab opens on an empty Realm notice. | `web/src/lib/components/character/` |
| F10 | Three rows of chrome on every page: a one-item Tools menu, MME's Options menu, a global filter bar that also shows where it does nothing, an unlabelled profile badge. | `+layout.svelte`, `OptionsMenu.svelte`, `GlobalFilterBar.svelte` |
| F11 | No identity: zero-chroma shadcn greys, native blue checkboxes and selects, hand-written class strings instead of shared controls, the Svelte logo as favicon. | `web/src/app.css`, `web/src/lib/assets/favicon.svg` |
| F12 | Wording assumes MME fluency: "Rgn", "Armr Type", "BSAccu", "Calc. Combat", `*Spells*` for a filtered list, 9999 for "no limit", abilities by number, "works as in MME" help. | list headers, `MonsterFilters.svelte`, calculators |

## Decisions (John, 2026-11-28)

1. **Mascot:** Basil, the assayer's pebble.
2. **Cut list:** as below. John does not run MME-era setups; touchstone is designed for a live
   Quicksilver realm first, and must still work on a plain `.mdb`.
3. **Navigation:** a grouped left rail.
4. **Detail views:** structured panels only. No raw-text toggle; "Copy details" still yields the
   MME text.
5. **Item art:** generated on John's own Linux machine with ComfyUI (Radeon RX 6800), for every
   item that has a description. Phase 8.

## Direction: dark assay stone, one gold streak

A touchstone is a slab of dark basanite; gold rubbed across it leaves a streak that shows its
quality. The look takes its materials from there.

- **Neutrals** are slate with a slight blue-green cast, never zero chroma.
- **One accent**, gold ("streak"), marks what is selected, active or best. It is not decoration.
- **Semantic colours** are separate from the accent: `positive` (better than worn, met),
  `destructive` (worse, unmet, unusable), `info`, `warning`. The monster pane's VB colours map to
  these, not to raw red, green and blue.
- **Dark is the default theme**; light uses the same hues on pale stone grey with a darker ochre
  accent. Both are designed, neither is an inversion.

Reference values (U-001 writes them as `oklch()` like the existing tokens, keeps every existing
token name, and checks text contrast of at least 4.5:1 in both themes):

| Token | Dark | Light | Use |
|---|---|---|---|
| `--background` | `#14181b` | `#eceff0` | page |
| `--card`, `--popover` | `#1b2126` | `#f8f9f9` | panels |
| `--muted`, `--accent`, `--secondary` | `#232b31` | `#e1e6e8` | raised, hover, selected row |
| `--foreground` | `#e6eaec` | `#182024` | text |
| `--muted-foreground` | `#93a0a8` | `#55626a` | secondary text |
| `--border` | `#2c353b` | `#cfd6da` | dividing lines |
| `--input` | `#66747d` | `#7d8a92` | the edge of a control, at least 3:1 against the page and a panel (raised on 2026-11-29: at the divider's colour an empty box could hardly be seen) |
| `--primary` (new meaning: the streak) | `#e3b341` | `#8a5f00` | selected, active, primary button |
| `--primary-foreground` | `#1b1503` | `#ffffff` | text on the streak |
| `--positive` | `#5cc48d` | `#1c7449` | better, met |
| `--destructive` | `#f0796b` | `#ad3327` | worse, unmet |
| `--info` | `#7fb0ee` | `#285fa6` | links to records |

**Type.** Three roles, bundled with the app through `@fontsource` packages (the Pi may have no
internet; no CDN): a display grotesque for the wordmark and headings (Bricolage Grotesque), Inter
for the interface, JetBrains Mono for every number in a list, tile or table. Numbers always use
tabular figures and align right.

**Density.** Two list densities, `compact` (28 px rows, the default) and `comfortable` (36 px),
chosen in Settings and stored per browser.

**Controls.** One set of shared components under `web/src/lib/components/ui/` (shadcn-svelte):
`button` (exists), `input`, `select`, `checkbox`, `switch`, `badge`, `chip`, `popover`, `sheet`,
`sonner` (toasts), `skeleton`, `command`. No component writes its own control classes.

## Navigation

A left rail on screens 1024 px and wider; below that a bottom bar with the five groups, each
opening a sheet with its sections. One top bar: the search field (Ctrl K), the active character,
and one data-source status control that merges today's profile badge, refresh button and info
popover.

| Group | Sections (route) |
|---|---|
| Gear | Weapons (`/weapons`), Armour (`/armour`), Items (`/items`), Chests (`/chests`) |
| World | Monsters (`/monsters`), Shops (`/shops`), Rooms and map (`/rooms`) |
| Lore | Spells (`/spells`), Classes (`/classes`), Races (`/races`) |
| You | Characters (`/character`), Compare (`/compare`) |
| Tools | Tools hub (`/tools`), each tool at `/tools/<slug>`; `/calc/<slug>` redirects |

Records have URLs: `/<section>/<id>` (rooms: `/rooms/<map>/<room>`). List filters, sort and search
live in the query string. Browser history replaces the in-app Back and Forward. There are no
F-key bindings; the keyboard shortcuts are Ctrl K (search), `/` (focus the list filter) and Escape.

## Lists and filters

- One toolbar for every list, the **filter bar** (`web/src/lib/components/filter/`): title and
  count, quick search, facet chips, "+ filter" popovers, each active filter as a removable pill,
  "Clear all". A filtered list is shown by its pills and count, not by `*Title*`.
- **Usable by** replaces the global filter bar: a pill on each item and spell list, defaulting to
  the active character, with the old class, race, level, alignment and minimum item level inside
  its popover.
- **Levels ahead** (John, 2026-11-28): inside the Usable by popover, a number X (0 by default,
  quick picks +5 and +10, any value typed) widens the list to what the character can use at its
  level plus X. The pill then reads "Usable by Tester +5 levels" and X is in the query string
  (`ahead=5`). Only the level test moves: class, race, alignment and every other restriction stay
  the character's, and every calculated cell is still worked out for the character as it is now.
  A row that is only there because of X shows the level it unlocks at ("at 35") in a muted badge,
  and that level is sortable, so "what do I get in the next five levels" is one click. On the
  server this is one additive field, `level_ahead`, on the evaluate request's global filter
  (which is `deny_unknown_fields` today), used only when `use_character` is on; the level tested
  is the character's level plus `level_ahead`, capped at the maximum level. U-020 owns it.
  The Gear Planner gets the same option in place of its "Ignore level" tick (U-044).
- **Slot chips** on Armour (All, Head, Ears, Neck, Back, Torso, Arms, Wrist, Hands, Finger, Waist,
  Legs, Feet, Off-hand, Worn, Eyes, Face) with counts; **type chips** on Weapons (1H blunt, 2H
  blunt, 1H sharp, 2H sharp, staff where the data has it). They drive the ported filters (F3).
- **vs worn**: item lists show the difference from what the active character wears in that slot,
  and offer "Upgrades only".
- Blank means no limit. No 9999 or 0 sentinels in the UI. Abilities are picked by name.
- Column headers are words; an abbreviation has a tooltip. Record numbers are muted, and hidden
  when the existing "hide record numbers" setting is on.

## Detail views

One anatomy for every record (`web/src/lib/components/detail/`), used as the side panel and as
the full page at the record's URL:

1. **Header:** name, kind badges (slot, type), muted number, art when there is any.
2. **Action row:** the record's main actions as buttons (Equip, Pin to compare, Open page, Copy,
   and the tab's own). The right-click menu stays as a shortcut to the same actions.
3. **Stat tiles:** the four to six numbers that define the record.
4. **Sections:** tables and chip lists, never sentences to parse. Requirements and restrictions
   are marked met or unmet for the active character. A comparison is a table of before, after and
   difference.
5. **Sources and links:** grouped (drops, chests, shops, quests, rooms), each row a link with its
   chance or price in its own column.

The server supplies typed fields for all of it (U-004). The MME text stays in the response for
"Copy details" and for the parity tests.

## Mascot and brand

**Basil** is a rounded dark pebble with a diagonal gold streak across its upper left, two round
eyes, stub feet, and a jeweller's loupe. Three flat colours from theme tokens (stone, stone edge,
streak) plus the eye colour, so it reads at 16 px and in both themes.

- **The mark:** stone and streak, no face. Favicon, wordmark, app icons.
- **Poses:** assaying (default, loupe raised), dozing (nothing selected), stumped (no results, not
  found, database unreachable), working (a calculation is running).
- **Where:** favicon and wordmark always; empty, loading and error states; the search palette; the
  status popover. Never inside lists, tiles or tables.
- The mark, favicon and app icon are drawn as SVG by hand in `web/src/lib/components/brand/`.
- Basil is painted: the four poses were generated on magi with Z-Image Turbo (as the item
  art), keyed off a green background onto transparency and committed as
  `web/src/lib/assets/basil/<pose>.webp` (256 px). `Basil` shows the painting from 32 px up and the
  hand-drawn SVG below that, where a painting is mush (the search palette's 20 px icon). The
  working pose nods instead of glinting its streak. The README banner (`docs/images/banner.jpg`)
  is from the same model.

## Cut list

"Remove" means the web UI, its API routes and their `bin/touchstone` handlers and tests. The
rules modules stay.

| Feature | Verdict | Card |
|---|---|---|
| F1 to F11 section keys and the MME key table | Remove | U-010 |
| In-app Back and Forward, the nav history store | Remove | U-011 |
| Tools menu, Options menu | Remove; actions move to where they apply | U-010 |
| "Calculate monster damage first?" question | Remove; calculate when needed, show progress | U-021 |
| Pop-out External Map button; Redraw, Show Blocks, Allow Dupes, Allow Overwrite | Remove (`/map` stays as a plain route) | U-042 |
| Paste Party | Remove | U-003 |
| `.mmec` import and export | Remove | U-003 |
| Item Manager | Remove | U-003 |
| MegaMUD route export and the waypoint interval setting | Remove; path-finding between rooms stays | U-003 |
| Coin Converter, Swing Calculator, Backstab Calculator | Remove; prices show converted values inline | U-003 |
| Find Best, Next Best, Hold, Exclude on the equipment panel | Fold into the embedded Gear Planner | U-040 |
| Global filter bar | Fold into "Usable by" | U-020 |
| Compare tab's saved lists | Fold into pins and a side-by-side table | U-034 |
| Spell Book dialog | Fold into the character sheet's Spells section | U-040 |
| Exp/hr models A to D and the knobs | Keep, under Settings > Advanced | U-043 |
| Paste Character | Keep, as "Import from game text" on the Sandbox | U-003, U-040 |
| Hit Calculator, Exp Calculator, Monster Attack Simulator | Keep, one shared layout | U-041 |
| Weapon Simulator, Gear Planner, Chests, map, realm characters, Sandbox | Keep; the front of the app | — |

## Item art (phase 8)

- **Source of descriptions.** A live silvermere/Quicksilver database has the item's look text in
  `items.desc0..desc5` (and monsters in `monsters.desc0..desc3`). MME's `.mdb` has none, and
  touchstone's `Item` does not carry it today. A-001 adds it for live sources.
- **Generation** happens off the server, on a machine with a GPU, by `tools/item-art/`: a
  stdlib Python script that reads items either from a touchstone server's API
  (`--touchstone <url>`, needs A-001 deployed there) or straight from a live database file or a
  copy of one (`--db <path>`, opened read-only, works before A-001 is released), builds one prompt
  per item from its name, description, type and slot, queues it on ComfyUI's HTTP API, and
  collects small WebP files. It is resumable and deterministic (the seed is the item number), and
  by default covers only items that have a description. Nothing leaves the LAN.
- **Where it runs.** On magi, John's Linux machine (ComfyUI, Radeon RX 6800), by a Claude Code
  session there. `docs/item-art-handoff.md` is that session's run book; the A-002 card and the
  run book must agree.
- **One house style**, so 2,000 images look like one set: a single object, centred, on dark slate,
  painterly, no text, no hands, no figures.
- **Scope and model** (John, 2026-11-28, after a 12-item look test on magi):
  - **Model:** Z-Image Turbo (`cyberrealistic_zit_v10_fp8` with the Qwen3 text encoder on the
    CPU). It follows the prose descriptions far better than SDXL models; Juggernaut XL turned a
    chainmail coif into a knight's bust. About 36 s per 1024 px image on magi.
  - **Left out:** signs (`item_type` 3: scenery such as alleys, boulders, gravestones) and
    scrolls (`item_type` 9: a few boilerplate texts). They show the type glyph.
  - **Everything else with a description is drawn.** No "found in game" or "mundanity" filter:
    tests of both cut interesting items (quest keys, Demonslayer, red dragon boots).
  - **One image per distinct description.** Items whose description text is identical share
    one image (seed = the lowest item number in the group), written once per item number.
  - On the 2026-11-28 snapshot: 1,974 items, 1,882 with a description, 1,204 after the cuts,
    1,172 distinct descriptions, so about 11¾ hours in one resumable overnight run.
  - **Masters kept on magi.** The 1024 px PNG for each generated image is kept locally as a
    master (about 1.4 MB each, about 1.6 GB in all) so the set can be re-sized or re-cropped
    without regenerating. Only the small WebP files (about 12 KB each at 384 px, about 14 MB in
    all) go to the server's `art_dir`. Masters are never committed or copied off magi.
- **Storage.** The web-ready images are committed as `art/items/<number>.webp` (John,
  2026-11-29): Quicksilver's items are the stock set, so the art fits stock data too (all 1,204
  illustrated numbers exist in the stock `.mdb`; Quicksilver's 24 extra items have no art). The
  generator never writes into the repository: a finished run is copied in by hand, and the
  masters, manifest and database copies stay on the GPU machine. The server reads them from its
  `art_dir` (default `<data_dir>/art`) as `items/<number>.webp`, so deploying is
  `rsync -a --delete art/ <data_dir>/art/`; the server serves them and the UI shows them in the
  detail header, the item popover and the character's slot grid, with the slot or type glyph as
  the fallback.

## Cards and waves

A card starts when the cards it depends on are merged; the Depends column is what orders the
work. The wave is only the brief's grouping of the work, and a card's wave is never earlier than
the wave of a card it depends on, so the waves can also be run one after another. Cards with no
path between them in the Depends column may run in parallel, each in its own worktree, and are
merged one at a time; the files such cards share are listed under "Shared files" below. Several cards of the first plan were split when they were written; a part keeps its
parent's number and slug (`tasks/U-001a-theme-tokens.md`), and "U-020" in running text means all
of its parts.

| Wave | Card | Title | Model | Depends |
|---|---|---|---|---|
| 1 | U-001a | Theme tokens and type | sonnet | — |
| 1 | U-001b | Shared form controls and the control lint | sonnet | U-001a |
| 1 | U-001c | Shared overlay controls (popover, sheet, toasts, command) | sonnet | U-001a |
| 1 | U-002 | Mascot and brand assets | sonnet | — |
| 1 | U-003a | Remove the Coin, Swing and Backstab calculators | sonnet | — |
| 1 | U-003b | Remove the route waypoint interval setting | sonnet | — |
| 1 | U-003c | Remove .mmec import and export | sonnet | — |
| 1 | U-003d | Remove the Item Manager | sonnet | U-003a, U-003c |
| 1 | U-003e | Remove Paste Party; the paste dialog becomes Import from game text | sonnet | U-003d |
| 1 | U-004a | Structured detail API (envelope, sources, items) | opus | — |
| 1 | U-004b | Structured detail API (monsters, spells, shops, classes, races) | sonnet | U-004a |
| 2 | U-010a | Retire the Options and Tools menus | sonnet | U-003b, U-003d, U-003e |
| 2 | U-010b | App shell: rail, top bar, status control | opus | U-001b, U-001c, U-002, U-010a |
| 2 | U-011a | Record URLs | opus | U-010b |
| 2 | U-012 | Grid restyle | sonnet | U-001a |
| 2 | U-011b | Query-string state; browser history replaces Back and Forward | opus | U-011a, U-012 |
| 2 | U-013 | Filter bar component | sonnet | U-001b, U-001c |
| 3 | U-020a | List filter inputs, facet counts, levels ahead and vs worn on the evaluate API | opus | — |
| 3 | U-020b | Filter bar on the lists, slot and type chips, Usable by with levels ahead | opus | U-011b, U-012, U-013, U-020a |
| 3 | U-020c | vs worn columns and Upgrades only | sonnet | U-020b |
| 3 | U-022 | Search everything | sonnet | U-011b, U-020b |
| 3 | U-021 | Monster and spell filters | opus | U-011b, U-013, U-020b, U-020c |
| 3 | U-043 | Settings page | sonnet | U-010b, U-012, U-021, U-022 |
| 4 | U-030a | Detail framework (the view and its parts) | opus | U-004a, U-004b, U-001b, U-011a |
| 4 | U-030b | Detail framework (mount it, retire the old pane) | sonnet | U-030a, U-011b, U-021 |
| 4 | U-031 | Item detail | sonnet | U-030b |
| 4 | U-032 | Monster detail | sonnet | U-030b |
| 4 | U-041a | Tools hub, /tools routes and one tool frame | sonnet | U-010b, U-011a, U-030b |
| 4 | U-041b | Shared controls in the tools | sonnet | U-041a |
| 4 | U-033a | Spell and shop detail | sonnet | U-030b, U-031 |
| 4 | U-033b | Class and race detail | sonnet | U-030b, U-033a |
| 4 | U-034a | Compare: pins replace the saved lists | sonnet | U-031, U-032, U-043, U-041a |
| 4 | U-034b | Compare: the side-by-side table | sonnet | U-034a, U-033b |
| 5 | U-042 | Rooms and map | sonnet | U-011b, U-030a, U-041a, U-043 |
| 5 | U-040a | Character sheet layout, slot grid and slot candidates | opus | U-020c, U-031, U-034a |
| 5 | U-040b | Characters list and an address for each sheet | sonnet | U-040a, U-034b |
| 5 | U-040c | Gear Planner on the character sheet in place of Find Best | sonnet | U-040b, U-041a, U-041b |
| 5 | U-040d | Spells section on the character sheet in place of the Spell Book | sonnet | U-040c, U-021, U-033b, U-042 |
| 5 | U-044 | Gear Planner: levels ahead | sonnet | U-020b, U-040c, U-041b |
| 6 | U-050 | Empty, loading and error states | sonnet | U-001b, U-001c, U-002, U-021, U-022, U-030b, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044 |
| 6 | U-051 | Phone pass | sonnet | U-050, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044 |
| 6 | U-052a | Words for columns and labels | sonnet | U-051, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044 |
| 6 | U-052b | Accessibility pass and the last hand-written controls | sonnet | U-052a, U-021, U-022, U-032, U-033b, U-034b, U-040b, U-040d, U-041b, U-042, U-043, U-044 |
| 6 | U-053 | Screenshot check | sonnet | U-051, U-052b |
| 7 | U-054 | Clear the browser check's known findings | opus | U-053 |
| 7 | U-055a | Loose ends: lists, detail, compare, rooms | opus | U-054 |
| 7 | U-055b | Loose ends: character sheet, tools, settings | opus | U-055a |
| 7 | U-056 | Loose ends: server answers, wording and docs | opus | U-053 |
| 7 | U-057 | Words for the monster detail's calculated lines; Try again for a failed list build | opus | U-056 |
| art | A-002 | Item art generator (ComfyUI) | sonnet | — |
| art | A-003a | Serve item art (art_dir, image and index endpoints) | sonnet | — |
| art | A-001a | Item description field (model field, None everywhere) | haiku | U-053, A-003a |
| art | A-001b | Item descriptions from live sources | sonnet | A-001a |
| art | A-003b | Show item art (ItemArt, detail header, item popover) | sonnet | A-001b, A-003a, U-031 |
| art | A-003c | Item art in the character's slot grid | sonnet | A-003b, U-040a |

**Splits.** Where an older text says "depends on U-0NN", read the last part or parts: U-001 is
U-001b and U-001c; U-003 is U-003e and U-003b; U-004 is U-004b; U-010 is U-010b; U-011 is
U-011b; U-020 is U-020c (U-020b where only the filter bar is meant); U-030 is U-030b; U-033 is
U-033b; U-034 is U-034b; U-040 is U-040d and U-040b; U-041 is U-041b; U-052 is U-052b; A-001 is
A-001b; A-003 is A-003c.

**Edges the first plan did not have**, each because two cards edit the same file or one reads
what the other writes:

- U-011b after U-012 (`grid/DataGrid.svelte`, `evaluate.ts`).
- U-021 after U-020c (`listfilters.ts`).
- U-022 after U-020b, U-043 after U-021 and U-022, U-042 after U-043 and U-040d after U-042:
  with U-011b first, this is the one order in which `web/src/routes/+layout.svelte` is edited
  (history, the global filter bar, the search palette, the settings dialog and the stores, the
  bare `/map` branch, the Spell Book dialog). U-043 after U-021 also orders
  `options.svelte.ts` and its test. U-043 sits in wave 3 for that reason.
- U-030a after U-011a (`links.ts` uses `recordPath`), and U-030b after U-021
  (`ExplorerView.svelte`: the toolbar and the monster and spell blocks are settled before the
  pane is swapped).
- U-033a after U-031 (`ExplorerView.svelte`: the chest button and the shop and spell children
  share an import line; and the same paragraph of `docs/design.md`). U-032 runs beside them.
- U-041a after U-030b (`calc/WeaponSimCalc.svelte`: the detail block before the frame and the
  controls; and through U-030b after U-020b, for `nav.ts`). U-041a and U-041b sit in wave 4
  for that reason.
- U-034a after U-041a (`menuactions.svelte.ts`), U-043 (the settings files) and U-032
  (`RecordView.svelte`); U-034b after U-033b (`ExplorerView.svelte`).
- U-040a after U-034a (the "Pin what is worn" button); U-040b after U-034b
  (`menuactions.svelte.ts` and its test, `routes/[section=section]/+page.svelte`); U-040c
  after U-041a and U-041b (`GearPlanCalc.svelte`); U-040d after U-021, U-033b and U-042;
  U-044 after U-040c and U-041b.
- U-041a after U-011a (`GearPlanCalc.svelte`, `WeaponSimCalc.svelte`,
  `menuactions.svelte.ts`); U-042 after U-041a (`nav.ts`) and U-030a (its parts, and
  `Target.section` from U-004a).
- Wave 6 is one chain, U-050, U-051, U-052a, U-052b, U-053: the four sweeps edit the same
  components, and their lints are absolute, so each waits for every card that writes UI.
- Wave 7 fixes what the reviewers of waves 1 to 6 logged in `tasks/STATUS.md`: U-054, U-055a
  and U-055b are one chain in `web/`; U-056 is the server and the docs and runs beside them.
- A-001a after U-053 and A-003a. A-001a adds a line to every `Item { .. }` literal in the
  Rust tests, so no card that writes Rust may be in flight beside it; and A-001b, A-003b and
  A-003c, which follow it, then edit the web as the sweeps left it and are held to the sweeps'
  lints by `npm test`. A-002 and A-003a depend on nothing and run at any time.
  **As built:** A-001a and A-001b went in early, on 2026-11-29, in a serial lane with no other
  Rust card in flight, so the live database's descriptions are served before the UI work ends.
  The rule that follows from it holds for every card built after them: a new `Item { .. }`
  literal sets `description: None`. A-003b and A-003c still wait for U-031 and U-040a, and the
  wave 6 sweeps run after them and cover their markup.

**The cut list after the splits.** The card that carries out each row:

| Cut-list row | Card |
|---|---|
| F1 to F11 section keys and the MME key table | U-010b |
| In-app Back and Forward, the nav history store | U-011b |
| Tools menu, Options menu | U-010a (U-010b then replaces the tab strip and the Calculators dropdown) |
| "Calculate monster damage first?" question | U-021 |
| Pop-out External Map button; Redraw, Show Blocks, Allow Dupes, Allow Overwrite | U-042 |
| Paste Party | U-003e |
| `.mmec` import and export | U-003c |
| Item Manager | U-003d (what a character carries is listed, with a Clear, on the Sandbox sheet: U-040a) |
| MegaMUD route export and the waypoint interval setting | U-003b |
| Coin Converter, Swing Calculator, Backstab Calculator | U-003a; the converted price inline is U-033a's shop view |
| Find Best, Next Best, Hold, Exclude | U-040c (U-040a takes the old equipment panel away) |
| Global filter bar | U-020b |
| Compare tab's saved lists | U-034a (pins), U-034b (side-by-side table) |
| Spell Book dialog | U-040d |
| Exp/hr models A to D and the knobs | U-043 |
| Paste Character | U-003d and U-003e (the button and the dialog); U-040a keeps the button on the sheet |
| Hit Calculator, Exp Calculator, Monster Attack Simulator | U-041a (frame), U-041b (controls) |

**Building.**

- The U- and A- cards are built either one after another on one branch (the first fourteen
  were, see `tasks/STATUS.md`) or in parallel worktrees whose branches are merged by squash in
  the order of the Depends column. Either way `main` lags behind the merged cards. A "Done
  when" check that compares with the start of the card uses `BASE`, the commit the card
  started from (`BASE=$(git rev-parse HEAD)` before the first edit), never `main`. Where a
  card's text says "built one after another on one branch", read it as this bullet.
- A-001a adds `description: Option<String>` as the last field of `touchstone_model::Item` and
  `description: None` to every `Item { .. }` literal. It waits for U-053 and A-003a, so every
  card that writes Rust is merged before it and none is in flight beside it; A-001b, the only
  card that writes Rust after it, sets the field.
- A lint that names files to skip (`web/src/lib/controls-legacy.ts`) is never edited by a card
  that deletes or cleans one of those files; U-052b empties the list.
- The detail API is built as the "Response shape" of `tasks/U-004a-detail-api.md` says. Three
  things later cards wanted from it are done in those cards instead: the items a monster or a
  shop names have no `section` (U-032 takes it from the pane's line targets, U-033a from the
  cached items table); a class's `exp_pct`, `combat` and `hp_max` are the raw columns until
  U-033b makes them the Classes list's figures; `panes::with_section` is private until U-042
  opens it to give a room's reference rows their `section`.
- U-010a was built without the layout's `onMount(() => void getSettingsStore().load())` its
  card asked for; U-010b adds it.

**Shared files.** Files touched by two cards that the Depends column does not order. Every
other file two cards touch is ordered by the column. Each card below edits only the place named
for it, so the merges do not meet (git merges two edits cleanly when at least one unchanged line
lies between them); the card says the same.

- `docs/design.md`, "Web UI". U-010b rewrites the section as an opening paragraph and fourteen
  named paragraphs separated by blank lines, thirteen of them one-line placeholders ("Not
  written yet (U-0NN)."). Each later card writes its own paragraph and no other: Addresses
  (U-011a, U-011b), Lists and filters (U-020b, U-020c), Search (U-022), Detail views (U-030a,
  U-030b), Item, spell, shop, class and race views (U-031, U-033a, U-033b), Monster view
  (U-032), Compare (U-034a, U-034b), Characters (U-040a, U-040b, U-040d), Tools (U-041a),
  Rooms and map (U-042), Settings (U-043), Screen widths (U-051), Browser check (U-053). The
  cards that share a paragraph are ordered by the Depends column.
- `docs/design.md`, the rest. "Server and API": U-020a extends the evaluate bullet; A-003a
  adds two bullets directly after the tables bullet and two words to the "Config:" sentence;
  U-033b adds a bullet directly after the bless-spells bullet and a sentence at the end of
  the "Detail panes" paragraph; U-042 adds a bullet directly after the party bullet; U-043
  changes the view-options words of the settings bullet. "Gear Planner (G-001)": U-040c, then
  U-044, a new last paragraph each. "Item popover": U-031. A new last section "Item art":
  A-003a, then A-003b and A-003c. "Data" and the tables bullet: A-001b, after everything
  else.
- `docs/differences.md`: U-034a and U-034b write under "Options menu and shell (P4-31)",
  U-040c under "Find Best (P4-18)", U-042 under "Rooms tab (P4-13)" and "Web map view
  (M-002)".
- `bin/touchstone/src/api.rs`: A-003a adds two route lines directly above `/api/{table}`,
  naming its handlers by full path so that it does not touch the `use crate::{..}` list;
  U-034a, U-040c and U-040d each delete route lines further up, and U-034a alone edits the
  `use` list.
- `bin/touchstone/src/lib.rs` and `bin/touchstone/tests/all/main.rs`: A-003a adds `pub mod
  art;` and `mod art;` under the `mod api;` lines; U-020a adds `pub mod list_filters;` and
  `mod list_filters;` after the `gear_plan` lines; U-034a deletes `pub mod compare;`; U-040c
  deletes `mod find_best;`.
- `web/scripts/*.cjs` are local helpers outside CI. No two cards that edit one of them are
  unordered. U-020b, U-021, U-040a, U-040b, U-042 and U-044 remove test ids no script uses:
  they only check the scripts (a grep in "Done when") and do not edit them. U-053 deletes
  the scripts.

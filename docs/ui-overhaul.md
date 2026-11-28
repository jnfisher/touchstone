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
| `--border`, `--input` | `#2c353b` | `#cfd6da` | lines |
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
- Drawn as SVG by hand in `web/src/lib/components/brand/`; not generated art.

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
- **Storage.** Images are never committed. They live in the server's `art_dir` (default
  `<data_dir>/art`) as `items/<number>.webp`; the server serves them and the UI shows them in the
  detail header, the item popover and the character's slot grid, with the slot or type glyph as
  the fallback.

## Cards and waves

Cards in a wave can run in parallel; a card starts when the cards it depends on are merged.

| Wave | Card | Title | Depends |
|---|---|---|---|
| 1 | U-001 | Theme tokens, type and shared controls | — |
| 1 | U-002 | Mascot and brand assets | — |
| 1 | U-003 | Remove legacy tools | — |
| 1 | U-004 | Structured detail API | — |
| 2 | U-010 | App shell: rail, top bar, status control | U-001, U-002, U-003 |
| 2 | U-011 | Record URLs and query-string state | U-010 |
| 2 | U-012 | Grid restyle | U-001 |
| 2 | U-013 | Filter bar component | U-001 |
| 3 | U-020 | Slot and type filters, Usable by with levels ahead, vs worn | U-011, U-012, U-013 |
| 3 | U-021 | Monster and spell filters | U-011, U-013 |
| 3 | U-022 | Search everything | U-011 |
| 4 | U-030 | Detail framework | U-004, U-011 |
| 4 | U-031 | Item detail | U-030 |
| 4 | U-032 | Monster detail | U-030 |
| 4 | U-033 | Spell, shop, class and race detail | U-030 |
| 4 | U-034 | Compare: pins and side-by-side | U-031 |
| 5 | U-040 | Character sheet | U-020, U-031 |
| 5 | U-041 | Tools hub and one calculator layout | U-010 |
| 5 | U-042 | Rooms and map | U-011 |
| 5 | U-043 | Settings | U-010, U-012 |
| 5 | U-044 | Gear Planner: levels ahead | U-020, U-040, U-041 |
| 6 | U-050 | Empty, loading and error states | U-002, U-030 |
| 6 | U-051 | Phone pass | U-040, U-041, U-042 |
| 6 | U-052 | Wording and accessibility | U-033, U-040, U-041, U-042, U-043 |
| 6 | U-053 | Screenshot check | U-051 |
| art | A-001 | Item descriptions from live sources | — |
| art | A-002 | Item art generator (ComfyUI) | — |
| art | A-003 | Serve and show item art | A-001, U-031 |

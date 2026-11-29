# Design

touchstone ports MMUD Explorer (MME) to a Rust server with a Svelte web UI. The goal is the same
answers as MME (parity), presented in a modern browser UI, served from one binary on a Raspberry
Pi 4 (aarch64, 4 GB) beside a silvermere/Quicksilver server.

## Reference sources

| Source | What it is | How it is used |
|---|---|---|
| MME | VB6 app, `jnfisher/MMUD-Explorer` pinned at `28d23d70caf4f971418aa7ea25471cdb0ab0888a` (2026-10-25, v2.3.5) | **The spec.** Formulas, screens, filters and columns are ported from it. Fetched by `tools/mme-fetch.sh` into `~/.cache/touchstone/mme/<sha>/`; never committed. |
| MME stock database | `data-v1.11p.mdb` in the same commit, sha256 `eba20f06af8dc08df755eb6dcd9763b023794f12e809cbab6762236d64d7345f` | Parity data. Fetched and converted by `tools/mdb-fetch.sh`; never committed. |
| silvermere | `jnfisher/silvermere` (public, MIT) | Schema of the live database; its migrations may be vendored for test fixtures. |
| Quicksilver | `jnfisher/quicksilver-dev` (private) | The deployment target's schema and content changes (`docs/balance`, `docs/differences-1.20.md`) feed the later `Quicksilver` profile. |
| Reconstructed game source | `jnfisher/silvermere-dev` (private) | Read-only reference for how the game actually behaves, used to explain MME's numbers and to build the `Quicksilver` profile. **Never** copied, quoted or named in this repository (see CLAUDE.md). |

The MME pin moves only by a deliberate card that bumps it and regenerates the fixtures.

## Crates and layout

```
crates/
  touchstone-model    plain data types: World { items, monsters, spells, rooms, shops, classes,
                      races, lairs, textblocks, info }, Character, enums. No IO.
  touchstone-vb6      VB6 numeric/string semantics (CInt banker's rounding, Fix/Int, `\`, Mod,
                      Integer/Long overflow, Val, Round) so ported formulas match exactly.
  touchstone-rules    MME's formulas, ported. Pure functions over model types plus a Profile.
  touchstone-data     loaders that build a World: from a converted MME .mdb (SQLite produced by
                      mdbtools), and from a silvermere-schema SQLite database, read-only and live.
bin/touchstone        axum server: JSON API + the built web UI, CLI (clap), config (TOML).
web/                  SvelteKit (adapter-static, SPA mode) + TypeScript + Tailwind + shadcn-svelte
                      + AG Grid Community.
tools/
  mme-fetch.sh        fetch MME source at the pin into the cache
  mdb-fetch.sh        fetch the stock .mdb at the pin, check sha256, convert to SQLite (mdbtools)
  mme-index/          split MME source into one file per procedure + an index (Python, stdlib)
  oracle/             VB6-subset interpreter that runs MME's own modules to produce fixtures
fixtures/             golden JSON produced by the oracle: inputs and expected outputs
tasks/                task cards (T-NNN-*.md), STATUS.md
```

Dependencies point downward: `model <- vb6 <- rules`, `model <- data`, and
`{rules, data} <- bin/touchstone`. `rules` and `model` never do IO.

## Data

**Internal model.** `World` mirrors the MME `.mdb` tables (Items, Monsters, Spells, Rooms, Shops,
Classes, Races, Lairs, Info, TBInfo) with typed fields, because MME's formulas are written against
those columns. Field names follow the `.mdb` column names (snake_cased), so a ported formula reads
like the original.

**MME `.mdb` path.** `tools/mdb-fetch.sh` converts the database to SQLite once with mdbtools
(`mdb-schema` + `mdb-export`), cached at `~/.cache/touchstone/mdb/<sha256>.sqlite`. The loader
reads that SQLite, so Rust never parses Jet files. For a user-supplied `.mdb`, the CLI runs the
same conversion (needs `mdbtools` installed: `apt install mdbtools`).

**Live silvermere/Quicksilver path.** The server opens the game's SQLite file read-only
(`mode=ro`). The game runs in WAL mode, so reads never block it; touchstone must run as the
game's Unix user or with group read access to the data directory (WAL readers need the `-shm`
file). On startup it checks the migration version it was built for and refuses with a clear
message if the schema is unknown. It reloads only when asked (`POST /api/reload`, the status
control's Reload game data button): it checks `PRAGMA data_version` and, if the game has committed since the last
load, rebuilds the `World` and swaps it in (`arc-swap`). There is no timer: the game commits all
the time, mostly to tables touchstone never reads, and each rebuild costs about a second of CPU. The adapter
maps silvermere's normalised tables (items + item_abilities + ...) into the same `World`. Fields
MME has and silvermere lacks (for example NMR's computed references) are listed in
`docs/data-gaps.md`, not guessed. A live source also carries each item's look text as
`Item.description` (not an MME field; used for item art, see `docs/ui-overhaul.md`).

**Characters** are saved server-side as JSON files in the data directory, one per named
character.

## Formulas and profiles

`touchstone-rules` takes a `Profile`:

- `Stock`: the default and the only one tested for parity. It reproduces MME's stock (non-
  GreaterMUD) branches exactly, including VB6 rounding and integer behaviour (`touchstone-vb6`).
  Where MME disagrees with the real game, parity wins and the difference goes in
  `docs/differences.md`.
- `Quicksilver(&Balance)`: stock plus the Quicksilver balance changes, each rule arriving with its
  own card. The inventory of those changes, how it is tested and the cards are in
  `docs/quicksilver-profile.md`.

The server chooses the profile once per load (`bin/touchstone/src/profile.rs`) and every computed
endpoint reads `Loaded::profile`, so a live reload can change it and a request never mixes two. The
choice comes from `Info.content_version`, Quicksilver's structured content version, never from the
`dat_file_version` display caption: no content version (an `.mdb`, a stock silvermere) is `Stock`,
`1.20.N` is `Quicksilver` with the 1.20.0 balance, and any other value refuses to start (a reload
that meets one keeps the previous world and logs why). `touchstone.toml` can set `[rules] profile`
to `auto` (default), `stock` (ignore Quicksilver's rules, for comparisons; needs no known version) or
`quicksilver` (the 1.20 rules whatever the data says), and `[rules.quicksilver_balance]` overrides
individual balance keys under Quicksilver's own key names. The override is validated at startup,
leaked once per process, and `/api/info` lists the keys that differ from 1.20.0 under
`profile.balance_overrides`.

MME's GreaterMUD and Paramud branches are not ported unless a card asks for them; keep the
branching visible (a `match` on profile) so they can be added.

## Server and API

axum, JSON. The game data is small (about 2k items, 1.1k monsters, 1.4k spells, 27k rooms), so
the UI fetches whole tables once and filters and sorts in the browser:

- `GET /api/info`: data source, version, loaded-at, data_version.
- `POST /api/reload`: read a live database again; `{reloaded, load_count, loaded_at, error}`
  (409 for a static `.mdb` source, 500 with the reason when the rebuild fails and the old data stays).
- `GET /api/{items,monsters,spells,rooms,shops,classes,races,lairs}`: full tables (`items` rows
  carry `description`, `null` for an `.mdb`).
- `GET /api/art/index`: which items have a picture, `{items: [[number, version], ...]}`, read from
  `art_dir` on each request (the version is the file's modification time).
- `GET /api/art/items/{number}?v=<version>`: that item's picture as `image/webp`, cached for a
  year when `v` is given, 404 when there is no image.
- `GET /api/characters`, `GET/PUT/DELETE /api/characters/{name}`: saved characters as
  `<data_dir>/characters/<name>.json`, written atomically.
- `POST /api/character/evaluate`: a character in, MME's Char-tab captions and numbers out
  (`pipeline::refresh_all`); 422 "pick a class and race" without both.
- `GET /api/character/bless-spells?class=&level=&alignment=&all=&include=`: `FilterBlessSpells`.
- `GET /api/class-race-builder?class=&race=`: MME's Build text for a class with a race, and beside
  it `exp_chart`, `hp_roll` and `steps`, the numbers that text prints.
- `POST /api/evaluate/{weapons,armour,spells,items,races,classes,shops}` with
  `{character?, options}`: MME's list for that tab (`Add*2LV` rows) as `{columns, rows}`; `cells`
  line up with `columns` (the `#` column first), each `{text, sort, color?}`. A character is used
  when sent with `global_filter: true`; without one, MME's no-character view. Cached per request
  until the data reloads. Monsters (exp/hr, damage) are a later card.
  The Weapons and Armour lists also take the controls of MME's own filters and answer four things
  beside the rows; these are touchstone's own, they only add to a response, and no cell changes
  (`bin/touchstone/src/list_filters.rs`):
  - `options.weapons` `{types, include_limited, max_speed, max_str, min_damage, magic_level,
    non_magic, backstab_only}` and `options.armour` `{slot, types, no_limit, non_magic}` are
    written into the ported `WeaponFilter` and `ArmourFilter`, so `FilterWeapons` and
    `FilterArmour` still decide what is listed. `types` are `1h_blunt`, `2h_blunt`, `1h_sharp`,
    `2h_sharp` and `natural`, `silk`, `ninja`, `leather`, `chainmail`, `scalemail`, `platemail`;
    an empty list means all. `slot` is one of the 18 places of MME's "worn" box (`nowhere`,
    `head`, `hands`, `finger`, `feet`, `arms`, `back`, `neck`, `legs`, `waist`, `torso`,
    `off_hand`, `wrist`, `ears`, `worn`, `eyes`, `face`, `everywhere`). A number left out keeps
    MME's default for its box.
  - `facets`: `{"type": {"1h_blunt": n, ...}}` on Weapons and `{"slot": {"head": n, ...}}` on
    Armour, every key present. A count is the number of item rows the list would hold with that
    value chosen and the request's other filters as they are: the rows are built once with that
    control open and counted, and a chosen value is a cut of them, compared with what is worn on
    its own.
  - `global_filter.level_ahead` (0 to 999, used only with `use_character`; Weapons, Armour and
    Spells): the list holds every record usable at some level from the character's to that many
    levels on (capped at 999). The ported filter runs again at the last level and, for Weapons and
    Armour, at the unlock level of each item whose maximum level (ability 136) closes before it;
    the records only those passes list are added after the list for the character's own level.
    Each of those rows has `rows[].unlock_level`, the level it asks for (an item's ability 135, a
    spell's required level). Only the level the filter tests moves: every cell is still worked
    out for the character as it is.
  - `options.vs_worn` (Weapons and Armour, with a character in use): `rows[].vs_worn`
    `{slot, worn, deltas, upgrade}` compares a row with the item in its equipment slot (0 to 19;
    `worn` is 0 for an empty slot, which compares as zeros), and the table's `vs_worn`
    `{columns: [{id, header, of, better}], worn: [{slot, slot_name, number, name, values}]}` names
    the compared columns and the worn items. The values are read back from the cells of the list's
    own rows (`of` is the list column), so a difference cannot disagree with the numbers beside
    it: AC, DR, Enc, Acc and Crits for armour, Dmg/Rnd, Acc, Crits, Speed and Enc for weapons. A
    worn item is compared with its own slot; another ring with the first empty finger, else the
    first; a wrist item with the first wrist. `upgrade` is more damage per round for a weapon, and
    for armour better in at least one of AC, DR, Acc and Crits and worse in none.
  - `options.upgrades_only` (with `vs_worn` and a character in use) drops the rows whose
    `vs_worn` is absent or not an upgrade, after the ported filter ran; the facet counts follow.
- `POST /api/paste/character` with `{character, text, answers}`: the game's `stat`, `inventory`,
  `spells` and `powers` output in, the character and MME's question boxes out ("Import from game
  text"). A question that has no answer yet comes back as `needs_answer`; the page asks it and
  posts again with the answer appended.
- `POST /api/party/{average,continue}`: the Monsters tab's party boxes built from realm
  characters. `average` takes `{form}` and recounts the average boxes; `continue` takes
  `{form, current_damage, current_damage_out, answer}` and answers what the boxes get as
  `{status, filter, question, message}`.
- `GET /api/rooms/{map}/{room}`: a room's title, exits, tooltip text and reference rows. Each `refs[]` row keeps
  its MME `text` and `tag` and adds `group` (monsters, npcs, items, spells, shops, lairs, rooms, commands, scripts or
  other) and `label` (the text without a leading word the group's heading already says); both are read from the start of
  the row's text, by the prefixes `GotoLocation` tests. `refs[].target` carries the `section` of the record it opens, as
  the detail panes' targets do.
- `POST /api/calc/{exp,hit,monster-sim}` (and `monster-sim/defender`): the three MME calculator windows
  that are kept.
- `POST /api/calc/weapon-sim` with `{character, ignore_level, level_ahead, ignore_alignment, include_limited,
  only_obtainable, target, rounds, candidates, seed, pinned}`: the Weapon Simulator, touchstone's own (see below).
- `POST /api/calc/gear-plan` with `{character, goal, ignore_level, level_ahead, ignore_alignment, include_limited,
  only_obtainable, second_wrist, target, min_ac, max_encum, locked, skipped}`: the Gear Planner, touchstone's own (see
  below). The answer echoes `level_ahead` and `ignore_level`, so a summary names the levels the plan was made for.
- `GET/PUT /api/settings`: the options that change results (exp/hr models and knobs, monster sim
  rounds, open-last-character), stored as `<data_dir>/settings.json`. PUT applies MME's Save rules
  (knob clamp, round range, A+B+C when no model is ticked) and returns what it stored; a damaged
  file is reported by GET and moved aside by the next PUT.
  `?character=NAME` adds the exp/hr block that character calculates with. With "by character" on,
  that is the character's own `exp_hr` block (missing keys read as defaults, as in MME). View
  options (theme, list density, name in the page title) stay in browser storage. `tasks/P4-29-settings.md` maps
  every `settings.ini` key to server, browser or not applicable.

**Detail panes.** `GET/POST /api/detail/{items,spells,shops,classes,races,monsters}/{n}` returns
what MME shows for the record: its text and rows (`text`, `rows`, `references`, `lines`,
`compare`), which the parity tests pin to the oracle and "Copy details" yields. Beside them it
returns typed fields, so a page shows tiles, tables and links instead of sentences to parse: a
`header` (name, number, kind badges) and `sources` (one per reference row: group, label, chance,
prices, the chest it comes through, the record to link to) for every kind, a `section` on every
link target (the list the record is shown in), and for items an `item` object (the record's
stats, abilities, casts, requirements marked met or unmet for the filter's character, the weapon
damage as numbers, each "Compared to" block as a table). A typed field comes from the record or
from a value the rules crate works out on its way to the text (`ItemDetail::facts`); nothing is
calculated a second time. Two of these are read back from the text because the rules crate words
them in many places: `sources` (from `references`) and `compare[].changes` (from `compare[].text`).
The other five kinds have an object each. A `monster` has the record's attributes (hit points,
defences, type, alignment, drops, guards, cash in copper), its abilities, its attacks (kind,
chance, damage range or the spell cast, energy and how often it fits in a round, hit spell), the
spells it casts between rounds and the stored damage per round; what MME rounds or words on the
way to a line (experience, the chances, a spell's effect) is read from that line. A `spell` has
the record's numbers, what `CalculateSpellCast` answered for the pane (`SpellDetail::cast`: level,
minimum, average and maximum, casts per round, mana, chance to cast, the duration and, as
`base_duration`, the duration before its floor of 1), whether the filter's
character can use it, and the effect, resistance and class list the rows word. A `shop` has its
type, level range, markup and class, and each stock line (item, how it restocks, the price beside
its copper value) or, for a trainer, each level's cost. A `class` has its experience percent,
combat level, hit point range, weapon, armour and magery; a `race` its experience percent and the
range of each stat; both list their abilities with MME's text. Every line of the monster pane has
a `section` (`attributes`, `drops`, `attacks`, `damage`, `scripting`, `lair`, `reach`, `spawns`,
found from the headings MME prints its blocks under) and, like each of its cells, a `tone` for the
VB colour MME gave it (`positive`, `destructive`, `info`, `warning`, `violet`, `muted`), so a page
groups and colours from its theme; the computed blocks (damage against the monster, the scripting
estimate, lair statistics, reachability) stay lines. A monster has no reference rows: its
`sources` are the lines under "Spawns via ...". A class's `exp_pct`, `combat` and `hp_max` are the
figures the Classes list shows (the table plus 100, the combat level minus 2, the minimum plus the
stored roll width), not the raw columns.
`bin/touchstone/tests/all/structured.rs` pins every typed field to the text of the same response.

Config: `touchstone.toml` (data source, bind address, default `0.0.0.0:8370`, data dir,
`art_dir`). No authentication: it is meant for a LAN or Tailscale.

In release builds the web UI is embedded in the binary (feature `embed-web`, `rust-embed`).
Debug builds and tests serve `web/build` from disk if present and do not need Node.

## Web UI

SvelteKit in SPA mode, TypeScript, Tailwind, shadcn-svelte for chrome, AG Grid Community for
every list (column filters, multi-sort, resize, pinning, virtual scrolling, copy). Dark by
default with a light toggle. Columns, filters and the meaning of each value copy MME one to one;
the look is modern.

**Shell.** A left rail of five groups (Gear, World, Lore, You, Tools) from 1024 px and a bottom
bar with the same groups below it, each group opening a sheet with its sections; both are drawn
from `web/src/lib/nav.ts`, and every entry is a plain link. One top bar holds the active character
and the data-source status control (rules profile, database version and row counts, and the reload
of a live database). There are no F-key bindings; `/` focuses the list filter.

**Addresses.** Every page and record has an address. `/<section>` is a list.
`/<section>/<number>` is a record's own page for the eight sections of `RECORD_SECTIONS` (weapons,
armour, items, spells, monsters, shops, classes, races): the pane the list shows beside the row,
with a link back to the list on that row (`/<section>?sel=<number>`). `/rooms/<map>/<room>` is a
room; walking from room to room rewrites the address in place. `/chests/<number>` redirects to the
Chests list on that chest. A link to a record goes to its address, so the record can be opened in
a new tab, bookmarked and shared; every such link is built by `web/src/lib/recordurl.ts`, and
`web/src/lib/follow.ts` finds which of Weapons, Armour and Items holds an item. The server answers
any path outside `/api/` that is not a file of the build with the app, whose router then shows the
page. A list's quick search, sort and selected row are the query parameters `q`, `sort`
(`-dmg,name`: damage descending, then name) and `sel`, read and written through
`web/src/lib/urlstate.ts` and `urlstate.svelte.ts`; other filters add their own parameters the same
way. A change of search, sort or selection replaces the history entry and following a link adds
one, and the browser's history is the only history: the app has no Back and Forward of its own.

**Lists and filters.** Every explorer list's toolbar is the filter bar
(`web/src/lib/components/filter/`): title and count, quick search, facet chips, a "+ Filter"
popover and a removable pill per active filter, and "Clear all", which clears the list's filters,
its search and its column filters. What each list offers is in `web/src/lib/listfilters.ts`: one
spec per list with its filter definitions, the facet each chip row counts by (the evaluate
response's `facets`) and how the values become the evaluate request's options. Armour has slot
chips and Weapons type chips; MME's other limits and switches, and the ability picked by name, sit
behind "+ Filter". A list with nothing chosen sends exactly the request it sent before. The values
live in the query string under each definition's `param`, beside `q`, `sort` and `sel`, and follow
the same rule: the page's values lead and the address is copied back only when it changed for
another reason. "Usable by" is a pill on Weapons and Armour (and on Spells once its spec exists):
its popover holds the old global filter (use the active character, or a class, race, level and
alignment of its own, and the least item level), which is still kept per browser and still sent by
every list and pane, and "levels ahead", which is per link (`ahead=5`) and is sent as the global
filter's `level_ahead` only while the character is mirrored. A row that is listed only because of
levels ahead shows the level it unlocks at in a sortable "Unlocks at" column. Weapons and Armour
always send `vs_worn`, the one thing an untouched list adds to its request: while a character is
in use the server compares the cells of each row with those of the row of the item worn in that
slot (a finger item with the first empty finger, else the first, and a wrist item with the first
wrist), and the list shows the differences in a "vs worn" column group after the name, better in
green, worse in red and the worn item itself badged. The group is left out while no listed row has
a worn item to stand against (`showsVsWorn`), so a character who wears nothing sees no empty
columns. "Upgrades only" keeps the rows the server
calls an upgrade: more damage per round for a weapon, and for armour better in at least one of AC,
DR, accuracy and crits and worse in none.

**Search.** The search palette (Ctrl K, or the `search-open` button in the top bar) searches an
index built in the browser (`web/src/lib/search.ts`) from the six tables the lists cache (items,
monsters, spells, shops, classes and races) and the app's pages; nothing is fetched until it is
first opened. A record is found by its name or its number, and each item is listed once, under the
tab its links open. Rooms are not in the index, so the rooms table is never downloaded for it:
`map/room` opens a room directly, and a name of three letters or more is asked from
`GET /api/rooms/find-text` once typing pauses. The index is rebuilt after a reload of the live
database.

**Detail views.** Every record is shown by `DetailView` in `web/src/lib/components/detail/`, as
the side panel or as the page at the record's address. The view is handed its pane (`/api/detail`)
and does not fetch. It lays out, in order: the header (name, number, kind badges, art), the action
row (the kind's actions, the host's, then "Open page" when the host gives an address), the stat
tiles, the kind's body (its sections: fact tables, chip lists, requirements marked met or unmet,
comparison tables), and the sources grouped by what they are, each row a link with its chance or
price in its own column. A kind adds `kinds/<kind>.ts`, whose default export is its `KindLogic`
(tiles, actions, source titles), and `kinds/<kind>.svelte`, its sections, and edits nothing else;
a kind without them gets the generic body. `registry.ts` alone loads the kinds; `view.ts` (the
shared types and pure helpers) and `links.ts` (record addresses, through `recordurl.ts`) stay free
of them, so a kind's logic can import them without an import cycle. The view is mounted in three
places: the panel beside each list (`ExplorerView`, Compare's lists included), the Weapon Simulator,
and the record page (`/<section>/<id>`), which renders `RecordView`, a host that asks for its own
pane through `pane.svelte.ts` with the body the list's panel sends, less the shop's Charm box.
`host.ts` holds what hosts add: "Copy details" (the list menu's copy of the row, or the pane's MME
text), "Add to compare", "Open page" and the Rooms list a link to several rooms opens. The old
`DetailPane` is gone.

**Item, spell, shop, class and race views.** An item (`kinds/items.ts` and `kinds/items.svelte`, the
body in `item/ItemDetail.svelte`, the words in `itemdetail.ts`) shows tiles with its own numbers,
then whether the character can use it, its requirements marked met or unmet, the comparison with
each worn item, the weapon damage table, abilities as chips, casts as a table, class, race and
negate restrictions as chips, and its properties and flags, with Equip (Unequip when worn), Set as
backstab weapon and, for a container, Chest contents as its actions. A spell
(`kinds/spells.*`, `spell/SpellDetail.svelte`, `spelldetail.ts`) shows tiles with its level, mana,
damage or heal and duration, whether the character can cast it, its facts as a table, classes and
abilities as chips and the "At caster level" picker, with learn, combat spell, bless spell, what
casts it and find counters as its actions. A shop (`kinds/shops.*`, `shop/ShopDetail.svelte`,
`shopdetail.ts`) shows tiles and its stock with the buy and the sell price side by side at a Charm
that starts at the character's and can be typed over, or a trainer's cost per level; the stock
prices come from `GET /api/shops/{n}/prices`, so buy and sell show together. A class and a race
(`kinds/classes.*`, `kinds/races.*`, `classrace/`, `classracedetail.ts`) show tiles, a race's stat
ranges as a table and abilities as chips, then the record built with a class or race picked there
as a table of exp, hit points and swings at four levels (from the build's numbers) with the exp by
level under it, and Use for my character as the action.

**Monster view.** A monster shows typed tables for its attacks, the damage it deals, its facts and
its drops from `pane.monster`, and the framework's `LinesTable` only for the sections MME works out
deep in its code: `damage`, `scripting`, `lair` and `reach`. Those lines keep MME's labels and
text on the wire (what "Copy details" copies); `LinesTable` shows them through `lineWording` and
`cellWording` in `web/src/lib/wording.ts`, which hold the words for each label, with a hint where
the label alone cannot say what the figure is, and plain words for the few fixed texts that name
MME's controls. A cell with a figure in it is never reworded.

**Compare.** A weapon, piece of armour, spell or monster is pinned from its detail action row, its
page or the right-click menu. Pins are record numbers per kind (twelve at most), kept in this
browser under `touchstone.pins` rather than in a character file, so they also work with a realm
character; the Compare tab shows their rows from `options.numbers`.
`/compare?kind=` shows the pins of a kind side by side from `POST /api/evaluate/{kind}` with
`options.numbers`; `sidebyside.ts` transposes the rows, shows differences against the first column
and marks the best value where the direction is known.

**Characters.** A realm character and the Sandbox show one sheet layout
(`web/src/lib/components/character/`): `SheetHeader` (name, a line of race, class and level, a
Sandbox or Realm badge, "Make active" and the sheet's own actions), the six stat tiles of
`sheetTiles` (hit points and mana as Vitals has them, armour and accuracy from the gear totals, dodge
and `encum`; never a gear bonus under a total's name), then `SheetSection`s with the
gear first and "All numbers" (every derived stat) collapsed at the end. The gear is `SlotGrid`, a
tile for each of the twenty slots in `SLOT_ORDER` (weapon and off-hand first), red where
`equip-state` flags the slot. A tile opens `SlotCandidates`: `POST /api/evaluate/armour` with the
slot's `armour.slot` key (or `/api/evaluate/weapons` for the weapon slot) and `vs_worn`, always for
that character at the equip call's minimum item level, whatever the lists' "Usable by" pill says.
Each row shows its differences from what the server compared it with, and the popover names that
item, since for a paired slot it may be the other ring or wrist. In the Sandbox "Wear" posts
`/api/character/equip` with the slot; a realm sheet has the same popover without it, built from the
character's mapped input (`GET /api/realm/characters/{id}/input`).
The Characters page is one list and a sheet: `characters.ts` merges the Sandbox's saved characters
(and the open unsaved one) with the realm's into one grid with one filter bar, whose values live in
the query string. A sheet has an address, `/character/sandbox` or `/character/realm/<id>`, one route
for all three forms; `/character` shows the active character. Opening an address changes nothing
else ("Make active" stays a button), and a saved Sandbox character has no address of its own,
since opening one loads it into the single editor. The page opens a Sandbox character, starts a new
one and leaves the Sandbox's sheet one step at a time (`turns` in `characters.ts`): a save of the
editor's store that overlaps a load would take the loaded character for a rename and delete its
file. The Realm / Sandbox view state is gone from `realm.svelte.ts`. A sheet's Spells section
(`SheetSpells`) lists the learned spells as links and, on a button, the spells the sheet's own class
can cast at its level (or at every level): `POST /api/spell-book/class` for the magery boxes the
class sets, `POST /api/spell-book/list` for the numbers, then `POST /api/evaluate/spells` with
`numbers` for the rows, in the grid and with the row menu the Spell Book window had.

**Tools.** The five tools (Weapon Simulator, Gear Planner, Hit Calculator, Exp Calculator, Monster
Attack Simulator) are `/tools`, a hub with a sentence on each, and `/tools/<slug>`.
`web/src/lib/tools.ts` lists them and `/tools/<slug>` is matched by `params/tool.ts`. Every tool
sits in `ToolFrame`: the same header, the same line saying which character the tool is using
(`ToolCharacter`), and for the calculators inputs beside results. `/calc` and `/calc/<name>`
redirect to the hub or the tool, keeping the query string.

**Rooms and map.** One page, `/rooms/<map>/<room>`: a finder (map and room numbers, a piece of the name, rooms with
given exits) and a structured room panel in the left column, the map in the right. The panel shows the name, actions
("Copy details" puts the MME summary text on the clipboard; the text itself is not printed), light and exit tiles, an
exits table, and what is in the room grouped by the server's `refs[].group`, each row a link. `/map` is the large map as
a page of the app, in the shell with the rail, reached by "Large map" on the room's map; Redraw, Show Blocks, Allow Dupes,
Allow Overwrite and the pop-out window are gone. The room request's illumination is the active character's Illuminate
value.

**Settings.** Settings are the page `/settings`, not a window. The switches (theme, list density,
record numbers, shops first, open the last character) take effect at once; the exp/hr models, knobs
and simulation rounds sit in a closed Advanced section with its own Save, because their numbers are
clamped and the page shows what will be stored first.

**Screen widths.** Three layouts, set in `web/src/lib/layout.ts` (`PHONE_BELOW`, `RAIL_FROM`,
`SIDE_BY_SIDE_FROM`). Below 768 px (a phone) a list fills the screen, its detail opens as a bottom sheet
when a row is tapped or Enter or Space is pressed on it, and the grid pins the name column while the
others scroll sideways. From 768 to 1099 px the detail sits under the list; from 1100 px the two sit side
by side. The navigation rail starts at 1024 px; below it the bottom bar holds the five groups.
`web/src/lib/phone.test.ts` keeps the rules that can be read from source (no fixed width wider than a
phone, fixed grid tracks behind a breakpoint, dynamic viewport units, a sheet for every split, the safe
area).

**Accessibility.** Hints open after 400 ms on hover and at once on keyboard focus; `Hint` hands the
trigger's handlers to the control as an attachment, so a site's own `onclick` does not replace them. A
table that scrolls sideways sits in a `scroll-x` box (`app.css`), whose padding on the left, top and bottom
keeps a focus ring in the first column or an end row from being clipped; a capped box that scrolls a table
is itself a named, focusable region. Badge tints are mixed with `--card` rather than laid over the surface,
so their text keeps 4.5:1 on any panel, and no text sits on `--input` or is dimmed with opacity. Dialogs,
menus and hints animate on bits-ui's `data-state` in 100 ms (none under reduced motion), and the
confirmation dialog opens above any other overlay. When a paste run ends, focus that fell to the page goes
to Apply, or to the text box when there is nothing to apply. `web/src/lib/a11y.test.ts` and
`tokens.test.ts` hold what can be read from source as lints and contrast checks.

**Browser check.** `tools/ui-check.sh` opens every page in dark and light at desktop and phone width and walks a few fixed flows; see "Browser check (manual)" in `docs/testing.md`.

## Deployment

The release workflow builds `aarch64-unknown-linux-musl` and `x86_64-unknown-linux-musl`
binaries with the web UI embedded. `packaging/` holds a systemd unit and an example config.
Builds never happen on the Pi.

## Later (optional)

Map / room explorer, MegaMUD pathing, monster reachability and routes, live game state (what is
spawned now). Decide at the end of phase 4.

## Carried items

A character's `carried` and `stash` lists come from a pasted inventory (`POST /api/paste/character`, which
rebuilds them from MME's item list the way `SaveCharacter` writes it, 50 stacks each) or from a realm character.
`carried` feeds `refresh_all` through `gear_rows`, which is how carried items count for abilities and
encumbrance; there is no editor for the lists (the Item Manager was removed in U-003d).

## Context menus and clipboard (P4-15)

`contextmenu.ts` decides which items MME's PopUp menus show per list (pure, tested); `menuactions.svelte.ts` runs them against
the stores; `RowContextMenu.svelte` renders them. The Hit Calculator and the combat setup open prefilled through `handoff.svelte.ts`.
`POST /api/clipboard/{character,monster,shop,lines}` answer `{text, error}` from `touchstone_rules::clipboard`; the page copies with
`navigator.clipboard` and falls back to a selectable dialog.

## Realm characters (R-001)

A live silvermere or Quicksilver source also has players. `Silvermere::load_snapshot` reads the world and the realm
(`characters` and its `character_*` tables) from one snapshot, so a reload brings new characters and changed gear with
it; an `.mdb` source has no realm. The reader names every column and never reads `accounts`, the suicide password, the
login name kept on a character, or `character_profiles`, so none of them can reach an API response. A realm character is
read-only: `bin/touchstone/src/realm.rs` maps it to the character input the Characters tab posts (worn gear by MME's own
equip rule, the rest of the pack as carried stacks, the spellbook as learned spells, running bless spells as bless slots,
coins as extra weight; what has no place goes in an `unmapped` list), evaluates it under the source's profile, and
compares the game's stored values with touchstone's. The sheets of a load are built on first use and kept until the next
reload.

- `GET /api/realm/characters`: `{available, characters}`, one summary row each (id, names, race, class, level, exp, gang,
  map, room, last on, lives, `differs`, the count of flagged comparisons). `available: false` for a source with no realm.
- `GET /api/realm/characters/{id}`: identity, the game's stored values, the evaluated sheet (the shape of
  `/api/character/evaluate`), worn gear with the MME slot each took, inventory, spellbook, running spells, abilities,
  `comparison` (`{field, label, game, touchstone, differs, tolerance, cause}`) and `unmapped`.
- `GET /api/realm/characters/{id}/input`: the mapped character, ready to copy into the sandbox editor or post to the
  calculators.

`docs/differences.md` ("Realm characters") lists the tolerances and the known kinds of difference.

## Weapon Simulator (W-001)

Tools > Weapon Simulator (`/tools/weapon-sim`) lists the best weapons for the character in use. It is not an MME window. The server
(`bin/touchstone/src/weapon_sim.rs`) evaluates the character once, scores every weapon it may wield with
`CalculateAttack` (attack, bash and, for a weapon with backstab accuracy and a character with stealth, backstab),
keeps the best few by each plus the weapon in hand and any pinned ones, and rolls those round by round
(`touchstone_rules::weapon_sim`, seeded and deterministic). A row carries, for each attack, MME's damage a round, the
simulated mean, spread (low, median, high, the share of rounds that deal nothing) and, when the target has hit points,
the rounds to kill. The page has a view for regular rounds (ranked by the better of attack and bash) and one for
backstab rounds (two pressed buttons over the one grid), and shows the selected weapon's numbers above its item pane.

It is sized for a Raspberry Pi: scoring is a few hundred closed-form calls, the dice are integer arithmetic on one
core, one request runs at a time, and the request's limits (50,000 rounds, 60 weapons an attack) bound the worst
case to a few hundred million dice. `docs/differences.md` ("Weapon simulator") says how the dice follow MME's numbers.

## Gear Planner (G-001)

Tools > Gear Planner (`/tools/gear-plan`) fills the worn slots (every slot but the weapon) with the gear that does most for one goal:
melee damage, backstab, armour class, dodge, spellcasting, mana regen, hit points or stealth. It is not an MME window;
MME's Find Best ranks one slot's items by one ability. The server (`bin/touchstone/src/gear_plan.rs`) lists what each
slot may hold under the request's switches (`usable.rs`, shared with the Weapon Simulator) and hands the search to
`touchstone_rules::gear_plan`: a climb that tries each candidate of a slot in the set as it stands, scoring a set by
evaluating the character wearing it, and repeats over each slot's best few until no swap helps. The answer has, per
slot, the item worn, the item suggested, what that swap alone is worth, the runners-up, and for a suggested item its
sources (`touchstone_rules::acquire`, read from the Obtained From line). The page shows the slots beside a
before-and-after of the character's numbers, and "Where to get it" groups the sources into a kill list, shops and the
rest.

A plan is a few hundred to a few thousand evaluations of about 50 microseconds each, on one core, in the same
one-at-a-time queue as the Weapon Simulator.

The planner is also a section of both character sheets ("Gear Planner", closed until opened), planning for that
sheet's character; a realm character that is not the active one is planned through the planner's own borrowed copy,
so opening a sheet never changes the active character. "Wear this set" (and "Wear" on one row) writes the Sandbox's
slots; on a realm character the two buttons read "Try this set in the Sandbox" and "Try in the Sandbox" and copy the
character to the Sandbox wearing the set, in the Characters page's turn queue with its other picks. It
replaces MME's Find Best, Next Best, Hold and Exclude, whose endpoint is gone (the rules module and its fixture
test remain).

The planner can plan for the character's level plus X ("Levels ahead", worded as the Usable by popover's control of
the same name is): `level_ahead` (0 to 1000) on the request lifts the minimum-level rule for items that need at most
that many levels more, and each such item is marked with the level it needs (`needs_level`, `level`). `ignore_level`
now means any level, the form's "Any" quick pick. Only the level test moves: the sheet the sets are scored on stays
the character's at its current level, and with `level_ahead` 0 every answer is unchanged, for the Weapon Simulator
too, which shares the rule (`usable::offered`) and accepts the field without a control for it.

## Item popover

Resting the pointer on an item's name shows a card with the item's own numbers (from the items table the page
holds), then its damage per round, abilities, unmet requirements and the stats that change against what the active
character wears, all from the typed `item` of its pane (`POST /api/detail/items/{n}`, worded by `hoverSummary`).
One component, `ItemHover.svelte`, is mounted in the layout and listens on the document; a page opts in by marking a
name with `data-item="<number>"`, or a grid whose row ids are item numbers with `data-item-rows` (the name cell then
answers). Marked so far: the Gear Planner, the Weapon Simulator, the Chests tab's contents, the item links of the
detail panes, and the Character tab's equipment (each slot's pick, the rows of its list, and a realm character's worn
gear and inventory). The card's first line carries the item's art (see Item art). No server change.

## Item art

Item pictures are generated off the server by `tools/item-art`, from the item descriptions of the live realm. The
384 px WebP files are committed as `art/items/<number>.webp` (Quicksilver's items are the stock set) and shipped in
the release archive; installs copy them into `art_dir`. The server reads them from `art_dir` (default
`<data_dir>/art`) as `items/<number>.webp`, and only serves the files it finds there (`bin/touchstone/src/art.rs`): the index lists them, and the image route builds its
path from a parsed item number and answers 404 for anything else.

In the web, `GET /api/art/index` is read once per page load into the art store (`art.svelte.ts`); a server that
answers 404 leaves the index empty. `ItemArt.svelte` shows the image only for an item the index lists (the one place a
path is built is `art.ts`), and otherwise a lucide glyph chosen by the item's type, weapon type or worn slot, so
layouts do not shift when art arrives; an image that fails to load falls back to the glyph, and the index is read
again (once for each failed address), so a file that was replaced shows its new version. It sits in the header of
an item's detail view (panel and page), in the item popover and in each tile of the character sheet's slot grid (the
worn item's image, else the glyph of the slot). After new images are copied in, reloading the page
shows them.

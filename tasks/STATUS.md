# Status

Kept by the orchestrator only. Cards not yet written as files are in `docs/inventory.md` section 8;
the orchestrator writes each card when its dependencies are close to merged.

## Done

| Card | Title | PR |
|---|---|---|
| T-001 | Scaffold the workspace, web app and CI | |
| T-002 | Fetch tools and the MME procedure index | |
| T-003 | Inventory MME's features | |
| T-010 | World model types | |
| T-011 | `.mdb` loader and data fixtures | |
| T-012 | Live silvermere/Quicksilver adapter | |
| T-013 | Serve the World with live reload | |
| T-014 | Derived (NMR) fields for live sources (lairs complete; script fields partial) | #29 |
| T-015 | Stock parity check, .mdb vs silvermere | |
| T-020 | VB6 semantics and touchstone-vb6 | |
| T-021 | Oracle interpreter | #13 |
| T-022 | Oracle shims and first fixtures | #15 |
| T-023 | VB6 IsNumeric fidelity | #31 |
| T-024 | Wire real text lookups into the rules adapters | #44 |
| P3-01 | Exp tables and training cost | #20 |
| P3-02 | Stats, vitals, CP and movement | #23 |
| P3-03 | Ability effects and lookups | #18 |
| P3-04 | Spell damage equations | #32 |
| P3-05 | Item value and shop price | #24 |
| P3-06 | Textblock and room-command parsing | #27 |
| P3-07 | Ability text | #37 |
| P3-08 | Accuracy, hit chance and dodge | #26 |
| P3-09 | Swings, energy and weapon damage | #38 |
| P3-10 | Spell casting | #36 |
| P3-11 | Character profile and attack config | #43 |
| P3-13 | Monster attack simulator (13a + 13b) | #19 |
| P3-17 | Gear aggregation I | #40 |
| P3-18 | Gear aggregation II | #41 |
| P3-19 | Char panel derivations | #42 |
| P3-20 | Exp/hr shared helpers and Model D | #21 |
| P3-21 | Exp/hr Model C | #30 |
| P3-22 | Exp/hr Model A (both parts; P3-23 folded in) | #33 |
| P3-24 | Exp/hr Model B (both parts; P3-25 folded in) | #35 |
| P3-38 | Game-text inventory parser | #25 |
| P3-43 | Calculator cores: swings, backstab, coin, exp | #46 |
| P4-00 | Explorers with raw columns | |
| P4-01a | First computed values in the UI: shop prices, exp tables | #28 |
| P4-01b | Detail panes: ability text, spell damage, monster max damage | #39 |
| P4-04 | Grid polish: column sizing, copy, find-as-you-type | #22 |
| P4-05L | Explorer layout: adaptive split and detail pane | #34 |
| P3-12 | Damage vs monster and combat rounds | #53 |
| P3-14a | Monster sim glue, monster side | #45 |
| P3-14b | Monster sim glue, character side | #58 |
| P3-15 | Lair statistics | #63 |
| P3-16 | Lair info and party damage | #68 |
| P3-26 | Exp/hr dispatcher | #56 |
| P3-28 | Row evaluators: weapons, armour, spells, sundry, shops, classes, races | #59 |
| P3-29 | List filters: weapons, armour, sundry, inventory, global | #70 |
| P3-39 | Parsed-item matching, best shop price, MegaMUD stat line | #55 |
| P3-40 | Paste character | #64 |
| P3-41 | Paste party | #57 |
| P3-42 | Hit calculator core | #50 |
| P3-44 | Character pipeline (RefreshAll) | #51 |
| P4-05 | Computed explorer columns (non-monster tabs) | #62 |
| P4-17 | EQ tab on MME's slot rules | #67 |
| P4-20 | Character tab, character API and persistence | #54 |
| P4-24/25 | .mmec import and export | #65 |
| P3-27 | Row evaluator: monsters | #77 |
| P3-30 | List filters: spells and monsters | #83 |
| P3-31 | Reference rows (GetLocations) | #76 |
| P3-32..34 | Monster detail pane rules | #82 |
| P3-35/36 | Item detail and compare text | #80 |
| P3-37 | Spell, shop, class, race and NPC-command detail | #79 |
| P4-19 | Item Manager | #78 |
| P4-21 | Global filter | #75 |
| P4-22/23 | Combat setup dialog | #74 |
| P4-28b | Monster Attack Simulator window | #73 |
| P4-DP | Detail panes in the explorers | #81 |
| P4-08/09 | Monsters explorer | #86 |
| P4-12 | Class/race stat builder | #87 |
| P4-13 | Rooms tab (text) and room finders | #91 |
| P4-14 | Compare tab | #88 |
| P4-15/16 | Context menus and clipboard actions | #89 |
| P4-18 | Find Best | #85 |
| P4-30 | Calculate / clear monster damage | #90 |
| P3-45 | Reachability | #92 |
| P4-31 | Options menu and shell actions | #94 |
| P4-32 | Spell tools, Spell Book, chest contents | #93 |
| P4-33 | Spells tab filters, hide record numbers | #96 |
| Q-001 | Quicksilver profile inventory and design | #95 |
| Q-002 | Quicksilver database fetch and data census | #98 |
| Q-003 | Profile::Quicksilver, Balance type and V120 | #99 |
| Q-004 | Profile detection, selection and API | #101 |
| Q-005 | Quicksilver engine vector generator and identity harness | #100 |
| Q-006 | Quicksilver crit, magic resistance and dodge knees | #103 |
| Q-007 | Quicksilver stat soft caps and training prices | #102 |
| Q-008 | Quicksilver rest and meditate regeneration | #104 |
| Q-009 | Quicksilver backstab damage and crit | #105 |
| Q-010 | Quicksilver backstab round (stab energy and the opener) | #107 |
| Q-011 | Quicksilver class melee share and Thief opportunist | #108 |
| Q-012 | Quicksilver spell damage (casting stat, class share, area resist) | #106 |
| Q-013a | Quicksilver weave: pick and volley expectation | #110 |
| T-016 | Textblock script parser for the remaining derived fields | #109 |
| F-001 | Follow-ups bundle (route to room, hide record numbers, damage cancel, QS stat range, key map) | #111 |
| Q-013b | Quicksilver weave in the round | #113 |
| Q-014 | Exp/hr under Quicksilver (Model D) | #114 |
| Q-015 | Show the rules profile in the web UI | #115 |
| Q-016 | End-to-end cells against the Quicksilver balance tool | #117 |
| F-002 | Follow-ups bundle 2 (header fit, live profile, reach row, party damage) | #116 |
| Q-017 | Alter Energy Usage (ability 87) under Quicksilver | #119 |
| P3-04b | `pull_spell_eq` Long handling | #120 |
| M-001 | Map layout engine (MapStartMapping / MapActivateCell / MapMapExits) | #121 |
| M-002 | Web map view (grid, walking, legend, presets, pop-out window) | #122 |
| CH-001 | Chests tab (contents, sell value, average sale per opening, droppers) | #124 |
| R-001 | Realm characters: read, map, evaluate and compare with the game | #125 |
| R-002 | Characters tab: realm list, sheet, sandbox, active-character picker | #126 |
| R-003 | Calculators and simulations on realm characters | #127 |
| W-001 | Weapon Simulator: best weapons for a character by simulated attack, bash and backstab rounds | #129 |
| G-001 | Gear Planner: best worn gear for a goal, with a kill and shop list; "Obtainable only" in both planners | #130 |
| P4-26 | Paste Character dialog | #71 |
| P4-27a | Hit calculator panel | #52 |
| P4-27b | Calculators use the current character; MegaMUD stat-line paste | #60 |
| P4-28a | Calculators UI: exp, coin, swing, backstab | #49 |
| P4-29/30 | Settings dialog, exp/hr knobs, settings.ini options table | #69 |
| T-025 | Make the oracle fast | #61 |
| T-050 | Release workflow and Raspberry Pi packaging (dry run passed) | #66 |

## In progress

Phases 7 (UI overhaul) and 8 (item art), from `docs/ui-overhaul.md`. The U- and A- cards are built
on branch `claude/adoring-noether-lhahcm`, one commit per card plus its review fixes, not as
separate PRs. All 50 are done except A-002 (no PR numbers; see the branch log):

| Card | Title |
|---|---|
| U-001a | Theme tokens and type |
| U-001b | Shared form controls and the control lint |
| U-001c | Shared overlay controls (popover, sheet, toasts, command) |
| U-002 | Mascot and brand assets |
| U-003a | Remove the Coin, Swing and Backstab calculators |
| U-003b | Remove the route waypoint interval setting |
| U-003c | Remove .mmec import and export |
| U-003d | Remove the Item Manager |
| U-003e | Remove Paste Party; the paste dialog becomes Import from game text |
| U-004a | Structured detail API (envelope, sources, items) |
| U-004b | Structured detail API (monsters, spells, shops, classes, races) |
| U-010a | Retire the Options and Tools menus |
| U-012 | Grid restyle |
| U-013 | Filter bar component |
| U-010b | App shell: rail, top bar, status control |
| U-011a | Record URLs |
| U-011b | Query-string state; browser history replaces Back and Forward |
| U-020a | List filter inputs, facet counts, levels ahead and vs worn on the server |
| A-001a | Item description field (model field, None everywhere) |
| A-001b | Item descriptions from live sources |
| A-003a | Serve item art (art_dir, image and index endpoints) |
| U-020b | Filter bar on the lists, slot and type chips, Usable by with levels ahead |
| U-020c | vs worn columns and Upgrades only |
| U-030a | Detail framework (the view and its parts) |
| U-022 | Search everything |
| U-021 | Monster and spell filters |
| U-043 | Settings page |
| U-030b | Detail framework (mount it, retire the old pane) |
| U-031 | Item detail |
| U-032 | Monster detail |
| U-033a | Spell and shop detail |
| U-041a | Tools hub, /tools routes and one tool frame |
| U-041b | Shared controls in the tools |
| U-033b | Class and race detail |
| U-034a | Compare: pins replace the saved lists |
| U-034b | Compare: the side-by-side table |
| U-040a | Character sheet layout, slot grid and slot candidates |
| U-042 | Rooms and map |
| U-040b | Characters list and an address for each sheet |
| U-040c | Gear Planner on the character sheet in place of Find Best |
| U-040d | Spells section on the character sheet in place of the Spell Book |
| U-044 | Gear Planner: levels ahead |
| A-003b | Show item art (ItemArt, detail header, item popover) |
| A-003c | Item art in the character's slot grid |
| U-050 | Empty, loading and error states |
| U-051 | Phone pass |
| U-052a | Words for columns and labels |
| U-052b | Accessibility pass and the last hand-written controls |
| U-053 | Screenshot check (`tools/ui-check.sh`, manual workflow) |

A-002 (the item-art generator) is built by the Claude Code session on magi, per
`docs/item-art-handoff.md`.

## Next

Released as 0.6.0 (live data reloads only from the header's refresh button, no 10 s timer); 0.5.1 was the item popover on the Character tab; 0.5.0 was the item popover and CI actions on Node 24 (#131); 0.4.0 was the Gear Planner, 0.3.0 the Weapon Simulator, 0.2.0 realm characters and the Chests tab. Candidates are the follow-ups below.

## Follow-ups noted

- Show monster names in spell "Cast by".
- One shared `RoundUp` helper.
- Monster reachability data behind the `Reachability` / `ReachRows` traits (P3-30, P3-32).
- GreaterMUD/Paramud branches of the `Pull*` detail procedures (P3-32).
- Inventory row "P4-30 persisted settings" was covered by P4-29; the card number P4-30 was reused for monster damage.
- Hide record numbers is not yet wired into Item Manager/paste rows, combat-setup heal text and `pipeline.rs` contexts (P4-33).
- Rooms tab: "Route to room" now that reachability exists; nav key label F9 vs MME's F12 (P4-13).
- Monster damage: Cancel for long calculations; party calculation without a character (P4-30).
- "NEUTRAL means off": a Quicksilver balance whose keys for a rule equal `Balance::NEUTRAL` takes MME's stock path (Q-007, Q-008, Q-009). Every Q card must keep the identity harness exact.
- T-016: nested `Item #n(p%)` chest chances and silvermere's 26 extra rooms keep `obtained_from` at 87.5% parity.
- Monster pane "double-click to compute" reach row has no click handler; party monster damage without a character (F-001).
- Fixture tests for item_detail, hit_calc, lair_info, monster_glue and class_race_builder hard-code Stock, so the identity harness doesn't cover them (Q-011).
- Quicksilver cells (Q-016): leftover Warlock/Bard damage gap beyond ability 87; Cleric L60 weapon-cast pricing.
- `/api/info` polling every 30 s could use an ETag (F-002); vs Party is offered for any party size, MME needs two or more (F-002).
- Map pop-out: selection sync with the Rooms tab (BroadcastChannel); a Find Room box in the pop-out (M-002).
- Realm: quest flags, stash and key ring not mapped; traps/thievery/tracking/disarm/martial shown but not compared (R-001).
- Realm party: per-member attack choice, so casters get a real Magic out (R-003).
- Chests tab: detail-grid columns clip below 1440 px wide (CH-001); light-theme DataGrid header shows extra filter-icon columns (R-002).
- Weapon Simulator: Quicksilver stab round not checked end to end; monsters that need a magical weapon; hand-off from the Weapons list (W-001).
- Gear Planner: shop prices in the shop list; exp/hr and damage-taken goals; apply a plan to the Sandbox; not run on a Quicksilver database (G-001).
- Item popover: not yet on the explorer lists or shop stock; compares with the active character only (#131).
- Manual reload: the explorer lists keep the tables they first fetched, so a content change shows there only after a browser reload (the Character tab follows the load number); a cheap automatic refresh of realm characters alone if a live view is missed.
- Phase 7 build notes: control borders (`--input`) are about 1.3:1 against the page and card in both themes, the unchecked switch thumb and light-theme badge text sit under 4.5:1 (U-052b decides the tokens); toast description text and the sheet's close button need theme rules when they are first mounted (U-050, U-051); the `data-open:`/`data-closed:` animation classes in `ui/dialog`, `ui/dropdown-menu` and `ui/tooltip` never apply because bits-ui sets `data-state`; `docs/inventory.md` and `tasks/P4-29-settings.md` still describe the removed tools; `ItemStack` is only exported from `touchstone_rules::mmec`, so `bin/touchstone` still imports that module; stale comments about the removed tools in `bin/touchstone/src/{character,paste}.rs`, `web/src/lib/monsters.svelte.ts`, `MonsterFilters.svelte` and `grid/DataGrid.svelte`; the fontsource latin subset lacks six Windows-1252 letters (S and Z with caron, Y with diaeresis, f with hook).
- Phase 7 build notes, second lot: for up to 320 ms after a list writes its own address, a Back or a pushed link on the same page is not copied into the page's state (`web/src/lib/urlstate.svelte.ts`, U-011b); levels ahead is two passes, so an item whose usable window lies strictly between the character's level and level + X is not listed, and a chosen type or slot chip builds the list twice for the facet counts (U-020a); `web/src/lib/components/ui/tabs/` has no importer left; `web/scripts/smoke.cjs` no longer covers Rooms; the options notice and the row menu's status sit over the bottom bar below 1024 px (U-050, U-051); stale F-key and old-chrome comments in `web/src/lib/{character.ts,info.svelte.ts,options.svelte.ts,chests.svelte.ts}`, `RoomsTab.svelte` and `CompareTab.svelte`; `packaging/touchstone.example.toml` and `docs/install-pi.md` still say "refresh button"; MME shorthand inside server-sent text (the labels of a monster's calculated sections) is reworded by no card.
- Phase 7 build notes, third lot: Ctrl K also opens the search palette in the pop-out map window and over another open dialog (U-022; U-042 removes the pop-out); a reload on `/settings` opens no character, so with by-character on the page shows and saves the shared values (U-043); `MonsterFilterStore.set`, `setExtras`, `reset` and `isFiltering` have only test callers left; a party damage box blanks itself while it holds the default (U-021); after an automatic monster damage calculation, clearing the damage by hand is not followed by a new one until the Calculate menu is used (U-021).
- Phase 7 build notes, fourth lot: the pane cannot tell a spell stored with duration 1 from an instant one, so 54 stock spells show "Instant" on the tile (needs the unraised duration from `bin/touchstone/src/structured/spell.rs`); `/compare` opened directly shows empty lists until a list page has loaded the last character; `DetailView` shows a host's `before` and `children` only once the pane has arrived, so the Weapon Simulator's own numbers are hidden when the item pane fails; comments in `bin/touchstone/src/structured/mod.rs` and `tests/all/structured.rs` still point at the deleted `COLOR_CLASS`; the `shopDetail` context menu list is unreachable; the item popover shows a "vs" heading with no rows when a worn item differs only in abilities; `docs/design.md` still says "Calculators > Weapon Simulator" in two places; the web tests run without a DOM, so a `bind:` on an undefined value is only caught in a browser.
- Phase 7 build notes, fifth lot: on Compare, weapons' `ac` and `dmg_1st` rows never get a best mark because their cells are not plain numbers, and a failed refresh leaves the old table with no alert (U-034b); "Pin for compare" on a monster's line toggles without saying it unpinned, and "Pin what is worn" says nothing when a kind is full (U-034a); a slot's candidates popover says "Nothing this character can use fits here" when only the name filter matches nothing (U-040a); a room's reference row that targets a list of rooms is a link that does nothing, and the map's hover tip uses illumination 0 while the room panel uses the character's (U-042); `realm.wornLines` has only a test caller.
- Phase 7 build notes, sixth lot: on the Characters page the list pane opens at the split's default width and squeezes the sheet, the slot grid's four columns clip their labels at that width, and each section repeats its panel's own heading (to fix once U-040d and A-003c have landed, since both edit those files); `DataGrid` applies `selectedId` only when it changes and only to a row it already holds, and passes the grid's own reselection after new rows on as a user selection (`CharacterTab` works around both); "Try this set in the Sandbox" does not wait in the Characters page's turn queue; on a realm sheet the planner's per-row "Wear" copies the character to the Sandbox.
- Phase 7 build notes, seventh lot: the gear-plan answer echoes `level_ahead` but not `ignore_level`, so the summary can lag the plan for a moment after switching between Any and a number, and `docs/design.md`'s field list for `POST /api/calc/gear-plan` does not name `level_ahead` (U-044); the sheet's Spells section keeps the previous table under the error line when a list request fails and shows nothing while the first answer is on its way (U-040d); `ItemArt` remembers a failed image by item number until the page reloads (A-003b); `classActionList`'s `spellbook` branch has only a test caller.
- Phase 7 build notes, eighth lot (from the closing sweeps): a list whose filters match nothing shows the grid's own overlay, not the "Nothing matches the filters" state with Clear filters (`listEmpty()` has only test callers; needs `grid/DataGrid.svelte`), and `ExplorerView`'s first load has no retry; small "nothing here" lines in sections and pickers are still plain muted paragraphs; below 768 px no key opens the detail sheet, only a click or tap; a record link in the first column of a table inside an `overflow-x-auto` wrapper has its focus ring clipped on the left (about 20 wrappers); the layout's tooltip provider has no delay, so every hint opens at once on hover; after the last paste question focus falls to the body; Hint sites that set `onclick` after the trigger's props keep the hint open after Enter; light-theme badge text is 4.0 to 4.4:1 on its tint; server-sent text still says "MME" in the realm sheet's unmapped reasons and tolerance tip (`bin/touchstone/src/realm.rs`); `web/scripts/ui-check-known.json` holds seven accessibility findings (Weapon Simulator tab list without tab children; five unnamed damage boxes and a half-opacity caption on the Hit Calculator; the Exp result list scrolls without keyboard access; 11 px muted text on the dark character sheet; a positive badge in light on the Weapon Simulator); the Stats panel's "With bless and gear" heading wraps to four lines and its soft-cap grid scrolls sideways on a phone; Compare scrolls sideways as a whole on a phone with no sticky first column.

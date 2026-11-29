---
id: U-003c
title: Remove .mmec import and export
model: sonnet
phase: 7
depends: []
touches:
  - bin/touchstone/src/character.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/tests/all/character.rs
  - web/src/lib/character.ts
  - web/src/lib/character.svelte.ts
  - web/src/lib/character.test.ts
  - web/src/lib/character.store.test.ts
  - web/src/lib/compare.ts
  - web/src/lib/compare.svelte.ts
  - web/src/lib/compare.store.test.ts
  - web/src/lib/active.store.test.ts
  - web/src/lib/options.store.test.ts
  - web/src/lib/settings.autoload.test.ts
  - web/src/lib/itemmanager.store.test.ts
  - web/src/lib/components/calc/current.store.test.ts
  - web/src/lib/components/character/SandboxView.svelte
  - docs/design.md
  - docs/differences.md
---

## Goal
MME character files can no longer be imported or exported: the two buttons on the Sandbox, the
client code, `POST /api/characters/import`, `GET /api/characters/{name}/export.mmec` and their
handlers and tests are gone. Saved characters (the JSON files in the data directory) work exactly
as before. One of the U-003 cut-list cards (`docs/ui-overhaul.md`, "Cut list": John does not run
MME-era setups).

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Cut list".
- `bin/touchstone/src/character.rs`: the top of the file to the end of the section
  `// ---------- .mmec import and export ----------` (`CharacterDto`, `gear_rows`,
  `set_saved_from_rows`, `to_mmec`, `from_mmec`, `equip_slot`, `apply_world`, `usable_env`, `stem`,
  `ImportQuery`, `import`, `percent_encode`, `export`).
- `bin/touchstone/src/api.rs` (`router`, the two character routes).
- `bin/touchstone/tests/all/character.rs`: `raw`, `sample`, the three tests from
  `mmec_import_applies_load_rules_and_exports` to the end, and `carried_stacks_feed_the_gear_pass`.
- `web/src/lib/character.ts`: `CharacterDoc` (`carried`, `stash`, `extra`), `exportUrl`,
  `importUrl`, `isMmecName`, `createCharacterClient` (`importMmec`).
- `web/src/lib/character.svelte.ts`: `importMmec` in `createCharacterStore` and in the facade
  returned by `getCharacterStore` (search `importMmec`).
- `web/src/lib/components/character/SandboxView.svelte` whole.

## Do
Constraints: nothing in `crates/` changes: `touchstone_rules::mmec` and `fixtures/data/mmec/` stay
with their tests. The stored character document does not change shape: `carried`, `stash` and
`extra` stay on `CharacterDto` and `CharacterDoc` (`carried` feeds the evaluation through
`gear_rows`, a realm character fills it, and the compare lists live in `extra`). No evaluated value
changes.

1. **Server.** In `api.rs` delete the routes `/api/characters/import` and
   `/api/characters/{name}/export.mmec`. In `character.rs` delete `CharacterDto::to_mmec`,
   `CharacterDto::from_mmec`, `apply_world`, `stem`, `ImportQuery`, `import`, `percent_encode`,
   `export`, and the imports that become unused. The `mmec` import shrinks to
   `use touchstone_rules::mmec::ItemStack;` (`gear_rows` and `set_saved_from_rows` still build
   `ItemStack`s, and the type is defined in that module); `unprocessable`, `Query`, `IntoResponse`,
   `Profile`, `spell_is_bless_spell` and `LEARNED` are still used elsewhere in the file. Keep
   `equip_slot` (`realm.rs` uses it) and
   `usable_env` (`combat_setup.rs` uses it); rename the section comment to
   `// ---------- placing items in slots ----------`. Reword the doc comments on the fields:
   `carried`/`stash`: "Items the character carries or has stashed (MME's Item Manager lists). A
   realm character and a pasted inventory fill them; `carried` counts for abilities and weight.";
   `extra`: "Section/key/value entries kept with the character; the compare lists are its
   `Compare` entries.".
2. **Server tests** (`bin/touchstone/tests/all/character.rs`): delete
   `mmec_import_applies_load_rules_and_exports`, `mmec_import_names_and_bad_files` and the helper
   `sample`. Replace `compare_lists_ride_with_the_character_through_save_import_and_export` with
   `compare_lists_ride_with_the_character_through_a_save`: `PUT /api/characters/Lists` with
   `{"race": 1, "class": 1, "level": 5, "extra": [{"section": "Compare", "key": "WeaponCompare",
   "value": "311,48,310,"}, {"section": "Compare", "key": "MonsterCompare", "value": "7,3,"}]}`,
   then `GET` it and assert both entries come back unchanged (comment above it: the entry names
   are the ones `web/src/lib/compare.ts` writes). Add `mmec_routes_are_gone`: `GET
   /api/characters/Zed/export.mmec` is 404, and `POST /api/characters/import` with a body is
   `StatusCode::METHOD_NOT_ALLOWED` (the path now only matches `/api/characters/{name}`, which has
   no POST) and `e.dir.path().join("data/characters/import.json")` does not exist afterwards. Keep
   `raw` (the new test needs it for the POST with a raw body).
3. **Web client.** In `character.ts` delete `exportUrl`, `importUrl`, `isMmecName` and the client's
   `importMmec`; the comment above `carried` becomes "Items carried and stashed, and extra
   section/key/value entries (the compare lists); the server keeps them with the character." In
   `character.svelte.ts` delete `importMmec` from the store and from the active-character facade,
   and take "import" out of the two comments that list what replaces a character.
4. **Sandbox.** In `SandboxView.svelte` delete the `exportUrl`/`isMmecName` import, `fileInput`,
   `importNote`, `importFile`, the hidden file input, the "Import .mmec" button, the "Export .mmec"
   link and its disabled twin, and the `importNote` paragraph. Do not touch the "Paste character"
   button, the Combat button or the panels (U-003d edits the lines around them).
5. **Comments.** `compare.ts` and `compare.svelte.ts` say the lists are kept "as the `.mmec`
   [Compare] keys ... so autosave, export and ...": reword to "under MME's [Compare] key names in
   the character's `extra`, so they autosave with the character".
6. **Web tests.** `character.test.ts`: delete the block 'mmec import and export'.
   `character.store.test.ts`: delete the block 'mmec import in the store' and `importMmec` from its
   fake client. Remove the `importMmec: vi.fn()` line from the fake clients in
   `active.store.test.ts`, `options.store.test.ts`, `settings.autoload.test.ts`,
   `itemmanager.store.test.ts` and `components/calc/current.store.test.ts`.
   `compare.store.test.ts` uses the import in a test, so it needs more than a line:
   - `fakeClient` loses the `importMmec` mock, its entry in `client` and in the returned object;
   - 'loads an imported character with its lists and carries them through the next save' becomes
     'loads a saved character with its lists and carries them through the next save': instead of
     the import, put the same document straight into the fake's files
     (`files.set('Imported', { ...newCharacter(), name: 'Imported', extra: [...the five entries...] })`)
     and `await chars.load('Imported')`; every assertion after that stays as it is. The comment
     above it reads "the [Compare] entries as MME's SaveCharacter writes them (comma-terminated
     lists)";
   - the doc comment of the helper `compareSection` reads "The [Compare] entries of a document's
     `extra`, laid out as an INI section so the expected text stays readable."
   No file under `web/src` may name the format after this step (the "Done when" grep).
7. **Docs.** `docs/design.md`: in "Data" the sentence "MME `.mmec` files (INI format) can be
   imported and exported." goes; in "Server and API" delete the import/export bullet.
   `docs/differences.md`: replace the body of "## .mmec import and export (P4-24)" with one line:
   "Removed in U-003c. `touchstone_rules::mmec` still parses and writes the format and keeps its
   fixtures; the server uses only its `ItemStack` type, for a character's carried and stashed
   items." In "## Options menu and shell (P4-31)"
   change "The web app imports `.mmec` files from the Character tab, and the header's refresh
   button" to "The header's refresh button".

Test ids. Removed: `char-import-input`, `char-import`, `char-export`, `char-export-disabled`,
`char-import-note`. Kept on the Sandbox: `sandbox-view`, `sandbox-inactive`, `sandbox-make-active`,
`char-picker`, `char-new`, `char-delete`, `char-paste`, `char-combat`, `char-status`,
`char-save-error`, `char-eval-error`. No `web/scripts/*.cjs` uses a removed id.

Decisions
- `extra` stays in the document although nothing exports it now: the compare lists are stored
  there until U-034 replaces them with pins, and existing character files hold it.
- A stored character that came from an `.mmec` keeps its extra keys; nothing strips them.
- The rules module is not feature-gated or deleted (brief: the rules crates keep their modules).

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `tools/guard.sh` pass; `cargo test -p touchstone mmec_routes_are_gone`,
  `cargo test -p touchstone compare_lists_ride_with_the_character_through_a_save` and
  `cargo test -p touchstone carried_stacks_feed_the_gear_pass` pass.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -rni "mmec" web/src web/scripts` prints nothing.
- `grep -rnE "to_mmec|from_mmec|export\.mmec|characters/import|apply_world|Mmec\b|mmec::(parse|write|LOAD_ORDER|fix_attack_for_weapon)" bin/touchstone/src` prints nothing,
  and `grep -rn "rules::mmec" bin/touchstone/src` prints exactly one line (the `ItemStack` import in `character.rs`).
- `git diff --stat main -- crates fixtures` is empty.

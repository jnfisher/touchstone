---
id: U-056
title: Loose ends: server answers, wording and docs
model: opus
phase: 7
depends: [U-053]
touches:
  - bin/touchstone/
  - crates/
  - web/src/lib/spelldetail.ts         # and its test: read the new duration field
  - web/src/lib/api.ts
  - docs/
  - packaging/touchstone.example.toml
---

## Goal
The server-side defects and stale documents the phase 7 reviewers logged are fixed. Every
change to an answer is additive, and no calculated value or MME text changes (CLAUDE.md rule 4).

## Read
- `tasks/STATUS.md` "Follow-ups noted": every bullet that starts "Phase 7 build notes". This
  card owns the items named under Do.
- `docs/ui-overhaul.md` ("What does not change"), `docs/design.md`, `docs/testing.md`.
- `bin/touchstone/src/structured/`, `bin/touchstone/src/usable.rs`, `bin/touchstone/src/realm.rs`,
  the evaluate handler and its tests, the gear-plan handler.

## Do
Verify each item against the code first. One that is already right is reported as such and not
touched.
1. **Spell duration.** The structured spell answer cannot tell a spell stored with duration 1
   from an instant one, so 54 stock spells show "Instant". Add the stored duration as a new
   field; `web/src/lib/spelldetail.ts` uses it for the tile when present. Test both ends.
2. **Levels ahead.** The filter is two passes, so an item whose usable window lies strictly
   between the character's level and level + X is not listed. Make it list every item usable at
   some level from the character's to level + X, with a test that fails on the old code. If a
   chosen type or slot chip builds the list twice for the facet counts, build it once.
3. **Gear plan.** The answer echoes `ignore_level` beside `level_ahead`. `docs/design.md`'s
   field list for `POST /api/calc/gear-plan` names both.
4. **touchstone's own text.** Text the server writes itself (not MME's pane text) still says
   "MME" where the reader needs no such word: the realm sheet's unmapped reasons and tolerance
   tip in `realm.rs`. Reword in plain words. MME's own text and labels that fixtures pin stay.
5. **Module tidy.** `ItemStack` is exported only from `touchstone_rules::mmec`, so the binary
   imports that module for a type; move or re-export it where it belongs and drop what is left
   unused by the removal of .mmec import and export. Comments in `bin/touchstone/src/` and its
   tests that name removed tools or the deleted `COLOR_CLASS` are corrected.
6. **Docs.** `docs/inventory.md`, `docs/design.md` ("Calculators > Weapon Simulator"),
   `docs/install-pi.md` and `packaging/touchstone.example.toml` ("refresh button") describe the
   app as it is now. `docs/differences.md` gets a line for anything in this card that departs
   from MME on purpose. Historical cards in `tasks/` are not edited.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` and `tools/guard.sh` pass; the identity and fixture tests are
  unchanged.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- The PR body lists each numbered item as fixed, already right, or left with the reason.

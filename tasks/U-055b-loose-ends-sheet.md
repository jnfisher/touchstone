---
id: U-055b
title: Loose ends: character sheet, tools, settings
model: opus
phase: 7
depends: [U-055a]
touches:
  - web/src/
  - web/scripts/
  - docs/design.md
---

## Goal
The defects the reviewers logged against the character sheet, the tools and Settings are fixed,
each with a test where the web tests can reach it.

## Read
- `tasks/STATUS.md` "Follow-ups noted": every bullet that starts "Phase 7 build notes". This
  card owns the items named under Do.
- `docs/ui-overhaul.md` ("Direction", "What does not change").
- `web/src/lib/components/character/`, `web/src/lib/character.svelte.ts`,
  `web/src/lib/components/calc/`, `web/src/lib/components/settings/`, `web/src/lib/monsters.svelte.ts`,
  `web/src/lib/components/monsters/`.

## Do
Verify each item against the code first. One that is already right is reported as such and not
touched.
1. **Stats panel.** The "With bless and gear" heading wraps to four lines at desktop width;
   give the columns headings that fit (a short heading with a Hint for the long form is fine).
   On a phone the panel fits the width without sideways scroll: stack or shrink, your choice,
   but every number stays visible.
2. **Vitals.** The hit point and mana tiles in the Vitals section crowd their text at the
   sheet's usual width; lay them out so no line wraps mid-figure.
3. **Spells section.** While the first answer is on its way it shows `LoadingState`; when a
   request fails it shows `ErrorState` with retry and does not keep the old table under it.
4. **Sandbox turn queue.** "Try this set in the Sandbox" waits in the Characters page's turn
   queue like the other sheet actions. On a realm sheet the planner's per-row "Wear" says that
   it copies the character to the Sandbox (label or confirm), or does the same as "Try this
   set"; pick one and make both agree.
5. **Gear Planner.** The summary must not lag the plan after switching between Any and a number
   (the answer echoes `level_ahead`; if the server field `ignore_level` is needed, U-056 adds it
   and this card reads it when present).
6. **Monster damage.** A party damage box does not blank itself while it holds the default.
   After an automatic calculation, clearing the damage by hand is followed by a new automatic
   one when the inputs next change.
7. **Settings.** A reload on `/settings` opens the last character, so by-character settings
   show and save that character's values.
8. **Combat button.** Its hint shows while it is disabled and says why.
9. **Detail header.** A truncated record name can be read in full (wrap it or a `HintTerm`).
10. **Waiting words.** `SandboxView`'s "Saving..." and `MonsterSimCalc`'s "Running..." stay as
    labels but must be announced (`aria-live` or the shared state component, whichever fits).
11. **Stale comments.** Comments in `web/src` that still name removed tools, F-keys or old
    chrome are corrected or removed (`grep -rnE "F(9|10|11|12)\b|Item Manager|Find Best|Spell Book|Coin|Paste Party|\.mmec" web/src`).

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` and `tools/guard.sh` pass.
- `tools/ui-check.sh <scratch dir>` exits 0 with the known list still empty.
- The PR body lists each numbered item as fixed, already right, or left with the reason.

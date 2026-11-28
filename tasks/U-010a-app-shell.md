---
id: U-010a
title: Retire the Options and Tools menus
model: sonnet
phase: 7
depends: [U-003b, U-003d, U-003e]
touches:
  - web/src/routes/+layout.svelte
  - web/src/lib/components/OptionsMenu.svelte
  - web/src/lib/components/MonsterStatus.svelte
  - web/src/lib/components/GlobalFilterBar.svelte
  - web/src/lib/components/ExplorerView.svelte
  - web/src/lib/components/character/SandboxView.svelte
  - web/src/lib/components/settings/SettingsDialog.svelte
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
  - web/src/lib/settings.store.test.ts
  - web/src/lib/shell.test.ts
  - web/scripts/spell-tools-shots.cjs
  - docs/differences.md
---

## Goal
MME's Options menu and the one-item Tools menu are gone from the header. Every action they held
sits where it applies: the monster calculations on the Monsters list, the character resets on the
Sandbox, "clear all filters" on the filter bar, the two ticks in Settings, the Spell Book on the
Spells list. First half of U-010 (the new shell is U-010b); closes the "one-item Tools menu, MME's
Options menu" part of F10 and moves two menu-only actions into view (F8).

## Read
- `docs/ui-overhaul.md`: "What does not change", "Cut list" (the row "Tools menu, Options menu").
- `web/src/lib/components/OptionsMenu.svelte` whole (the items, their test ids, its `onMount`:
  it is the only thing that loads the settings on every page, see step 6).
- `web/src/lib/options.svelte.ts` whole as U-003d left it (`createOptionsStore`: `pasteOpen`,
  `settingsOpen`, `reach`, `reachBusy`, `notice`, `canCalcDamage`, `canCalcPartyDamage`,
  `charDamageLabel`, `partyDamageLabel`, `calculateReachability`, `reachRow`, `calcDamage`,
  `clearDamage`, `clearLearnedSpells`, `resetAllCharacterFields`, `removeAllFilters`,
  `openSettings`, and the four members this card deletes).
- `web/src/lib/options.store.test.ts` (`setup`, the test names).
- `web/src/routes/+layout.svelte`: the `<nav data-testid="tabs">` block (the Tools
  `DropdownMenu`, `<OptionsMenu />`).
- `web/src/lib/components/MonsterStatus.svelte` whole.
- `web/src/lib/components/GlobalFilterBar.svelte`: the last lines (the `gf-reset` button).
- `web/src/lib/components/character/SandboxView.svelte`: the toolbar row that ends with
  `data-testid="char-combat"` and `data-testid="char-status"`; `const options = getOptionsStore()`.
- `web/src/lib/components/settings/SettingsDialog.svelte`: the section
  `data-testid="settings-general"`; `web/src/lib/settings.ts` `Draft` (`shopsFirst`,
  `jumpToCompare` are already in the draft and in `toDraft` / `draftSettings`).
- `web/src/lib/components/ExplorerView.svelte`: the toolbar block `{#if slug === 'spells' && !list}`.
- `web/src/lib/spellbook.svelte.ts` (`spellBook.show()`), `web/src/lib/settings.svelte.ts`
  (`setToggle`), `web/src/lib/settings.store.test.ts` (`fake`).
- `web/src/lib/components/ui/dropdown-menu/index.ts`, `ui/button/index.ts`.
- `web/scripts/spell-tools-shots.cjs`.

## Do
Constraints that bite here: web only (`git diff "$BASE" -- bin crates` stays empty); no request body
and no value the page shows changes; Svelte 5 runes, TypeScript strict, colours from theme
tokens. New buttons are the shared `Button` (`$lib/components/ui/button`), never a raw `<button>`;
`SandboxView.svelte` and `GlobalFilterBar.svelte` do not import it yet, so add the import (the
raw buttons already in those files stay). The Calculators dropdown, the tab strip, the badge,
refresh and info buttons stay as they are (U-010b replaces them).

1. **Monsters: a Calculate menu.** In `MonsterStatus.svelte`, before the status texts, add a
   `DropdownMenu` (`$lib/components/ui/dropdown-menu`) whose trigger is
   `Button variant="outline" size="sm"` reading "Calculate", `data-testid="monster-calc-menu"`,
   written with the `child` snippet the way `+layout.svelte` writes its triggers. Items, in this
   order, each calling the options store the component already holds (`opts`):
   - `monster-calc-reach`: "Calculate reachability" ("Recalculate reachability" when
     `opts.reach?.computed`), `disabled={opts.reachBusy}`, `opts.calculateReachability()`;
   - `monster-calc-char`: text `opts.charDamageLabel`, `disabled={!opts.canCalcDamage}`,
     `opts.calcDamage('char')`;
   - `monster-calc-party`: text `opts.partyDamageLabel`, `disabled={!opts.canCalcPartyDamage}`,
     `opts.calcDamage('party')`;
   - `monster-calc-clear`: "Clear calculated damage", `disabled={!!damage.busy}`,
     `opts.clearDamage()`.
   The hint "Pick a class and race to calculate monster damage (Options menu)" loses
   " (Options menu)". Fix the component's header comment.
2. **Sandbox: the two resets.** In `SandboxView.svelte`, between the `char-combat` button and
   the `char-status` span, add `Button variant="outline"` "Clear learned spells"
   (`data-testid="char-clear-spells"`, `onclick={() => void options.clearLearnedSpells()}`) and
   `Button variant="outline"` "Reset character" (`data-testid="char-reset"`,
   `onclick={() => void options.resetAllCharacterFields()}`). Both keep the store's questions.
3. **Filter bar: clear all.** In `GlobalFilterBar.svelte`, after the `gf-reset` button, add
   `Button variant="outline" size="sm"` "Clear all filters"
   (`data-testid="clear-all-filters"`, `onclick={() => getOptionsStore().removeAllFilters()}`).
   `gf-reset` keeps resetting the bar only.
4. **Settings: the two ticks.** In `SettingsDialog.svelte`, under the "Lists and details"
   heading after `settings-hide-numbers`, add two checkboxes written like that one:
   `bind:checked={draft.shopsFirst}` "Show shops first in an item's sources"
   (`data-testid="settings-shops-first"`) and `bind:checked={draft.jumpToCompare}` "Open
   Compare after adding a record to it" (`data-testid="settings-jump-compare"`). They save with
   the dialog's Save, like the rest of the draft.
5. **Spells: the Spell Book.** In `ExplorerView.svelte`, first inside
   `{#if slug === 'spells' && !list}` in the toolbar, add `Button variant="outline" size="sm"`
   "Spell book" (`data-testid="spell-book-open"`, `onclick={() => spellBook.show()}`); import
   `Button` and `spellBook`.
6. **Remove the menus.** Delete `OptionsMenu.svelte`. In `+layout.svelte` delete the
   `<OptionsMenu />` element and its import, the whole Tools `DropdownMenu.Root` (`tools-menu`,
   `tools-spell-book`) and the `spellBook` import; `<SpellBookDialog />`, `<SettingsDialog>`,
   the `PasteDialog` block and the `options.notice` box stay. Paste Character has no new home:
   the Sandbox's `char-paste` button already opens the same dialog (`options.pasteCharacter()`,
   which stays in the store). The menu's `onMount` did three reads on every page. Two need no
   new home: `MonsterStatus.svelte` already calls `damage.refresh()` and `opts.refreshReach()`
   on the Monsters list, the only place that shows them. The third does: add
   `onMount(() => void getSettingsStore().load())` to `+layout.svelte` (import `getSettingsStore`
   from `$lib/settings.svelte`), so `menuactions.svelte.ts` (`jump_to_compare`) and the pages
   that read `settings.current` without loading it (`RoomsTab.svelte`) keep seeing the saved
   settings on every page.
7. **`options.svelte.ts`.** Delete `jumpToCompare`, `shopsFirst`, `toggleJumpToCompare` and
   `toggleShopsFirst`, then `settings` from `OptionsDeps` and from the store, and the imports
   that become unused. Everything else stays (the Monsters menu, the Sandbox and the monster
   pane call it). The header comment says the store holds the actions that used to be MME's
   Options menu and names where each is shown.
8. **Tests.**
   - `options.store.test.ts`: delete 'the two checked items persist through the settings API and
     keep the other settings'; drop `settings`, `settingsClient` and their imports from `setup`
     if nothing else in the file uses them. The other tests pass unchanged.
   - `settings.store.test.ts`: add 'a toggle saves at once and keeps the other settings': with
     `fake()`, `await store.load()`, `await store.setToggle('jump_to_compare', true)`,
     `await store.setToggle('shops_first', true)`; the last `raw.put` body has both `true` and
     `monster_sim_rounds` 500, and `store.current.shops_first` is `true`.
   - New `web/src/lib/shell.test.ts` (a source lint; Vitest runs in Node with no DOM). Sources:
     `import.meta.glob<string>('/src/**/*.{svelte,ts}', { query: '?raw', import: 'default', eager: true })`
     with `*.test.ts` and `/src/lib/controls-legacy.ts` dropped (that file lists files by name
     and keeps the names of deleted ones on purpose; U-010b deletes one of them). Export nothing;
     keep the filtered list in one `const sources` that later cards' cases reuse. One case, 'the
     Options and Tools menus are gone': no source
     contains `OptionsMenu`, `options-menu`, `tools-menu`, `tools-spell-book`,
     `toggleShopsFirst` or `toggleJumpToCompare`, and none matches `/data-testid="opt-/`.
     U-010b adds cases to this file.
9. **Script.** `web/scripts/spell-tools-shots.cjs`: the two clicks on `tools-menu` and
   `tools-spell-book` become one click on `spell-book-open`.
10. **Docs.** `docs/differences.md`, "## Options menu and shell (P4-31)": add a first bullet
    saying the menu itself was removed in U-010a and where each action is now (Monsters
    "Calculate" menu; Sandbox buttons; "Clear all filters" on the filter bar; the two ticks in
    Settings; the Spell Book button on the Spells list). In the two bullets elsewhere in the
    file that say "the Options menu's" or "the header's Options menu item" for the monster
    damage and reachability calculations, say "the Monsters list's Calculate menu".

Test ids. Removed: `options-menu`, every `opt-*`, `tools-menu`, `tools-spell-book`. New:
`monster-calc-menu`, `monster-calc-reach`, `monster-calc-char`, `monster-calc-party`,
`monster-calc-clear`, `char-clear-spells`, `char-reset`, `clear-all-filters`,
`settings-shops-first`, `settings-jump-compare`, `spell-book-open`. Kept: `calc-menu`,
`calc-link-*`, `settings-button`, `nav-back`, `nav-forward`, `profile-badge`, `info-button`,
`refresh-button`, `monster-status`, `damage-*`, `reach-state`, `gf-*`, `char-paste`, every
`settings-*` id of the dialog. Of `web/scripts/*.cjs` only `spell-tools-shots.cjs` used a
removed id.

Decisions
- The four monster calculations are one "Calculate" dropdown beside the status they produce, not
  four toolbar buttons. U-021 removes the damage question and keeps this menu for recalculating
  by hand, for the party and for clearing.
- The settings are loaded by the layout, not by each page that happens to need them: that is what
  the menu's `onMount` did. Later cards leave that line alone.
- The two ticks join the Settings dialog's draft and Save instead of saving on click: the draft
  already carries both, and U-043 turns them into switches on the Settings page.
- "Clear all filters" lives on the global filter bar because that bar is on every list today;
  U-013 and U-020 move it into the new filter bar.
- The lint pins only what is gone for good. The new ids are checked once, below, because later
  cards (U-020, U-021, U-040, U-043) rebuild the places they sit in.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/shell.test.ts src/lib/options.store.test.ts src/lib/settings.store.test.ts src/lib/controls.test.ts)` passes.
- `tools/guard.sh` passes; `git diff --stat "$BASE" -- bin crates fixtures` is empty.
- `test ! -e web/src/lib/components/OptionsMenu.svelte` succeeds.
- `grep -rnE "OptionsMenu|options-menu|tools-menu|tools-spell-book|data-testid=\"opt-" web/src web/scripts --exclude=shell.test.ts` prints nothing
  (the lint itself names them).
- `grep -c "getSettingsStore().load()" web/src/routes/+layout.svelte` prints `1`.
- `for id in monster-calc-menu monster-calc-reach monster-calc-char monster-calc-party monster-calc-clear; do grep -q "\"$id\"" web/src/lib/components/MonsterStatus.svelte || echo "missing $id"; done` prints nothing.
- This prints nothing (each new id is in the file it belongs to):
  ```
  c=web/src/lib/components
  for pair in char-clear-spells:$c/character/SandboxView.svelte char-reset:$c/character/SandboxView.svelte \
      clear-all-filters:$c/GlobalFilterBar.svelte settings-shops-first:$c/settings/SettingsDialog.svelte \
      settings-jump-compare:$c/settings/SettingsDialog.svelte spell-book-open:$c/ExplorerView.svelte; do
    grep -q "data-testid=\"${pair%%:*}\"" "${pair#*:}" || echo "missing $pair"
  done
  grep -q "getByTestId('spell-book-open')" web/scripts/spell-tools-shots.cjs || echo "script not updated"
  ```
- `node --check web/scripts/spell-tools-shots.cjs` succeeds.
- `grep -n "calc-menu" web/src/routes/+layout.svelte` still prints one line (the Calculators dropdown is U-010b's).

---
id: U-043
title: Settings page
model: sonnet
phase: 7
depends: [U-010b, U-012, U-021, U-022]
touches:
  - web/src/routes/settings/
  - web/src/lib/components/settings/SettingsPage.svelte
  - web/src/lib/components/settings/AdvancedSettings.svelte
  - web/src/lib/components/settings/SettingsDialog.svelte   # deleted
  - web/src/lib/settings.ts
  - web/src/lib/settings.svelte.ts
  - web/src/lib/settings.test.ts
  - web/src/lib/settings.store.test.ts
  - web/src/lib/theme.svelte.ts
  - web/src/lib/theme.test.ts
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
  - web/src/routes/+layout.svelte                      # the dialog mount, the theme and view stores
  - web/src/lib/components/shell/Rail.svelte           # settings-button becomes a link
  - web/src/lib/components/shell/BottomBar.svelte      # bar-settings becomes a link
  - web/scripts/settings-shots.cjs
  - docs/design.md
---

## Goal
Settings is a page at `/settings` instead of MME's modal window. What a person changes often is on
top and takes effect at once: theme, list density, record numbers, shops first, open the last
character. The exp/hr models and knobs and the simulation rounds are kept, under a closed
"Advanced" section with its own Save. Every control is a shared one. Closes the Settings parts of
F10 (MME's Options menu and window) and F11 (native checkboxes, hand-written input classes), and
gives the density of F6 its switch.

## Read
- `docs/ui-overhaul.md`: "Direction" (**Density**, **Controls**), "Cut list" (the rows "Exp/hr
  models A to D and the knobs" and "Tools menu, Options menu").
- `web/src/lib/components/settings/SettingsDialog.svelte` whole (the behaviour to keep: `fill`,
  the `dirty` guard, `byCharacterChanged`, `save`, `reset`, the Quicksilver note) and `help.ts`.
- `web/src/lib/settings.ts` whole (`Settings`, `Draft`, `toDraft`, `draftBlock`, `draftSettings`,
  `resetExpFields`, the `predict*` helpers) and `web/src/lib/settings.svelte.ts` whole (`load`,
  `reload`, `setToggle`, `setMapPresets`, `save`).
- `web/src/lib/theme.svelte.ts`, `web/src/lib/view.ts`, `web/src/lib/view.svelte.ts`.
- `bin/touchstone/src/settings.rs`: `Settings` and `normalized`, to know what the server stores and
  clamps (it is not changed here).
- The shared controls: `tasks/U-001b-theme-tokens.md` "Do" items 1, 3 and 4 (`Input` with
  `numeric`, `Checkbox`, `Switch`; all forward `data-testid`), and
  `web/src/lib/components/ui/{button,input,checkbox,switch}/`. The lint `web/src/lib/controls.test.ts`
  checks the new files of this card: no raw `<input>`, `<select>`, `<textarea>` or `<button>`, no
  `border-input`.
- What the earlier cards left. U-010a: the dialog's "Lists and details" block has two more ticks,
  `settings-shops-first` and `settings-jump-compare`, bound to `draft.shopsFirst` and
  `draft.jumpToCompare`; `options.svelte.ts` has no shops-first or jump members any more but
  still has `settingsOpen` and `openSettings`. U-010b: `web/src/lib/components/shell/Rail.svelte`
  (footer: `settings-button` calling `getOptionsStore().openSettings()`, and `theme-toggle`) and
  `BottomBar.svelte` (`bar-settings` calling `openSettings()`, `bar-theme`), both taking a
  `theme: ThemeStore` prop; `+layout.svelte` creates the theme and view stores and mounts
  `<SettingsDialog bind:open={options.settingsOpen} {theme} {view} />`. U-012: `view.ts` has
  `Density` and `ViewOptions.density` (default `'compact'`), and `view.svelte.ts` has
  `getViewStore()` with its test 'getViewStore is one shared store'. Confirm with
  `grep -rnE "SettingsDialog|settingsOpen|openSettings|settings-button|bar-settings|createThemeStore|createViewStore|getThemeStore|getViewStore|density|jump_to_compare" web/src --include=*.svelte --include=*.ts`
  and read each file it names outside `settings*`.

## Do
Constraints: web only; `GET/PUT /api/settings` and `settings.json` do not change. Svelte 5 runes,
TypeScript strict, shared controls only, colours from theme tokens. The save rules stay MME's and
stay on the server; the page only predicts them (`predictKnob`, `predictSimRounds`).

1. **Shared stores.** The page and the shell must read the same theme and view stores.
   - `theme.svelte.ts`: add `getThemeStore()`, a module-level shared `createThemeStore` made with
     `localStorage` when it is defined and an `apply` that toggles the `dark` class on
     `document.documentElement` when `document` is defined.
   - `view.svelte.ts`: `getViewStore()` is U-012's; do not add a second one.
   - `+layout.svelte` stops calling `createThemeStore(...)` and `createViewStore(...)`:
     `const theme = getThemeStore(); const view = getViewStore();`. It still passes `theme` to
     `<Rail>` and `<BottomBar>` (their props do not change) and still builds the title from `view`.
2. **Density.** U-012 keeps the list density in the view options: `density: 'compact' |
   'comfortable'` on `ViewOptions`, written with `getViewStore().set({ density })`, and
   `DataGrid` already follows it. The page only drives that; nothing is added to `view.ts`,
   `view.svelte.ts` or `view.test.ts`.
3. **`settings.ts`: a smaller draft.** The switches now save at once, so the draft holds only the
   Advanced section.
   - `Draft` is `{ block: ExpHrBlock; knobs: Record<KnobKey, string>; byCharacter: boolean; simRounds: string }`;
     `toDraft` fills just these.
   - `draftSettings(d: Draft, globalBlock: ExpHrBlock, base: Settings): Settings` returns
     `{ ...base, exp_per_hour: { global: globalBlock, by_character: d.byCharacter }, monster_sim_rounds: clampSimRounds(vbVal(d.simRounds)) }`.
   - Add `export type ToggleKey = 'auto_load_last_char' | 'hide_record_numbers' | 'shops_first' | 'jump_to_compare';`
     (U-034a depends on this card and removes the last member with the setting.)
   - Add `export function draftDirty(d: Draft, saved: Draft): boolean` (true when
     `JSON.stringify` of the two differ).
4. **`settings.svelte.ts`.** `setToggle(key: ToggleKey, value: boolean)` (same body, wider key).
   `save` builds its body with `draftSettings(draft, perCharacter ? global : draftBlock(draft), this.current)`,
   so a switch flipped after the draft was made is not overwritten.
5. **`web/src/routes/settings/+page.svelte`** renders `<SettingsPage />` and nothing else.
6. **`SettingsPage.svelte`** (`data-testid="settings-page"`, a single column, `max-w-3xl`, an
   `<h1>` "Settings"). Write every test id below as a literal string (the "Done when" loop greps
   for each). Panels, in this order:
   - **Appearance** (`data-testid="settings-appearance"`, sub-line "Saved in this browser."):
     - Theme: a `role="group" aria-label="Theme"` of two `Button size="sm"`s, "Dark"
       (`settings-theme-dark`) and "Light" (`settings-theme-light`); the chosen one has the default
       variant and `aria-pressed="true"`, the other `variant="outline"` and `aria-pressed="false"`;
       a click calls `getThemeStore().set(...)`.
     - List density: the same pattern, "Compact" (`settings-density-compact`) and "Comfortable"
       (`settings-density-comfortable`), with the note "28 px rows" and "36 px rows".
     - `Switch` "Show the character's name in the page title" (`settings-name-in-title`), writing
       `name_in_title` on the view store.
   - **Lists and details** (`data-testid="settings-lists"`, sub-line "Saved on the server, for
     every browser."): `Switch` "Hide record numbers" (`settings-hide-numbers`), `Switch` "Show
     shops first in an item's sources" (`settings-shops-first`) and `Switch` "Open Compare
     after adding a record to it" (`settings-jump-compare`, the tick U-010a put in the dialog;
     U-034a, which runs after this card, removes it with the setting). Each is
     `bind:checked={() => settings.current[key], (v) => void settings.setToggle(key, v)}` (so a
     failed save shows the stored value again) with `disabled={settings.saving}`; a failure shows
     `settings.error` in `settings-problem`.
   - **Characters** (`data-testid="settings-general"`): `Switch` "Open the last character at
     start" (`settings-auto-load`), saved the same way.
   - **Advanced** (`data-testid="settings-advanced"`): a `<details>` with the summary "Advanced:
     exp/hr models, knobs and simulation rounds", written `<details bind:open={advancedOpen}>` with
     `let advancedOpen = $state(page.url.hash === '#advanced')` (`page` from `$app/state`) and an
     `$effect` that sets it to true whenever the draft is dirty, holding `<AdvancedSettings bind:draft {quicksilver} {characterName} onbycharacter={byCharacterChanged} onreset={reset} />`
     and, under it, the save row (`data-testid="settings-savebar"`): `Button` "Save"
     (`settings-save`, disabled unless dirty and not saving), `Button variant="outline"` "Discard"
     (`settings-cancel`, disabled unless dirty), and the text "Saved" (`settings-saved`) after a
     successful save until the next edit.
   - `settings-problem` (`role="alert"`, `text-destructive`): the save error, or "Could not read
     the saved settings: ..." as the dialog words it.
   The script part keeps the dialog's logic: on mount `settings.reload()` then `fill()` unless the
   person has typed; `quicksilver` from `api.info()`; `characterName = getCharacterStore().storedName`;
   `byCharacterChanged(on)` reloads the block from the character (when `on` and a saved character
   is open) or the global values, keeps `simRounds` and sets `byCharacter` to `on`; `save` calls `settings.save(draft, !!characterName)`, writes
   `r.characterBlock` into the character with `character.edit`, then refills; Discard refills.
   Dirty is `draftDirty(draft, toDraft(settings.current, ownBlock))` with `ownBlock` as `fill` picks it.
7. **`AdvancedSettings.svelte`** takes the three blocks of the dialog as they are, with shared
   controls: "Exp/hr models" (`settings-models`: a `Checkbox` per model `settings-model_a` ..
   `settings-model_d`, shown through `shownModels` and disabled under Quicksilver as today, the
   "?" help buttons as `Button variant="outline" size="icon-sm"` keeping their `aria-label`
   ("About {title}", "About the {label} knob") and `aria-expanded`, "No
   recovery" `settings-recovery-only`, "Show in detail" `settings-show-all`, the notes
   `settings-quicksilver-models` and `settings-none-ticked`, the `MODEL_NOTES` list), "Knobs (0.01
   to 10, 1 is neutral)" (`settings-knobs`: an `Input` per knob `settings-knob_xp` ..
   `settings-knob_move` with its `-note`, the `Checkbox` `settings-by-character` and its note, the
   "Reset models and knobs to defaults" `Button variant="link"` `settings-reset`), and "Simulation"
   (`settings-sim`: the `Input` `settings-sim-rounds` and its `-note`). Number inputs are
   `Input numeric` with `inputmode` as today and keep `filterNumberText` on input. Props:
   `{ draft: Draft (bindable); quicksilver: boolean; characterName: string | undefined; onbycharacter: (on: boolean) => void; onreset: () => void }`.
   The by-character tick does not bind: it is `checked={draft.byCharacter}` with
   `onCheckedChange={(v) => onbycharacter(v === true)}`, and the page's `byCharacterChanged(on)`
   rebuilds the draft with `byCharacter: on` (so nothing depends on whether the binding or the
   callback runs first). `help.ts` is read, not edited.
8. **Delete `SettingsDialog.svelte`** and its mount and import in `+layout.svelte`.
   - `Rail.svelte`: the footer's `settings-button` keeps its id, icon, `aria-label="Settings"`,
     `variant="ghost" size="icon-sm"` and becomes `Button href="/settings"` (no `onclick`), with
     `aria-current="page"` and `bg-muted text-foreground` while `page.url.pathname` is `/settings`.
   - `BottomBar.svelte`: `bar-settings` keeps its id and text and becomes `Button href="/settings"`
     whose `onclick` only clears `open` (the sheet closes, the link navigates).
   - `options.svelte.ts`: remove `settingsOpen` (the state, getter and setter) and `openSettings`;
     in `options.store.test.ts` delete 'Settings opens the settings dialog'. Nothing else in the
     store changes.
   The stored `jump_to_compare` value and `menuactions.svelte.ts`'s use of it are left alone
   (U-034a retires them).
9. **Tests.**
   - `settings.test.ts`: 'round-trips the defaults' uses `draftSettings(d, s.exp_per_hour.global, s)`;
     replace 'carries Hide record numbers (off until ticked)' with 'keeps what the draft does not
     hold' (a base with `hide_record_numbers: true`, `shops_first: true`, `auto_load_last_char: false`
     and one map preset comes back with all four unchanged); 'applies the clamps on the way out'
     passes `defaultSettings()` as the base; add 'knows when the draft differs from what is saved'
     for `draftDirty` (equal drafts, a changed knob text, a changed model tick).
   - `settings.store.test.ts`: add 'a switch saves at once and keeps the rest'
     (`setToggle('hide_record_numbers', true)` PUTs a body with it true and `monster_sim_rounds`
     500) and 'saving the advanced draft keeps a switch flipped since the draft was made' (load,
     `toDraft`, `setToggle('shops_first', true)`, `save(d, false)`: the last PUT body has
     `shops_first` true). The four existing save tests must pass unchanged.
   - `theme.test.ts`: 'hands out one shared theme store' (`getThemeStore() === getThemeStore()`,
     and it does not throw without `document`). `view.test.ts` already has U-012's
     'getViewStore is one shared store' and is not edited.
   - `settings.test.ts` 'keeps what the draft does not hold' also sets `jump_to_compare: true`
     on the base and expects it back (U-034a drops that line with the setting).
10. **Script.** `web/scripts/settings-shots.cjs`: open `${base}/settings#advanced` and wait for
    `settings-page` instead of clicking `settings-button` and waiting for `settings-dialog`; after
    `settings-save` wait for `settings-saved`; reload the page instead of reopening the dialog. The
    fills and assertions on `settings-knob_dmg`, `settings-knob_mana`, `settings-sim-rounds`,
    `settings-model_d`, `settings-show-all` and their notes stay.
11. **Docs.** `docs/design.md`, the `GET/PUT /api/settings` bullet: view options are "theme, list
    density, name in the page title" (change those words only; the bullet's other lines and
    the bullets around it stay). In "Web UI" replace the one-line `**Settings.**` paragraph
    U-010b left ("Not written yet (U-043).") and touch no other paragraph of the section: it
    says that settings are the page `/settings`, the switches save at once and the Advanced
    section has its own Save.

Test ids. New: `settings-page`, `settings-appearance`, `settings-theme-dark`,
`settings-theme-light`, `settings-density-compact`, `settings-density-comfortable`,
`settings-lists`, `settings-advanced`, `settings-savebar`, `settings-saved`.
Kept: `settings-button` (the rail), `bar-settings` (the bottom bar's You sheet),
`settings-shops-first`, `settings-jump-compare` (while the setting exists), `settings-models`,
`settings-model_a` to `settings-model_d`,
`settings-recovery-only`, `settings-show-all`, `settings-quicksilver-models`,
`settings-none-ticked`, `settings-knobs`, `settings-knob_*` and their `-note`,
`settings-by-character`, `settings-by-character-note`, `settings-reset`, `settings-sim`,
`settings-sim-rounds`, `settings-sim-rounds-note`, `settings-general`, `settings-auto-load`,
`settings-hide-numbers`, `settings-name-in-title`, `settings-problem`, `settings-cancel`,
`settings-save`. Removed: `settings-dialog`, `settings-dark`.

Decisions
- A page, not a dialog: it gets an address (F7) and room for the Advanced section.
- Switches save at once; only Advanced keeps a draft and a Save, because its numbers are clamped
  and the page shows what will be stored before it is.
- "Show shops first" lives here: the Options menu that held it is gone. The jump-to-Compare tick
  U-010a parked in the dialog comes along as a switch for as long as the setting exists, so no
  stored setting loses its control between this card and U-034a, which runs after it.
- The rail's theme toggle stays beside the page's Dark and Light buttons: both write the one
  shared theme store.
- Dark and Light only; no "follow the system" choice (the brief makes dark the default).
- No guard against leaving with an unsaved Advanced draft: the section says "Saved" or shows an
  enabled Save, and nothing else on the page can be lost.
- This card waits for U-021 and U-022 although they share no logic: U-011b, U-020b and U-022
  edit `+layout.svelte` (the history effect, the global filter bar, the search palette) and
  U-020b and U-021 edit `options.svelte.ts` and its test (`removeAllFilters`), the files this
  card takes the settings dialog and `settingsOpen` out of. When this card starts they are
  as those cards left them. U-042 and U-034a wait for this card.

## Done when
`BASE` is the commit this card started from (`git rev-parse HEAD` before the first edit). The U-
cards are built one after another on one branch, so `main` itself would also show the cards
before this one.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/settings.test.ts src/lib/settings.store.test.ts src/lib/theme.test.ts src/lib/view.test.ts)` passes.
  `tools/guard.sh` passes.
- `grep -rnE "SettingsDialog|settingsOpen|openSettings|settings-dialog|settings-dark" web/src web/scripts --exclude=controls-legacy.ts` prints nothing
  (that list keeps the names of deleted files on purpose and is not edited).
- `grep -rnE "border-input|accent-primary|inputCls|<(input|select|textarea|button)([ >/]|$)" web/src/lib/components/settings web/src/routes/settings` prints nothing;
  `(cd web && npx vitest run src/lib/controls.test.ts)` passes.
- `grep -rnE "createThemeStore\(|createViewStore\(" web/src --include=*.svelte` prints nothing (only the two getters and the tests create stores).
- `for id in settings-page settings-appearance settings-theme-dark settings-theme-light settings-density-compact settings-density-comfortable settings-name-in-title settings-lists settings-hide-numbers settings-shops-first settings-general settings-auto-load settings-advanced settings-models settings-knobs settings-sim settings-sim-rounds settings-by-character settings-reset settings-savebar settings-save settings-cancel settings-saved settings-problem; do grep -rq "\"$id\"" web/src/lib/components/settings || echo "missing $id"; done` prints nothing.
- `grep -c 'href="/settings"' web/src/lib/components/shell/Rail.svelte web/src/lib/components/shell/BottomBar.svelte` prints `1` for each file, and `grep -rn "settings-button" web/src --include=*.svelte` prints exactly one line.
- `grep -c "getThemeStore\|getViewStore" web/src/routes/+layout.svelte` prints at least `2`.
- `grep -q "jump_to_compare" web/src/lib/settings.ts && ! grep -q '"settings-jump-compare"' web/src/lib/components/settings/SettingsPage.svelte && echo "jump switch missing"` prints nothing.
- `test -f web/src/routes/settings/+page.svelte` succeeds; `git diff --stat "$BASE" -- bin crates` is empty.
- `grep -c "Not written yet (U-043)" docs/design.md` prints `0` and `grep -c "list density" docs/design.md` prints at least `1`.

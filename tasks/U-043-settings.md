---
id: U-043
title: Settings page
model: sonnet
phase: 7
depends: [U-010, U-012]
touches:
  - web/src/routes/settings/
  - web/src/lib/components/settings/SettingsPage.svelte
  - web/src/lib/components/settings/AdvancedSettings.svelte
  - web/src/lib/components/settings/SettingsDialog.svelte
  - web/src/lib/components/settings/help.ts
  - web/src/lib/settings.ts
  - web/src/lib/settings.svelte.ts
  - web/src/lib/settings.test.ts
  - web/src/lib/settings.store.test.ts
  - web/src/lib/theme.svelte.ts
  - web/src/lib/theme.test.ts
  - web/src/lib/view.ts
  - web/src/lib/view.svelte.ts
  - web/src/lib/view.test.ts
  - web/src/lib/options.svelte.ts
  - web/src/lib/options.store.test.ts
  - web/src/routes/+layout.svelte      # the settings entry, the dialog mount, the theme and view stores
  - web/src/lib/components/            # only U-010's shell files that open the settings or hold a shops-first toggle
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
- What U-010 and U-012 left: run
  `grep -rnE "SettingsDialog|settingsOpen|openSettings|settings-button|createThemeStore|createViewStore|getThemeStore|getViewStore|density|shops_first|toggleShopsFirst" web/src --include=*.svelte --include=*.ts`
  and read each file it names outside `settings*`.

## Do
Constraints: web only; `GET/PUT /api/settings` and `settings.json` do not change. Svelte 5 runes,
TypeScript strict, shared controls only, colours from theme tokens. The save rules stay MME's and
stay on the server; the page only predicts them (`predictKnob`, `predictSimRounds`).

1. **Shared stores.** The page and the shell must read the same theme and view stores.
   - `theme.svelte.ts`: add `getThemeStore()`, a module-level shared `createThemeStore` made with
     `localStorage` when it is defined and an `apply` that toggles the `dark` class on
     `document.documentElement` when `document` is defined. If the grep shows U-010 already added
     it, keep U-010's.
   - `view.svelte.ts`: add `getViewStore()` the same way, unless it exists.
   - The shell stops calling `createThemeStore(...)` and `createViewStore(...)` itself and uses the
     two getters.
2. **Density.** U-012 stores the list density per browser. Expected shape: `density: 'compact' |
   'comfortable'` (default `'compact'`) on `ViewOptions` in `view.ts`, written with
   `getViewStore().set({ density })`. The page drives that. If the grep shows U-012 kept density
   somewhere else, call U-012's own setter and getter from the page and add nothing to `view.ts`;
   do not create a second place that stores it.
3. **`settings.ts`: a smaller draft.** The switches now save at once, so the draft holds only the
   Advanced section.
   - `Draft` is `{ block: ExpHrBlock; knobs: Record<KnobKey, string>; byCharacter: boolean; simRounds: string }`;
     `toDraft` fills just these.
   - `draftSettings(d: Draft, globalBlock: ExpHrBlock, base: Settings): Settings` returns
     `{ ...base, exp_per_hour: { global: globalBlock, by_character: d.byCharacter }, monster_sim_rounds: clampSimRounds(vbVal(d.simRounds)) }`.
   - Add `export type ToggleKey = 'auto_load_last_char' | 'hide_record_numbers' | 'shops_first' | 'jump_to_compare';`
   - Add `export function draftDirty(d: Draft, saved: Draft): boolean` (true when
     `JSON.stringify` of the two differ).
4. **`settings.svelte.ts`.** `setToggle(key: ToggleKey, value: boolean)` (same body, wider key).
   `save` builds its body with `draftSettings(draft, perCharacter ? global : draftBlock(draft), this.current)`,
   so a switch flipped after the draft was made is not overwritten.
5. **`web/src/routes/settings/+page.svelte`** renders `<SettingsPage />` and nothing else.
6. **`SettingsPage.svelte`** (`data-testid="settings-page"`, a single column, `max-w-3xl`, an
   `<h1>` "Settings"). Panels, in this order:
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
     every browser."): `Switch` "Hide record numbers" (`settings-hide-numbers`) and `Switch` "Show
     shops first in an item's sources" (`settings-shops-first`). Each calls
     `settings.setToggle(key, value)`; a failure shows `settings.error` in `settings-problem`.
   - **Characters** (`data-testid="settings-general"`): `Switch` "Open the last character at
     start" (`settings-auto-load`), saved the same way.
   - **Advanced** (`data-testid="settings-advanced"`): a `<details>` with the summary "Advanced:
     exp/hr models, knobs and simulation rounds", open when `page.url.hash === '#advanced'` or the
     draft is dirty, holding `<AdvancedSettings bind:draft {quicksilver} {characterName} onbycharacter={byCharacterChanged} onreset={reset} />`
     and, under it, the save row (`data-testid="settings-savebar"`): `Button` "Save"
     (`settings-save`, disabled unless dirty and not saving), `Button variant="outline"` "Discard"
     (`settings-cancel`, disabled unless dirty), and the text "Saved" (`settings-saved`) after a
     successful save until the next edit.
   - `settings-problem` (`role="alert"`, `text-destructive`): the save error, or "Could not read
     the saved settings: ..." as the dialog words it.
   The script part keeps the dialog's logic: on mount `settings.reload()` then `fill()` unless the
   person has typed; `quicksilver` from `api.info()`; `characterName = getCharacterStore().storedName`;
   `byCharacterChanged` reloads the block from the character or the global values and keeps
   `simRounds` and `byCharacter`; `save` calls `settings.save(draft, !!characterName)`, writes
   `r.characterBlock` into the character with `character.edit`, then refills; Discard refills.
   Dirty is `draftDirty(draft, toDraft(settings.current, ownBlock))` with `ownBlock` as `fill` picks it.
7. **`AdvancedSettings.svelte`** takes the three blocks of the dialog as they are, with shared
   controls: "Exp/hr models" (`settings-models`: a `Checkbox` per model `settings-model_a` ..
   `settings-model_d`, the "?" help buttons as `Button variant="outline" size="icon-sm"`, "No
   recovery" `settings-recovery-only`, "Show in detail" `settings-show-all`, the notes
   `settings-quicksilver-models` and `settings-none-ticked`, the `MODEL_NOTES` list), "Knobs (0.01
   to 10, 1 is neutral)" (`settings-knobs`: an `Input` per knob `settings-knob_xp` ..
   `settings-knob_move` with its `-note`, the `Checkbox` `settings-by-character` and its note, the
   "Reset models and knobs to defaults" `Button variant="link"` `settings-reset`), and "Simulation"
   (`settings-sim`: the `Input` `settings-sim-rounds` and its `-note`). Number inputs are
   `Input numeric` with `inputmode` as today and keep `filterNumberText` on input. Props:
   `{ draft: Draft (bindable); quicksilver: boolean; characterName: string | undefined; onbycharacter: () => void; onreset: () => void }`.
   `help.ts` keeps its texts.
8. **Delete `SettingsDialog.svelte`** and every mount of it. The shell's settings control keeps
   `data-testid="settings-button"` and becomes a link to `/settings` (`Button href="/settings"`),
   marked active on that path. Remove `settingsOpen`, `openSettings`, `shopsFirst` and
   `toggleShopsFirst` from `options.svelte.ts` if they are still there, their tests in
   `options.store.test.ts` ('Settings opens the settings dialog'; the shops-first half of 'the two
   checked items persist ...'), and any other shops-first toggle the grep found in the shell.
   `jump_to_compare` is left alone everywhere (U-034 retires it).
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
     and it does not throw without `document`). `view.test.ts`: 'hands out one shared view store'.
10. **Script.** `web/scripts/settings-shots.cjs`: open `${base}/settings#advanced` and wait for
    `settings-page` instead of clicking `settings-button` and waiting for `settings-dialog`; after
    `settings-save` wait for `settings-saved`; reload the page instead of reopening the dialog. The
    fills and assertions on `settings-knob_dmg`, `settings-knob_mana`, `settings-sim-rounds`,
    `settings-model_d`, `settings-show-all` and their notes stay.
11. **Docs.** `docs/design.md`, the `GET/PUT /api/settings` bullet: view options are "theme, list
    density, name in the page title"; add to "Web UI" that settings are the page `/settings`, the
    switches save at once and the Advanced section has its own Save.

Test ids. New: `settings-page`, `settings-appearance`, `settings-theme-dark`,
`settings-theme-light`, `settings-density-compact`, `settings-density-comfortable`,
`settings-lists`, `settings-shops-first`, `settings-advanced`, `settings-savebar`, `settings-saved`.
Kept: `settings-button`, `settings-models`, `settings-model_a` to `settings-model_d`,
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
- "Show shops first" lives here: the Options menu that held it is gone.
- Dark and Light only; no "follow the system" choice (the brief makes dark the default).
- No guard against leaving with an unsaved Advanced draft: the section says "Saved" or shows an
  enabled Save, and nothing else on the page can be lost.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/settings.test.ts src/lib/settings.store.test.ts src/lib/theme.test.ts src/lib/view.test.ts)` passes.
  `tools/guard.sh` passes.
- `grep -rnE "SettingsDialog|settingsOpen|openSettings|settings-dialog|toggleShopsFirst" web/src web/scripts` prints nothing.
- `grep -rnE "border-input|accent-primary|inputCls|<(input|select|textarea|button)([ >/]|$)" web/src/lib/components/settings web/src/routes/settings` prints nothing;
  `(cd web && npx vitest run src/lib/controls.test.ts)` passes.
- `grep -rnE "createThemeStore\(|createViewStore\(" web/src --include=*.svelte` prints nothing (only the two getters and the tests create stores).
- `for id in settings-page settings-appearance settings-theme-dark settings-theme-light settings-density-compact settings-density-comfortable settings-name-in-title settings-lists settings-hide-numbers settings-shops-first settings-general settings-auto-load settings-advanced settings-models settings-knobs settings-sim settings-sim-rounds settings-by-character settings-reset settings-savebar settings-save settings-cancel settings-saved settings-problem; do grep -rq "\"$id\"" web/src/lib/components/settings || echo "missing $id"; done` prints nothing.
- `grep -rn 'href="/settings"' web/src --include=*.svelte` prints at least one line, and `grep -rn "settings-button" web/src --include=*.svelte` prints exactly one.
- `test -f web/src/routes/settings/+page.svelte` succeeds; `git diff --stat main -- bin crates` is empty.

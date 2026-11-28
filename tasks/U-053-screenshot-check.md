---
id: U-053
title: Screenshot check
model: sonnet
phase: 7
depends: [U-051]
touches:
  - web/scripts/                       # the twelve old helpers are deleted, three files are added
  - web/src/lib/uicheck.test.ts
  - tools/ui-check.sh
  - .github/workflows/tools.yml
  - docs/testing.md
  - docs/design.md
---

## Goal
One browser check replaces the twelve one-off Playwright helpers in `web/scripts/`: it opens
every page of the app in dark and light, at desktop width and at 390 px, walks a few fixed
flows, fails on errors, sideways scroll, a missing landmark, stray "undefined" text or a serious
accessibility violation, and saves a screenshot of each. It runs from one shell script and from
a manual job of the tools workflow, never in PR CI; a Vitest test keeps its page list in step
with the rail and the tools. It gives the F1 to F12 fixes a check that needs no person to look.

## Read
- `docs/ui-overhaul.md`: "What does not change" (CI, no manual testing), "What was reviewed"
  (the four views), "Navigation" (the routes).
- `docs/testing.md` (where the manual oracle check is described) and CLAUDE.md hard rules 1, 5
  and 7.
- `.github/workflows/tools.yml`, `ci.yml` (the `rust` job's "Stock database cache" and
  "Convert the stock database" steps, to copy) and `oracle-check.yml` (a manual-only workflow).
- `web/scripts/*.cjs` as they are when this card starts: what each asserted (`smoke.cjs`: a
  list fills, a row opens the detail, the arrow key moves the selection; `layout-shots.cjs` and
  `header-shots.cjs`: no sideways page scroll; `grid-check.cjs`: no truncated headers). They
  are replaced, not ported line by line.
- `web/src/lib/nav.ts` (`NAV_GROUPS`, U-010b), `web/src/lib/tools.ts` (`TOOLS`, `toolHref`,
  U-041a), `web/src/lib/theme.svelte.ts` (`THEME_KEY`), `web/src/lib/controls.test.ts` (the
  pattern for reading sources with `import.meta.glob(..., { query: '?raw', import: 'default',
  eager: true })`).
- `bin/touchstone/src/main.rs` (`serve --config --bind`), `bin/touchstone/src/config.rs`
  (`Config`, `SourceConfig`: `kind = "mdb"`), `bin/touchstone/src/web.rs` (without the
  `embed-web` feature the server serves `web/build` from the working directory),
  `tools/mdb-fetch.sh` (prints the path of the converted stock database).
- The root test id of each page as the earlier cards left it. Expected: `filter-bar` on the
  eight explorer lists, `chests-tab`, `rooms-tab`, `room-title`, `map-page`, `character-tab`,
  `sandbox-sheet`, `tools-hub`, `calc-weapon-sim`, `calc-gear-plan`, `calc-hit`, `calc-exp`,
  `calc-monster-sim`, `settings-page`, and the Compare page's root (read it from
  `web/src/lib/components/CompareTab.svelte` or what U-034b put in its place). Shell: `rail`,
  `top-bar`, `bottom-bar`, `#main`. Flows: `detail`, `detail-sheet`, `action-open`,
  `facet-slot-head`, `search-palette`, `search-input`, `search-results`, `slot-0`,
  `slot-candidates`, `sheet-planner-toggle`, `gear-slots`, `map-svg`. Where a card renamed
  one, the source is the truth: `grep -rn 'data-testid="<id>' web/src`.

## Do
Constraints that bite here: no browser, no Playwright and no new step in PR CI (`ci.yml` and
`web/package.json` are not edited; CI stays under five minutes). No image is committed: a
screenshot of a list is MME data (hard rule 1); `web/scripts/screenshots/` is git-ignored and
the workflow's output is a run artifact. Nothing asks a person to look: pass or fail is the
script's exit code. The app's source is not changed by this card; what the check finds wrong in
the app goes in the PR body under `## Follow-ups`. Scripts under `web/scripts/` are CommonJS
(`.cjs`) and use Node's standard library plus Playwright.

1. **Delete the old helpers**: `calc-shots.cjs`, `computed-shots.cjs`, `detail-shots.cjs`,
   `explorer-shots.cjs`, `grid-check.cjs`, `header-shots.cjs`, `layout-shots.cjs`,
   `profile-shots.cjs`, `screenshots.cjs`, `settings-shots.cjs`, `smoke.cjs`,
   `spell-tools-shots.cjs`.
2. **`web/scripts/ui-pages.json`** (data only):
   ```json
   {
     "views": [
       { "name": "desktop-dark", "width": 1440, "height": 900, "theme": "dark" },
       { "name": "desktop-light", "width": 1440, "height": 900, "theme": "light" },
       { "name": "phone-dark", "width": 390, "height": 844, "theme": "dark" },
       { "name": "phone-light", "width": 390, "height": 844, "theme": "light" }
     ],
     "pages": [ { "name": "weapons", "path": "/weapons", "wait": "filter-bar" } ],
     "uses": [ "rail", "top-bar", "bottom-bar" ]
   }
   ```
   `pages`, each with a unique `name`, a `path` and the test id to `wait` for: the twelve
   section pages of the rail (`/weapons`, `/armour`, `/items`, `/chests`, `/monsters`,
   `/shops`, `/rooms`, `/spells`, `/classes`, `/races`, `/character`, `/compare`), `/tools`
   and the five `/tools/<slug>` pages, `/settings`, a room (`/rooms/1/224`, the town square
   the map fixtures use), the large map (`/map?map=1&room=224`) and the Sandbox sheet
   (`/character/sandbox`). `uses`: every other test id the script's checks and flows touch;
   an id with a variable part is listed as its fixed prefix ending in `-` (`slot-`).
3. **`web/scripts/ui-check-known.json`**: `{ "known": [] }`. An entry is `{ "view": "...",
   "page": "...", "check": "...", "reason": "..." }` (`view` or `page` may be `"*"`).
4. **`web/scripts/ui-check.cjs`.** `node web/scripts/ui-check.cjs [--base URL] [--out DIR]
   [--only name,name] [--no-axe]`; defaults `http://127.0.0.1:8371` and
   `web/scripts/screenshots/ui-check`. Test ids are reached only through one helper, `tid(id)`
   (it returns `[data-testid="id"]`, or `[data-testid^="id"]` for a prefix, and throws for an
   id that is neither a page's `wait` nor in `uses`).
   - **Seed.** Before the browser starts: read `/api/classes` and `/api/races`, take the first
     row of each with a non-empty `name`, and `PUT /api/characters/UiCheck` with `{ "name":
     "UiCheck", "class": <number>, "race": <number>, "level": 20, "stats": [50, 50, 50, 50,
     50, 50] }` (the server fills the rest with defaults). A failure here ends the run with
     exit code 2 and the server's answer.
   - **Per view**: one browser context with that viewport, `deviceScaleFactor: 1`, and an
     init script that sets `localStorage['touchstone.theme']` to the view's theme. Collect
     `pageerror`, console messages of type `error`, failed requests and `/api/` responses with
     a status of 500 or more, per page.
   - **Per page**: `goto`, wait for `tid(wait)` (20 s), then for the network to go quiet (at
     most 5 s, not an error if it does not), then the checks, then a screenshot to
     `<out>/<view>/<page>.png`:
     - `errors`: nothing was collected;
     - `no-sideways-scroll`: `document.documentElement.scrollWidth <= window.innerWidth`;
     - `shell`: `top-bar` is visible; at 1440 px `rail` is visible and `bottom-bar` is not; at
       390 px the reverse;
     - `no-stray-text`: the text of `#main` does not match
       `/\bundefined\b|\bNaN\b|\[object Object\]/`;
     - `axe` (unless `--no-axe`): `new AxeBuilder({ page }).withTags(['wcag2a',
       'wcag2aa']).exclude('.ag-root').analyze()` from `@axe-core/playwright`; a violation
       whose impact is `serious` or `critical` fails, named `axe:<rule id>`; the others are
       written to the report only.
   - **Flows**, run in `desktop-dark` and `phone-dark` after the pages, each ending with the
     `errors` and `no-sideways-scroll` checks and a screenshot `<out>/<view>/flow-<name>.png`:
     - `list-detail`, for `/weapons`, `/monsters` and `/spells`: wait for `.ag-row`, click the
       second cell of the first row; at 1440 px wait for `detail`, press ArrowDown and check
       the detail's heading text changed; at 390 px wait for `detail-sheet`.
     - `record-page` (desktop): from the weapons detail follow `action-open`, wait for the
       address to match `/weapons/<number>` and for `[data-testid="detail"][data-mode="page"]`.
     - `slot-chip` (desktop): on `/armour` click `facet-slot-head`; the address gains
       `slot=head`.
     - `search` (desktop): press Control+K, wait for `search-palette`, type `sword` into
       `search-input`, wait for an option inside `search-results`, press Escape.
     - `sandbox`: on `/character` click the grid row that contains `UiCheck`, wait for
       `sandbox-sheet`; click `slot-0`, wait for `slot-candidates`, press Escape; click
       `sheet-planner-toggle` and wait for `gear-slots`.
     - `room-map`: on `/rooms/1/224` wait for `room-title` and `map-svg`.
   - **Report.** `<out>/report.json`: `{ base, started, views: [...], results: [{ view, page,
     check, ok, known, detail }] }`, and one line per failure on stderr. A failure that
     matches an entry of `ui-check-known.json` is marked `known` and does not fail the run; a
     known entry that matched nothing that failed is itself a failure (`stale-known`). Exit
     code 0 when nothing failed, 1 otherwise, 2 for a setup error (server unreachable, seed
     refused, Playwright missing: say which).
5. **`tools/ui-check.sh`** (`set -euo pipefail`; usage `tools/ui-check.sh [out-dir]`). It:
   - with `UI_CHECK_INSTALL=1`, runs `(cd web && npm install --no-save
     "playwright@$PLAYWRIGHT_VERSION" "@axe-core/playwright@$AXE_VERSION" && npx playwright
     install --with-deps chromium)`; the two versions are variables at the top of the script,
     set to the exact versions `npm view playwright version` and `npm view @axe-core/playwright
     version` print when this card runs (if the registry cannot be reached from the session,
     `1.49.1` and `4.10.1`);
   - builds the web app unless `UI_CHECK_SKIP_BUILD=1` (`(cd web && npm ci && npm run
     build)`), and the server (`cargo build --locked -p touchstone`);
   - writes, in a `mktemp -d` directory, a `touchstone.toml` with `bind =
     "127.0.0.1:8371"`, `data_dir` inside that directory and `[source]` `kind = "mdb"`, `path`
     the output of `tools/mdb-fetch.sh`;
   - starts `target/debug/touchstone serve --config <that file>` from the repository root in
     the background, with a `trap` that stops it and removes the directory on exit, and waits
     up to 60 s for `GET /api/health`;
   - runs `node web/scripts/ui-check.cjs --base http://127.0.0.1:8371 --out "$OUT"` and exits
     with its code.
6. **`.github/workflows/tools.yml`.** Add `workflow_dispatch:` to `on:` and a second job:
   ```yaml
   ui-check:
     # Manual only: a browser never runs in PR CI (CLAUDE.md rule 7).
     if: github.event_name == 'workflow_dispatch'
     runs-on: ubuntu-24.04
     timeout-minutes: 30
   ```
   with the steps: checkout; `Swatinem/rust-cache@v2`; the "Stock database cache" and "Convert
   the stock database" steps copied from `ci.yml`'s `rust` job (same cache key);
   `actions/setup-node@v7` (Node 22, npm cache on `web/package-lock.json`); `run:
   UI_CHECK_INSTALL=1 tools/ui-check.sh "$RUNNER_TEMP/ui-check"`; and
   `actions/upload-artifact@v7` with `if: always()`, `name: ui-check`, `path: ${{ runner.temp
   }}/ui-check`, `retention-days: 7`. The existing `unittest` job is unchanged.
7. **`web/src/lib/uicheck.test.ts`** (Vitest; imports `../../scripts/ui-pages.json` and
   `../../scripts/ui-check-known.json`, and the sources with `import.meta.glob('/src/**/*.svelte',
   { query: '?raw', import: 'default', eager: true })`):
   - 'every page of the rail is checked': each `href` of every `NAV_GROUPS` item is the `path`
     of a page;
   - 'every tool is checked': `/tools` and `toolHref(slug)` for each of `TOOLS`;
   - 'page names are unique and paths are app paths';
   - 'four views: both themes at desktop and phone width' (1440 and 390, `dark` and `light`
     each once per width);
   - 'every test id the check relies on exists in the app': each page's `wait` and each
     entry of `uses` occurs in some source as `data-testid="<id>"`, or for an entry ending in
     `-` as `data-testid="<id>` followed by more;
   - 'the script reaches test ids only through the list': the text of
     `web/scripts/ui-check.cjs` (imported with `?raw`) contains `data-testid` exactly twice
     (the two selector templates inside `tid`) and never `getByTestId(`;
   - 'known failures give a reason': every entry of `known` has a non-empty `reason`.
8. **Run it once if the session can.** If `UI_CHECK_INSTALL=1 tools/ui-check.sh
   /tmp/U-053/ui-check` can install Chromium and `mdbtools` is present, run it: fix what is
   wrong in the script or the page list; put each failure that is the app's in
   `ui-check-known.json` with a one-line reason and in the PR body under `## Follow-ups`. If
   the browser or the database cannot be had in the session, say so in the PR body; the first
   manual run of the workflow after the merge is then the first run.
9. **Docs.** `docs/testing.md`: a section "Browser check (manual)": what `tools/ui-check.sh`
   does, the four views, the checks, the flows, the known list and its stale rule, where the
   screenshots go, that it is the `ui-check` job of the tools workflow (`gh workflow run
   tools.yml`), and that no image is ever committed. `docs/design.md`, "Web UI": one sentence
   pointing there, replacing any mention of the old helper scripts.

Test ids. None added, removed or renamed. `web/scripts/` no longer has a script per card:
earlier cards' notes that say "fix `web/scripts/<name>.cjs`" are settled by the deletion.

Decisions
- The job is added to `tools.yml` behind `workflow_dispatch`, as the brief puts browser checks
  in "the manual tools workflow"; the `if:` keeps it out of every pull request run.
- Playwright and axe are installed by the script with `--no-save` and are not in
  `web/package.json`: PR CI's `npm ci` and the lockfile stay as they are, and `cargo deny` and
  the five-minute budget are untouched.
- No baseline images and no pixel comparison: a baseline would be MME data in the repository.
  The checks are structural; the screenshots are a seven-day run artifact for whoever wants
  to look, not a gate.
- The check runs against the stock `.mdb` (the source PR CI already converts and caches), so
  the realm list is exercised in its "no realm" state; a live Quicksilver database is not
  available to a workflow. `--base` lets the same script run against any running server.
- A Sandbox character is seeded through the API rather than typed into the form, so the flows
  do not depend on which control a select is built from.
- axe runs with the grid's own markup excluded and fails only on serious and critical
  findings; contrast of the tokens is already pinned in Vitest by U-001a.
- Known failures live in a file with reasons, in the spirit of `fixtures/known_gaps.json`,
  and a fixed one must be removed (the run fails on a stale entry), so the list only shrinks.
- U-052a and U-052b run in the same wave and may edit helper scripts this card deletes; the
  deletion wins.

## Done when
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes;
  `(cd web && npx vitest run src/lib/uicheck.test.ts)` passes with the seven cases.
- `ls web/scripts` prints exactly `ui-check-known.json`, `ui-check.cjs`, `ui-pages.json`
  (and `screenshots` if a local run made it; it is git-ignored).
- `node --check web/scripts/ui-check.cjs` and `bash -n tools/ui-check.sh` succeed;
  `test -x tools/ui-check.sh` succeeds.
- `python3 -I -c "import json; d=json.load(open('web/scripts/ui-pages.json')); assert len(d['views'])==4 and len(d['pages'])>=22"` succeeds.
- `grep -n "playwright" .github/workflows/ci.yml web/package.json web/package-lock.json` prints nothing.
- `grep -c "workflow_dispatch" .github/workflows/tools.yml` prints `2` (the trigger and the
  job's `if:`), and `grep -n "ui-check.sh" .github/workflows/tools.yml` prints one line.
- `python3 -I -m unittest discover -s tools -p 'test_*.py'` and `tools/guard.sh` pass;
  `git diff --stat main -- bin crates fixtures web/src/lib/components web/src/routes` is empty.
- `git status --porcelain | grep -E "\.(png|jpe?g|webp)$"` prints nothing.
- If step 8 ran: `tools/ui-check.sh /tmp/U-053/ui-check` exits 0 and
  `/tmp/U-053/ui-check/report.json` exists.

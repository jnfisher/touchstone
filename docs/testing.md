# Testing

Parity with MME is checked against **golden fixtures**: JSON files of inputs and the outputs
MME's own code produces for them. The Rust tests only read fixtures, so they need no network,
no Windows, no MME and no servers, and the whole suite runs in seconds.

## Layers

1. **Unit and property tests** in each crate (`proptest` for numeric rules).
2. **VB6 semantics table.** `fixtures/vb6-semantics.json` lists VB6 operations and their
   documented results (`CInt(2.5) = 2`, `Int(-2.5) = -3`, `5.5 \ 2 = 3`, Integer overflow at
   32768 raises error 6, ...). Both the oracle and `touchstone-vb6` are tested against it.
3. **Formula fixtures.** `fixtures/rules/<family>.json`: produced by the oracle running MME's
   unmodified modules. `touchstone-rules` must reproduce every case. Integers match exactly;
   a `Double` matches within the tolerance written in the fixture header (default exact).
4. **Data fixtures.** `fixtures/data/*.json`: record counts and sampled records from the stock
   `.mdb`, which the loader must reproduce. The silvermere adapter is tested against a small
   SQLite file built in the test from vendored silvermere migrations.
   `fixtures/data/monster_line_labels.json` lists the labels of the monster pane's calculated
   sections over the stock monsters in five states (no character, three attack choices, a party of
   two), and the monsters that show each first. `bin/touchstone/tests/all/pane_labels.rs` asks for
   those monsters in CI and fails, printing the new file, when the labels change; the web's
   `wording.test.ts` fails for a label in it that has no words. Refresh it with
   `cargo test --release -p touchstone --test all pane_labels::sweep -- --ignored --nocapture` (every
   stock monster, about two minutes in release) and write the printed JSON to the file.
5. **Web.** `svelte-check` and Vitest for logic; no browser end-to-end in CI.

## The oracle

`tools/oracle/` is a Python (stdlib only, run with `python3 -I`) interpreter for the subset of
VB6 that MME's formula modules use. It loads MME's `.bas`/`.cls` files from the pinned commit
unchanged, with shims for DAO recordsets (over the converted stock database), global variables
and the few form controls the formulas read. A scenario file sets the globals (a character), names
the procedure and arguments, and the oracle writes the result into a fixture.

Because the oracle runs MME's code rather than a re-reading of it, fixtures can be regenerated
whenever the MME pin moves, and the fixture diff shows exactly which answers changed.

Generating fixtures is a development step, run in a cloud session and committed. It is never
part of PR CI. A manual workflow (`oracle-check`, `workflow_dispatch`) regenerates everything and
fails if the committed fixtures are stale.

## Quicksilver vectors and the identity harness

The Quicksilver profile has no MME oracle (see `docs/quicksilver-profile.md` part 4). Two things stand
in for it:

- **Engine vectors.** `tools/qs-vectors/run.sh` links Quicksilver's own rule crates (checkout named by
  `QUICKSILVER_DEV`, read-only; build directory `QS_VECTORS_TARGET`, default
  `~/.cache/touchstone/qs-vectors/`) and writes `fixtures/quicksilver/<family>.json`: inputs, the engine's
  answer under the 1.20.0 balance (`v120`) and under stock-equivalent settings (`neutral`). `run.sh --check`
  fails if a committed file is stale. Like the oracle it is a development step, never part of PR CI.
  `tests/all/quicksilver_vectors.rs` screens each `neutral` column against the stock MME function; the
  rule's own card checks the `v120` column.
- **Identity harness.** `tests/all/quicksilver_identity.rs` runs the MME fixtures through
  `Profile::Quicksilver(&Balance::NEUTRAL)` and expects the MME answers. A card that makes a family
  parametric adds that family's fixture test there. The `weave` family (Q-013a) has no MME counterpart: `tests/all/quicksilver_weave.rs` checks its `v120` column through
  `quicksilver::weave` and that Stock and NEUTRAL weave nothing. The `weave_round` family (Q-013b) composes the engine's blow
  resolution (the share of landed blows that deal damage) with the `weave` proc figures, because the balance tool has no closed per-round
  figure; `tests/all/quicksilver_weave_round.rs` checks it and the wiring through `get_damage_output`. The `exphr_d` family (Q-014) has no closed engine figure for a whole exp/hr; it cross-checks Model D's Quicksilver recovery
  (mana exact over a 210-second cycle, the time to restore both bars within a stated tick allowance) against the engine's rest, meditate
  and slow ticks, and `tests/all/quicksilver_exphr.rs` checks it with the model gate and the dispatch. The `energy` family (Q-017) is made-up characters whose bless spells, race, class, worn items, weapon and a carried item carry Alter Energy Usage (ability 87), with the engine's order-dependent running-average total and the cost of a normal blow with it; `tests/all/quicksilver_energy.rs` checks the total through `refresh_all`, the swings through `calculate_attack`, and that Stock and NEUTRAL ignore it. The `cells` family (Q-016) holds whole characters from the balance tool (`sim::melee` over `sim::cell_builds`, never its printed output) with the tool's damage a round; `tests/all/quicksilver_cells.rs` rebuilds them through `refresh_all` and `get_damage_output` and asserts a tolerance, 7% generally and a wider one only for the causes named in `docs/differences.md`. It covers the stats, accuracy, attack, char_panel, spell_cast, character and exp/hr (`exphr_*`, `exp_dispatch`) fixtures (and more, as cards
  add them); the spell_cast run gives the caster a casting stat, class and level so the neutral balance has something to undo.

## No manual verification

Nobody runs MME on Windows to check results. If the oracle and the port disagree and the cause
cannot be found, the case goes in `fixtures/known_gaps.json` with an explanation, and the
orchestrator triages it.

## Browser check (manual)

`tools/ui-check.sh [out-dir]` builds the web app and the server, starts the server on the converted
stock database (the realm list is therefore in its "no realm" state) with its data in a temporary
directory, and runs `web/scripts/ui-check.cjs` against it. `UI_CHECK_SKIP_BUILD=1` skips the web build
(the server is always built); `UI_CHECK_INSTALL=1` installs Playwright, `@axe-core/playwright` and
Chromium after the build (both are installed with `--no-save`, so `web/package.json` and the lockfile
do not name them). It stops if port 8371 already has a server. Pointed at another server with
`--base`, the script runs against that server's data directory instead; `--only name,name` runs just
those pages and flows, and `--no-axe` leaves the accessibility check out.

- **Views.** Four, listed in `web/scripts/ui-pages.json`: 1440 px and 390 px wide, each dark and light.
- **Pages.** Every page of the rail, `/tools` and each tool, `/settings`, a room, the large map and the
  Sandbox sheet. `web/src/lib/uicheck.test.ts` keeps the list in step with `NAV_GROUPS` and `TOOLS`
  and checks that every test id the script uses exists in the app; the script reaches test ids only
  through its `tid()` helper.
- **Checks per page.** No page error, console error, failed request or 5xx answer from `/api/` (a
  request the app cancelled itself, because a newer one replaced it, is not a failure); no
  sideways page scroll; the shell is right for the width (rail on desktop, bottom bar on a phone); no
  `undefined`, `NaN` or `[object Object]` in the page's text; no serious or critical axe violation
  (the grid's own markup is excluded). Other axe findings go to the report only.
- **Flows.** A list opens a detail and the arrow key moves it (weapons, monsters, spells), a record page
  opens from a detail, a search that matches nothing shows the empty state and its Clear filters brings the
  rows back, a slot chip sets the address, the search palette finds a result, the Sandbox
  sheet opens a slot's candidates and the planner, and a room shows its map. Each ends with the error
  and scroll checks.
- **Known failures.** `web/scripts/ui-check-known.json` lists failures that belong to the app, each
  with a reason. A listed failure does not fail the run; an entry that matched no failure does
  (`stale-known`), so the list only shrinks. An entry the run could not have met is not called
  stale: an axe finding under `--no-axe`, and under `--only` any entry for a page that did not run.
- **Output.** A screenshot per view and page (and per flow, `flow-<name>.png`), and `report.json`,
  under the output directory (`web/scripts/screenshots/ui-check` by default, git-ignored). Pass or
  fail is the exit code: 0, 1 for a failed check, 2 when the run could not start. No image is ever
  committed: a screenshot of a list is MME data.
- **Side effect.** The run saves a Sandbox character named `UiCheck` on the server it is pointed at.
- **Where it runs.** The `ui-check` job of the tools workflow (`gh workflow run tools.yml`), which uploads
  the output as a seven-day artifact. It never runs in PR CI.

## CI budget

PR CI must stay under 5 minutes. It runs fmt, clippy, tests and cargo-deny in one Rust job, and
svelte-check, Vitest and the web build in a web job that runs only when `web/` changes. No
service containers, no Docker build, no cross-compiling and no oracle on PRs. Each crate's
integration tests are one binary (`tests/all.rs`). Anything slower runs in a manual or release
workflow.

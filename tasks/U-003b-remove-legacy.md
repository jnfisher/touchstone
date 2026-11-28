---
id: U-003b
title: Remove the route waypoint interval setting
model: sonnet
phase: 7
depends: []
touches:
  - bin/touchstone/src/settings.rs
  - bin/touchstone/src/route.rs
  - bin/touchstone/src/panes.rs
  - bin/touchstone/tests/all/settings.rs
  - web/src/lib/settings.ts
  - web/src/lib/settings.test.ts
  - web/src/lib/settings.autoload.test.ts
  - web/src/lib/components/settings/SettingsDialog.svelte
  - web/scripts/settings-shots.cjs
  - docs/design.md
  - docs/differences.md
---

## Goal
The "Route waypoint interval" setting is gone from the Settings dialog, from `GET/PUT /api/settings`
and from `settings.json`. Routes between rooms still work and read as they do today with MME's
default: a row wherever something happens and one every 25 steps in between. This is the cut-list
row "MegaMUD route export and the waypoint interval setting" (`docs/ui-overhaul.md`); touchstone
never had the export itself, so the setting is all there is to remove.

## Read
- `docs/ui-overhaul.md`: "What does not change" and "Cut list".
- `bin/touchstone/src/settings.rs` whole (`Settings`, `normalized`, `load`, the unit tests).
- `bin/touchstone/src/route.rs`: `RouteOptions`, `route_rows`, `route_route`.
- `bin/touchstone/src/panes.rs`: every use of `waypoint_interval`
  (`grep -n waypoint_interval bin/touchstone/src/panes.rs`: `monster_pane`, `build`, `run`).
- `bin/touchstone/tests/all/settings.rs`: `defaults_are_what_mme_runs_with`,
  `put_applies_cmd_save_click_rules`, `bad_bodies_are_400`.
- `web/src/lib/settings.ts` (`Settings`, `clampWaypoint`, `predictWaypoint`, `Draft`, `toDraft`,
  `draftSettings`), `web/src/lib/components/settings/SettingsDialog.svelte` (the "Simulation and
  routes" section, `byCharacterChanged`).

## Do
Constraints: nothing in `crates/` changes; `touchstone_rules::reachability::ReachRowOptions` keeps
its `waypoint_interval` field and the server passes it the constant. Route captions and rows for a
server that never changed the setting are byte-for-byte what they are today.

1. **The constant.** In `route.rs` add
   `pub(crate) const ROUTE_WAYPOINT_INTERVAL: i32 = 25;` with a comment that it is MME's default
   `nRouteWaypointInterval`. Remove the field `waypoint_interval` from `RouteOptions`; `route_rows`
   uses the constant (the `< 1` fallback goes). `route_route` no longer reads the setting.
2. **Panes.** In `panes.rs` change one line, in `run`:
   `let waypoint_interval = crate::route::ROUTE_WAYPOINT_INTERVAL;` (it read the setting). The
   `waypoint_interval` parameters of `build` and `monster_pane` stay as they are.
3. **Settings.** In `settings.rs` delete `WAYPOINT_MAX`, `WAYPOINT_DEFAULT`, the field
   `route_waypoint_interval`, its default and its clamp in `normalized`. `Settings` is
   `deny_unknown_fields`, and files written by 0.6.0 hold the key, so add in its place:
   ```
   /// Retired in U-003b. Still read, so a `settings.json` written before then (and a page loaded
   /// before the upgrade) is not refused; never written back.
   #[serde(default, skip_serializing, rename = "route_waypoint_interval")]
   pub retired_route_waypoint_interval: Option<serde_json::Value>,
   ```
   `Default` sets it to `None`, and `normalized` sets it to `None` (so a save drops it). Keep the
   field name exactly `retired_route_waypoint_interval`: the "Done when" grep for the key is
   word-anchored and must match the `rename` line only. Update the two unit tests
   (`defaults_are_mmes_code_behaviour`, `save_rules`) to stop asserting or setting the interval.
   `load` and `store` need no change.
4. **Server tests** (`bin/touchstone/tests/all/settings.rs`):
   - `defaults_are_what_mme_runs_with`: replace the interval assertion with
     `assert!(v.get("route_waypoint_interval").is_none());`.
   - `put_applies_cmd_save_click_rules`: remove the two interval assertions (`== 25` after the
     first PUT, `== 1000` after the `big` one) and the "Blank or 0 means the default 25" comment;
     keep `"route_waypoint_interval": 0` in the first body and `5000` in `big` (the key must still
     be accepted) and assert after each PUT that the reply has no such key.
   - New `a_stored_waypoint_interval_is_read_and_dropped`: write
     `{"monster_sim_rounds": 750, "route_waypoint_interval": 40}` to `settings.json` in a temp
     dir, build the router, `GET /api/settings` is 200 with `monster_sim_rounds` 750 and no
     `route_waypoint_interval`; `PUT` the reply back; the file on disk then does not contain the
     text `route_waypoint_interval`.
5. **Web.** In `settings.ts` delete `route_waypoint_interval` from `Settings` and `defaultSettings`,
   `WAYPOINT_DEFAULT`, `WAYPOINT_MAX`, `clampWaypoint`, `predictWaypoint`, `Draft.waypoint` and its
   lines in `toDraft` and `draftSettings`. In `SettingsDialog.svelte` delete the waypoint field
   (`settings-waypoint`, `settings-waypoint-note`), `waypointNote`, the `predictWaypoint` import and
   the two `waypoint` lines in `byCharacterChanged`; the section heading becomes "Simulation" and
   its grid one column. Every other control and test id of the dialog stays.
6. **Web tests.** `settings.test.ts`: drop the `clampWaypoint` and `predictWaypoint` imports and
   assertions (in 'clamps like cmdSave_Click', 'says nothing for a good value', 'explains what will
   be saved'), and in 'applies the clamps on the way out' the `d.waypoint = ""` line and the
   `route_waypoint_interval` assertion; add to 'round-trips the defaults' that
   `"route_waypoint_interval" in draftSettings(toDraft(defaultSettings()), defaultBlock())` is
   false. `settings.autoload.test.ts`: remove the key from the stubbed reply.
7. **Script.** `web/scripts/settings-shots.cjs`: delete the two `settings-waypoint` lines.
8. **Docs.** `docs/design.md`, the `GET/PUT /api/settings` bullet: the list of options reads
   "(exp/hr models and knobs, monster sim rounds, open-last-character)" and the save rules read
   "(knob clamp, the sim-round range, A+B+C when no model is ticked)". `docs/differences.md`,
   under "## Reachability (P3-45)", add one bullet: route lists show a waypoint row every 25 steps, MME's default; MME's Settings window can change
   the interval, touchstone has no such setting (U-003b), and an old `settings.json` that holds one
   is read and the value ignored.

Decisions
- The waypoint rows stay in the route list at the fixed default rather than disappearing: the list
  is MME text, and the fixtures in `bin/touchstone/tests/all/reachability.rs` pin it at 25.
- The retired key is tolerated on read instead of making old files "damaged": a damaged file blocks
  every setting until the next save.
- `RouteDialog.svelte`, `routedialog.ts` and `routeactions.svelte.ts` are path-finding and stay.
- `panes.rs` gets a one-line change and keeps passing the interval down: U-004a and U-004b rework
  that file in the same wave, and a signature change to `monster_pane` and `build` would collide
  with them. Dropping the now-constant parameter is noted in the PR body under `## Follow-ups`.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `tools/guard.sh` pass; `cargo test -p touchstone a_stored_waypoint_interval_is_read_and_dropped`
  and `cargo test -p touchstone room_route_dialog_follows_the_fixture_route` pass.
- `(cd web && npm ci && npm run check && npm test && npm run build)` passes.
- `grep -rni "waypoint" web/src web/scripts | grep -v "components/RouteDialog.svelte"` prints
  nothing (the route window's header comment still says its rows include waypoints, which is true).
- `grep -rnw "route_waypoint_interval" bin/touchstone/src` prints exactly one line, the `rename`
  attribute in `settings.rs` (`-w` keeps `retired_route_waypoint_interval` from matching).
- `grep -c "ROUTE_WAYPOINT_INTERVAL" bin/touchstone/src/route.rs bin/touchstone/src/panes.rs`
  prints at least `1` for each file.
- `git diff --stat main -- crates fixtures` is empty.

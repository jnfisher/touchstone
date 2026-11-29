---
id: A-003a
title: Serve item art (art_dir, image and index endpoints)
model: sonnet
phase: 8
depends: []
touches:
  - bin/touchstone/src/art.rs
  - bin/touchstone/src/api.rs
  - bin/touchstone/src/config.rs
  - bin/touchstone/src/state.rs
  - bin/touchstone/src/source.rs
  - bin/touchstone/src/lib.rs
  - bin/touchstone/tests/all/art.rs
  - bin/touchstone/tests/all/main.rs
  - packaging/touchstone.example.toml
  - docs/install-pi.md
  - docs/design.md
---

## Goal
The server serves generated item art from a directory on disk: a new config key `art_dir`
(default `<data_dir>/art`), `GET /api/art/items/{number}` (the file `items/<number>.webp` as
`image/webp`, cached for a year when the URL carries a version) and `GET /api/art/index` (which
items have an image, with each file's modification time as its version, so the UI never asks for
an image that is not there). `docs/install-pi.md` says how to copy the images onto the server.
Server half of A-003 in `docs/ui-overhaul.md`, "Item art (phase 8)"; A-003b is the web half.

## Read
- `docs/ui-overhaul.md`: "What does not change" and, in "Item art (phase 8)", "Storage".
- `bin/touchstone/src/config.rs` whole (`Config`, its `Default`, the unit tests).
- `bin/touchstone/src/state.rs`: `struct AppState`, `AppState::new`, `with_data_dir`,
  `data_dir`.
- `bin/touchstone/src/source.rs`: `fn start` (the two places that call
  `AppState::with_data_dir`).
- `bin/touchstone/src/api.rs`: `fn router` (the order of routes; `/api/{table}` is last) and
  `fn table` (how a handler sets headers).
- `bin/touchstone/src/lib.rs` (the module list and `app`, with its `CompressionLayer`).
- `bin/touchstone/src/web.rs`, `mod disk`: `respond` (how an existing handler reads a file with
  `tokio::fs::read` and rejects a path that is not plain).
- `bin/touchstone/tests/all/common.rs` (`Fixture`, `config_for`),
  `bin/touchstone/tests/all/api.rs` (`get`, and `start_needs_a_source_and_explains_mdb_limits`
  for starting from a `Config`), `bin/touchstone/tests/all/main.rs`.
- `packaging/touchstone.example.toml`, `packaging/touchstone.service` (`StateDirectory`,
  `ProtectSystem=strict`, `ProtectHome=read-only`).
- `docs/install-pi.md`: "Configure", "Network", "Alternative: a user service ...", "Update".
- `docs/design.md`: "Server and API".

## Do
Constraints that bite here: additive only. No existing route, field or value changes; `/api/info`
is not touched (it is polled every 30 seconds and must not read a directory). `unsafe` is
forbidden; the binary uses `anyhow`. No new crate: `axum`, `tokio` (feature `fs` is on),
`serde` and `serde_json` are enough. Tests are modules of `tests/all/main.rs`, deterministic,
and build their image bytes in memory: no `.webp` or other binary file is committed
(`tools/guard.sh`; CLAUDE.md rule 1). The request never names a path: the file path is built
from a parsed integer only.

1. **Config.** `Config` gains `pub art_dir: Option<PathBuf>` with the doc comment
   `/// Where generated item art lives (`items/<number>.webp`). Unset: `<data_dir>/art`.`;
   `Default` sets `None`. Add
   `pub fn art_dir(&self) -> PathBuf { self.art_dir.clone().unwrap_or_else(|| self.data_dir.join("art")) }`.
   Unit tests in `config.rs`: `empty_file_gives_defaults` also asserts `c.art_dir.is_none()`
   and `c.art_dir() == PathBuf::from("data/art")`; new `art_dir_parses_and_overrides`
   (`data_dir = "/d"` alone gives `/d/art`; with `art_dir = "/x/pics"` gives `/x/pics`).
2. **State.** `AppState` gains `art_dir: PathBuf` and `pub fn art_dir(&self) -> &Path`. Add
   `pub fn with_dirs(loaded: Loaded, data_dir: PathBuf, art_dir: PathBuf) -> Arc<Self>` holding
   today's body of `with_data_dir`; `with_data_dir(loaded, data_dir)` becomes a call
   to `with_dirs` with `data_dir.join("art")` as the art directory, so its callers in the tests
   keep working unchanged. In `source.rs` `start`, both branches call
   `AppState::with_dirs(loaded, cfg.data_dir.clone(), cfg.art_dir())`.
3. **`bin/touchstone/src/art.rs`** (`pub mod art;` in `lib.rs`, on a new line directly after
   `mod api;`; no other line of `lib.rs` changes), with the module comment
   `//! Generated item art: `<art_dir>/items/<number>.webp`, made off the server (tools/item-art).`
   - `fn item_number(s: &str) -> Option<u32>`: `Some(n)` only when `s` is one to ten ASCII
     digits, parses as `u32`, `n >= 1` and `n.to_string() == s` (no sign, no leading zero, no
     extension).
   - `pub fn item_path(dir: &Path, number: u32) -> PathBuf`: `dir/items/<number>.webp`.
   - `fn is_webp(bytes: &[u8]) -> bool`: at least 12 bytes, `RIFF` at 0 and `WEBP` at 8.
   - `pub fn scan(dir: &Path) -> Vec<(u32, u64)>`: the entries of `dir/items` whose file name is
     `<digits>.webp` with `item_number(digits)` set, that are regular files and not empty
     (`std::fs::metadata` of the entry's path, which follows a symbolic link as the image route's
     read does; an entry whose metadata cannot be read is skipped); each with its modification
     time in whole seconds since the Unix epoch (0 when the time cannot be read); sorted by
     number. A missing or unreadable directory gives an empty list. It does not open the
     files.
   - `pub async fn index_route(State(state): State<Arc<AppState>>) -> Response`: runs `scan` on
     `tokio::task::spawn_blocking` (an error there also gives an empty list) and answers
     `{"items": [[number, version], ...]}` with `Cache-Control: no-cache`.
   - `pub async fn item_route(State(state), Path(number): Path<String>, Query(q):
     Query<ArtQuery>) -> Response` with `#[derive(Deserialize)] struct ArtQuery { v:
     Option<String> }`: `item_number(&number)` or 404; `tokio::fs::read(item_path(..))` or 404;
     not `is_webp`: 404. Otherwise 200 with `Content-Type: image/webp`,
     `X-Content-Type-Options: nosniff`, and `Cache-Control: public, max-age=31536000,
     immutable` when `q.v` is set, `no-cache` when it is not. The value of `v` is not looked
     at: it only makes the URL change when the file does.
   - Unit tests in the file (`#[cfg(test)]`): `item_number` accepts `"1"`, `"7"`,
     `"4294967295"` and refuses `""`, `"0"`, `"007"`, `"-1"`, `"+1"`, `"7.webp"`, `"1e3"`,
     `"4294967296"`, `"../7"`, `"7 "`; `is_webp` on a 12-byte header, a short slice and a PNG
     signature.
4. **Routes.** In `api.rs` `router`, directly before `.route("/api/{table}", get(table))`:
   `.route("/api/art/index", get(crate::art::index_route))` and
   `.route("/api/art/items/{number}", get(crate::art::item_route))`. Name the handlers by
   their full path and do not add `art` to the `use crate::{..}` list: U-034a, which may be
   in flight beside this card, takes `compare` out of that list, and `rustfmt` re-wraps it.
   No other line of `api.rs` changes.
5. **Tests**, new `bin/touchstone/tests/all/art.rs` (`mod art;` in `main.rs`, in its
   alphabetical place after `mod api;`). A helper
   `served(art_dir: Option<PathBuf>) -> (Fixture, TempDir, axum::Router)`: a `Fixture::new()`
   for its database, a fresh `TempDir` whose path is the `data_dir`, then
   `source::start(&Config { source: Some(config_for(&fx.path)), data_dir, art_dir,
   ..Config::default() })` and `touchstone::app(started.state)`; the `Fixture` and the
   `TempDir` are returned so they outlive the test. A helper
   `get(app: &axum::Router, uri: &str) -> (StatusCode, HeaderMap, Vec<u8>)` like the one in
   `api.rs`, on `app.clone().oneshot(..)` (the one in `api.rs` is private and takes a
   `Fixture`). A helper `webp(tag: u8) ->
   Vec<u8>` returning `RIFF`, four length bytes, `WEBP` and a few bytes holding `tag`. Tests:
   - `index_is_empty_without_a_directory`: `{"items": []}`, status 200.
   - `index_lists_only_item_images`: under `<data_dir>/art/items/` write `7.webp`, `12.webp`,
     `007.webp`, `0.webp`, `x.webp`, `9.png`, an empty `5.webp` and a directory `8.webp`; the
     index is exactly two pairs, numbers 7 and 12 in that order, each version above 0.
   - `an_image_is_served_as_webp`: `GET /api/art/items/7` answers 200, `content-type`
     `image/webp`, the exact bytes written, `cache-control` `no-cache`; with `?v=1` the
     `cache-control` contains `immutable` and `max-age=31536000`.
   - `missing_and_malformed_numbers_are_404`: `/api/art/items/8` (no file), `/abc`, `/007`,
     `/7.webp`, `/-7`, `/0`, `/..%2F..%2Fworld.db`, and `/api/art/items/7/extra`.
   - `a_file_that_is_not_webp_is_404`: `items/3.webp` holding a PNG signature; the index may
     list it (the scan does not open files) but the image route answers 404.
   - `art_dir_can_be_set`: `art_dir` pointing at a second temporary directory; an image
     written there is served, and one written under `<data_dir>/art` is not.
   - `the_tables_still_answer`: `GET /api/items` is 200 and `GET /api/art` is 404 (the table
     route does not know `art`).
   No existing test changes.
6. **Example config.** In `packaging/touchstone.example.toml`, after the `data_dir` block:
   ```toml
   # Generated item art (tools/item-art in the source repository), as items/<number>.webp. Optional:
   # without images the web UI shows a glyph for the item's kind. Default: <data_dir>/art.
   # art_dir = "/var/lib/touchstone/art"
   ```
7. **`docs/install-pi.md`.** New section `## Item art (optional)` between "Network" and
   "Alternative: a user service ...": what it is (pictures generated on another machine with a
   GPU by `tools/item-art`, one small WebP per item; touchstone works without them); where they
   go (`/var/lib/touchstone/art/items/<number>.webp`, or `art_dir` in the config; keep it under
   the state directory, since the unit runs with `ProtectSystem=strict` and
   `ProtectHome=read-only`); and the copy, in two steps because the state directory belongs to
   the `touchstone` user:
   ```sh
   # on the machine that generated them
   rsync -a --delete ~/touchstone-art/items/ pi@<pi-address>:touchstone-art-items/
   # on the Pi
   sudo install -d -o touchstone -g touchstone /var/lib/touchstone/art/items
   sudo rsync -a --delete --chown=touchstone:touchstone ~/touchstone-art-items/ /var/lib/touchstone/art/items/
   curl -s localhost:8370/api/art/index | head -c 200
   ```
   Say that no restart is needed (the directory is read when the index is asked for; reload
   the browser page), that rerunning the two `rsync` lines after a new batch copies only what
   changed, and that for the user-service setup of the next section the directory is
   `<data_dir>/art` of that config and no `sudo` is needed. In "Uninstall" nothing changes
   (the art is inside `/var/lib/touchstone`).
8. **`docs/design.md`.** In "Server and API" add two bullets after the tables bullet:
   `GET /api/art/index` (`{items: [[number, version], ...]}`, read from `art_dir` on each
   request) and `GET /api/art/items/{number}?v=<version>` (`image/webp`, a year's cache when
   `v` is given, 404 when there is no image); and in the "Config:" sentence add `art_dir`.
   Add a short section `## Item art` at the end: images are generated off the server by
   `tools/item-art` from the live realm's item descriptions, are never committed, live in
   `art_dir` as `items/<number>.webp`, and the server only serves files it finds there.

Decisions
- A separate small index endpoint, not a count in `/api/info`: the info is polled and must stay
  free of disk reads.
- The index is read from disk on every request (about 1,200 directory entries) and not cached
  in the server, so copying new images needs no restart and no reload call.
- The version is the file's modification time; the image URL with `?v=` is immutable for a
  year, without it `no-cache`.
- A malformed number is 404, not 400: the path is `Path<String>` so the handler decides, and
  nothing about the file system leaks.
- Item numbers start at 1; `0.webp` is ignored.
- A-003 is split in three. This half has no dependency on A-001 (it reads no description), so
  it can run at once; A-003b (web) carries the brief's dependencies.
- Only items are served. Monster portraits would be a second subdirectory later.
- This card depends on nothing and may be in flight beside any phase 7 card. The files it
  shares with them are edited at fixed places so the merges do not meet: `api.rs` (two route
  lines directly above `/api/{table}`; U-034a, U-040c and U-040d delete route lines further
  up and U-034a edits the `use` list, which this card leaves alone), `lib.rs` (`pub mod art;`
  under `mod api;`; U-020a adds `pub mod list_filters;` after `pub mod gear_plan;` and U-034a
  deletes `pub mod compare;`), `tests/all/main.rs` (`mod art;` under `mod api;`; U-020a adds
  `mod list_filters;` after `mod gear_plan;` and U-040c deletes `mod find_best;`) and
  `docs/design.md` (step 8: the two bullets directly after the tables bullet, two words in
  the "Config:" sentence and a new last section; no other card writes at those places).
  A-001a waits for this card.

## Done when
- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace`, `cargo deny check`, `tools/guard.sh` pass.
- `cargo test -p touchstone art` includes the seven tests of step 5 and the unit tests of
  `art.rs`, and `cargo test -p touchstone art_dir` includes `art_dir_parses_and_overrides` and
  `art_dir_can_be_set`; all pass.
- `grep -c '"/api/art/' bin/touchstone/src/api.rs` prints `2`.
- `grep -n "art_dir" packaging/touchstone.example.toml docs/install-pi.md docs/design.md`
  prints at least one line per file.
- `git diff "$BASE" -- bin/touchstone/src/api.rs | grep -c '^-.*\.route('` prints `0` (routes
  are added, none removed or changed; `BASE=$(git rev-parse HEAD)` before the first edit), and
  `cargo test -p touchstone info_reports_counts_and_source` passes unedited.
- `git ls-files | grep -ci '\.webp$'` prints `0`.
- `git diff --stat "$BASE" -- crates web fixtures tools` prints nothing.
- `git diff "$BASE" -- bin/touchstone/src/api.rs bin/touchstone/src/lib.rs bin/touchstone/tests/all/main.rs | grep -c '^-[^-]'`
  prints `0` (the three shared files only gain lines: two routes, `pub mod art;`, `mod art;`).

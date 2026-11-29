# touchstone

![Basil, a round dark pebble with a gold vein, peers through a brass loupe at gold streaks on a touchstone in a candlelit assayer's workshop](docs/images/banner.jpg)

touchstone is a web-based database viewer and combat/experience calculator for MajorMUD. It is
a port of [MMUD Explorer](https://github.com/syntax53/MMUD-Explorer) (MME) by **syntax53**, rewritten
in Rust with a Svelte web UI, so it can run headless on a small Linux box (a Raspberry Pi 4) next
to a [silvermere](https://github.com/jnfisher/silvermere) server.

It reads game data from:

- an MME/NMR `.mdb` database export, or
- a silvermere (or silvermere-derived) server's live SQLite database, read-only, including
  non-stock content.

**Status:** in use, with tagged releases. See [`docs/plan.md`](docs/plan.md) for the phases.

The name is the assayer's touchstone: a slab of dark stone that gold is rubbed across, so that
the streak it leaves shows the gold's quality. The pebble with eyes in the app is Basil.

## Install

Tagged releases publish static `aarch64` and `x86_64` Linux binaries with the web UI built in,
plus a `SHA256SUMS` file. See [`docs/install-pi.md`](docs/install-pi.md) for running touchstone
as a systemd service on a Raspberry Pi 4 beside a silvermere/Quicksilver server.

## Credit and status of this project

All the game knowledge in this tool comes from MME, built over many years by syntax53 and its
contributors (and Locke Cole's work on the MajorMUD formulas). touchstone is an unofficial,
non-commercial hobby port. It is not affiliated with or endorsed by syntax53 or MME, and it will
be changed or taken down on request.

MME does not currently publish a license, so this repository does not either. Neither MME's
source nor its data files are stored here. The tools that read them download them at a pinned
version.

MajorMUD is a trademark of its owner. touchstone is not affiliated with or endorsed by its owner,
and contains no MajorMUD game files.

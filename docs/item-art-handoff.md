# Item art on magi: handoff

For a Claude Code session running on **magi**, John's Linux machine with ComfyUI and a Radeon
RX 6800 (16 GB). The job: build touchstone's item-art generator, agree the look with John on a
small sample, generate an image for every item that has a description, and hand the images over.

This was written from a cloud session that could not reach magi. Everything below about magi
beyond "Linux, ComfyUI running, RX 6800" is unverified: probe, do not assume.

## Read first

1. `CLAUDE.md` (the hard rules apply here too).
2. `docs/ui-overhaul.md`, section "Item art (phase 8)": where descriptions come from, the house
   style, where images are stored.
3. `tasks/A-002-item-art-generator.md`: the card for the tool you will build.
4. `tasks/A-001b-item-descriptions.md` and `tasks/A-003a-item-art-serve.md` for what is on either
   side of your work. You do not implement them.

The A- cards were still being written when this file was committed, and may land an hour or more
later on branch `claude/adoring-noether-lhahcm`. Their absence does not block steps 1 and 2: do
those now. Step 3 starts with a `git pull`.

## Already decided

Steps 1, 2 and 4's model choice were done on 2026-11-28 (see "Scope and model" in
`docs/ui-overhaul.md`, section "Item art (phase 8)"): ComfyUI is at `http://100.103.72.64:8188`,
not localhost; the model is Z-Image Turbo; signs and scrolls are out; identical descriptions
share one image; the 1024 px PNG masters stay on magi (e.g. `~/touchstone-art/masters/`)
and only the WebP files are handed over. The 12-item samples are in `~/touchstone-art/samples/`. Do not start the full
run until John says so.

## Ground rules

- **Do not change magi's GPU stack.** If ComfyUI already generates images there, drivers, ROCm and
  PyTorch work. Do not install, upgrade or reconfigure them, and do not update ComfyUI.
- **Ask John before any large download** (a checkpoint, a LoRA) and before installing a ComfyUI
  custom node. Prefer what is already installed.
- **Do not restart ComfyUI or clear its queue** without asking; John may be using it. Queue your
  jobs behind whatever is there.
- **Nothing leaves the machine or the LAN** while generating: no hosted image services, no
  uploading descriptions. The finished WebP files are the exception: they are committed (step 7).
- **Never commit** the manifest, the masters, a database or a database copy (`tools/guard.sh` allows
  nothing under `art/` but `items/<number>.webp`; the tool refuses an output directory inside the
  repository).
- **The game database is read-only to you.** Open it with `mode=ro`, and prefer a copy.
- The tool is stdlib-only Python, run with `python3 -I`. Its tests need no GPU and no network.
- Work on branch `agent/A-002-item-art-generator`, push it, and stop: no PR, no merge, no edit to
  `tasks/STATUS.md`.

## Step 1: probe (no code yet)

Find ComfyUI's address (default `http://127.0.0.1:8188`; ask John if it is not there) and read
what the running instance says about itself. The instance is the authority on node names and
inputs, not this document and not your memory.

```bash
curl -s http://127.0.0.1:8188/system_stats
```

```bash
curl -s http://127.0.0.1:8188/object_info/CheckpointLoaderSimple
```

```bash
curl -s http://127.0.0.1:8188/object_info | python3 -I -c "import json,sys; d=json.load(sys.stdin); print(sorted(k for k in d if 'Save' in k or 'WEBP' in k.upper()))"
```

Note down: the ComfyUI version, the device and VRAM it reports, the installed checkpoints, and
which node can save WebP (a core node for animated WebP also writes single frames; confirm its
name and inputs from `/object_info`). If no node writes WebP, the fallback is PNG from ComfyUI
converted on magi by a tool that is already installed (check `cwebp`, then ImageMagick); say which
you used.

Tell John what you found and which installed checkpoint you propose to start with.

## Step 2: where the descriptions come from

The look text is in a live silvermere/Quicksilver database (`items.desc0` to `desc5`). The tool
takes either source; ask John which applies on magi:

- `--db <path>`: the game's SQLite file or a copy of it, readable from magi. Works today.
- `--touchstone <url>`: a touchstone server that already includes card A-001 (its `/api/items`
  then carries `description`). Use this once A-001 is released and deployed.

Report how many items exist and how many have a description before generating anything.

## Step 3: build the tool

First `git pull` branch `claude/adoring-noether-lhahcm` and read the three A- cards. If
`tasks/A-002-item-art-generator.md` is still missing, stop: tell John what steps 1 and 2 found and
that you are waiting for the card. Do not build the tool from this document alone.

Implement `tasks/A-002-item-art-generator.md` as written, and run its "Done when" checks. The
points that matter for the run:

- one prompt per item: house-style prefix, a scaffold for the item's kind (weapon by type, armour
  by slot, scroll, potion, key, container, other), then the description;
- the seed is the item number, so a rerun reproduces an image;
- the workflow is a ComfyUI API-format JSON template with placeholders, replaceable with
  `--workflow`, so the look can change without changing code;
- a manifest makes the run resumable: only new or changed items are generated;
- a failed item is recorded and skipped;
- `--sample N` writes a contact-sheet HTML page; `--dry-run` prints prompts only;
- signs and scrolls are skipped by default (`--skip-types`, default `3,9`);
- items with identical descriptions share one image, seeded by the lowest item number;
- all prompt text lives in `tools/item-art/style.json`.

## Step 4: agree the look with John

This is a product choice, so it is John's.

1. Run `--sample 12` (a spread of weapons, armour slots, scrolls, potions, keys, containers).
   Then check it:
   `python3 -I -c "import sys,glob; fs=glob.glob(sys.argv[1]+'/items/*.webp'); print(len(fs)); sys.exit(not (fs and all(open(f,'rb').read(12)[8:]==b'WEBP' for f in fs)))" <out>`
   prints the number of images and exits 0.
2. Show John the contact sheet. Give him the time per image you measured.
3. Change the style prefix, negative prompt, checkpoint, steps or size as he asks, and rerun the
   same 12 (same seeds) so sheets compare like for like.
4. When he picks one, commit that workflow template and style text as the tool's defaults. The
   brief's starting point: a single object, centred, on dark slate, painterly, no text, no hands,
   no figures; square; small (256 to 384 px on a side as stored).

## Step 5: run the batch

1. From the sample's timing, tell John how long the full run will take, then start it when he
   agrees.
2. Run it so it survives your session ending (`tmux`, `systemd-run --user`, or `nohup`), logging
   to a file beside the output.
3. It is resumable: if it stops, start the same command again.
4. When it ends, rerun once to retry failures, then list what still failed and why.

## Step 6: check the output without looking at 2,000 images

- the number of files equals the number of manifest entries marked done;
- every file starts with a valid WebP header and is within sane size bounds;
- list the smallest files (often blank or flat images) and regenerate those with a different seed
  offset, recording the offset in the manifest: `--only N --force --seed-offset 1`;
- look for images whose slate stops short of the edge, leaving a light border (22 of 1,172 in the
  2026-11-28 run): measure the brightness of a thin ring of edge pixels and re-roll those with
  `--only <list> --force --seed-offset 1` (all 22 came out clean on the first re-roll);
- write contact-sheet pages for the whole set, grouped by kind, for John to skim if he wants to.

## Step 7: hand over

- The run's output stays in `~/touchstone-art/` with the manifest and masters beside it.
- Copy the finished WebP files into the repository as `art/items/<number>.webp` and commit them
  (John, 2026-11-29); `tools/guard.sh` allows `.webp` only there, and nothing else under `art/`.
- Once A-003a is deployed, copy them to the touchstone server's `art_dir` (`<data_dir>/art` by
  default) with `rsync -a --delete art/ <host>:<art_dir>/`.

## Step 8: report

Push the branch, then tell John: what the probe found, the checkpoint and settings chosen, items
total / with description / generated / failed, time per image and total, where the images are,
and anything in the card that did not fit magi and how you handled it.

## Later, not now

Monsters have descriptions in the same database (`monsters.desc0` to `desc3`). Portraits would use
the same tool with a different scaffold. Do not start on them unless John asks.

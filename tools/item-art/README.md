# item-art

Generates one small painted image per item from the item's look text, on a machine that runs
ComfyUI. Standard library only; run it with `python3 -I`. It talks to the item source and ComfyUI
and nothing else.

```
python3 -I tools/item-art/item_art.py --db ~/touchstone-art/db/realm.db \
    --comfy http://100.103.72.64:8188 --sample 12
```

## Sources

- `--db PATH`: a live silvermere/Quicksilver database file or a copy of one, opened read-only
  (`mode=ro`). Prefer a copy made with SQLite's online backup; a raw copy of a live WAL database
  can be torn.
- `--touchstone URL`: a touchstone server that includes A-001b, whose `/api/items` carries
  `description`. An older server is refused (exit 2).

Both give the same description text: `desc0` to `desc5`, each trimmed, empty ones dropped, joined
with one space.

## What it draws

- Items without a description are skipped (`--all` keeps them).
- Signs and scrolls are skipped (`--skip-types 3,9` is the default; `--skip-types ""` for none).
  Those show their type glyph in the UI.
- Items whose description text is identical share one image: one prompt, seeded by the lowest
  item number of the group, written once per item number.
- The seed is the item number (plus `--seed-offset`), so a rerun reproduces an image.
- `style.json`'s `describe` maps a group's lead item number to text used in place of its
  description. It is for look texts that ask for what the prefix forbids ("take both your hands to
  lift"): the model follows the description over the prefix, and a new seed draws the hands again.
  Changing an entry changes only that item's prompt hash, so a plain rerun redraws just it.

## Options

| Option | Default | Meaning |
|---|---|---|
| `--touchstone URL` | | read `URL/api/items` (a server that includes A-001b) |
| `--db PATH` | | read the live database file or a copy, read-only |
| `--comfy URL` | `http://127.0.0.1:8188` | ComfyUI (on magi: `http://100.103.72.64:8188`) |
| `--out DIR` | `~/touchstone-art` | output directory; a path inside the repository is refused |
| `--workflow FILE` | `workflow.json` beside the script | the template |
| `--style FILE` | `style.json` beside the script | prompt text |
| `--set KEY=VALUE` | (repeatable) | fill a template placeholder that is not built in |
| `--all` | off | also items without a description |
| `--skip-types LIST` | `3,9` | item types left out (signs, scrolls); `""` for none |
| `--only LIST` | | only the groups that hold one of these item numbers or ranges (`12,40-45`) |
| `--sample N` | | only a spread of N groups across kinds; implies `--contact-sheet` |
| `--contact-sheet` | off | write `<out>/contact.html` at the end |
| `--dry-run` | off | print the prompts, contact nothing but the item source |
| `--force` | off | regenerate the selected items even when up to date |
| `--seed-offset K` | `0` | added to every seed of this run |
| `--width`, `--height` | `1024` | generated size |
| `--size` | `384` | stored size (square) |
| `--quality` | `80` | WebP quality |
| `--timeout SECONDS` | `600` | per image, counted while it is not waiting behind other prompts |
| `--queue-wait SECONDS` | `3600` | how long a prompt may wait behind other prompts |
| `--poll SECONDS` | `1.0` | history poll interval |
| `--retries N` | `2` | requeues of a prompt that vanished |
| `--comfy-wait SECONDS` | `300` | how long to wait for an unreachable ComfyUI |
| `--no-preflight` | off | skip the check of node classes and installed models |

## Output

```
<out>/items/<number>.webp    384 px WebP, one per item number
<out>/masters/<lead>.png     the full 1024 px image, one per group (kept on magi only)
<out>/manifest.json          status, hashes, seed and timing per item
<out>/contact.html           contact sheet, grouped by kind (with --contact-sheet or --sample)
```

An item is up to date when its manifest entry is `done`, its prompt and workflow hashes match this
run's and its file exists. A rerun generates only what is new or changed, copies the image to new
members of an existing group, and retries failures. The seed offset is not hashed, so a re-rolled
image stays on later runs.

ComfyUI also keeps its own copy of every image under its output directory (`touchstone-art/`,
the 384 px save and the master). The tool never deletes anything; clean that folder by hand if
the space matters.

The images go to the touchstone server's `art_dir` (default `<data_dir>/art`) as
`items/<n>.webp` (A-003a, `docs/install-pi.md`): `rsync -a <out>/items/ host:<art_dir>/items/`.
The finished WebP files are committed as `art/items/<n>.webp` (copied in by hand: `--out` inside
the repository is refused). Masters, the manifest and any database copy stay on the GPU machine
and are never committed.

## Template

`workflow.json` is a ComfyUI graph in API format (in ComfyUI: Export (API), not Save; a saved UI
workflow is refused). Placeholders are string inputs of the form `${NAME}`:

| Placeholder | Filled with | Type |
|---|---|---|
| `${PROMPT}`, `${NEGATIVE}` | the prompts | string |
| `${SEED}` | lead item number plus `--seed-offset` | int |
| `${PREFIX}` | `touchstone-art/<lead number>`: the save node of the stored image | string |
| `${MASTER}` | `touchstone-art/masters/<lead number>`: the save node of the master (optional) | string |
| `${WIDTH}`, `${HEIGHT}`, `${SIZE}` | the options | int |
| any other `${KEY}` | `--set KEY=VALUE` | int, float or string |

`${PROMPT}` and `${SEED}` are required. The stored image must pass through an `ImageScale` node to
`${SIZE}` by `${SIZE}` before the `${PREFIX}` save node; ComfyUI re-encodes that save as WebP
(`/view?preview=webp`), with `cwebp` as the fallback. Model file names stay literal; the preflight
checks them against what ComfyUI lists.

The default is Z-Image Turbo (`cyberrealistic_zit_v10_fp8`, Qwen3 text encoder on the CPU,
9 steps, 1024 px): about 35 s an image on the RX 6800. It has no negative prompt, so
`style.json`'s `negative` is unused by it but kept for templates that have one.

## Routine

1. `--sample 12 --out ~/touchstone-art-try` and open `contact.html`.
2. Change `style.json` or the template, and rerun the same sample into another `--out`: the
   sample is deterministic, so the sheets compare like for like.
3. Run the whole set detached, logging beside the output:
   `setsid nohup python3 -I tools/item-art/item_art.py --db ... --comfy ... --contact-sheet >> ~/touchstone-art/run.log 2>&1 < /dev/null &`
4. If it stops, or to retry failures, run the same command again.
5. Re-roll one image: `--only N --force --seed-offset 1` (it redoes N's whole group). `--force`
   without a seed offset sends the same graph again, which ComfyUI may answer from its cache with
   no new image; the item then fails with "no image in the history entry".
   If the flaw comes from the look text itself (hands, lettering it quotes), add a `describe`
   entry instead and rerun.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | everything selected is done (or `--dry-run`) |
| 1 | at least one item failed (recorded in the manifest; rerun to retry) |
| 2 | usage, input, template or preflight error; nothing generated |
| 3 | ComfyUI stayed unreachable or stopped finishing prompts; the manifest is saved |

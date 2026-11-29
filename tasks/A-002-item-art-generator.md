---
id: A-002
title: Item art generator (ComfyUI)
model: sonnet
phase: 8
depends: []
touches:
  - tools/item-art/
  - tools/guard.sh
  - docs/item-art-handoff.md
  - art/items/                         # amendment below: the finished WebP files
  - .github/workflows/release.yml      # the archive ships art/
  - packaging/README.txt
  - docs/ui-overhaul.md
  - docs/design.md
  - docs/install-pi.md
---

## Goal
`tools/item-art/item_art.py`, a stdlib-only Python tool run with `python3 -I` on the machine that
runs ComfyUI. It reads the items of a realm (from a touchstone server or straight from a live
database file), builds one prompt per distinct item description in one house style, queues each
on ComfyUI's HTTP API, and writes `<out>/items/<number>.webp` plus a manifest, so that a rerun
only does what is new or changed, and `<out>/masters/<lead>.png` when the template saves a
full-size image. Its tests run against a fake ComfyUI built on `http.server`:
no GPU, no network. Implements "Item art (phase 8)" of `docs/ui-overhaul.md` (decision 5); it
closes no review finding.

## Read
- `docs/ui-overhaul.md`: "Item art (phase 8)" whole (source of descriptions, house style, scope
  and model, storage). It wins where this card and it disagree.
- `docs/item-art-handoff.md` whole: the run book for the machine with the GPU. Its ground rules
  (do not change the GPU stack, do not restart ComfyUI or clear its queue, nothing leaves the
  LAN, the database is read-only) bind the tool's behaviour too.
- `tools/mme-index/mme_index.py` (first 60 lines: how a tool here is laid out, its docstring and
  `argparse` use) and `tools/mme-index/tests/test_mme_index.py` (first 20 lines: how a test
  imports the tool with `sys.path.insert`). `tools/mme-index/__init__.py` and
  `tools/mme-index/tests/__init__.py` are empty files that make test discovery work.
- `.github/workflows/tools.yml`: the tests run as
  `python3 -I -m unittest discover -s tools -p 'test_*.py'` on Python 3.13.
- `tools/guard.sh`.
- `crates/touchstone-data/vendor/silvermere-migrations/0001_schema.sql`: `CREATE TABLE items`
  only, for the column names the `--db` source reads (`number`, `name`, `item_type`, `wpntype`,
  `armtype`, `worn`, `desc0` to `desc5`).
- `crates/touchstone-model/src/enums.rs`: `ItemType`, `WeaponType`, `WornSlot` (the codes the
  prompt scaffolds are keyed by).
- `tasks/A-001b-item-descriptions.md`, "Do" step 1 (the rule for joining the description lines;
  the two must give the same text) and `tasks/A-003a-item-art-serve.md`, "Goal" (where the files
  end up). You implement neither.

## What ComfyUI offers (read from its source, not run)
These are the routes the tool uses. They were read from ComfyUI's server source at version 0.46;
nothing here was tried on a real server or on the RX 6800. Where a step says "confirm", the tool
asks the running instance instead of trusting this list.

| Route | Use |
|---|---|
| `GET /system_stats` | `{"system": {"comfyui_version", "pytorch_version", ...}, "devices": [{"name", "type", "vram_total", ...}]}`. Preflight and manifest. |
| `GET /object_info/{class}` | `{"<class>": {"input": {"required": {...}, "optional": {...}}, "output_node": bool}}`, or `{}` for a class this install does not have. |
| `POST /prompt` | body `{"prompt": <graph>}`; 200 `{"prompt_id", "number", "node_errors"}`; 400 `{"error": {"type", "message", "details"}, "node_errors": {...}}` (`urllib` raises `HTTPError`; read its body). |
| `GET /history/{prompt_id}` | `{}` until finished; then `{"<id>": {"outputs": {"<node>": {"images": [{"filename", "subfolder", "type"}]}}, "status": {"status_str": "success" or "error", "completed": bool, "messages": [[name, {...}], ...]}}}`. A failure has an `execution_error` message with `exception_message`. Kept in memory only: lost when ComfyUI restarts. |
| `GET /queue` | `{"queue_running": [...], "queue_pending": [...]}`; a prompt's id appears inside its entry of one of the two lists. |
| `GET /view?filename=&subfolder=&type=output&preview=webp;<q>` | the file's bytes; with `preview=webp;<quality>` the server re-encodes to WebP at the image's own pixel size. |
| `POST /queue` | body `{"delete": ["<prompt_id>"]}` removes a pending prompt. |

A workflow in API format is a JSON object keyed by node id; each value is
`{"class_type": "...", "inputs": {...}}` with an optional `_meta`. An input is a literal or a link
`["<node id>", <output index>]`. The file the UI saves by default (top-level `nodes` and `links`
arrays) is a different format that `/prompt` rejects. Resubmitting an identical graph is answered
from ComfyUI's cache without a new run.

## Do
Amended 2026-11-29 (John's decision, made while the card was built): the finished 384 px WebP
files are committed as `art/items/<number>.webp` and shipped in the release archive; installs
copy them into `<data_dir>/art`. Masters, the manifest and database copies are still never
committed. Step 13, the Decisions and "Done when" below say so.

Constraints that bite here: Python standard library only (`urllib`, `json`, `sqlite3`, `hashlib`,
`argparse`, `http.server` in tests); the tool and its tests run with `python3 -I`. The tool talks
only to the two addresses it is given. It never interrupts ComfyUI, never clears its queue or
history (the one thing it may remove is its own prompt that waited too long, step 9), and never
deletes a file. The game database is opened read-only. No manifest, master,
database or database copy is committed (the finished WebP files are, see the amendment); test
data is invented (CLAUDE.md rules 1 to 3).

1. **Layout.** `tools/item-art/__init__.py` and `tools/item-art/tests/__init__.py` (both empty),
   `item_art.py`, `style.json`, `workflow.json`, `README.md`, `tests/test_item_art.py`,
   `tests/fake_comfy.py`. `item_art.py` starts with `#!/usr/bin/env python3` and a docstring
   with the usage line, and ends with `if __name__ == "__main__": sys.exit(main())`.
2. **Command line** (`main(argv=None) -> int`, `argparse`):

   | Option | Default | Meaning |
   |---|---|---|
   | `--touchstone URL` | | read `URL/api/items` (a server that includes A-001b) |
   | `--db PATH` | | read the live database file or a copy, read-only |
   | `--comfy URL` | `http://127.0.0.1:8188` | ComfyUI |
   | `--out DIR` | `~/touchstone-art` | output directory |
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
   | `--no-preflight` | off | skip step 8 |

   Exactly one of `--touchstone` and `--db` is required. Every SECONDS option is a float (the
   tests pass fractions of a second); `--sample`, `--retries`, the sizes, `--quality` and
   `--seed-offset` are integers. `--only` and `--sample` together: `--only` first. Exit codes:
   0 everything selected is done (or `--dry-run`); 1 at least one item failed; 2 a usage,
   input, template or preflight error (message on stderr, nothing generated); 3 ComfyUI stayed
   unreachable or stopped finishing prompts.
   `--out` resolved inside the repository that holds the script
   (`Path(__file__).resolve().parents[2]`) is refused with exit 2.
3. **Items.** `Item` is a dataclass `number, name, item_type, weapon_type, armour_type, worn,
   description` (`description` is `str` or `None`).
   - `join_description(lines) -> str | None`: `strip()` each line, drop empty ones, join with one
     space, `None` when nothing is left. The same rule as A-001b's loader.
   - `load_items_touchstone(url) -> list[Item]`: `GET <url>/api/items` (10 s timeout), the
     fields `number`, `name`, `item_type`, `weapon_type`, `armour_type`, `worn`, `description`.
     If no row has a `description` key at all, exit 2 with "this touchstone has no item
     descriptions (it predates A-001b): use --db".
   - `load_items_db(path) -> list[Item]`: `sqlite3.connect("file:" + quote(abspath) +
     "?mode=ro", uri=True)`, `text_factory = lambda b: b.decode("utf-8", "replace")`, one query
     `SELECT number, name, item_type, wpntype, armtype, worn, desc0, desc1, desc2, desc3, desc4,
     desc5 FROM items ORDER BY number`.
   - `select_items(items, include_all, skip_types) -> list[Item]`: drop the types in
     `skip_types`; without `--all` drop items whose description is `None`. Sorted by number.
   - `kind_key(item) -> str`: `weapon:<weapon_type>` for item type 1, `armour:<worn>` for item
     type 0, else `type:<item_type>`.
   - `group_items(items) -> list[Group]`: `Group(lead: Item, members: list[int])`. Items with
     the same description text form one group; `lead` is the member with the lowest number and
     `members` all numbers ascending. An item without a description is a group of its own.
     Groups are ordered by the lead's number.
   - `only_groups(groups, numbers) -> list[Group]`: the groups with at least one member in
     `numbers`, whole. Grouping always happens on everything `select_items` returned, before
     `--only` and `--sample` narrow the run, so a group's lead, seed and prompt never depend on
     which part of the realm one run was asked for, and a re-roll through any member's number
     rewrites the image of every item that shares it.
   The run prints one line of counts before anything else: items read, with a description,
   after the type cuts, groups (for the 2026-11-28 realm snapshot the brief gives 1,974, 1,882,
   1,204 and 1,172; they are a sanity check for whoever runs it, not something to hard-code).
4. **Prompts.** `style.json` holds all prompt text, so the look changes without a code change:
   ```json
   {
     "prefix": "A painterly fantasy illustration of a single object, centred and filling most of the frame, resting on dark slate, soft light from the upper left, muted colours. Only the object is shown: no people, no hands, no lettering.",
     "negative": "text, letters, watermark, signature, border, hands, fingers, person, people, face, figure, several objects, collage",
     "scaffolds": {
       "weapon:0": "The object is a one-handed blunt weapon called {name}.",
       "weapon:1": "The object is a two-handed blunt weapon called {name}.",
       "weapon:2": "The object is a one-handed bladed weapon called {name}.",
       "weapon:3": "The object is a two-handed bladed weapon called {name}.",
       "weapon": "The object is a weapon called {name}.",
       "armour:2": "The object is a piece of headgear called {name}, shown empty with nobody wearing it.",
       "armour:3": "The object is a pair of gloves or gauntlets called {name}, shown empty.",
       "armour:4": "The object is a finger ring called {name}.",
       "armour:5": "The object is a pair of boots or shoes called {name}, shown empty.",
       "armour:6": "The object is a pair of arm guards or sleeves called {name}, shown empty.",
       "armour:7": "The object is a cloak or cape called {name}, laid out with nobody wearing it.",
       "armour:8": "The object is a necklace or amulet called {name}.",
       "armour:9": "The object is a pair of leggings or greaves called {name}, shown empty.",
       "armour:10": "The object is a belt or girdle called {name}.",
       "armour:11": "The object is a piece of body armour or a robe called {name}, shown empty with nobody wearing it.",
       "armour:12": "The object is a shield or other off-hand item called {name}.",
       "armour:13": "The object is a finger ring called {name}.",
       "armour:14": "The object is a bracelet or bracer called {name}.",
       "armour:15": "The object is an earring called {name}.",
       "armour:17": "The object is a bracelet or bracer called {name}.",
       "armour:18": "The object is a pair of lenses or goggles called {name}.",
       "armour:19": "The object is a mask called {name}, shown empty.",
       "armour": "The object is a worn item called {name}, shown with nobody wearing it.",
       "type:2": "The object is a projectile or thrown weapon called {name}.",
       "type:3": "The object is a piece of scenery called {name}.",
       "type:4": "The object is food called {name}.",
       "type:5": "The object is a potion or drink called {name}, in its vessel.",
       "type:6": "The object is a light source called {name}.",
       "type:7": "The object is a key called {name}.",
       "type:8": "The object is a container called {name}.",
       "type:9": "The object is a scroll called {name}.",
       "other": "The object is called {name}."
     }
   }
   ```
   `load_style(path)` checks the three keys and that `scaffolds.other` exists (exit 2
   otherwise). `build_prompt(style, item) -> (positive, negative)`: the scaffold is looked up by
   `kind_key(item)`, then by the part before the colon (`weapon`, `armour`), then `other`;
   `{name}` is replaced with `str.replace` (not `format`); the positive prompt is the prefix, the
   scaffold and the description (left out when `None`) joined with one space. Style words come
   first so a long description cannot push them out. A group's prompt is built from its lead.
   If the samples John approved on the GPU machine were made with other style text, put that
   text into `style.json` under the same keys and say so in the report.
5. **Template.** `load_workflow(path) -> dict`: a JSON object whose values are objects with a
   `class_type`; a file with top-level `nodes` and `links` is refused with "this is a saved UI
   workflow; use Export (API) in ComfyUI" (exit 2). Placeholders are string literals of the form
   `${NAME}` inside node inputs:

   | Placeholder | Filled with | Type |
   |---|---|---|
   | `${PROMPT}`, `${NEGATIVE}` | the prompts | string |
   | `${SEED}` | lead item number plus `--seed-offset` | int |
   | `${PREFIX}` | `touchstone-art/<lead number>` | string |
   | `${MASTER}` | `touchstone-art/masters/<lead number>` (optional: the full-size save) | string |
   | `${WIDTH}`, `${HEIGHT}`, `${SIZE}` | the options | int |
   | any other `${KEY}` | `--set KEY=VALUE` | int when VALUE is all digits, float when it parses as one, else string |

   `fill_workflow(template, values) -> dict` works on a `copy.deepcopy` of the loaded object,
   never on the file's text (descriptions contain quotes, backslashes and line breaks). A string
   input that is exactly one placeholder is replaced by the typed value; a placeholder inside a
   longer string is substituted as text. Lists (links) are never changed. A placeholder with no
   value is an error naming it (exit 2 before anything is queued). `${PROMPT}` and `${SEED}`
   must each occur at least once in the template (exit 2 otherwise).
   `workflow_hash` is the first 16 hex digits of the SHA-256 of
   `json.dumps(template_with_set_values, sort_keys=True, separators=(",", ":"))`, where the
   `--set` values are filled in and the built-in placeholders are still placeholders.
6. **`workflow.json`, the default template.** It must be the graph of the look the brief
   records (Z-Image Turbo with its text encoder on the CPU, 1024 px, about 36 s an image on the
   GPU machine). Take it from the first of these that you have:
   1. the API-format graph that produced the approved 12-item samples (the run book says where
      the samples are; a finished prompt's graph is also element 2 of the `prompt` list of its
      `GET /history` entry while ComfyUI has not restarted). Replace the prompt texts, the seed,
      the latent size and the save prefix by the placeholders above, make sure the image passes
      through a core `ImageScale` node to `${SIZE}` by `${SIZE}` before the save node
      (`upscale_method` `"lanczos"`, `crop` `"disabled"`; confirm the node's inputs with
      `GET /object_info/ImageScale`), keep the batch size at 1, and keep the model file names as
      literals.
   2. if your session cannot reach that ComfyUI, commit this core graph instead and say so in the
      report and in the first lines of `README.md` ("`workflow.json` is a stand-in: replace it
      with the approved Z-Image Turbo graph before a real run"), so the session on the GPU
      machine replaces it. The stand-in is not the brief's model and must not be used for the
      batch:
      ```json
      {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "${CHECKPOINT}"}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": "${PROMPT}", "clip": ["1", 1]}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": "${NEGATIVE}", "clip": ["1", 1]}},
        "4": {"class_type": "EmptyLatentImage", "inputs": {"width": "${WIDTH}", "height": "${HEIGHT}", "batch_size": 1}},
        "5": {"class_type": "KSampler", "inputs": {"seed": "${SEED}", "steps": 20, "cfg": 7.0, "sampler_name": "euler", "scheduler": "normal", "denoise": 1.0, "model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0], "latent_image": ["4", 0]}},
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "ImageScale", "inputs": {"image": ["6", 0], "upscale_method": "lanczos", "width": "${SIZE}", "height": "${SIZE}", "crop": "disabled"}},
        "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": "${PREFIX}"}}
      }
      ```
      (run with `--set CHECKPOINT=<a name the preflight lists>`).
   Either way the tests of step 12 check only the placeholder contract of the committed file,
   so both pass.
7. **ComfyUI client.** `class Comfy(base_url, request_timeout=30)` with `system_stats()`,
   `object_info(cls)`, `queue_prompt(graph) -> str`, `history(prompt_id) -> dict | None`,
   `queue_state(prompt_id) -> "pending" | "running" | None` (the id occurs in `json.dumps` of
   the `queue_pending` or of the `queue_running` list of `GET /queue`, so the layout of an entry
   does not matter), `view(image, quality) -> bytes`
   (`urllib.parse.urlencode` of `filename`, `subfolder`, `type` and `preview="webp;<quality>"`),
   `delete_pending(prompt_id)`. A refused or reset connection and a timeout raise `ComfyDown`;
   an HTTP 400 from `/prompt` raises `Rejected(message)` with the `error.message` and the first
   node error of the body.
8. **Preflight** (skipped by `--dry-run` and `--no-preflight`): `system_stats()` must answer,
   waiting up to `--comfy-wait` as step 9 says for `ComfyDown` (else exit 3); print the ComfyUI
   version, PyTorch version and the first device's name and VRAM, and keep them for the
   manifest (with `--no-preflight` the manifest's `comfy` is `null`). The checks below run on
   the template with the `--set` values filled in. For every distinct `class_type` of the
   template,
   `object_info` must not be empty (exit 2 naming the missing node classes). For every literal
   string input whose entry in that node's `input.required` or `input.optional` starts with a
   list of choices (the first element is a list, or it is `"COMBO"` with an `options` list in
   the second element), the value must be one of the choices; otherwise exit 2 naming the node,
   the input, the value and up to twenty of the choices. This is how a missing model file or a
   template made for another install is caught without the tool knowing any model by name. An
   input the instance does not describe is not checked.
9. **Generating one group** (`generate(comfy, graph, opts) -> bytes`), one prompt at a time so
   a crash loses one image and whatever else is in ComfyUI's queue is left alone:
   - `queue_prompt`; then every `--poll` seconds read `history(id)`.
   - Finished with `status_str == "error"` or an `execution_error` message: fail with its
     `exception_message`.
   - Finished otherwise: take the first image of the first output that has `images` with
     `type == "output"` (none: fail "no image in the history entry; an identical graph may have
     been answered from ComfyUI's cache, re-roll with --seed-offset"), `view` it, and accept the
     bytes when they start with `RIFF` and have `WEBP` at offset 8. If the server returned
     something else (an install that ignores `preview`), convert with `cwebp -quiet -q <quality>
     in -o out` through `subprocess` when `shutil.which("cwebp")` finds it, in a temporary
     directory; with no converter fail "ComfyUI did not return WebP and cwebp is not installed".
     The converter is a parameter of the function so a test can pass its own.
   - Not in history and `queue_state` is `None` on two polls in a row: the prompt was lost
     (ComfyUI restarted). Queue it again, at most `--retries` times, then fail "lost".
   - While `queue_state` is `"pending"` the prompt is waiting behind someone else's work and
     the `--timeout` clock does not run. Pending for longer than `--queue-wait`:
     `delete_pending(id)` (it removes only this tool's own waiting prompt) and fail "stuck in
     the queue".
   - `--timeout` reached while not pending: fail "timeout". The running prompt is left alone
     (never interrupted); whatever it produces later is ignored.
   - Three groups in a row that fail with "timeout" or "stuck in the queue" end the run with
     exit code 3 ("ComfyUI is not finishing prompts"), manifest saved.
   - `ComfyDown` at any point: wait and retry every 10 seconds (every `--poll` seconds when
     `--poll` is below 1, so tests are quick) for up to `--comfy-wait`; after that save the
     manifest and end the run with exit code 3.
   - `Rejected`: the item fails with the message. Three `Rejected` in a row with no success in
     between end the run with exit code 2 ("ComfyUI rejects the workflow"), since every further
     item would fail the same way.
10. **The run and the manifest.** `<out>/manifest.json`, rewritten after every group through a
    temporary file and `os.replace`:
    ```json
    {
      "version": 1,
      "comfy": {"comfyui_version": "...", "pytorch_version": "...", "device": "...", "vram_total": 0},
      "items": {
        "12": {"status": "done", "file": "items/12.webp", "lead": 12, "seed": 12,
               "prompt_hash": "...", "workflow_hash": "...", "prompt": "...",
               "seconds": 35.9, "bytes": 14212},
        "40": {"status": "failed", "lead": 40, "error": "timeout",
               "prompt_hash": "...", "workflow_hash": "..."}
      }
    }
    ```
    `prompt_hash` is the first 16 hex digits of the SHA-256 of
    `json.dumps([positive, negative, width, height, size, quality])`. `prompt` is stored on the
    lead's entry only. Every member's entry carries the group's two hashes (the prompt is the
    lead's), its `lead` and the `seed` used. An item is up to date when its entry is `done`,
    both hashes equal the ones this run computes for its group and its file exists and is not
    empty. For each group, in order:
    - every member up to date and no `--force`: skip;
    - the lead up to date, no `--force`, some member not: copy the lead's file to those members
      (no ComfyUI call);
    - otherwise generate once from the lead and write the same bytes to
      `<out>/items/<number>.webp` for every member (temporary file and `os.replace`).
    A failure marks every member of the group `failed` with the reason and the run goes on. An
    entry of an item that is no longer selected, and its file, are left as they are. After each
    generated group print `[k/n] #<lead> <name> <seconds>s, about <h>h<mm>m left`, the estimate
    from the average of the groups generated in this run. End with one line: done, copied,
    skipped, failed.
11. **Sample, contact sheet, dry run.**
    - `pick_sample(groups, n)`: bucket the groups by `kind_key(lead)`, buckets in sorted key
      order, each bucket by lead number; take the first of each bucket in turn, then the second
      of each, until `n` are taken. Deterministic, so a second sample with another style or
      template shows the same items with the same seeds.
    - `write_contact_sheet(out, groups, manifest, style)`: `<out>/contact.html`, one
      self-contained page (inline CSS, dark slate page background, no script, no external
      resource): a section per kind, a tile per done group with `<img src="items/<n>.webp"
      width height loading="lazy">`, the name, `#<number>`, "+k more" when the group has other
      members, and the prompt in the tile's `title`; then a table of the failed groups with
      their errors. Every text goes through `html.escape`.
    - `--dry-run` prints, per group, `#<lead> seed <seed> members <list>` and the positive
      prompt, then the counts, and returns 0 without contacting ComfyUI or writing anything.
12. **Tests.** `tests/fake_comfy.py`: `FakeComfy`, a `ThreadingHTTPServer` on `127.0.0.1` port 0
    in a daemon thread, with the routes of the table above. Its handler's `log_message` does
    nothing (no request log on stderr). It records every request; by
    default a prompt finishes after two history polls and `/view` returns
    `b"RIFF" + size + b"WEBP" + payload` where the payload contains the prompt's seed (so a test
    can tell images apart). Knobs: reject prompts whose text contains a marker (400 with an
    error body), finish a prompt with an `execution_error`, forget a prompt once (lost), never
    finish (running forever), keep a prompt pending, return PNG bytes from `/view`, report a
    node class as unknown, and a choice list for one input. The same file has `FakeTouchstone`
    (serves `/api/items` from a list, as silent as `FakeComfy`) and `make_db(path, rows)` (a SQLite file with an invented `items` table holding only
    the columns step 3 reads). All item names and descriptions are invented.
    `tests/test_item_art.py` (`unittest`, every server on port 0, every directory from
    `tempfile`, `--poll 0.01`). It starts as `tools/mme-index/tests/test_mme_index.py` does:
    `sys.path.insert` of the tool's directory and of its own directory, then `import item_art`
    and `import fake_comfy` (no relative import, so the file is found both by
    `discover -s tools` and by `discover -s tools/item-art`). Each test that calls `main` does
    so under `contextlib.redirect_stdout` and `redirect_stderr` into `io.StringIO`, and asserts
    on the captured text where it matters, so the test run prints only unittest's own lines.
    The tests that wait for something not to happen pass their own small limits (`--timeout
    0.05`, `--queue-wait 0.05`, `--comfy-wait 0.05`), so the whole file runs in a few seconds
    (the tools workflow has five minutes for every tool's tests):
    - `test_join_description`; `test_db_and_touchstone_give_the_same_items`;
      `test_touchstone_without_descriptions_is_refused` (exit 2).
    - `test_default_selection` (items without a description and types 3 and 9 are left out;
      `--all` and `--skip-types ""` bring them back; `--only 2,5-6`).
    - `test_identical_descriptions_share_one_image` (one prompt queued for three items, seed is
      the lowest number, three files with equal bytes, three manifest entries with that `lead`).
    - `test_prompt_scaffolds` (a weapon by type, armour by slot, a key, a container, an unknown
      type falls to `other`; a name containing `{` and `}` survives; the prompt starts with the
      prefix).
    - `test_fill_workflow` (typed values; a description with a double quote, a backslash and a
      line break arrives unchanged in the JSON the fake received; links untouched; an unfilled
      placeholder is an error; `--set` types) and `test_ui_format_workflow_is_refused`.
    - `test_run_writes_webp_and_manifest`; `test_rerun_does_nothing` (the fake receives no new
      prompt); `test_changed_description_regenerates_only_that_item`;
      `test_changed_workflow_regenerates_everything`; `test_new_member_is_copied_not_generated`;
      `test_force_and_seed_offset` (N alone in its group: `--only N --force --seed-offset 3`
      queues seed N+3 and records it); `test_only_a_member_redoes_its_whole_group` (three items share a
      description, numbers L < M < N: `--only N --force --seed-offset 1` queues one prompt with
      seed L+1 built from L's name, and rewrites the three files; an item outside the group is
      not touched).
    - `test_failed_items_are_recorded_and_skipped` (one rejected, one `execution_error`, one
      good: exit 1, the good one is written, both failures are in the manifest, and a second run
      retries only the failures); `test_three_rejections_stop_the_run` (exit 2);
      `test_lost_prompt_is_queued_again`; `test_timeout_fails_the_item_without_interrupting`
      (the fake saw no `/interrupt` and no `POST /queue`);
      `test_stuck_in_the_queue_is_removed_and_failed` (a prompt the fake keeps pending, with
      `--queue-wait 0.05`: the fake saw `POST /queue` with a `delete` of that id);
      `test_three_timeouts_stop_the_run` (exit 3).
    - `test_png_answer_uses_the_converter` (a converter passed in by the test) and
      `test_png_answer_without_a_converter_fails_the_item`.
    - `test_preflight_names_a_missing_node_class` and
      `test_preflight_names_a_value_not_installed` (both exit 2, nothing queued);
      `test_unreachable_comfy_is_exit_3` (a closed port, `--comfy-wait 0.05`).
    - `test_sample_is_a_spread_and_writes_the_contact_sheet` (the kinds of the picked leads are
      all different while kinds remain; `contact.html` exists, names every picked item, and a
      name containing `<` is escaped); `test_dry_run_contacts_no_comfy` (the fake received no
      request, nothing is written).
    - `test_out_inside_the_repository_is_refused`.
    - `test_committed_files_keep_the_contract`: `style.json` loads through `load_style`;
      `workflow.json` loads through `load_workflow`, contains `${PROMPT}` and `${SEED}`, has an
      `ImageScale` node whose `width` and `height` are `${SIZE}`, and no placeholder other than
      the built-in ones and ones written in capitals.
13. **`tools/guard.sh`.** It fails on a tracked `.webp` anywhere but `art/items/<number>.webp`,
    and on anything else under `art/`, and says so in its first comment. Tests build their image
    bytes in memory.
14. **Docs.** `tools/item-art/README.md`: what the tool does, the two sources, the option
    table, the placeholder table, how to make a template (Export (API), then the placeholders),
    the sample-then-batch routine (`--sample 12`, look at `contact.html`, change `style.json` or
    the template, rerun the same sample into another `--out`), how to rerun failures (run the
    same command again), how to re-roll one image (`--only N --force --seed-offset 1`; `--force`
    without a seed offset sends the same graph again, which ComfyUI may answer from its cache
    with no new image), the exit
    codes, that ComfyUI keeps its own copy of every image under its output directory
    (`touchstone-art/`: the 384 px save and the 1024 px master) which the tool never
    deletes, and that the output goes to the touchstone server's `art_dir` as `items/<n>.webp`
    (A-003a, `docs/install-pi.md`). `docs/item-art-handoff.md`: in "Step 3", add to the list
    that signs and scrolls are skipped by default (`--skip-types`), that identical descriptions
    share one image, and that the prompt text lives in `style.json`; in "Step 6" name the
    re-roll command; in "Read first", item 4, the neighbouring cards are now
    `tasks/A-001b-item-descriptions.md` and `tasks/A-003a-item-art-serve.md` (A-001 and A-003
    were split); in "Step 4", item 1, add the check that follows a sample run:
    `python3 -I -c "import sys,glob; fs=glob.glob(sys.argv[1]+'/items/*.webp'); print(len(fs)); sys.exit(not (fs and all(open(f,'rb').read(12)[8:]==b'WEBP' for f in fs)))" <out>`
    prints the number of images and exits 0. Also its ground rules, step 6 and step 7, to match the
    amendment.

Decisions
- Items are grouped before `--only` and `--sample` narrow the run. Grouping after would give a
  member picked alone its own seed and name, and the next full run would then copy the lead's
  image back over it.
- One prompt in ComfyUI's queue at a time. ComfyUI runs one at a time anyway, so nothing is
  lost in speed, and the tool never has to clear a queue John may be sharing.
- WebP comes from ComfyUI's own `preview=webp` re-encode of a standard save node, with `cwebp`
  as the fallback; no custom node and no Python image library.
- Placeholders are replaced in the parsed JSON, and a template names its own model files; a
  missing file is caught by comparing against the choices ComfyUI itself lists.
- Prompt text is data (`style.json`), hashed into `prompt_hash`, so changing the look
  regenerates exactly the affected images.
- The seed offset is not part of the hashes: a re-rolled image stays as it is on later runs.
- A dead or stuck ComfyUI ends the run (exit 3) instead of failing every remaining item; a
  single failed item never does.
- The per-image timeout does not count time spent waiting behind other people's prompts, and a
  running prompt is never interrupted: the queue may be shared.
- `--out` defaults outside the repository and a path inside it is refused; `guard.sh` allows
  nothing under `art/` but `items/<number>.webp`, and no `.webp` elsewhere.
- The default template is taken from the approved samples when they are at hand; the core
  checkpoint graph is the stand-in, because this card was written without access to that
  machine.
- Scaffolds exist for signs and scrolls although they are skipped by default, so
  `--skip-types ""` works.

## Done when
- `python3 -I -m unittest discover -s tools -p 'test_*.py'` passes, and
  `python3 -I -m unittest discover -s tools/item-art -p 'test_*.py' 2>&1 | tail -n 3` shows
  `Ran N tests` with N at least 30 and a last line `OK` (step 12 names 30 tests).
- `python3 -I -m unittest discover -s tools/item-art -p 'test_*.py' 2>&1 | grep -c '127\.0\.0\.1 - - '`
  prints `0` (the fake servers log nothing).
- `python3 -I tools/item-art/item_art.py --help` exits 0 and lists `--touchstone`, `--db`,
  `--sample` and `--dry-run`.
- `python3 -I -c "import ast,sys; t=ast.parse(open('tools/item-art/item_art.py').read()); std=set(sys.stdlib_module_names); bad=[n for x in ast.walk(t) if isinstance(x,(ast.Import,ast.ImportFrom)) for n in ([a.name for a in x.names] if isinstance(x,ast.Import) else [x.module or '']) if n.split('.')[0] not in std]; print(bad); sys.exit(bool(bad))"`
  prints `[]` (standard library only).
- `python3 -I -c "import json; json.load(open('tools/item-art/workflow.json')); json.load(open('tools/item-art/style.json'))"`
  exits 0.
- `grep -nE "/interrupt|/free|\"clear\"" tools/item-art/item_art.py` prints nothing (the tool
  never interrupts ComfyUI, unloads its models or clears a queue or history).
- `grep -c "webp" tools/guard.sh` prints at least 1, `tools/guard.sh` passes, and
  `git ls-files | grep -iE '(^art/|\.(webp|sqlite|db)$)' | grep -cvE '^art/items/[0-9]+\.webp$'`
  prints `0`.
- `python3 -I -m unittest discover -s tools/item-art -p 'test_*.py'` covers the review's cases
  (no proxy and no redirect, a blob column, an empty `--only`, a body cut short, an answer that
  is not JSON).
- `git diff --stat "$BASE" -- crates bin web fixtures` prints nothing
  (`BASE=$(git rev-parse HEAD)` before the first edit).
- `cargo fmt --all --check` passes (CI runs the Rust job for a change under `tools/`; no Rust
  file changes here).

Nothing above needs ComfyUI, a GPU or the network. The first real run is not part of this
card's checks: it is step 4 of the run book, on the machine that has ComfyUI.

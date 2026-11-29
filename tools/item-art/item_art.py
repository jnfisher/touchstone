#!/usr/bin/env python3
"""Generate item art with ComfyUI from the items' look text.

Usage:
  python3 -I tools/item-art/item_art.py (--db PATH | --touchstone URL) [--comfy URL] [--out DIR]
      [--sample N] [--only LIST] [--dry-run] [--force] [--seed-offset K] ...

One prompt per distinct description, in the house style of style.json, queued on ComfyUI through
the API-format template workflow.json. Writes <out>/items/<number>.webp, the full-size masters
<out>/masters/<lead>.png when the template saves one, and <out>/manifest.json, which makes a rerun
do only what is new or changed. Standard library only; nothing leaves the two addresses given.
"""
import argparse
import copy
import dataclasses
import hashlib
import html
import http.client
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = Path(__file__).resolve().parents[2]
BUILTIN = ("PROMPT", "NEGATIVE", "SEED", "PREFIX", "MASTER", "WIDTH", "HEIGHT", "SIZE")
PLACEHOLDER = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)\}")
WHOLE = re.compile(r"^\$\{([A-Za-z_][A-Za-z0-9_]*)\}$")


class UsageError(Exception):
    """Exit 2: usage, input, template or preflight error."""


class ComfyDown(Exception):
    """ComfyUI refused, reset or timed out a request."""


class ComfyGone(Exception):
    """Exit 3: ComfyUI stayed unreachable or stopped finishing prompts."""


class Rejected(Exception):
    """ComfyUI answered 400 to a prompt."""


class ItemFailed(Exception):
    def __init__(self, message, kind="error"):
        super().__init__(message)
        self.kind = kind


# ---------- items ----------

@dataclasses.dataclass
class Item:
    number: int
    name: str
    item_type: int
    weapon_type: int
    armour_type: int
    worn: int
    description: str | None


@dataclasses.dataclass
class Group:
    lead: Item
    members: list


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # a 3xx then surfaces as an HTTP error, not as a request to another host


# Only the addresses given: the default opener would follow http_proxy from the environment and any
# redirect, and a prompt carries an item's description.
_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect)


def join_description(lines):
    # The same rule as A-001b's loader, so --db and --touchstone give the same text.
    parts = [s.strip() for s in lines if s is not None]
    parts = [s for s in parts if s]
    return " ".join(parts) if parts else None


def load_items_touchstone(url):
    try:
        with _OPENER.open(url.rstrip("/") + "/api/items", timeout=10) as r:
            rows = json.load(r)
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise UsageError(f"cannot read {url}/api/items: {e}")
    if not isinstance(rows, list):
        raise UsageError(f"{url}/api/items did not answer a list")
    if rows and not any("description" in r for r in rows):
        raise UsageError("this touchstone has no item descriptions (it predates A-001b): use --db")
    items = []
    for r in rows:
        d = r.get("description")
        items.append(Item(int(r["number"]), r.get("name") or "", int(r.get("item_type") or 0),
                          int(r.get("weapon_type") or 0), int(r.get("armour_type") or 0),
                          int(r.get("worn") or 0), join_description([d]) if d else None))
    return items


def _text(v):
    # The server's loader reads a blob as lossy UTF-8 and anything else that is not text as empty.
    if isinstance(v, bytes):
        return v.decode("utf-8", "replace")
    return v if isinstance(v, str) else ""


def load_items_db(path):
    p = os.path.abspath(path)
    if not os.path.isfile(p):
        raise UsageError(f"no database at {path}")
    try:
        c = sqlite3.connect("file:" + urllib.parse.quote(p) + "?mode=ro", uri=True)
        c.text_factory = lambda b: b.decode("utf-8", "replace")
        rows = c.execute("SELECT number, name, item_type, wpntype, armtype, worn, desc0, desc1, desc2,"
                         " desc3, desc4, desc5 FROM items ORDER BY number").fetchall()
        c.close()
    except sqlite3.Error as e:
        raise UsageError(f"cannot read items from {path}: {e}")
    return [Item(int(r[0]), _text(r[1]), int(r[2] or 0), int(r[3] or 0), int(r[4] or 0), int(r[5] or 0),
                 join_description([_text(v) for v in r[6:12]])) for r in rows]


def select_items(items, include_all, skip_types):
    out = [i for i in items if i.item_type not in skip_types and (include_all or i.description is not None)]
    return sorted(out, key=lambda i: i.number)


def kind_key(item):
    if item.item_type == 1:
        return f"weapon:{item.weapon_type}"
    if item.item_type == 0:
        return f"armour:{item.worn}"
    return f"type:{item.item_type}"


def group_items(items):
    by_desc, groups = {}, []
    for it in sorted(items, key=lambda i: i.number):
        if it.description is None:
            groups.append(Group(it, [it.number]))
            continue
        g = by_desc.get(it.description)
        if g is None:
            g = by_desc[it.description] = Group(it, [])
            groups.append(g)
        g.members.append(it.number)
    return sorted(groups, key=lambda g: g.lead.number)


def only_groups(groups, numbers):
    return [g for g in groups if any(n in numbers for n in g.members)]


def parse_numbers(text):
    out = set()
    for part in text.split(","):
        part = part.strip()
        if not part:
            continue
        try:
            if "-" in part:
                a, b = part.split("-", 1)
                out.update(range(int(a), int(b) + 1))
            else:
                out.add(int(part))
        except ValueError:
            raise UsageError(f"--only: not a number or range: {part!r}")
    return out


def parse_types(text):
    try:
        return {int(x) for x in text.split(",") if x.strip()}
    except ValueError:
        raise UsageError(f"--skip-types: not a list of numbers: {text!r}")


# ---------- prompts ----------

def load_style(path):
    try:
        s = json.loads(Path(path).read_text())
    except (OSError, ValueError) as e:
        raise UsageError(f"cannot read style {path}: {e}")
    if not isinstance(s, dict) or not all(k in s for k in ("prefix", "negative", "scaffolds")):
        raise UsageError(f"{path}: needs prefix, negative and scaffolds")
    if not isinstance(s["scaffolds"], dict) or "other" not in s["scaffolds"]:
        raise UsageError(f"{path}: scaffolds.other is missing")
    redo = s.setdefault("describe", {})
    if not isinstance(redo, dict) or not all(k.isdigit() and isinstance(v, str) for k, v in redo.items()):
        raise UsageError(f"{path}: describe maps item numbers to text")
    return s


def build_prompt(style, item):
    sc = style["scaffolds"]
    key = kind_key(item)
    scaffold = sc.get(key) or sc.get(key.split(":")[0]) or sc["other"]
    # str.replace, not format: names may hold braces.
    parts = [style["prefix"], scaffold.replace("{name}", item.name)]
    # Some look texts ask for what the prefix forbids ("take both your hands to lift"); the
    # model follows the description, so those items get their own wording.
    description = style.get("describe", {}).get(str(item.number), item.description)
    if description:
        parts.append(description)
    return " ".join(p for p in parts if p), style["negative"]


def prompt_hash(pos, neg, width, height, size, quality):
    return hashlib.sha256(json.dumps([pos, neg, width, height, size, quality]).encode()).hexdigest()[:16]


# ---------- template ----------

def load_workflow(path):
    try:
        w = json.loads(Path(path).read_text())
    except (OSError, ValueError) as e:
        raise UsageError(f"cannot read workflow {path}: {e}")
    if isinstance(w, dict) and "nodes" in w and "links" in w:
        raise UsageError("this is a saved UI workflow; use Export (API) in ComfyUI")
    if not isinstance(w, dict) or not w or not all(isinstance(v, dict) and "class_type" in v for v in w.values()):
        raise UsageError(f"{path}: not an API-format workflow (node id -> {{class_type, inputs}})")
    names = placeholders(w)
    for need in ("PROMPT", "SEED"):
        if need not in names:
            raise UsageError(f"{path}: the template has no ${{{need}}}")
    return w


def placeholders(graph):
    found = set()
    for node in graph.values():
        for v in (node.get("inputs") or {}).values():
            if isinstance(v, str):
                found.update(PLACEHOLDER.findall(v))
    return found


def typed(value):
    if re.fullmatch(r"-?\d+", value):
        return int(value)
    try:
        return float(value)
    except ValueError:
        return value


def fill_workflow(template, values, partial=False):
    g = copy.deepcopy(template)
    for nid, node in g.items():
        for k, v in list((node.get("inputs") or {}).items()):
            if not isinstance(v, str):
                continue  # links and literals stay as they are
            m = WHOLE.match(v)
            if m:
                if m.group(1) in values:
                    node["inputs"][k] = values[m.group(1)]
                elif not partial:
                    raise UsageError(f"placeholder ${{{m.group(1)}}} (node {nid}, input {k}) has no value")
                continue

            def sub(mm):
                if mm.group(1) in values:
                    return str(values[mm.group(1)])
                if partial:
                    return mm.group(0)
                raise UsageError(f"placeholder ${{{mm.group(1)}}} (node {nid}, input {k}) has no value")
            node["inputs"][k] = PLACEHOLDER.sub(sub, v)
    return g


def workflow_hash(template_with_set):
    return hashlib.sha256(json.dumps(template_with_set, sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]


# ---------- ComfyUI ----------

class Comfy:
    def __init__(self, base_url, request_timeout=30):
        self.base = base_url.rstrip("/")
        self.timeout = request_timeout

    def _req(self, path, body=None, raw=False):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + path, data=data,
                                     headers={"Content-Type": "application/json"} if data else {})
        try:
            with _OPENER.open(req, timeout=self.timeout) as r:
                out = r.read()
            return out if raw else (json.loads(out) if out else {})
        except urllib.error.HTTPError as e:
            try:
                body_text = e.read()
            except (http.client.HTTPException, OSError):
                body_text = b""
            if e.code == 400 and path == "/prompt":
                raise Rejected(rejection_message(body_text))
            raise ComfyDown(f"HTTP {e.code} from {path}")
        except (urllib.error.URLError, http.client.HTTPException, OSError, ValueError) as e:
            # A body cut short or an answer that is not JSON is what a restart mid-transfer looks like.
            raise ComfyDown(str(e) or type(e).__name__)

    def system_stats(self):
        return self._req("/system_stats")

    def object_info(self, cls):
        return self._req("/object_info/" + urllib.parse.quote(cls))

    def queue_prompt(self, graph):
        return self._req("/prompt", {"prompt": graph})["prompt_id"]

    def history(self, prompt_id):
        h = self._req("/history/" + urllib.parse.quote(prompt_id))
        return h.get(prompt_id) or None

    def queue_state(self, prompt_id):
        q = self._req("/queue")
        if prompt_id in json.dumps(q.get("queue_running", [])):
            return "running"
        if prompt_id in json.dumps(q.get("queue_pending", [])):
            return "pending"
        return None

    def view(self, image, quality=None):
        params = {k: image.get(k, "") for k in ("filename", "subfolder", "type")}
        if quality is not None:
            params["preview"] = f"webp;{quality}"
        return self._req("/view?" + urllib.parse.urlencode(params), raw=True)

    def delete_pending(self, prompt_id):
        self._req("/queue", {"delete": [prompt_id]})


def rejection_message(body):
    try:
        b = json.loads(body)
    except ValueError:
        return body.decode("utf-8", "replace")[:300]
    msg = (b.get("error") or {}).get("message") or "rejected"
    for nid, ne in (b.get("node_errors") or {}).items():
        errs = ne.get("errors") or []
        if errs:
            e = errs[0]
            return f"{msg}: node {nid}: {e.get('message', '')} {e.get('details', '')}".strip()
    return msg


def is_webp(data):
    return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"


def cwebp_converter(data, quality):
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, "in"), os.path.join(d, "out.webp")
        Path(src).write_bytes(data)
        subprocess.run(["cwebp", "-quiet", "-q", str(quality), src, "-o", dst], check=True)
        return Path(dst).read_bytes()


def default_converter():
    return cwebp_converter if shutil.which("cwebp") else None


def with_comfy(opts, fn, *args):
    """Call fn, retrying while ComfyUI is unreachable for up to --comfy-wait seconds."""
    start = time.monotonic()
    step = 10.0 if opts.poll >= 1 else opts.poll
    while True:
        try:
            return fn(*args)
        except ComfyDown as e:
            if time.monotonic() - start >= opts.comfy_wait:
                raise ComfyGone(f"ComfyUI is unreachable: {e}")
            time.sleep(step)


def history_error(h):
    st = h.get("status") or {}
    for m in st.get("messages") or []:
        if isinstance(m, list) and m and m[0] == "execution_error":
            info = m[1] if len(m) > 1 and isinstance(m[1], dict) else {}
            return info.get("exception_message") or "execution error"
    if st.get("status_str") == "error":
        return "execution error"
    return None


def pick_image(h, node_ids):
    outputs = h.get("outputs") or {}
    for nid in node_ids:
        for im in (outputs.get(nid) or {}).get("images") or []:
            if im.get("type") == "output":
                return im
    return None


def first_image(h):
    for out in (h.get("outputs") or {}).values():
        for im in out.get("images") or []:
            if im.get("type") == "output":
                return im
    return None


def nodes_with_prefix(graph, prefix):
    return [nid for nid, n in graph.items() if (n.get("inputs") or {}).get("filename_prefix") == prefix]


def generate(comfy, graph, opts, converter=None, prefix=None, master=None, master_sink=None):
    """Queue one graph and return the stored WebP bytes. Calls master_sink(png) if the graph saves
    a master under `master`."""
    tries = 0
    while True:
        pid = with_comfy(opts, comfy.queue_prompt, graph)
        run_clock = pend_clock = 0.0
        missing = 0
        last = time.monotonic()
        while True:
            time.sleep(opts.poll)
            now = time.monotonic()
            dt, last = now - last, now
            h = with_comfy(opts, comfy.history, pid)
            if h:
                err = history_error(h)
                if err:
                    raise ItemFailed(err)
                return collect(comfy, h, graph, opts, converter, prefix, master, master_sink)
            state = with_comfy(opts, comfy.queue_state, pid)
            if state is None:
                missing += 1
                if missing >= 2:
                    break  # lost: ComfyUI restarted under it
                run_clock += dt
            elif state == "pending":
                missing = 0
                pend_clock += dt
                if pend_clock > opts.queue_wait:
                    with_comfy(opts, comfy.delete_pending, pid)
                    raise ItemFailed("stuck in the queue", "stuck")
                continue
            else:
                missing = 0
                run_clock += dt
            if run_clock > opts.timeout:
                # Never interrupted: whatever it produces later is ignored.
                raise ItemFailed("timeout", "timeout")
        tries += 1
        if tries > opts.retries:
            raise ItemFailed("lost")


def collect(comfy, h, graph, opts, converter, prefix, master, master_sink):
    ids = nodes_with_prefix(graph, prefix) if prefix is not None else []
    im = pick_image(h, ids) if ids else first_image(h)
    if im is None:
        raise ItemFailed("no image in the history entry; an identical graph may have been answered "
                         "from ComfyUI's cache, re-roll with --seed-offset")
    data = with_comfy(opts, comfy.view, im, opts.quality)
    if not is_webp(data):
        if converter is None:
            raise ItemFailed("ComfyUI did not return WebP and cwebp is not installed")
        try:
            data = converter(data, opts.quality)
        except (OSError, subprocess.CalledProcessError) as e:
            raise ItemFailed(f"converting to WebP failed: {e}")
        if not is_webp(data):
            raise ItemFailed("the converter did not produce WebP")
    if master is not None and master_sink is not None:
        mid = nodes_with_prefix(graph, master)
        mim = pick_image(h, mid) if mid else None
        if mim is not None:
            master_sink(with_comfy(opts, comfy.view, mim, None))
    return data


# ---------- preflight ----------

def choices_of(spec):
    if not isinstance(spec, list) or not spec:
        return None
    if isinstance(spec[0], list):
        return spec[0]
    if spec[0] == "COMBO" and len(spec) > 1 and isinstance(spec[1], dict) and isinstance(spec[1].get("options"), list):
        return spec[1]["options"]
    return None


def preflight(comfy, opts, template_set):
    stats = with_comfy(opts, comfy.system_stats)
    sysinfo = stats.get("system") or {}
    dev = (stats.get("devices") or [{}])[0]
    info = {"comfyui_version": sysinfo.get("comfyui_version"), "pytorch_version": sysinfo.get("pytorch_version"),
            "device": dev.get("name"), "vram_total": dev.get("vram_total")}
    print(f"ComfyUI {info['comfyui_version']}, PyTorch {info['pytorch_version']}, {info['device']}, "
          f"{(info['vram_total'] or 0) / 2**30:.1f} GiB")
    missing, problems = [], []
    for cls in sorted({n["class_type"] for n in template_set.values()}):
        oi = with_comfy(opts, comfy.object_info, cls)
        if not oi or cls not in oi:
            missing.append(cls)
            continue
        inputs = oi[cls].get("input") or {}
        specs = {**(inputs.get("required") or {}), **(inputs.get("optional") or {})}
        for nid, node in template_set.items():
            if node["class_type"] != cls:
                continue
            for k, v in (node.get("inputs") or {}).items():
                if not isinstance(v, str) or PLACEHOLDER.search(v):
                    continue
                ch = choices_of(specs.get(k))
                if ch is not None and v not in ch:
                    problems.append(f"node {nid} ({cls}) input {k}: {v!r} is not installed; choices: "
                                    + ", ".join(map(str, ch[:20])))
    if missing:
        raise UsageError("ComfyUI does not have these node classes: " + ", ".join(missing))
    if problems:
        raise UsageError("\n".join(problems))
    return info


# ---------- manifest, files ----------

def write_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix="." + path.name + ".")
    with os.fdopen(fd, "wb") as f:
        f.write(data)
    # mkstemp makes 0600; the images are copied to a server that may read them as another user.
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)


def load_manifest(out):
    p = out / "manifest.json"
    if p.exists():
        try:
            m = json.loads(p.read_text())
            if isinstance(m, dict) and isinstance(m.get("items"), dict):
                return m
        except ValueError:
            raise UsageError(f"{p} is not valid JSON; move it aside")
    return {"version": 1, "comfy": None, "items": {}}


def save_manifest(out, m):
    write_atomic(out / "manifest.json", (json.dumps(m, indent=1, sort_keys=True) + "\n").encode())


def up_to_date(out, entry, ph, wh):
    if not entry or entry.get("status") != "done":
        return False
    if entry.get("prompt_hash") != ph or entry.get("workflow_hash") != wh:
        return False
    f = out / (entry.get("file") or "")
    return f.is_file() and f.stat().st_size > 0


# ---------- sample, contact sheet ----------

def pick_sample(groups, n):
    buckets = {}
    for g in groups:
        buckets.setdefault(kind_key(g.lead), []).append(g)
    keys = sorted(buckets)
    for k in keys:
        buckets[k].sort(key=lambda g: g.lead.number)
    out, i = [], 0
    while len(out) < n and any(i < len(buckets[k]) for k in keys):
        for k in keys:
            if i < len(buckets[k]) and len(out) < n:
                out.append(buckets[k][i])
        i += 1
    return sorted(out, key=lambda g: g.lead.number)


def write_contact_sheet(out, groups, manifest, style):
    e = html.escape
    items = manifest.get("items", {})
    sections, failed = {}, []
    for g in groups:
        ent = items.get(str(g.lead.number)) or {}
        if ent.get("status") == "done":
            sections.setdefault(kind_key(g.lead), []).append((g, ent))
        elif ent.get("status") == "failed":
            failed.append((g, ent))
    parts = ["<!doctype html><html><head><meta charset=\"utf-8\"><title>item art</title><style>",
             "body{background:#22262b;color:#d8dade;font:13px system-ui,sans-serif;margin:16px}",
             "h2{font-size:15px;margin:20px 0 8px}.grid{display:flex;flex-wrap:wrap;gap:10px}",
             "figure{margin:0;width:200px}img{width:200px;height:200px;display:block;background:#1a1d21}",
             "figcaption{padding:4px 0}small{color:#9aa0a8}table{border-collapse:collapse}",
             "td,th{border:1px solid #3a3f46;padding:4px 8px;text-align:left}</style></head><body>",
             f"<h1>Item art: {sum(len(v) for v in sections.values())} images</h1>"]
    for k in sorted(sections):
        parts.append(f"<h2>{e(k)}</h2><div class=\"grid\">")
        for g, ent in sections[k]:
            more = f" <small>+{len(g.members) - 1} more</small>" if len(g.members) > 1 else ""
            pos, _ = build_prompt(style, g.lead)
            parts.append(f"<figure title=\"{e(ent.get('prompt') or pos)}\"><img src=\"items/{g.lead.number}.webp\" "
                         f"width=\"200\" height=\"200\" loading=\"lazy\" alt=\"{e(g.lead.name)}\">"
                         f"<figcaption>{e(g.lead.name)} <small>#{g.lead.number}</small>{more}</figcaption></figure>")
        parts.append("</div>")
    if failed:
        parts.append("<h2>Failed</h2><table><tr><th>item</th><th>error</th></tr>")
        for g, ent in failed:
            parts.append(f"<tr><td>{e(g.lead.name)} #{g.lead.number}</td><td>{e(str(ent.get('error')))}</td></tr>")
        parts.append("</table>")
    parts.append("</body></html>\n")
    write_atomic(out / "contact.html", "".join(parts).encode())


# ---------- main ----------

def parse_args(argv):
    ap = argparse.ArgumentParser(description="Generate item art with ComfyUI.")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--touchstone", metavar="URL", help="read URL/api/items (a server that includes A-001b)")
    src.add_argument("--db", metavar="PATH", help="read the live database file or a copy, read-only")
    ap.add_argument("--comfy", default="http://127.0.0.1:8188", metavar="URL", help="ComfyUI")
    ap.add_argument("--out", default=os.path.expanduser("~/touchstone-art"), metavar="DIR")
    ap.add_argument("--workflow", default=str(HERE / "workflow.json"), metavar="FILE")
    ap.add_argument("--style", default=str(HERE / "style.json"), metavar="FILE")
    ap.add_argument("--set", action="append", default=[], metavar="KEY=VALUE")
    ap.add_argument("--all", action="store_true", help="also items without a description")
    ap.add_argument("--skip-types", default="3,9", metavar="LIST", help="item types left out (default 3,9)")
    ap.add_argument("--only", metavar="LIST", help="item numbers or ranges, e.g. 12,40-45")
    ap.add_argument("--sample", type=int, metavar="N", help="a spread of N groups; implies --contact-sheet")
    ap.add_argument("--contact-sheet", action="store_true")
    ap.add_argument("--dry-run", action="store_true", help="print the prompts only")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--seed-offset", type=int, default=0)
    ap.add_argument("--width", type=int, default=1024)
    ap.add_argument("--height", type=int, default=1024)
    ap.add_argument("--size", type=int, default=384)
    ap.add_argument("--quality", type=int, default=80)
    ap.add_argument("--timeout", type=float, default=600.0, metavar="SECONDS")
    ap.add_argument("--queue-wait", type=float, default=3600.0, metavar="SECONDS")
    ap.add_argument("--poll", type=float, default=1.0, metavar="SECONDS")
    ap.add_argument("--retries", type=int, default=2)
    ap.add_argument("--comfy-wait", type=float, default=300.0, metavar="SECONDS")
    ap.add_argument("--no-preflight", action="store_true")
    return ap.parse_args(argv)


def inside(path, root):
    try:
        path.relative_to(root)
        return True
    except ValueError:
        return False


def main(argv=None, converter="auto"):
    try:
        opts = parse_args(argv)
    except SystemExit as e:
        return 0 if e.code == 0 else 2
    try:
        return run(opts, default_converter() if converter == "auto" else converter)
    except UsageError as e:
        print(f"item_art: {e}", file=sys.stderr)
        return 2
    except ComfyGone as e:
        print(f"item_art: {e}", file=sys.stderr)
        return 3


def run(opts, converter):
    out = Path(os.path.expanduser(opts.out)).resolve()
    if inside(out, REPO):
        raise UsageError(f"--out {out} is inside the repository; the generator never writes there "
                         "(copy a finished run's items/*.webp into art/items/ by hand)")
    sets = {}
    for kv in opts.set:
        if "=" not in kv:
            raise UsageError(f"--set wants KEY=VALUE, got {kv!r}")
        k, v = kv.split("=", 1)
        sets[k] = typed(v)
    style = load_style(opts.style)
    template = load_workflow(opts.workflow)
    template_set = fill_workflow(template, sets, partial=True)
    wh = workflow_hash(template_set)

    items = load_items_db(opts.db) if opts.db else load_items_touchstone(opts.touchstone)
    with_desc = sum(1 for i in items if i.description is not None)
    selected = select_items(items, opts.all, parse_types(opts.skip_types))
    groups = group_items(selected)
    print(f"items {len(items)}, with a description {with_desc}, after the type cuts {len(selected)}, "
          f"groups {len(groups)}")
    # `is not None`: an empty --only list or --sample 0 selects nothing, not everything.
    if opts.only is not None:
        groups = only_groups(groups, parse_numbers(opts.only))
    if opts.sample is not None:
        groups = pick_sample(groups, opts.sample)

    def values(g):
        pos, neg = build_prompt(style, g.lead)
        return {"PROMPT": pos, "NEGATIVE": neg, "SEED": g.lead.number + opts.seed_offset,
                "PREFIX": f"touchstone-art/{g.lead.number}", "MASTER": f"touchstone-art/masters/{g.lead.number}",
                "WIDTH": opts.width, "HEIGHT": opts.height, "SIZE": opts.size, **sets}

    # Fail on an unfilled placeholder before anything is queued.
    unknown = placeholders(template_set) - set(BUILTIN)
    if unknown:
        raise UsageError("placeholders with no value: " + ", ".join("${%s}" % u for u in sorted(unknown)))

    if opts.dry_run:
        for g in groups:
            v = values(g)
            print(f"#{g.lead.number} seed {v['SEED']} members {','.join(map(str, g.members))}")
            print(f"  {v['PROMPT']}")
        print(f"groups {len(groups)}, items {sum(len(g.members) for g in groups)}")
        return 0

    comfy = Comfy(opts.comfy)
    info = None if opts.no_preflight else preflight(comfy, opts, fill_workflow(template_set, values(groups[0]))
                                                    if groups else template_set)
    manifest = load_manifest(out)
    if info is not None:
        manifest["comfy"] = info
    elif "comfy" not in manifest:
        manifest["comfy"] = None
    ents = manifest["items"]
    (out / "items").mkdir(parents=True, exist_ok=True)

    todo = []
    counts = {"done": 0, "copied": 0, "skipped": 0, "failed": 0}
    for g in groups:
        v = values(g)
        ph = prompt_hash(v["PROMPT"], v["NEGATIVE"], opts.width, opts.height, opts.size, opts.quality)
        fresh = [n for n in g.members if up_to_date(out, ents.get(str(n)), ph, wh)]
        if not opts.force and len(fresh) == len(g.members):
            counts["skipped"] += len(g.members)
        elif not opts.force and g.lead.number in fresh:
            data = (out / ents[str(g.lead.number)]["file"]).read_bytes()
            for n in g.members:
                if n in fresh:
                    continue
                write_atomic(out / "items" / f"{n}.webp", data)
                ents[str(n)] = {"status": "done", "file": f"items/{n}.webp", "lead": g.lead.number,
                                "seed": ents[str(g.lead.number)].get("seed"), "prompt_hash": ph,
                                "workflow_hash": wh, "bytes": len(data)}
                counts["copied"] += 1
            counts["skipped"] += len(fresh)
            save_manifest(out, manifest)
        else:
            todo.append((g, v, ph))

    times, streak_slow, streak_rej = [], 0, 0
    for k, (g, v, ph) in enumerate(todo, 1):
        graph = fill_workflow(template_set, v)
        master_path = out / "masters" / f"{g.lead.number}.png"
        wrote_master = []

        def keep_master(png, path=master_path, flag=wrote_master):
            write_atomic(path, png)
            flag.append(True)
        t0 = time.monotonic()
        try:
            data = generate(comfy, graph, opts, converter, prefix=v["PREFIX"], master=v["MASTER"],
                            master_sink=keep_master)
        except ItemFailed as e:
            for n in g.members:
                ents[str(n)] = {"status": "failed", "lead": g.lead.number, "error": str(e),
                                "prompt_hash": ph, "workflow_hash": wh}
            counts["failed"] += len(g.members)
            save_manifest(out, manifest)
            print(f"[{k}/{len(todo)}] #{g.lead.number} {g.lead.name} failed: {e}", flush=True)
            streak_rej = 0
            streak_slow = streak_slow + 1 if e.kind in ("timeout", "stuck") else 0
            if streak_slow >= 3:
                raise ComfyGone("ComfyUI is not finishing prompts")
            continue
        except Rejected as e:
            for n in g.members:
                ents[str(n)] = {"status": "failed", "lead": g.lead.number, "error": f"rejected: {e}",
                                "prompt_hash": ph, "workflow_hash": wh}
            counts["failed"] += len(g.members)
            save_manifest(out, manifest)
            print(f"[{k}/{len(todo)}] #{g.lead.number} {g.lead.name} rejected: {e}", flush=True)
            streak_rej += 1
            streak_slow = 0
            if streak_rej >= 3:
                raise UsageError("ComfyUI rejects the workflow: " + str(e))
            continue
        except ComfyGone:
            save_manifest(out, manifest)
            raise
        secs = round(time.monotonic() - t0, 1)
        streak_slow = streak_rej = 0
        for n in g.members:
            write_atomic(out / "items" / f"{n}.webp", data)
            ent = {"status": "done", "file": f"items/{n}.webp", "lead": g.lead.number, "seed": v["SEED"],
                   "prompt_hash": ph, "workflow_hash": wh, "bytes": len(data)}
            if n == g.lead.number:
                ent.update(prompt=v["PROMPT"], seconds=secs)
                if wrote_master:
                    ent["master"] = f"masters/{g.lead.number}.png"
            ents[str(n)] = ent
        counts["done"] += 1
        counts["copied"] += len(g.members) - 1
        save_manifest(out, manifest)
        times.append(secs)
        left = sum(times) / len(times) * (len(todo) - k)
        print(f"[{k}/{len(todo)}] #{g.lead.number} {g.lead.name} {secs}s, about "
              f"{int(left // 3600)}h{int(left % 3600 // 60):02d}m left", flush=True)

    save_manifest(out, manifest)
    if opts.contact_sheet or opts.sample is not None:
        write_contact_sheet(out, groups, manifest, style)
    print(f"done {counts['done']}, copied {counts['copied']}, skipped {counts['skipped']}, "
          f"failed {counts['failed']}")
    return 1 if counts["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())

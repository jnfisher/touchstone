"""A fake ComfyUI and a fake touchstone on 127.0.0.1, port 0, for item_art's tests.

All item names and descriptions used with these are invented.
"""
import itertools
import json
import os
import sqlite3
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class _Quiet(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class _Server:
    def __init__(self, handler):
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.httpd.owner = self
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        threading.Thread(target=self.httpd.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True).start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def _seed(graph):
    for node in graph.values():
        if "seed" in (node.get("inputs") or {}):
            return node["inputs"]["seed"]
    return None


class FakeComfy(_Server):
    """Routes of the ComfyUI API the tool uses. Knobs are plain attributes."""

    def __init__(self):
        self.requests = []  # (method, path, body)
        self.prompts = {}  # id -> dict(graph, text, polls, lost, state)
        self.reject_marker = None  # text in a prompt -> 400
        self.error_marker = None  # text in a prompt -> execution_error
        self.forever_marker = None  # text in a prompt -> runs forever
        self.pending_marker = None  # text in a prompt -> pending forever
        self.lose_next = 0  # forget this many newly queued prompts
        self.png = False  # /view answers PNG even with preview=webp
        self.cut_views = 0  # this many /view answers promise more bytes than they send
        self.garbage_stats = False  # /system_stats answers 200 with a body that is not JSON
        self.unknown_classes = set()
        self.choices = {}  # class -> {input: [choices]}
        self.polls_to_finish = 2
        self._ids = itertools.count(1)
        self._lock = threading.Lock()
        super().__init__(_ComfyHandler)

    def queued(self):
        return [(m, p, b) for m, p, b in self.requests if m == "POST" and p == "/prompt"]

    def queued_seeds(self):
        return [_seed(b["prompt"]) for _, _, b in self.queued()]


class _ComfyHandler(_Quiet):
    def _fake(self):
        return self.server.owner

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n)) if n else None

    def do_GET(self):
        f = self._fake()
        url = urllib.parse.urlparse(self.path)
        f.requests.append(("GET", url.path, url.query))
        if url.path == "/system_stats" and f.garbage_stats:
            return self._send(200, b"<html>starting</html>", "text/html")
        if url.path == "/system_stats":
            return self._send(200, {"system": {"comfyui_version": "9.9.9", "pytorch_version": "0.0+fake"},
                                    "devices": [{"name": "fake gpu", "type": "cuda", "vram_total": 2**34}]})
        if url.path.startswith("/object_info/"):
            cls = urllib.parse.unquote(url.path[len("/object_info/"):])
            if cls in f.unknown_classes:
                return self._send(200, {})
            req = {k: [v] for k, v in f.choices.get(cls, {}).items()}
            return self._send(200, {cls: {"input": {"required": req}, "output_node": False}})
        if url.path == "/queue":
            with f._lock:
                running, pending = [], []
                for i, (pid, p) in enumerate(f.prompts.items()):
                    if p["lost"] or p["state"] == "done":
                        continue
                    (pending if p["state"] == "pending" else running).append([i, pid, {}, {}, []])
            return self._send(200, {"queue_running": running, "queue_pending": pending})
        if url.path.startswith("/history/"):
            pid = url.path[len("/history/"):]
            with f._lock:
                p = f.prompts.get(pid)
                if not p or p["lost"] or p["state"] in ("pending", "forever"):
                    return self._send(200, {})
                p["polls"] += 1
                if p["polls"] < f.polls_to_finish:
                    return self._send(200, {})
                p["state"] = "done"
            if f.error_marker and f.error_marker in p["text"]:
                entry = {"outputs": {}, "status": {"status_str": "error", "completed": False, "messages": [
                    ["execution_start", {}], ["execution_error", {"exception_message": "fake sampler blew up"}]]}}
                return self._send(200, {pid: entry})
            outputs = {}
            for nid, node in p["graph"].items():
                prefix = (node.get("inputs") or {}).get("filename_prefix")
                if node.get("class_type") == "SaveImage" and isinstance(prefix, str):
                    sub, base = os.path.split(prefix)
                    outputs[nid] = {"images": [{"filename": f"{base}_00001_.png", "subfolder": sub, "type": "output"}]}
            return self._send(200, {pid: {"outputs": outputs, "status": {"status_str": "success", "completed": True,
                                                                        "messages": []}}})
        if url.path == "/view":
            q = urllib.parse.parse_qs(url.query)
            name = q.get("subfolder", [""])[0] + "/" + q.get("filename", [""])[0]
            seed = None
            for p in f.prompts.values():
                for node in p["graph"].values():
                    pre = (node.get("inputs") or {}).get("filename_prefix")
                    if isinstance(pre, str) and name.startswith(pre + "_"):
                        seed = _seed(p["graph"])
            payload = f"seed={seed};file={name}".encode()
            if f.cut_views > 0:
                f.cut_views -= 1
                self.send_response(200)
                self.send_header("Content-Type", "image/webp")
                self.send_header("Content-Length", "1000")
                self.end_headers()
                self.wfile.write(b"RIFF")
                self.close_connection = True
                return None
            if "preview" in q and not f.png:
                return self._send(200, b"RIFF" + len(payload).to_bytes(4, "little") + b"WEBP" + payload, "image/webp")
            return self._send(200, b"\x89PNG\r\n\x1a\n" + payload, "image/png")
        self._send(404, {"error": "no route"})

    def do_POST(self):
        f = self._fake()
        body = self._body()
        f.requests.append(("POST", self.path, body))
        if self.path == "/prompt":
            graph = body["prompt"]
            text = json.dumps(graph)
            if f.reject_marker and f.reject_marker in text:
                return self._send(400, {"error": {"type": "prompt_outputs_failed_validation",
                                                  "message": "Prompt outputs failed validation", "details": ""},
                                        "node_errors": {"5": {"errors": [{"message": "Value not in list",
                                                                          "details": "fake detail"}]}}})
            pid = f"p{next(f._ids)}"
            with f._lock:
                state = "running"
                if f.pending_marker and f.pending_marker in text:
                    state = "pending"
                elif f.forever_marker and f.forever_marker in text:
                    state = "forever"
                lost = f.lose_next > 0
                if lost:
                    f.lose_next -= 1
                f.prompts[pid] = {"graph": graph, "text": text, "polls": 0, "lost": lost, "state": state}
            return self._send(200, {"prompt_id": pid, "number": 1, "node_errors": {}})
        if self.path == "/queue":
            with f._lock:
                for pid in (body or {}).get("delete", []):
                    if pid in f.prompts and f.prompts[pid]["state"] == "pending":
                        f.prompts[pid]["lost"] = True
            return self._send(200, {})
        self._send(404, {"error": "no route"})


class FakeTouchstone(_Server):
    def __init__(self, rows):
        self.rows = rows
        self.requests = []
        super().__init__(_TouchstoneHandler)


class _TouchstoneHandler(_Quiet):
    def do_GET(self):
        f = self.server.owner
        f.requests.append(self.path)
        if self.path == "/api/items":
            return self._send(200, f.rows)
        self._send(404, {"error": "no route"})


COLUMNS = ["number", "name", "item_type", "wpntype", "armtype", "worn",
           "desc0", "desc1", "desc2", "desc3", "desc4", "desc5"]


def make_db(path, rows):
    """An invented items table with only the columns item_art reads."""
    c = sqlite3.connect(path)
    c.execute("CREATE TABLE items (number INTEGER PRIMARY KEY, name TEXT, item_type INTEGER, wpntype INTEGER,"
              " armtype INTEGER, worn INTEGER, desc0 TEXT, desc1 TEXT, desc2 TEXT, desc3 TEXT, desc4 TEXT,"
              " desc5 TEXT)")
    for r in rows:
        c.execute(f"INSERT INTO items ({','.join(COLUMNS)}) VALUES ({','.join('?' * len(COLUMNS))})",
                  [r.get(k, 0 if k in ("item_type", "wpntype", "armtype", "worn") else "") for k in COLUMNS])
    c.commit()
    c.close()

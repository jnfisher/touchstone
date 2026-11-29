"""Tests against a fake ComfyUI; every name and description here is invented."""
import contextlib
import io
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
import fake_comfy  # noqa: E402
import item_art as ia  # noqa: E402

ROWS = [
    {"number": 2, "name": "puddle club", "item_type": 1, "wpntype": 0, "desc0": "A knobbly club of driftwood."},
    {"number": 3, "name": "gate sign", "item_type": 3, "desc0": "Painted letters on a plank."},
    {"number": 4, "name": "blank parchment", "item_type": 9, "desc0": "A sheet with nothing on it."},
    {"number": 5, "name": "tin cap", "item_type": 0, "worn": 2, "desc0": " A dented cap ", "desc1": "",
     "desc2": "of hammered tin."},
    {"number": 6, "name": "wobbly key", "item_type": 7, "desc0": "A key that bends."},
    {"number": 7, "name": "nameless lump", "item_type": 10},
    {"number": 9, "name": "plain robe", "item_type": 0, "worn": 11, "desc0": "A grey robe."},
    {"number": 11, "name": "plain robe", "item_type": 0, "worn": 11, "desc0": "A grey robe."},
    {"number": 12, "name": "plain robe", "item_type": 0, "worn": 11, "desc0": "A grey robe."},
]


def run_main(args, converter=None):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = ia.main(args, converter=converter)
    return code, out.getvalue(), err.getvalue()


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = self.tmp.name
        self.db = os.path.join(self.dir, "realm.db")
        self.out = os.path.join(self.dir, "art")
        self.rows = [dict(r) for r in ROWS]
        fake_comfy.make_db(self.db, self.rows)
        self.comfy = fake_comfy.FakeComfy()

    def tearDown(self):
        self.comfy.close()
        self.tmp.cleanup()

    def remake_db(self):
        os.remove(self.db)
        fake_comfy.make_db(self.db, self.rows)

    def args(self, *extra):
        return ["--db", self.db, "--comfy", self.comfy.url, "--out", self.out, "--poll", "0.01",
                "--comfy-wait", "0.05", *extra]

    def manifest(self):
        with open(os.path.join(self.out, "manifest.json")) as f:
            return json.load(f)

    def image(self, n):
        with open(os.path.join(self.out, "items", f"{n}.webp"), "rb") as f:
            return f.read()


class Items(Base):
    def test_join_description(self):
        self.assertEqual(ia.join_description([" a ", "", None, "b  c", "  "]), "a b  c")
        self.assertIsNone(ia.join_description(["", "  ", None]))

    def test_db_and_touchstone_give_the_same_items(self):
        from_db = ia.load_items_db(self.db)
        rows = [{"number": i.number, "name": i.name, "item_type": i.item_type, "weapon_type": i.weapon_type,
                 "armour_type": i.armour_type, "worn": i.worn, "description": i.description} for i in from_db]
        ts = fake_comfy.FakeTouchstone(rows)
        try:
            self.assertEqual(ia.load_items_touchstone(ts.url), from_db)
        finally:
            ts.close()
        self.assertEqual(from_db[3].description, "A dented cap of hammered tin.")

    def test_blob_columns_read_as_the_server_reads_them(self):
        c = sqlite3.connect(self.db)
        c.execute("UPDATE items SET desc0 = ? WHERE number = 6", (b"odd \xff text",))
        c.commit()
        c.close()
        key = [i for i in ia.load_items_db(self.db) if i.number == 6][0]
        self.assertEqual(key.description, "odd \ufffd text")

    def test_an_empty_selection_selects_nothing(self):
        for extra in (("--only", ""), ("--sample", "0")):
            code, out, _ = run_main(self.args("--dry-run", *extra))
            self.assertEqual(code, 0)
            self.assertIn("groups 0, items 0", out)

    def test_touchstone_without_descriptions_is_refused(self):
        ts = fake_comfy.FakeTouchstone([{"number": 1, "name": "x", "item_type": 1}])
        try:
            code, _, err = run_main(["--touchstone", ts.url, "--out", self.out, "--dry-run"])
        finally:
            ts.close()
        self.assertEqual(code, 2)
        self.assertIn("predates A-001b", err)

    def test_default_selection(self):
        items = ia.load_items_db(self.db)
        nums = [i.number for i in ia.select_items(items, False, {3, 9})]
        self.assertEqual(nums, [2, 5, 6, 9, 11, 12])
        self.assertIn(7, [i.number for i in ia.select_items(items, True, {3, 9})])
        self.assertEqual(len(ia.select_items(items, False, set())), 8)
        groups = ia.group_items(ia.select_items(items, False, {3, 9}))
        self.assertEqual([g.lead.number for g in ia.only_groups(groups, ia.parse_numbers("2,5-6"))], [2, 5, 6])
        code, out, _ = run_main(self.args("--dry-run"))
        self.assertEqual(code, 0)
        self.assertIn("items 9, with a description 8, after the type cuts 6, groups 4", out)

    def test_prompt_scaffolds(self):
        style = ia.load_style(os.path.join(HERE, "..", "style.json"))

        def item(t, w=0, worn=0, name="thing"):
            return ia.Item(1, name, t, w, 0, worn, "Desc.")
        self.assertIn("two-handed bladed weapon", ia.build_prompt(style, item(1, w=3))[0])
        self.assertIn("headgear", ia.build_prompt(style, item(0, worn=2))[0])
        self.assertIn("a key called", ia.build_prompt(style, item(7))[0])
        self.assertIn("a container called", ia.build_prompt(style, item(8))[0])
        self.assertIn("The object is called thing.", ia.build_prompt(style, item(42))[0])
        pos, neg = ia.build_prompt(style, item(7, name="odd {name} {0}"))
        self.assertIn("odd {name} {0}", pos)
        self.assertTrue(pos.startswith(style["prefix"]))
        self.assertTrue(pos.endswith("Desc."))
        self.assertEqual(neg, style["negative"])

    def test_describe_replaces_one_items_description(self):
        style = {"prefix": "P.", "negative": "", "scaffolds": {"other": "Called {name}."},
                 "describe": {"7": "Plain words."}}
        self.assertEqual(ia.build_prompt(style, ia.Item(7, "x", 0, 0, 0, 0, "Held in your hand."))[0],
                         "P. Called x. Plain words.")
        self.assertEqual(ia.build_prompt(style, ia.Item(8, "y", 0, 0, 0, 0, "Kept."))[0], "P. Called y. Kept.")
        bad = os.path.join(self.dir, "style.json")
        with open(bad, "w") as f:
            json.dump(dict(style, describe={"seven": "x"}), f)
        with self.assertRaises(ia.UsageError):
            ia.load_style(bad)


class Template(Base):
    def test_fill_workflow(self):
        t = {"1": {"class_type": "A", "inputs": {"seed": "${SEED}", "text": "${PROMPT}", "link": ["2", 0],
                                                  "name": "x-${KEY}-y", "w": "${W}", "f": "${F}", "s": "${S}"}}}
        g = ia.fill_workflow(t, {"SEED": 7, "PROMPT": 'a "quoted" \\ line\nbreak', "KEY": "k",
                                 "W": ia.typed("12"), "F": ia.typed("1.5"), "S": ia.typed("abc")})
        i = g["1"]["inputs"]
        self.assertEqual(i["seed"], 7)
        self.assertEqual(i["link"], ["2", 0])
        self.assertEqual(i["name"], "x-k-y")
        self.assertEqual((i["w"], i["f"], i["s"]), (12, 1.5, "abc"))
        self.assertEqual(t["1"]["inputs"]["seed"], "${SEED}")
        with self.assertRaises(ia.UsageError):
            ia.fill_workflow(t, {"SEED": 1})
        # The description arrives unchanged in what ComfyUI receives.
        self.rows[0]["desc0"] = 'A "club" \\ with\nlines.'
        self.remake_db()
        code, _, _ = run_main(self.args("--only", "2"))
        self.assertEqual(code, 0)
        sent = json.dumps(self.comfy.queued()[0][2])
        self.assertIn(json.dumps('A "club" \\ with\nlines.')[1:-1], sent)

    def test_ui_format_workflow_is_refused(self):
        p = os.path.join(self.dir, "ui.json")
        with open(p, "w") as f:
            json.dump({"nodes": [], "links": []}, f)
        code, _, err = run_main(self.args("--workflow", p))
        self.assertEqual(code, 2)
        self.assertIn("Export (API)", err)
        self.assertEqual(self.comfy.queued(), [])


class Runs(Base):
    def test_run_writes_webp_and_manifest(self):
        code, out, _ = run_main(self.args())
        self.assertEqual(code, 0, out)
        m = self.manifest()
        self.assertEqual(sorted(m["items"], key=int), ["2", "5", "6", "9", "11", "12"])
        self.assertEqual(m["comfy"]["comfyui_version"], "9.9.9")
        for n in (2, 5, 6, 9):
            self.assertTrue(ia.is_webp(self.image(n)))
            self.assertIn(f"seed={n};".encode(), self.image(n))
        e = m["items"]["2"]
        self.assertEqual((e["status"], e["lead"], e["seed"], e["file"]), ("done", 2, 2, "items/2.webp"))
        self.assertIn("prompt", e)
        # The master is the unscaled save, kept as PNG beside the images.
        self.assertEqual(e["master"], "masters/2.png")
        with open(os.path.join(self.out, "masters", "2.png"), "rb") as f:
            self.assertTrue(f.read().startswith(b"\x89PNG"))
        self.assertIn("done 4, copied 2, skipped 0, failed 0", out)

    def test_identical_descriptions_share_one_image(self):
        run_main(self.args())
        robes = [b for _, _, b in self.comfy.queued() if "plain robe" in json.dumps(b)]
        self.assertEqual(len(robes), 1)
        self.assertEqual(fake_comfy._seed(robes[0]["prompt"]), 9)
        self.assertEqual(self.image(9), self.image(11))
        self.assertEqual(self.image(9), self.image(12))
        m = self.manifest()["items"]
        self.assertEqual([m[k]["lead"] for k in ("9", "11", "12")], [9, 9, 9])

    def test_rerun_does_nothing(self):
        run_main(self.args())
        before = len(self.comfy.queued())
        code, out, _ = run_main(self.args())
        self.assertEqual(code, 0)
        self.assertEqual(len(self.comfy.queued()), before)
        self.assertIn("done 0, copied 0, skipped 6, failed 0", out)

    def test_changed_description_regenerates_only_that_item(self):
        run_main(self.args())
        before = len(self.comfy.queued())
        self.rows[4]["desc0"] = "A key that bends twice."
        self.remake_db()
        run_main(self.args())
        new = self.comfy.queued()[before:]
        self.assertEqual([fake_comfy._seed(b["prompt"]) for _, _, b in new], [6])

    def test_changed_workflow_regenerates_everything(self):
        run_main(self.args())
        before = len(self.comfy.queued())
        with open(os.path.join(HERE, "..", "workflow.json")) as f:
            w = json.load(f)
        for node in w.values():
            if node["class_type"] == "KSampler":
                node["inputs"]["steps"] = 10
        p = os.path.join(self.dir, "wf.json")
        with open(p, "w") as f:
            json.dump(w, f)
        run_main(self.args("--workflow", p))
        self.assertEqual(sorted(self.comfy.queued_seeds()[before:]), [2, 5, 6, 9])

    def test_new_member_is_copied_not_generated(self):
        run_main(self.args())
        before = len(self.comfy.queued())
        self.rows.append({"number": 15, "name": "plain robe", "item_type": 0, "worn": 11, "desc0": "A grey robe."})
        self.remake_db()
        code, out, _ = run_main(self.args())
        self.assertEqual(code, 0)
        self.assertEqual(len(self.comfy.queued()), before)
        self.assertEqual(self.image(15), self.image(9))
        self.assertEqual(self.manifest()["items"]["15"]["lead"], 9)
        self.assertIn("copied 1", out)

    def test_force_and_seed_offset(self):
        run_main(self.args())
        before = len(self.comfy.queued())
        run_main(self.args("--only", "6", "--force", "--seed-offset", "3"))
        self.assertEqual(self.comfy.queued_seeds()[before:], [9])
        self.assertEqual(self.manifest()["items"]["6"]["seed"], 9)
        # The offset is not hashed: a plain rerun keeps the re-rolled image.
        before = len(self.comfy.queued())
        run_main(self.args())
        self.assertEqual(len(self.comfy.queued()), before)

    def test_only_a_member_redoes_its_whole_group(self):
        run_main(self.args())
        old2 = self.image(2)
        before = len(self.comfy.queued())
        run_main(self.args("--only", "12", "--force", "--seed-offset", "1"))
        new = self.comfy.queued()[before:]
        self.assertEqual(len(new), 1)
        self.assertEqual(fake_comfy._seed(new[0][2]["prompt"]), 10)
        self.assertIn("plain robe", json.dumps(new[0][2]))
        for n in (9, 11, 12):
            self.assertIn(b"seed=10;", self.image(n))
        self.assertEqual(self.image(2), old2)


class Failures(Base):
    def test_failed_items_are_recorded_and_skipped(self):
        self.comfy.reject_marker = "puddle club"
        self.comfy.error_marker = "tin cap"
        code, _, _ = run_main(self.args("--only", "2,5,6"))
        self.assertEqual(code, 1)
        m = self.manifest()["items"]
        self.assertEqual(m["2"]["status"], "failed")
        self.assertIn("rejected", m["2"]["error"])
        self.assertEqual(m["5"]["status"], "failed")
        self.assertIn("fake sampler blew up", m["5"]["error"])
        self.assertEqual(m["6"]["status"], "done")
        self.assertTrue(ia.is_webp(self.image(6)))
        self.comfy.reject_marker = self.comfy.error_marker = None
        before = len(self.comfy.queued())
        code, _, _ = run_main(self.args("--only", "2,5,6"))
        self.assertEqual(code, 0)
        self.assertEqual(sorted(self.comfy.queued_seeds()[before:]), [2, 5])

    def test_three_rejections_stop_the_run(self):
        self.comfy.reject_marker = "Painterly"
        code, _, err = run_main(self.args())
        self.assertEqual(code, 2)
        self.assertIn("rejects the workflow", err)
        self.assertEqual(len(self.comfy.queued()), 3)

    def test_lost_prompt_is_queued_again(self):
        self.comfy.lose_next = 1
        code, _, _ = run_main(self.args("--only", "2"))
        self.assertEqual(code, 0)
        self.assertEqual(self.comfy.queued_seeds(), [2, 2])

    def test_timeout_fails_the_item_without_interrupting(self):
        self.comfy.forever_marker = "wobbly key"
        code, _, _ = run_main(self.args("--only", "6", "--timeout", "0.05"))
        self.assertEqual(code, 1)
        self.assertEqual(self.manifest()["items"]["6"]["error"], "timeout")
        paths = [(m, p) for m, p, _ in self.comfy.requests]
        self.assertNotIn(("POST", "/interrupt"), paths)
        self.assertNotIn(("POST", "/queue"), paths)

    def test_stuck_in_the_queue_is_removed_and_failed(self):
        self.comfy.pending_marker = "wobbly key"
        code, _, _ = run_main(self.args("--only", "6", "--queue-wait", "0.05"))
        self.assertEqual(code, 1)
        self.assertEqual(self.manifest()["items"]["6"]["error"], "stuck in the queue")
        deletes = [b for m, p, b in self.comfy.requests if (m, p) == ("POST", "/queue")]
        self.assertEqual(deletes, [{"delete": ["p1"]}])

    def test_three_timeouts_stop_the_run(self):
        self.comfy.forever_marker = "Painterly"
        code, _, err = run_main(self.args("--timeout", "0.05"))
        self.assertEqual(code, 3)
        self.assertIn("not finishing prompts", err)
        self.assertEqual(len(self.comfy.queued()), 3)
        self.assertEqual(len(self.manifest()["items"]), 3)

    def test_png_answer_uses_the_converter(self):
        self.comfy.png = True
        seen = []

        def conv(data, quality):
            seen.append(quality)
            return b"RIFF\x04\x00\x00\x00WEBPconv"
        code, _, _ = run_main(self.args("--only", "6"), converter=conv)
        self.assertEqual(code, 0)
        self.assertEqual(seen, [80])
        self.assertEqual(self.image(6), b"RIFF\x04\x00\x00\x00WEBPconv")

    def test_png_answer_without_a_converter_fails_the_item(self):
        self.comfy.png = True
        code, _, _ = run_main(self.args("--only", "6"), converter=None)
        self.assertEqual(code, 1)
        self.assertIn("cwebp is not installed", self.manifest()["items"]["6"]["error"])

    def test_preflight_names_a_missing_node_class(self):
        self.comfy.unknown_classes = {"UNETLoader"}
        code, _, err = run_main(self.args())
        self.assertEqual(code, 2)
        self.assertIn("UNETLoader", err)
        self.assertEqual(self.comfy.queued(), [])

    def test_preflight_names_a_value_not_installed(self):
        self.comfy.choices = {"UNETLoader": {"unet_name": ["other_model.safetensors"]}}
        code, _, err = run_main(self.args())
        self.assertEqual(code, 2)
        self.assertIn("unet_name", err)
        self.assertIn("other_model.safetensors", err)
        self.assertEqual(self.comfy.queued(), [])

    def test_a_proxy_in_the_environment_is_not_used(self):
        dead = {"http_proxy": "http://127.0.0.1:9", "HTTP_PROXY": "http://127.0.0.1:9", "no_proxy": "", "NO_PROXY": ""}
        with mock.patch.dict(os.environ, dead):
            code, _, _ = run_main(self.args())
        self.assertEqual(code, 0)
        self.assertTrue(self.comfy.queued())
        # urllib caches its default opener, so the run above cannot tell on its own: the tool's opener
        # must hold no proxy handler and must refuse a redirect.
        import urllib.request
        kinds = [type(h) for h in ia._OPENER.handlers]
        self.assertNotIn(urllib.request.ProxyHandler, kinds)
        self.assertIn(ia._NoRedirect, kinds)
        self.assertNotIn(urllib.request.HTTPRedirectHandler, kinds)

    def test_a_body_cut_short_is_asked_for_again(self):
        self.comfy.cut_views = 1
        code, _, _ = run_main(self.args("--comfy-wait", "5"))
        self.assertEqual(code, 0)
        self.assertEqual(self.comfy.cut_views, 0)
        self.assertTrue(ia.is_webp(self.image(2)))

    def test_an_answer_that_is_not_json_counts_as_down(self):
        self.comfy.garbage_stats = True
        code, _, err = run_main(self.args())
        self.assertEqual(code, 3)
        self.assertIn("unreachable", err)

    def test_no_image_points_at_the_seed_offset(self):
        with self.assertRaises(ia.ItemFailed) as e:
            ia.collect(None, {"outputs": {}}, {}, None, None, None, None, None)
        self.assertIn("--seed-offset", str(e.exception))

    def test_unreachable_comfy_is_exit_3(self):
        url = self.comfy.url
        self.comfy.close()
        self.comfy = fake_comfy.FakeComfy()  # for tearDown
        code, _, err = run_main(["--db", self.db, "--comfy", url, "--out", self.out, "--poll", "0.01",
                                 "--comfy-wait", "0.05"])
        self.assertEqual(code, 3)
        self.assertIn("unreachable", err)


class Output(Base):
    def test_sample_is_a_spread_and_writes_the_contact_sheet(self):
        self.rows.append({"number": 20, "name": "<b>bold</b> blade", "item_type": 1, "wpntype": 2,
                          "desc0": "A blade with a tag."})
        self.remake_db()
        groups = ia.group_items(ia.select_items(ia.load_items_db(self.db), False, {3, 9}))
        picked = ia.pick_sample(groups, 4)
        self.assertEqual(len({ia.kind_key(g.lead) for g in picked}), 4)
        code, _, _ = run_main(self.args("--sample", "5"))
        self.assertEqual(code, 0)
        with open(os.path.join(self.out, "contact.html")) as f:
            page = f.read()
        for name in ("puddle club", "tin cap", "wobbly key", "plain robe"):
            self.assertIn(name, page)
        self.assertIn("&lt;b&gt;bold&lt;/b&gt; blade", page)
        self.assertNotIn("<b>bold", page)
        self.assertIn("+2 more", page)

    def test_dry_run_contacts_no_comfy(self):
        code, out, _ = run_main(self.args("--dry-run"))
        self.assertEqual(code, 0)
        self.assertIn("#9 seed 9 members 9,11,12", out)
        self.assertEqual(self.comfy.requests, [])
        self.assertFalse(os.path.exists(self.out))

    def test_out_inside_the_repository_is_refused(self):
        code, _, err = run_main(self.args("--out", os.path.join(HERE, "art"), "--dry-run"))
        self.assertEqual(code, 2)
        self.assertIn("inside the repository", err)

    def test_committed_files_keep_the_contract(self):
        ia.load_style(os.path.join(HERE, "..", "style.json"))
        w = ia.load_workflow(os.path.join(HERE, "..", "workflow.json"))
        names = ia.placeholders(w)
        self.assertTrue({"PROMPT", "SEED"} <= names)
        scales = [n for n in w.values() if n["class_type"] == "ImageScale"]
        self.assertTrue(scales)
        self.assertEqual((scales[0]["inputs"]["width"], scales[0]["inputs"]["height"]), ("${SIZE}", "${SIZE}"))
        for n in names:
            self.assertTrue(n in ia.BUILTIN or n.isupper(), n)


if __name__ == "__main__":
    unittest.main()

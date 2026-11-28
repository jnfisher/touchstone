//! The typed fields of `/api/detail/{kind}/{n}` against the MME text of the same response. The text
//! is pinned to the oracle in `panes.rs`; here every typed field is pinned to that text (or to the
//! record), so the two cannot drift apart. Fixtures: fixtures/rules/item_detail.json (PullItemDetail)
//! and misc_detail.json (spell and shop detail).

use axum::http::StatusCode;
use serde_json::{Value, json};
use touchstone_model::{Item, World};
use touchstone_rules::detail::item::{compare_armour, compare_weapons};

use crate::panes::{call, case, character, fixture, fixture_world, misc_app, router};

fn arr(v: &Value) -> &Vec<Value> {
    v.as_array().unwrap_or_else(|| panic!("not an array: {v}"))
}

fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_else(|| panic!("not a string: {v}"))
}

fn int(v: &Value) -> i64 {
    v.as_i64().unwrap_or_else(|| panic!("not an integer: {v}"))
}

fn num(v: &Value) -> f64 {
    v.as_f64().unwrap_or_else(|| panic!("not a number: {v}"))
}

/// The row of a kind, when the pane has one.
fn row<'a>(pane: &'a Value, kind: &str) -> Option<&'a Value> {
    arr(&pane["rows"]).iter().find(|r| r["kind"] == kind)
}

fn row_value<'a>(pane: &'a Value, kind: &str) -> Option<&'a str> {
    row(pane, kind).map(|r| text(&r["value"]))
}

/// The item panes of a case of item_detail.json: every key of its PullItemDetail step, asked for
/// as the step asks (`with_character`: the case's character with the global filter on).
struct Panes {
    world: World,
    panes: Vec<(i32, Value)>,
}

async fn item_panes(id: &str, with_character: bool) -> Panes {
    item_panes_filtered(id, with_character, None).await
}

/// As [`item_panes`]; `filter` is the filter bar's own values, sent in place of the character's.
async fn item_panes_filtered(id: &str, with_character: bool, filter: Option<Value>) -> Panes {
    let fx = fixture("item_detail");
    let dat = fx["header"]["setup"]["forms"]["frmMain"]["lblDatVer"]["Caption"]
        .as_str()
        .unwrap_or("")
        .to_owned();
    let app = router(fixture_world(&fx["header"]["data"], &dat));
    let c = case(&fx, id);
    let step = arr(&c["inputs"]["steps"])
        .iter()
        .find(|s| s["call"] == "PullItemDetail")
        .unwrap();
    let mut body = json!({
        "attack_type": step["args"][2],
        "full_details": step["args"][3],
    });
    if with_character {
        body["character"] = character(&fx, c);
        body["global_filter"] = json!({"use_character": true, "min_item_level": 0});
    }
    if let Some(filter) = filter {
        body["global_filter"] = filter;
    }
    let mut panes = Vec::new();
    for key in arr(&step["rows"]["keys"]) {
        let n = int(key) as i32;
        let (status, got) = call(&app, &format!("/api/detail/items/{n}"), Some(&body)).await;
        assert_eq!(status, StatusCode::OK, "{id} item {n}: {got}");
        panes.push((n, got));
    }
    Panes {
        world: fixture_world(&fx["header"]["data"], &dat),
        panes,
    }
}

/// A number as VB's `CStr` writes it where the texts print one: no trailing ".0".
fn vb(n: f64) -> String {
    format!("{n}")
}

/// The summary row rebuilt from the typed fields, as PullItemDetail words it for a weapon and for
/// armour with full details.
fn summary(item: &Value) -> String {
    let mut t = match (&item["weapon"], &item["damage"]) {
        (Value::Null, _) => format!("Armour Type: {}", text(&item["armour_type"]["label"])),
        (w, d) => format!(
            "Min/Max Hit: {}/{}, Speed: {}",
            d["min_hit"], d["max_hit"], w["speed"]
        ),
    };
    if int(&item["level_req"]) > 0 {
        t.push_str(&format!(", LVL Req: {}", item["level_req"]));
    }
    if let Some(w) = item["weapon"].as_object()
        && int(&w["str_req"]) > 0
    {
        t.push_str(&format!(", STR Req: {}", w["str_req"]));
    }
    let (ac, dr) = (num(&item["ac"]), num(&item["dr"]));
    if ac + dr > 0.0 {
        t.push_str(&format!(", AC/DR: {}/{}", vb(ac.ceil()), vb(dr)));
    }
    if int(&item["accuracy"]) > 0 {
        t.push_str(&format!(", Accy: {}", item["accuracy"]));
    }
    if let Some(w) = item["weapon"].as_object() {
        let bs = int(&w["bs_accuracy"]);
        t.push_str(&if bs > 0 {
            format!(", BS: {bs}")
        } else {
            ", BS: No".to_owned()
        });
    }
    if int(&item["limit"]) > 0 {
        t.push_str(&format!(", Limit: {}", item["limit"]));
    }
    t
}

/// The weapon-damage row rebuilt from `item.damage`, part by part as PullItemDetail prints it.
fn damage_text(d: &Value) -> String {
    let mut w = format!(
        "{}/round @ {} swings w/{}% hit chance",
        d["per_round"],
        vb(num(&d["swings"])),
        d["hit_chance"]
    );
    if d["forced_stealth"] == true {
        w.push_str(" (forced race stealth)");
    }
    w.push_str(&format!(" - Avg Hit: {}", d["avg_hit"]));
    if let Some(c) = d["crit"].as_object() {
        w.push_str(&format!(
            ", Avg/Max Crit: {}/{} ({}%",
            c["avg"], c["max"], c["chance"]
        ));
        if int(&c["quick_and_deadly"]) > 0 {
            w.push_str(&format!(" w/{}qnd", c["quick_and_deadly"]));
        }
        w.push(')');
    }
    if let Some(e) = d["extra"].as_object() {
        w.push_str(&format!(", Avg Extra: {}", e["avg_hit"]));
        if e["avg_hit"] != e["avg_swing"] {
            w.push_str(&format!(" (avg {}/swing)", e["avg_swing"]));
        }
    }
    if let Some(f) = d["first_round"].as_object() {
        w.push_str(&format!(
            " - 1st Round: {} dmg @ {} swings",
            f["damage"], f["swings"]
        ));
    }
    w
}

/// Each entry of a restriction row starts with the name of the typed entry at the same place.
fn names_lead_the_row(what: &str, pane: &Value, kind: &str, list: &Value) {
    let entries: Vec<&str> =
        row_value(pane, kind).map_or_else(Vec::new, |v| v.split(", ").collect());
    let list = arr(list);
    assert_eq!(
        entries.len(),
        list.len(),
        "{what} {kind}: {entries:?} {list:?}"
    );
    for (entry, r) in entries.iter().zip(list) {
        assert!(
            entry.starts_with(text(&r["name"])),
            "{what} {kind}: {entry} {r}"
        );
    }
}

fn check_item(what: &str, record: &Item, pane: &Value) {
    let item = &pane["item"];
    assert!(arr(&pane["errors"]).is_empty(), "{what}: {pane}");

    // the record
    assert_eq!(pane["header"]["name"], record.name, "{what}");
    assert_eq!(pane["header"]["number"], record.number, "{what}");
    assert_eq!(pane["header"]["badges"][0]["id"], "type", "{what}");
    assert_eq!(
        pane["header"]["badges"][0]["label"], item["type"]["label"],
        "{what}"
    );
    assert_eq!(item["type"]["code"], record.item_type, "{what}");
    assert_eq!(item["weight"], record.encum, "{what}");
    assert_eq!(item["price"]["amount"], record.price, "{what}");
    assert_eq!(item["price"]["coin"]["code"], record.currency, "{what}");
    assert_eq!(item["in_game"], record.in_game, "{what}");
    assert_eq!(item["weapon"].is_object(), record.item_type == 1, "{what}");
    assert_eq!(
        item["armour_type"].is_object(),
        record.item_type == 0,
        "{what}"
    );
    assert_eq!(
        item["slot"].is_object(),
        record.item_type == 0 && record.worn > 0,
        "{what}"
    );
    if let Some(w) = item["weapon"].as_object() {
        assert_eq!(w["type"]["code"], record.weapon_type, "{what}");
        assert_eq!(
            (&w["min"], &w["max"]),
            (&json!(record.min), &json!(record.max)),
            "{what}"
        );
        assert_eq!(
            int(&w["hands"]),
            if matches!(record.weapon_type, 1 | 3) {
                2
            } else {
                1
            }
        );
    }

    // the flags and uses rows, rebuilt
    let f = &item["flags"];
    let flags: Vec<&str> = [
        ("not_getable", "Not Getable"),
        ("not_droppable", "Not Droppable"),
        ("destroys_on_death", "Destroys On Death"),
    ]
    .into_iter()
    .filter_map(|(key, word)| (f[key] == true).then_some(word))
    .collect();
    assert_eq!(
        row_value(pane, "flags").unwrap_or(""),
        flags.join(", "),
        "{what}"
    );
    let uses = item["uses"].as_object().map(|u| {
        let tail = if u["retained"] == true {
            "start/max"
        } else {
            "(destroys after uses)"
        };
        format!("{} {tail}", u["count"])
    });
    assert_eq!(row_value(pane, "uses"), uses.as_deref(), "{what}");

    // the summary row, rebuilt: speed, the requirements, AC/DR, accuracy, backstab and limit
    if let Some(got) = row_value(pane, "summary") {
        assert_eq!(got, summary(item), "{what}");
    }

    // the abilities row is the ability texts joined
    let abilities: Vec<&str> = arr(&item["abilities"])
        .iter()
        .map(|a| text(&a["text"]))
        .collect();
    assert_eq!(
        row_value(pane, "abilities").unwrap_or(""),
        abilities.join(", "),
        "{what}"
    );
    for a in arr(&item["abilities"]) {
        assert!(
            record
                .abilities
                .iter()
                .any(|s| a["ability"] == s.ability && a["value"] == s.value),
            "{what}: {a}"
        );
    }

    // each cast's effect and chance stand in the casts row, in order
    let casts = row_value(pane, "casts").unwrap_or("");
    let mut from = 0;
    for c in arr(&item["casts"]) {
        let needle = match c["chance"].as_i64() {
            Some(p) => format!(", {}, {p}%]", text(&c["effect"])),
            None => format!(", {}]", text(&c["effect"])),
        };
        let at = casts[from..]
            .find(&needle)
            .unwrap_or_else(|| panic!("{what}: {needle:?} not in {:?}", &casts[from..]));
        // the bracket opens with the spell's name
        let name = text(&c["spell"]["name"]);
        assert!(
            casts[from..from + at].contains(&format!("[{name}")),
            "{what}: {name}"
        );
        from += at + needle.len();
    }
    assert_eq!(
        arr(&item["casts"]).len(),
        record.abilities.iter().filter(|s| s.ability == 43).count(),
        "{what}"
    );

    names_lead_the_row(what, pane, "class_ok", &item["class_ok"]);
    names_lead_the_row(what, pane, "classes", &item["classes"]);
    names_lead_the_row(what, pane, "races", &item["races"]);
    names_lead_the_row(what, pane, "negates", &item["negates"]);

    // the weapon-damage row, rebuilt whole, and its label
    match row(pane, "weapon_damage") {
        None => assert!(item["damage"].is_null(), "{what}"),
        Some(r) => {
            let d = &item["damage"];
            assert_eq!(text(&r["value"]), damage_text(d), "{what}");
            let mut label = text(&d["attack"]["label"]).to_owned();
            if let Some(level) = d["at_level"].as_i64() {
                label.push_str(&format!(" (@lvl {level})"));
            }
            assert_eq!(text(&r["label"]), label, "{what}");
        }
    }
}

// Expected: the `rows` of the same response, which `item_panes_match_the_oracle_*` pin to
// fixtures/rules/item_detail.json (cases nochar-full and warrior-full).
#[tokio::test]
async fn item_facts_mirror_the_text() {
    for (id, with_character) in [("nochar-full", false), ("warrior-full", true)] {
        let p = item_panes(id, with_character).await;
        let (mut damaged, mut summaries, mut casting) = (0, 0, 0);
        for (n, pane) in &p.panes {
            let record = p.world.get_item(*n).unwrap();
            check_item(&format!("{id} item {n}"), record, pane);
            damaged += usize::from(pane["item"]["damage"].is_object());
            summaries += usize::from(row(pane, "summary").is_some());
            casting += arr(&pane["item"]["casts"]).len();
        }
        assert!(p.panes.len() > 30, "{id}: {}", p.panes.len());
        // the checks above are not vacuous
        assert!(
            damaged > 5 && summaries > 10 && casting > 0,
            "{id}: {damaged} {summaries} {casting}"
        );
    }
}

/// `changes` joined back as PullItemDetail joins the parts of a compare text.
fn joined(changes: &Value) -> String {
    arr(changes)
        .iter()
        .map(|c| match (text(&c["label"]), text(&c["text"])) {
            ("", t) => t.to_owned(),
            (l, "") => l.to_owned(),
            (l, t) => format!("{l}: {t}"),
        })
        .collect::<Vec<_>>()
        .join(" -- ")
}

// Expected: the pane's own `compare[i]` (pinned to the oracle text in panes.rs) and MME's
// CompareWeapons / CompareArmor tokens.
#[tokio::test]
async fn compare_blocks_are_tables() {
    let p = item_panes("warrior-full", true).await;
    let mut seen = 0;
    let mut tokens = 0;
    for (n, pane) in &p.panes {
        let record = p.world.get_item(*n).unwrap();
        let blocks = arr(&pane["item"]["compare"]);
        assert_eq!(blocks.len(), arr(&pane["compare"]).len(), "item {n}");
        for (block, cmp) in blocks.iter().zip(arr(&pane["compare"])) {
            seen += 1;
            let what = format!("item {n} against {}", block["against"]);
            let full = text(&block["text"]);
            assert_eq!(block["text"], cmp["text"], "{what}");
            assert_eq!(
                text(&cmp["label"]),
                format!("Compared to {}", text(&block["against"]["name"])),
                "{what}"
            );
            let other = p
                .world
                .get_item(int(&block["against"]["number"]) as i32)
                .unwrap();
            assert_eq!(block["against"]["name"], other.name, "{what}");
            let slot = int(&block["slot"]);
            assert!((0..20).contains(&slot), "{what}");

            for s in arr(&block["stats"]) {
                let (before, after, diff) = (num(&s["before"]), num(&s["after"]), num(&s["diff"]));
                assert!((after - before - diff).abs() < 1e-9, "{what}: {s}");
                let token = match text(&s["id"]) {
                    "speed" => "Speed: ",
                    "weight" => "Weight: ",
                    "accuracy" => "WepAccy: ",
                    "str_req" => "StrReq: ",
                    "limit" => "Limit: ",
                    _ => continue,
                };
                if diff != 0.0 {
                    tokens += 1;
                    assert!(
                        full.contains(&format!("{token}{diff:+}")),
                        "{what}: {s} in {full:?}"
                    );
                } else {
                    assert!(!full.contains(token), "{what}: {s} in {full:?}");
                }
            }
            // a kind is listed where MME prints "before -> after"
            for k in arr(&block["kinds"]) {
                let arrow = format!("{} -> {}", text(&k["before"]), text(&k["after"]));
                assert!(full.contains(&arrow), "{what}: {arrow}");
            }

            let prefix = if record.item_type == 1 {
                compare_weapons(record, other)
            } else {
                compare_armour(record, other)
            };
            let rest = joined(&block["changes"]);
            let glue = if prefix.is_empty() || rest.is_empty() {
                ""
            } else {
                ", "
            };
            assert_eq!(format!("{prefix}{glue}{rest}"), full, "{what}");
        }
    }
    assert!(seen > 0 && tokens > 0, "{seen} blocks, {tokens} tokens");
}

fn requirement<'a>(pane: &'a Value, id: &str) -> Option<&'a Value> {
    arr(&pane["item"]["requirements"])
        .iter()
        .find(|r| r["id"] == id)
}

// Expected: `usable` is ItemIsUsableByChar (ported in touchstone-rules gear.rs), which refuses an
// item on its level, class and alignment tests; the `notice` row is PullItemDetail's strength
// notice (fixtures/rules/item_detail.json case warrior-full).
#[tokio::test]
async fn requirements_follow_the_character() {
    let p = item_panes("warrior-full", true).await;
    let (mut unmet, mut noticed, mut judged) = (0, 0, 0);
    for (n, pane) in &p.panes {
        let item = &pane["item"];
        assert!(item["usable"].is_boolean(), "item {n}");
        for r in arr(&item["requirements"]) {
            let id = text(&r["id"]);
            assert_eq!(r["have"].is_null(), r["met"].is_null(), "item {n}: {r}");
            judged += usize::from(r["met"].is_boolean());
            if r["met"] == false && matches!(id, "level" | "max_level" | "class" | "alignment") {
                unmet += 1;
                assert_eq!(item["usable"], false, "item {n}: {r}");
            }
        }
        let record = p.world.get_item(*n).unwrap();
        assert_eq!(
            requirement(pane, "strength").is_some(),
            record.str_req > 0,
            "item {n}"
        );
        if let Some(notice) = row_value(pane, "notice") {
            noticed += 1;
            let r = requirement(pane, "strength").unwrap_or_else(|| panic!("item {n}"));
            assert_eq!(r["met"], false, "item {n}");
            // the notice names the same two numbers
            let want = format!(
                "Character Strength ({}) < Strength Requirement ({})",
                text(&r["have"]),
                text(&r["need"])
            );
            assert!(notice.ends_with(&want), "item {n}: {notice}");
        } else if let (Some(r), true) = (
            requirement(pane, "strength"),
            row(pane, "weapon_damage").is_some(),
        ) {
            assert_eq!(r["met"], true, "item {n}");
        }
    }
    assert!(
        judged > 20 && unmet > 0 && noticed > 0,
        "{judged} judged, {unmet} unmet, {noticed} noticed"
    );

    // no character and no filter: nothing to judge by
    let p = item_panes("nochar-full", false).await;
    let mut listed = 0;
    for (n, pane) in &p.panes {
        assert!(pane["item"]["usable"].is_null(), "item {n}");
        for r in arr(&pane["item"]["requirements"]) {
            listed += 1;
            assert!(r["met"].is_null() && r["have"].is_null(), "item {n}: {r}");
        }
    }
    assert!(listed > 20, "{listed}");
}

// Expected: ItemIsUsableByChar (touchstone-rules gear.rs) answers true at once for level 999 with
// any class and any alignment, the filter bar's untouched state; with a level it compares the
// item's ability 135 to it.
#[tokio::test]
async fn the_untouched_filter_judges_nothing() {
    let bar = |level: i32| {
        json!({"use_character": false, "class": 0, "race": 0, "level": level, "alignment": 0,
               "min_item_level": 0})
    };
    let p = item_panes_filtered("nochar-full", false, Some(bar(999))).await;
    let mut listed = 0;
    for (n, pane) in &p.panes {
        assert_eq!(pane["item"]["usable"], true, "item {n}");
        for r in arr(&pane["item"]["requirements"]) {
            listed += 1;
            assert!(r["met"].is_null() && r["have"].is_null(), "item {n}: {r}");
        }
    }
    assert!(listed > 20, "{listed}");

    // a bar that names a level is judged by it
    let p = item_panes_filtered("nochar-full", false, Some(bar(1))).await;
    let (mut met, mut unmet) = (0, 0);
    for (n, pane) in &p.panes {
        let Some(r) = requirement(pane, "level") else {
            continue;
        };
        assert_eq!(r["have"], "1", "item {n}");
        let need: i64 = text(&r["need"]).parse().unwrap();
        assert_eq!(r["met"], need <= 1, "item {n}: {r}");
        if need <= 1 {
            met += 1;
        } else {
            unmet += 1;
            assert_eq!(pane["item"]["usable"], false, "item {n}");
        }
    }
    assert!(unmet > 0, "{met} met, {unmet} unmet");
}

/// The text a source is read from: the first cell's, or the row's own when that is blank.
fn display(r: &Value) -> &str {
    match arr(&r["cells"]).first().map(|c| text(&c["text"])) {
        Some(t) if !t.trim().is_empty() => t,
        _ => text(&r["text"]),
    }
}

#[derive(Default)]
struct Seen {
    rows: usize,
    chances: usize,
    values: usize,
    buys: usize,
    via: usize,
    learn: usize,
    shops: usize,
    linked: usize,
}

fn check_sources(what: &str, pane: &Value, seen: &mut Seen) {
    let refs = arr(&pane["references"]);
    let sources = arr(&pane["sources"]);
    assert_eq!(sources.len(), refs.len(), "{what}");
    for (r, s) in refs.iter().zip(sources) {
        let shown = display(r);
        let what = format!("{what}: {shown:?} -> {s}");
        seen.rows += 1;
        assert!(shown.contains(text(&s["label"])), "{what}");
        assert_eq!(s["target"], r["target"], "{what}");
        if let Some(t) = s["target"].as_object() {
            seen.linked += 1;
            assert!(t["section"].is_string(), "{what}");
        }

        // a percent row: the chance, written with its percent sign, is the row's first column
        let tag = r["tag"].as_str().unwrap_or("");
        let has_percent_column = !arr(&r["cells"]).is_empty() && tag.parse::<f64>().is_ok();
        let percent_row = has_percent_column && tag.parse::<f64>().is_ok_and(|p| p > 0.0);
        if has_percent_column && r["kind"] != "room_cmd" && s["chance"].is_null() {
            // no chance to tell: the percent column is blank
            assert_eq!(text(&r["text"]).trim(), "", "{what}");
        }
        if percent_row && r["kind"] != "room_cmd" {
            seen.chances += 1;
            assert_eq!(
                format!("{}%", vb(num(&s["chance"]))),
                text(&r["text"]),
                "{what}"
            );
        } else if let Some(c) = s["chance"].as_f64() {
            seen.chances += 1;
            assert!(
                percent_row || shown.contains(&format!(" ({}%)", vb(c))),
                "{what}"
            );
        }

        match (s["buy"].as_str(), s["sell"].as_str()) {
            (None, None) => assert!(!shown.contains(" - Value: "), "{what}"),
            (buy, Some(sell)) => {
                seen.values += 1;
                seen.buys += usize::from(buy.is_some());
                let value = match buy {
                    Some(b) => format!(" - Value: {b}/{sell}"),
                    None => format!(" - Value: {sell}"),
                };
                assert!(shown.ends_with(&value), "{what}");
            }
            (Some(_), None) => panic!("{what}: a buying price alone"),
        }
        match s["via"].as_str() {
            Some(via) => {
                seen.via += 1;
                assert!(shown.contains(&format!(" -> {via}")), "{what}");
            }
            None => assert!(!shown.contains(" -> "), "{what}"),
        }
        match s["relation"].as_str() {
            Some("learn") => {
                seen.learn += 1;
                assert!(shown.contains("(learn) "), "{what}");
            }
            Some("casts") => assert!(shown.starts_with("Casts: "), "{what}"),
            Some("buys_only") => assert!(shown.starts_with("Shop (sell): "), "{what}"),
            Some("no_restock") => assert!(shown.starts_with("Shop (nogen): "), "{what}"),
            Some(other) => panic!("{what}: relation {other}"),
            None => {}
        }

        let shop = shown.trim_start().to_ascii_lowercase().starts_with("shop");
        seen.shops += usize::from(shop);
        let group = match text(&r["kind"]) {
            _ if shop => "shops",
            "monster" => "monsters",
            "npc" | "textblock" | "room_cmd" => "scripts",
            "item" => "items",
            "spell" => "spells",
            "room" | "lair" | "group" => "rooms",
            "more" | "no_limit" => "other",
            other => panic!("{what}: kind {other}"),
        };
        assert_eq!(s["group"], group, "{what}");
    }
}

// Expected: the pane's own `references`, which panes.rs pins to fixtures/rules/item_detail.json
// (nochar-full) and misc_detail.json (the shop-N-M and spell-N cases); the row wording is
// GetLocations'.
#[tokio::test]
async fn sources_describe_the_references() {
    let mut seen = Seen::default();
    let p = item_panes("nochar-full", false).await;
    for (n, pane) in &p.panes {
        check_sources(&format!("item {n}"), pane, &mut seen);
    }
    let fx = fixture("misc_detail");
    let app = misc_app(&fx);
    let mut panes = 0;
    for c in arr(&fx["cases"]) {
        let id = text(&c["id"]);
        let parts: Vec<&str> = id.split('-').collect();
        let numbered = parts.get(1).is_some_and(|p| p.parse::<u32>().is_ok());
        let args = &c["inputs"]["steps"][0]["args"];
        let hide = c["inputs"]["globals"]["bHideRecordNumbers"] == true;
        let (kind, body) = match (parts[0], parts.len(), numbered) {
            ("shop", 3, true) => (
                "shops",
                json!({"charm": args[4], "show_sell": args[5], "hide_record_numbers": hide}),
            ),
            ("spell", 2, true) => ("spells", json!({"hide_record_numbers": hide})),
            _ => continue,
        };
        let uri = format!("/api/detail/{kind}/{}", args[0]);
        let (status, got) = call(&app, &uri, Some(&body)).await;
        assert_eq!(status, StatusCode::OK, "{id}: {got}");
        assert_eq!(got["header"]["number"], args[0], "{id}");
        assert!(got["item"].is_null(), "{id}");
        check_sources(id, &got, &mut seen);
        panes += 1;
    }
    assert!(panes > 120, "{panes}");
    // every part of a source was seen at least once
    assert!(
        seen.rows > 500
            && seen.chances > 50
            && seen.values > 0
            && seen.buys > 0
            && seen.via > 0
            && seen.learn > 0
            && seen.shops > 0
            && seen.linked > 100,
        "{} rows, {} chances, {} values, {} buys, {} via, {} learn, {} shops, {} linked",
        seen.rows,
        seen.chances,
        seen.values,
        seen.buys,
        seen.via,
        seen.learn,
        seen.shops,
        seen.linked
    );
}

fn keys(v: &Value) -> Vec<&str> {
    let mut k: Vec<&str> = v
        .as_object()
        .unwrap_or_else(|| panic!("not an object: {v}"))
        .keys()
        .map(String::as_str)
        .collect();
    k.sort_unstable();
    k
}

// Expected: tasks/U-004a "Response shape"; web/src/lib/detail.test.ts holds the same three lists.
#[tokio::test]
async fn item_keys_are_the_contract() {
    let p = item_panes("nochar-full", false).await;
    let mut sources = 0;
    for (n, pane) in &p.panes {
        assert_eq!(
            keys(&pane["item"]),
            [
                "abilities",
                "ac",
                "accuracy",
                "armour_type",
                "casts",
                "class_ok",
                "classes",
                "compare",
                "damage",
                "dr",
                "flags",
                "in_game",
                "level_req",
                "limit",
                "negates",
                "price",
                "races",
                "requirements",
                "slot",
                "type",
                "usable",
                "uses",
                "weapon",
                "weight"
            ],
            "item {n}"
        );
        assert_eq!(
            keys(&pane["header"]),
            ["badges", "name", "number"],
            "item {n}"
        );
        for s in arr(&pane["sources"]) {
            sources += 1;
            assert_eq!(
                keys(s),
                [
                    "buy", "chance", "group", "label", "note", "relation", "sell", "target", "via"
                ],
                "item {n}"
            );
        }
    }
    assert!(sources > 100, "{sources}");
}

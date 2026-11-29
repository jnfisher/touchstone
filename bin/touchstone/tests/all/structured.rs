//! The typed fields of `/api/detail/{kind}/{n}` against the MME text of the same response. The text
//! is pinned to the oracle in `panes.rs`; here every typed field is pinned to that text (or to the
//! record), so the two cannot drift apart. Fixtures: fixtures/rules/item_detail.json (PullItemDetail),
//! misc_detail.json (spell, shop, class and race detail) and monster_detail.json (PullMonsterDetail).

use axum::http::StatusCode;
use serde_json::{Value, json};
use touchstone_model::{Item, World};
use touchstone_rules::detail::item::{compare_armour, compare_weapons};

use crate::monsters as mon;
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

// ---------- monsters ----------

/// The monster panes the tests below walk: every monster of case `nochar` of monster_detail.json
/// (no character) and of `warrior-notcalc` (a character, by lair), each asked for as monsters.rs
/// asks when it pins the lines to the oracle.
struct MonsterPanes {
    /// The records the panes were built from.
    world: World,
    panes: Vec<(String, Value)>,
}

async fn monster_panes() -> MonsterPanes {
    let fx = mon::fixture("monster_detail");
    let mut panes = Vec::new();
    // the request of `monster_panes_match_the_oracle_without_a_character`
    let c = mon::case(&fx, "nochar");
    let step = arr(&c["inputs"]["steps"])
        .iter()
        .find(|s| s["call"] == "PullMonsterDetail")
        .unwrap();
    let body = json!({
        "character": mon::character(&fx, c),
        "global_filter": {"use_character": false},
        "lookup_limit": step["args"][2],
    });
    let app = mon::router(mon::detail_world(true));
    let numbers: Vec<i64> = arr(&step["rows"]["keys"]).iter().map(int).collect();
    let (seeded, seeded_body, seeded_numbers) = mon::character_setup("warrior-notcalc");
    for (id, app, body, numbers) in [
        ("nochar", &app, &body, numbers),
        ("warrior-notcalc", &seeded, &seeded_body, seeded_numbers),
    ] {
        for n in numbers {
            let (status, got) =
                mon::call(app, &format!("/api/detail/monsters/{n}"), Some(body)).await;
            assert_eq!(status, StatusCode::OK, "{id} monster {n}: {got}");
            panes.push((format!("{id} monster {n}"), got));
        }
    }
    MonsterPanes {
        world: mon::detail_world(true),
        panes,
    }
}

/// The text of a line's value cell ('' for a line without one).
fn cell(line: &Value) -> &str {
    line["cells"][0]["text"].as_str().unwrap_or("")
}

/// The value cell of the first line with a label.
fn line_cell<'a>(pane: &'a Value, label: &str) -> Option<&'a str> {
    arr(&pane["lines"])
        .iter()
        .find(|l| l["label"] == label)
        .map(cell)
}

/// The lines that head an attack, by index: `PullMonsterDetail` labels them "(p%) name" (data
/// before 1.8: "Attack n (p%)") inside the attacks block.
fn attack_lines(lines: &[Value]) -> Vec<usize> {
    lines
        .iter()
        .enumerate()
        .filter(|(_, l)| {
            let label = text(&l["label"]);
            l["section"] == "attacks" && (label.starts_with('(') || label.starts_with("Attack "))
        })
        .map(|(k, _)| k)
        .collect()
}

#[derive(Default)]
struct SeenMonsters {
    drops: usize,
    abilities: usize,
    physical: usize,
    spells: usize,
    hit_spells: usize,
    between: usize,
    damage: usize,
    cash: usize,
    not_hostile: usize,
}

fn check_monster(what: &str, world: &World, pane: &Value, seen: &mut SeenMonsters) {
    let m = &pane["monster"];
    let number = int(&pane["number"]) as i32;
    let record = world.get_monster(number).unwrap();
    let lines = arr(&pane["lines"]);
    let value = |label: &str| line_cell(pane, label).unwrap_or_else(|| panic!("{what}: {label}"));

    assert_eq!(pane["header"]["number"], number, "{what}");
    assert_eq!(
        pane["header"]["name"],
        record.name.clone().unwrap_or_default(),
        "{what}"
    );
    assert_eq!(
        value("Name"),
        format!("{} ({number})", text(&pane["header"]["name"])),
        "{what}"
    );

    assert!(
        value("HPs").starts_with(&format!("{} (Regens: {} ", m["hp"], m["hp_regen"])),
        "{what}"
    );
    assert_eq!(value("AC/DR"), format!("{}/{}", m["ac"], m["dr"]), "{what}");
    for (label, field) in [
        ("MR", "mr"),
        ("Follow %", "follow_pct"),
        ("Charm LVL", "charm_level"),
    ] {
        assert_eq!(value(label), m[field].to_string(), "{what}: {label}");
    }
    assert_eq!(value("Type"), text(&m["type"]["label"]), "{what}");
    // the badges say what kind of monster it is, in a fixed order
    let mut badges = vec![
        ("type", text(&m["type"]["label"])),
        ("alignment", text(&m["alignment"]["label"])),
    ];
    if m["undead"] == true {
        badges.push(("undead", "Undead"));
    }
    if !record.in_game {
        badges.push(("not_in_game", "Not in game"));
    }
    let shown: Vec<(&str, &str)> = arr(&pane["header"]["badges"])
        .iter()
        .map(|b| (text(&b["id"]), text(&b["label"])))
        .collect();
    assert_eq!(shown, badges, "{what}");
    let align = value("Alignment");
    assert!(
        align.starts_with(text(&m["alignment"]["label"])),
        "{what}: {align}"
    );
    let hostile = match text(&m["hostile"]) {
        "no" => "[Not-Hostile]",
        "not_to_evil" => "[Not-Hostile to EVIL]",
        "yes" => "[Hostile]",
        other => panic!("{what}: hostile {other}"),
    };
    assert!(align.ends_with(&format!(" {hostile}")), "{what}: {align}");
    seen.not_hostile += usize::from(m["hostile"] == "no");
    assert_eq!(
        line_cell(pane, "Undead").is_some(),
        m["undead"] == true,
        "{what}"
    );
    // MME rounds the product to a whole number on its way to the line
    let exp = record.exp * record.exp_multi;
    assert!((num(&m["exp"]) - exp).abs() <= 1.0, "{what}: {exp}");
    assert_eq!(
        value("Experience").replace(',', ""),
        m["exp"].to_string(),
        "{what}"
    );
    match line_cell(pane, "Cash (up to)") {
        Some(cash) => {
            seen.cash += 1;
            assert_eq!(m["cash"]["text"], cash, "{what}");
            assert!(int(&m["cash"]["copper"]) > 0, "{what}");
        }
        None => assert!(m["cash"].is_null(), "{what}"),
    }
    match line_cell(pane, "Weapon") {
        Some(weapon) => assert!(
            weapon.starts_with(text(&m["weapon"]["name"])),
            "{what}: {weapon}"
        ),
        None => assert!(m["weapon"].is_null(), "{what}"),
    }
    for (label, field) in [
        ("Create Spell:", "create_spell"),
        ("Death Spell", "death_spell"),
    ] {
        match line_cell(pane, label) {
            Some(shown) => {
                assert!(
                    shown.starts_with(&format!("[{}", text(&m[field]["spell"]["name"]))),
                    "{what}: {shown}"
                );
                assert!(
                    shown.ends_with(&format!(", {}]", text(&m[field]["effect"]))),
                    "{what}: {shown}"
                );
            }
            None => assert!(m[field].is_null(), "{what}: {label}"),
        }
    }

    // the drops, numbered as the lines number them
    let drop_lines: Vec<&str> = lines
        .iter()
        .filter(|l| l["section"] == "drops" && l["kind"] == "item")
        .map(cell)
        .collect();
    let drops = arr(&m["drops"]);
    assert_eq!(drops.len(), drop_lines.len(), "{what}");
    for (k, (d, shown)) in drops.iter().zip(&drop_lines).enumerate() {
        seen.drops += 1;
        let what = format!("{what}: {shown}");
        assert!(shown.starts_with(&format!("{}. ", k + 1)), "{what}");
        assert!(shown.contains(text(&d["item"]["name"])), "{what}");
        assert!(shown.ends_with(&format!("({}%)", d["chance"])), "{what}");
    }

    // every ability, in order, in the one line that joins them
    let joined = line_cell(pane, "Abilities: ").unwrap_or("");
    let mut rest = joined;
    for a in arr(&m["abilities"]) {
        seen.abilities += 1;
        let at = rest
            .find(text(&a["text"]))
            .unwrap_or_else(|| panic!("{what}: {a} not in {joined:?}"));
        rest = &rest[at + text(&a["text"]).len()..];
    }
    assert_eq!(arr(&m["abilities"]).is_empty(), joined.is_empty(), "{what}");

    // the attacks: one heading line each, with its figures on the lines under it
    let heads = attack_lines(lines);
    let attacks = arr(&m["attacks"]);
    assert_eq!(attacks.len(), heads.len(), "{what}");
    for (k, (a, at)) in attacks.iter().zip(&heads).enumerate() {
        let head = &lines[*at];
        let end = heads.get(k + 1).copied().unwrap_or(lines.len());
        let under: Vec<&str> = lines[at + 1..end]
            .iter()
            .take_while(|l| l["section"] == "attacks")
            .map(cell)
            .collect();
        let what = format!("{what}: attack {head} {a}");
        let label = text(&head["label"]);
        assert!(label.contains(&format!("({}%)", a["chance"])), "{what}");
        assert!(label.contains(text(&a["name"])), "{what}");
        let energy = match a["max_per_round"].as_i64() {
            Some(times) => format!("Energy: {} (Max {times}x/round)", a["energy"]),
            None => format!("Energy: {}", a["energy"]),
        };
        assert!(under.contains(&energy.as_str()), "{what}: {energy}");
        if a["kind"] == "spell" {
            seen.spells += 1;
            let sp = &a["spell"];
            assert!(
                cell(head).starts_with(&format!("Spell: [{}", text(&sp["spell"]["name"]))),
                "{what}"
            );
            assert!(
                cell(head).ends_with(&format!(", {}]", text(&sp["effect"]))),
                "{what}"
            );
            assert!(
                under.contains(&format!("Success %: {}", sp["success"]).as_str()),
                "{what}"
            );
            assert_eq!(
                head["cells"][0]["tag"],
                format!("{}@{}", sp["spell"]["number"], sp["level"]),
                "{what}"
            );
            assert!(a["min"].is_null() && a["max"].is_null() && a["accuracy"].is_null());
        } else {
            seen.physical += 1;
            assert_eq!(
                cell(head),
                format!("Min-Max: {}-{}", a["min"], a["max"]),
                "{what}"
            );
            assert!(
                under.contains(&format!("Accuracy: {}", a["accuracy"]).as_str()),
                "{what}"
            );
            assert!(a["spell"].is_null(), "{what}");
        }
        let hit = under.iter().find(|c| c.starts_with("Hit Spell: ["));
        match (hit, a["hit_spell"].as_object()) {
            (Some(shown), Some(h)) => {
                seen.hit_spells += 1;
                assert!(
                    shown.ends_with(&format!(", {}]", text(&h["effect"]))),
                    "{what}"
                );
                assert!(shown.contains(text(&h["spell"]["name"])), "{what}: {shown}");
            }
            (None, None) => {}
            _ => panic!("{what}: hit spell {hit:?} vs {}", a["hit_spell"]),
        }
    }

    // the spells between rounds: the heading line and the unlabelled ones that follow it
    let between: Vec<&str> = lines
        .iter()
        .skip_while(|l| l["label"] != "Between Rounds")
        .enumerate()
        .take_while(|(k, l)| *k == 0 || (l["label"] == "" && cell(l).starts_with('(')))
        .map(|(_, l)| cell(l))
        .collect();
    let spells = arr(&m["between_rounds"]);
    assert_eq!(spells.len(), between.len(), "{what}");
    for (b, shown) in spells.iter().zip(&between) {
        seen.between += 1;
        let what = format!("{what}: {shown} {b}");
        assert!(
            shown.starts_with(&format!(
                "({}%) [{}",
                b["chance"],
                text(&b["spell"]["name"])
            )),
            "{what}"
        );
        assert!(
            shown.ends_with(&format!(", {}]", text(&b["effect"]))),
            "{what}"
        );
    }

    let stored: Vec<&Value> = lines
        .iter()
        .filter(|l| l["label"] == "Dmg/Round *")
        .collect();
    let damage = arr(&m["damage"]);
    assert_eq!(damage.len(), stored.len(), "{what}");
    for (d, line) in damage.iter().zip(&stored) {
        seen.damage += 1;
        let shown = cell(line);
        let what = format!("{what}: {shown} {d}");
        assert!(
            shown.starts_with(&format!("AVG: {}", vb(num(&d["avg"])))),
            "{what}"
        );
        if let Some(max) = d["max"].as_f64() {
            assert!(shown.contains(&format!(": {}   * ", vb(max))), "{what}");
        } else {
            assert!(!shown.contains("Max"), "{what}");
        }
        assert!(
            shown.ends_with(&format!("   * {}", text(&d["note"]))),
            "{what}"
        );
        let versus = match text(&d["versus"]) {
            "none" => "before character defenses",
            "character" => "versus current character defenses",
            "party" => "versus current PARTY defenses",
            other => panic!("{what}: versus {other}"),
        };
        assert!(text(&d["note"]).starts_with(versus), "{what}");
    }
}

// Expected: the pane's own `lines`, which monsters.rs pins to fixtures/rules/monster_detail.json
// (cases nochar and warrior-notcalc); the wording of each line is PullMonsterDetail's.
#[tokio::test]
async fn monster_facts_mirror_the_lines() {
    let p = monster_panes().await;
    let mut seen = SeenMonsters::default();
    for (what, pane) in &p.panes {
        check_monster(what, &p.world, pane, &mut seen);
    }
    assert!(p.panes.len() > 50, "{}", p.panes.len());
    // every part was seen at least once
    assert!(
        seen.drops > 10
            && seen.abilities > 10
            && seen.physical > 50
            && seen.spells > 5
            && seen.hit_spells > 0
            && seen.between > 0
            && seen.damage > 40
            && seen.cash > 0
            && seen.not_hostile > 0,
        "{} drops, {} abilities, {} physical, {} spells, {} hit spells, {} between rounds, \
         {} damage, {} cash, {} not hostile",
        seen.drops,
        seen.abilities,
        seen.physical,
        seen.spells,
        seen.hit_spells,
        seen.between,
        seen.damage,
        seen.cash,
        seen.not_hostile
    );
}

/// The tone of each VB colour the monster pane uses: the table of `structured::tone_of`, kept
/// apart so a change to that table shows here. A negative colour is a system colour.
fn tone_for(color: i64) -> Option<&'static str> {
    let rgb = |r: i64, g: i64, b: i64| r + g * 256 + b * 65_536;
    Some(match color {
        204 | 0xC0 | 0xFF => "destructive",
        0x8000 => "positive",
        0xCC_6600 => "info",
        0x80FF | 0x40C0 => "warning",
        0x80_0080 => "violet",
        c if c == rgb(144, 4, 214) || c == rgb(193, 0, 232) => "violet",
        c if c == rgb(192, 192, 192) || c < 0 => "muted",
        _ => return None,
    })
}

// Expected: the headings PullMonsterDetail prints its blocks under (detail/monster.rs), and the
// colour table above.
#[tokio::test]
async fn monster_lines_have_sections_and_tones() {
    let p = monster_panes().await;
    let mut toned = std::collections::BTreeSet::new();
    let mut sections = std::collections::BTreeSet::new();
    let mut sources = 0;
    for (what, pane) in &p.panes {
        let lines = arr(&pane["lines"]);
        assert_eq!(lines[0]["section"], "attributes", "{what}");
        let mut left_attributes = false;
        for l in lines {
            let section = text(&l["section"]);
            sections.insert(section);
            let heading = match text(&l["label"]) {
                "Item Drops" => Some("drops"),
                "Mob's Attacks" => Some("attacks"),
                "Lair Stats" => Some("lair"),
                "Spawns via ..." => Some("spawns"),
                label if label.starts_with("Damage vs ") => Some("damage"),
                label if label.starts_with("Scripting") => Some("scripting"),
                "Reachable" => Some("reach"),
                _ => None,
            };
            if let Some(want) = heading {
                assert_eq!(section, want, "{what}: {l}");
            }
            left_attributes |= section != "attributes";
            assert!(!(left_attributes && section == "attributes"), "{what}: {l}");

            for part in std::iter::once(l).chain(arr(&l["cells"])) {
                let want = part["color"].as_i64().and_then(tone_for);
                assert_eq!(part["tone"].as_str(), want, "{what}: {part}");
                toned.extend(want);
            }
        }

        // where it spawns: a source for every line under the heading, naming what the line names
        let spawn: Vec<&Value> = lines
            .iter()
            .skip_while(|l| l["label"] != "Spawns via ...")
            .skip(1)
            .collect();
        let got = arr(&pane["sources"]);
        assert_eq!(got.len(), spawn.len(), "{what}");
        assert!(arr(&pane["references"]).is_empty(), "{what}");
        for (s, l) in got.iter().zip(&spawn) {
            sources += 1;
            let what = format!("{what}: {l} -> {s}");
            assert_eq!(s["label"], cell(l), "{what}");
            assert_eq!(s["target"], l["target"], "{what}");
            assert!(
                text(&l["label"]).starts_with(s["note"].as_str().unwrap_or("")),
                "{what}"
            );
            let group = match text(&l["kind"]) {
                "room" => "rooms",
                "monster" => "monsters",
                "textblock" => "scripts",
                "item" => "items",
                "spell" => "spells",
                _ => "other",
            };
            assert_eq!(s["group"], group, "{what}");
        }
    }
    assert!(sources > 50, "{sources}");
    for section in [
        "attributes",
        "drops",
        "attacks",
        "damage",
        "scripting",
        "lair",
        "reach",
        "spawns",
    ] {
        assert!(sections.contains(section), "no line in {section}");
    }
    for tone in ["destructive", "positive", "info", "violet", "muted"] {
        assert!(toned.contains(tone), "no line toned {tone}");
    }
}

// ---------- spells, shops, classes, races ----------

/// The panes of the misc_detail.json cases `select` keeps: it answers the pane kind and the
/// request, as panes.rs asks when it pins the text to the oracle.
async fn misc_panes(
    select: impl Fn(&[&str], &Value) -> Option<(&'static str, Value)>,
) -> Vec<(String, Value)> {
    let fx = fixture("misc_detail");
    let app = misc_app(&fx);
    let mut panes = Vec::new();
    for c in arr(&fx["cases"]) {
        let id = text(&c["id"]);
        let parts: Vec<&str> = id.split('-').collect();
        if !parts.get(1).is_some_and(|p| p.parse::<u32>().is_ok()) {
            continue;
        }
        let Some((kind, body)) = select(&parts, c) else {
            continue;
        };
        let uri = format!("/api/detail/{kind}/{}", c["inputs"]["steps"][0]["args"][0]);
        let (status, got) = call(&app, &uri, Some(&body)).await;
        assert_eq!(status, StatusCode::OK, "{id}: {got}");
        assert_eq!(got["text"], c["outputs"]["text"], "{id}");
        panes.push((id.to_owned(), got));
    }
    panes
}

async fn spell_panes() -> Vec<(String, Value)> {
    misc_panes(|parts, c| {
        let hide = c["inputs"]["globals"]["bHideRecordNumbers"] == true;
        (parts.len() == 2 && parts[0] == "spell")
            .then(|| ("spells", json!({"hide_record_numbers": hide})))
    })
    .await
}

async fn shop_panes() -> Vec<(String, Value)> {
    misc_panes(|parts, c| {
        let args = &c["inputs"]["steps"][0]["args"];
        let hide = c["inputs"]["globals"]["bHideRecordNumbers"] == true;
        (parts.len() == 3 && parts[0] == "shop").then(|| {
            (
                "shops",
                json!({"charm": args[4], "show_sell": args[5], "hide_record_numbers": hide}),
            )
        })
    })
    .await
}

async fn class_and_race_panes() -> Vec<(String, Value)> {
    misc_panes(|parts, _| match (parts[0], parts.len()) {
        ("class", 2) => Some(("classes", json!({}))),
        ("race", 2) => Some(("races", json!({}))),
        _ => None,
    })
    .await
}

/// The value of the row with a label.
fn labelled<'a>(pane: &'a Value, label: &str) -> Option<&'a str> {
    arr(&pane["rows"])
        .iter()
        .find(|r| r["label"] == label)
        .map(|r| text(&r["value"]))
}

// Expected: the pane's own rows, which PullSpellDetail's text is joined from (panes.rs pins the
// text to fixtures/rules/misc_detail.json, cases spell-N).
#[tokio::test]
async fn spell_facts_mirror_the_rows() {
    let panes = spell_panes().await;
    let (mut casts, mut resists, mut classes, mut ranges, mut each) = (0, 0, 0, 0, 0);
    let (mut instant, mut one_round) = (0, 0);
    for (id, pane) in &panes {
        let sp = &pane["spell"];
        assert_eq!(pane["header"]["number"], pane["number"], "{id}");
        if pane["text"] == "" {
            assert!(arr(&pane["rows"]).is_empty(), "{id}");
        } else {
            casts += 1;
            assert!(sp["cast"].is_object(), "{id}");
            assert_eq!(sp["cast"]["uses_character"], false, "{id}");
            // CalculateSpellCast raises the duration below 1 to 1 and changes nothing else
            let base = sp["cast"]["base_duration"].as_i64().unwrap();
            assert_eq!(sp["cast"]["duration"].as_i64(), Some(base.max(1)), "{id}");
            match base {
                ..1 => instant += 1,
                1 => one_round += 1,
                _ => {}
            }
            assert_eq!(
                labelled(pane, "Target"),
                Some(text(&sp["target"]["label"])),
                "{id}"
            );
            assert_eq!(
                labelled(pane, "Attack Type"),
                Some(text(&sp["attack_type"]["label"])),
                "{id}"
            );
        }
        // no character asked: nothing to judge
        assert!(sp["usable"].is_null(), "{id}");
        assert_eq!(
            labelled(pane, "Resist"),
            sp["resist"]["label"].as_str(),
            "{id}"
        );
        if let Some(r) = sp["resist"].as_object() {
            resists += 1;
            match r["chance"].as_i64() {
                Some(chance) => assert!(text(&r["label"]).ends_with(&format!(" ({chance}%)"))),
                None => assert!(!text(&r["label"]).ends_with("%)"), "{id}"),
            }
        }
        assert_eq!(labelled(pane, "Effect").unwrap_or(""), sp["effect"], "{id}");
        assert_eq!(
            labelled(pane, "Removes").unwrap_or(""),
            sp["removes"],
            "{id}"
        );
        if let Some(difficulty) = labelled(pane, "Difficulty") {
            assert_eq!(difficulty, sp["difficulty"].to_string(), "{id}");
        }
        match labelled(pane, "Classes") {
            Some(row) => {
                classes += 1;
                let shown: Vec<&str> = row.split(", ").collect();
                let list = arr(&sp["classes"]);
                assert_eq!(shown.len(), list.len(), "{id}: {row}");
                for (name, class) in shown.iter().zip(list) {
                    assert!(name.starts_with(text(&class["name"])), "{id}: {row}");
                }
            }
            None => assert!(arr(&sp["classes"]).is_empty(), "{id}"),
        }
        // the row's own average can differ from `cast.avg`, which MME scales for some casters
        if let Some(range) = labelled(pane, "Min/Avg/Max") {
            ranges += 1;
            let cast = &sp["cast"];
            assert!(
                range.contains(&format!(": {}/", cast["min"])),
                "{id}: {range}"
            );
            assert!(
                range.contains(&format!("/{}", cast["max"])),
                "{id}: {range}"
            );
        }
        if let Some(mana) = labelled(pane, "Mana each") {
            each += 1;
            let cast = &sp["cast"];
            let whole = (num(&cast["mana_cost"]) / num(&cast["casts"])).trunc();
            assert_eq!(mana, vb(whole), "{id}");
        }
        // the magery badge is the record's, worded once
        match pane["header"]["badges"].as_array().unwrap().first() {
            Some(b) => assert_eq!(
                b["label"],
                format!("{} {}", text(&sp["magery"]["label"]), sp["magery_level"]),
                "{id}"
            ),
            None => assert_eq!(sp["magery"]["code"], 0, "{id}"),
        }
    }
    assert!(panes.len() > 20, "{}", panes.len());
    assert!(
        instant > 0 && one_round > 0,
        "{instant} instant, {one_round} one round"
    );
    assert!(
        casts > 20 && resists > 20 && classes > 0 && ranges > 0 && each > 0,
        "{casts} casts, {resists} resists, {classes} class lists, {ranges} ranges, {each} mana each"
    );
}

// Expected: PullSpellDetail (ported in touchstone-rules detail/spell.rs) casts as the loaded
// character only when SpellIsUsable lets its class use the spell; for any other spell the
// maximum-level stand-in casts, as it does with no character at all.
#[tokio::test]
async fn spell_usable_follows_the_character() {
    let fx = fixture("item_detail");
    let dat = fx["header"]["setup"]["forms"]["frmMain"]["lblDatVer"]["Caption"]
        .as_str()
        .unwrap_or("")
        .to_owned();
    let world = fixture_world(&fx["header"]["data"], &dat);
    let numbers: Vec<i32> = world.spells.iter().map(|s| s.number).collect();
    let app = router(world);
    let (mut usable, mut unusable) = (0, 0);
    for id in ["warrior-full", "mage-full"] {
        let body = json!({
            "character": character(&fx, case(&fx, id)),
            "global_filter": {"use_character": true, "min_item_level": 0},
        });
        for n in &numbers {
            let uri = format!("/api/detail/spells/{n}");
            let (status, got) = call(&app, &uri, Some(&body)).await;
            assert_eq!(status, StatusCode::OK, "{id} spell {n}: {got}");
            let (_, plain) = call(&app, &uri, None).await;
            assert!(plain["spell"]["usable"].is_null(), "spell {n}");
            let sp = &got["spell"];
            let can = sp["usable"]
                .as_bool()
                .unwrap_or_else(|| panic!("{id} spell {n}: {sp}"));
            if sp["cast"].is_object() {
                assert_eq!(sp["cast"]["uses_character"], can, "{id} spell {n}");
            }
            if can {
                usable += 1;
            } else {
                unusable += 1;
                assert_eq!(sp["cast"], plain["spell"]["cast"], "{id} spell {n}");
            }
        }
    }
    assert!(
        usable > 0 && unusable > 0,
        "{usable} usable, {unusable} not"
    );
}

// Expected: the pane's own rows and text (PullShopDetail; panes.rs pins the text to
// fixtures/rules/misc_detail.json, cases shop-N-0 and shop-N-1).
#[tokio::test]
async fn shop_facts_mirror_the_rows() {
    let panes = shop_panes().await;
    let (mut stock, mut training, mut classes, mut restocks) = (0, 0, 0, 0);
    for (id, pane) in &panes {
        let sh = &pane["shop"];
        let lines: Vec<&Value> = arr(&pane["rows"])
            .iter()
            .filter(|r| r["kind"] == "shop_line")
            .collect();
        let (list, other) = if sh["type"]["code"] == 8 {
            (arr(&sh["training"]), arr(&sh["stock"]))
        } else {
            (arr(&sh["stock"]), arr(&sh["training"]))
        };
        assert!(other.is_empty(), "{id}");
        assert_eq!(list.len(), lines.len(), "{id}");
        for (entry, line) in list.iter().zip(&lines) {
            let what = format!("{id}: {line} -> {entry}");
            assert_eq!(entry["price"], line["value"], "{what}");
            if let Some(level) = entry["level"].as_i64() {
                training += 1;
                assert_eq!(line["label"], format!("Level {level}"), "{what}");
                continue;
            }
            stock += 1;
            let name = text(&entry["item"]["name"]);
            if !name.is_empty() {
                assert_eq!(line["label"], name, "{what}");
            }
            let regen = &entry["regen"];
            if regen.is_null() {
                assert_eq!(entry["regen_text"], "no regen", "{what}");
            } else {
                restocks += 1;
                assert!(
                    text(&entry["regen_text"])
                        .starts_with(&format!("{}% for {} per ", regen["pct"], regen["amount"])),
                    "{what}"
                );
            }
        }
        let summary = format!(
            "Levels: {} to {} -- Markup: {}%",
            sh["min_level"], sh["max_level"], sh["markup_pct"]
        );
        let rest = text(&pane["text"])
            .strip_prefix(&summary)
            .unwrap_or_else(|| panic!("{id}: {}", pane["text"]));
        match sh["class"].as_object() {
            Some(class) => {
                classes += 1;
                let named = rest
                    .strip_prefix(" -- Class: ")
                    .unwrap_or_else(|| panic!("{id}: {rest}"));
                assert!(named.contains(text(&class["name"])), "{id}: {rest}");
            }
            None => assert_eq!(rest, "", "{id}"),
        }
        assert_eq!(sh["charm"], pane["charm"], "{id}");
        assert_eq!(sh["charm_label"], pane["charm_label"], "{id}");
        assert_eq!(
            pane["header"]["badges"][0]["label"], sh["type"]["label"],
            "{id}"
        );
    }
    assert!(panes.len() > 100, "{}", panes.len());
    assert!(
        stock > 100 && training > 0 && classes > 0 && restocks > 0,
        "{stock} stock lines, {training} training lines, {classes} class shops, {restocks} restocks"
    );
}

// Expected: the pane's own text (PullClassDetail, PullRaceDetail; panes.rs pins it to
// fixtures/rules/misc_detail.json, cases class-N and race-N).
#[tokio::test]
async fn class_and_race_facts_mirror_the_text() {
    let panes = class_and_race_panes().await;
    let mut abilities = 0;
    for (id, pane) in &panes {
        let facts = if pane["kind"] == "classes" {
            assert!(pane["race"].is_null(), "{id}");
            &pane["class"]
        } else {
            assert!(pane["class"].is_null(), "{id}");
            assert_eq!(arr(&pane["race"]["stats"]).len(), 6, "{id}");
            &pane["race"]
        };
        let texts: Vec<&str> = arr(&facts["abilities"])
            .iter()
            .map(|a| text(&a["text"]))
            .collect();
        assert!(texts.iter().all(|t| !t.is_empty()), "{id}");
        abilities += texts.len();
        assert_eq!(texts.join(", "), text(&pane["text"]), "{id}");
        assert!(arr(&pane["header"]["badges"]).is_empty(), "{id}");
    }
    assert!(panes.len() >= 28, "{}", panes.len());
    assert!(abilities > 50, "{abilities}");
}

// Expected texts are the cells of POST /api/evaluate/classes and /races, MME's AddClass2LV and
// AddRace2LV rows, which fixtures/rules/rows.json pins in the rules crate (tests/all/rows.rs).
#[tokio::test]
async fn class_and_race_facts_are_the_list_figures() {
    let fx = fixture("misc_detail");
    let app = misc_app(&fx);
    let (mut classes, mut races) = (0, 0);
    for (tab, kind) in [("classes", "class"), ("races", "race")] {
        let (status, list) =
            crate::evaluate::post(&app, &format!("/api/evaluate/{tab}"), &json!({})).await;
        assert_eq!(status, StatusCode::OK, "{list}");
        let col = |id: &str| {
            arr(&list["columns"])
                .iter()
                .position(|c| c["id"] == id)
                .unwrap_or_else(|| panic!("no column {id}"))
        };
        let (exp, hp) = (col("exp"), col("hp"));
        let cmbt = (kind == "class").then(|| col("cmbt"));
        for row in arr(&list["rows"]) {
            let cell = |k: usize| text(&row["cells"][k]["text"]).to_owned();
            let number = int(&row["number"]);
            let (got, pane) = call(
                &app,
                &format!("/api/detail/{tab}/{number}"),
                Some(&json!({})),
            )
            .await;
            assert_eq!(got, StatusCode::OK, "{tab} {number}");
            let f = &pane[kind];
            assert_eq!(format!("{}%", f["exp_pct"]), cell(exp), "{tab} {number}");
            if let Some(cmbt) = cmbt {
                assert_eq!(f["combat"].to_string(), cell(cmbt), "{tab} {number}");
                assert_eq!(
                    format!("{}-{}", f["hp_min"], f["hp_max"]),
                    cell(hp),
                    "{tab} {number}"
                );
                classes += 1;
            } else {
                assert_eq!(f["hp_bonus"].to_string(), cell(hp), "{tab} {number}");
                races += 1;
            }
        }
    }
    assert!(classes >= 10, "{classes}");
    assert!(races >= 10, "{races}");
}

// Expected: tasks/U-004a "Response shape" (the monster, spell, shop, class and race objects);
// web/src/lib/detail.test.ts holds the same five lists.
#[tokio::test]
async fn kind_keys_are_the_contract() {
    for (what, pane) in &monster_panes().await.panes {
        assert_eq!(
            keys(&pane["monster"]),
            [
                "abilities",
                "ac",
                "alignment",
                "attacks",
                "between_rounds",
                "bs_defense",
                "cash",
                "charm_level",
                "create_spell",
                "damage",
                "death_spell",
                "dr",
                "drops",
                "energy",
                "exp",
                "follow_pct",
                "game_limit",
                "greet_textblock",
                "guards",
                "hostile",
                "hp",
                "hp_regen",
                "mr",
                "regen_hours",
                "type",
                "undead",
                "weapon"
            ],
            "{what}"
        );
        for kind in ["item", "spell", "shop", "class", "race"] {
            assert!(pane[kind].is_null(), "{what}: {kind}");
        }
    }
    for (id, pane) in &spell_panes().await {
        assert_eq!(
            keys(&pane["spell"]),
            [
                "abilities",
                "attack_type",
                "cap",
                "cast",
                "classes",
                "difficulty",
                "effect",
                "energy",
                "learnable",
                "magery",
                "magery_level",
                "mana",
                "removes",
                "req_level",
                "resist",
                "short",
                "target",
                "usable"
            ],
            "{id}"
        );
        assert!(pane["lines"].is_null() && pane["monster"].is_null(), "{id}");
    }
    for (id, pane) in &shop_panes().await {
        assert_eq!(
            keys(&pane["shop"]),
            [
                "charm",
                "charm_label",
                "class",
                "markup_pct",
                "max_level",
                "min_level",
                "show_sell",
                "stock",
                "training",
                "type"
            ],
            "{id}"
        );
    }
    for (id, pane) in &class_and_race_panes().await {
        if pane["kind"] == "classes" {
            assert_eq!(
                keys(&pane["class"]),
                [
                    "abilities",
                    "armour",
                    "combat",
                    "exp_pct",
                    "hp_max",
                    "hp_min",
                    "magery",
                    "magery_level",
                    "weapon"
                ],
                "{id}"
            );
        } else {
            assert_eq!(
                keys(&pane["race"]),
                ["abilities", "cp", "exp_pct", "hp_bonus", "stats"],
                "{id}"
            );
        }
    }
}

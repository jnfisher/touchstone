//! The filter inputs, facet counts, levels ahead and vs worn of `POST /api/evaluate/{tab}` (card
//! U-020a). The filter inputs are pinned to the cases of fixtures/rules/filters.json; the rest is
//! touchstone's own and is checked against the lists it is made from.

use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::evaluate::{
    case, character, filters_fixture, filters_router, filters_router_with, fixture, listed,
    numbers, post,
};

/// The wire names of the weapon types, by `chkHanded` index.
const WEAPON_KINDS: [&str; 4] = ["1h_blunt", "2h_blunt", "1h_sharp", "2h_sharp"];

/// The wire names of the armour types, by `chkArmourType` index.
const ARMOUR_KINDS: [&str; 7] = [
    "natural",
    "silk",
    "ninja",
    "leather",
    "chainmail",
    "scalemail",
    "platemail",
];

/// The wire names of the armour slots, by `cmbArmourWorn` item data less one.
const SLOTS: [&str; 18] = [
    "nowhere",
    "head",
    "hands",
    "finger",
    "feet",
    "arms",
    "back",
    "neck",
    "legs",
    "waist",
    "torso",
    "off_hand",
    "wrist",
    "ears",
    "worn",
    "eyes",
    "face",
    "everywhere",
];

async fn ask(app: &axum::Router, tab: &str, body: &Value) -> Value {
    let (status, got) = post(app, &format!("/api/evaluate/{tab}"), body).await;
    assert_eq!(status, StatusCode::OK, "{tab}: {got}");
    got
}

fn rows(got: &Value) -> &Vec<Value> {
    got["rows"].as_array().unwrap()
}

/// The position of a list column.
fn column(got: &Value, id: &str) -> usize {
    got["columns"]
        .as_array()
        .unwrap()
        .iter()
        .position(|c| c["id"] == id)
        .unwrap_or_else(|| panic!("no column {id}"))
}

fn row(got: &Value, number: i64) -> &Value {
    rows(got)
        .iter()
        .find(|r| r["number"] == number)
        .unwrap_or_else(|| panic!("record {number} is not listed"))
}

fn number(r: &Value) -> i64 {
    r["number"].as_i64().unwrap()
}

/// A control of a filters.json case: its own value, or the family-wide default it leaves alone.
fn control<'a>(fx: &'a Value, c: &'a Value, name: &str) -> &'a Value {
    let own = &c["inputs"]["forms"]["frmMain"][name];
    if own.is_null() {
        &fx["header"]["setup"]["forms"]["frmMain"][name]
    } else {
        own
    }
}

/// One element of a control array, with the same fallback for an element the case leaves out.
fn element<'a>(fx: &'a Value, c: &'a Value, name: &str, k: usize) -> &'a Value {
    let key = k.to_string();
    let own = &c["inputs"]["forms"]["frmMain"][name]["$array"][&key];
    if own.is_null() {
        &fx["header"]["setup"]["forms"]["frmMain"][name]["$array"][&key]
    } else {
        own
    }
}

fn ticked(v: &Value) -> bool {
    v["Value"] == 1
}

fn boxed(v: &Value) -> i64 {
    let text = v["Text"].as_str().unwrap();
    text.parse()
        .unwrap_or_else(|_| panic!("not a whole number: {text:?}"))
}

/// `options.armour` as the case's controls have it.
fn armour_controls(fx: &Value, c: &Value) -> Value {
    let worn = control(fx, c, "cmbArmourWorn");
    let entry = worn["ItemData"][worn["ListIndex"].as_u64().unwrap() as usize]
        .as_u64()
        .unwrap() as usize;
    let types: Vec<&str> = (0..7)
        .filter(|k| ticked(element(fx, c, "chkArmourType", *k)))
        .map(|k| ARMOUR_KINDS[k])
        .collect();
    let mut out = json!({
        "types": types,
        "no_limit": ticked(control(fx, c, "chkArmourNoLimit")),
        "non_magic": ticked(control(fx, c, "chkArmourNonMagic")),
    });
    if entry > 0 {
        out["slot"] = json!(SLOTS[entry - 1]);
    }
    out
}

/// `options.weapons` as the case's controls have it.
fn weapon_controls(fx: &Value, c: &Value) -> Value {
    let types: Vec<&str> = (0..4)
        .filter(|k| ticked(element(fx, c, "chkHanded", *k)))
        .map(|k| WEAPON_KINDS[k])
        .collect();
    json!({
        "types": types,
        "non_magic": ticked(element(fx, c, "chkWeaponOptions", 0)),
        "backstab_only": ticked(element(fx, c, "chkWeaponOptions", 1)),
        "include_limited": ticked(element(fx, c, "chkWeaponOptions", 2)),
        "max_speed": boxed(control(fx, c, "txtWeaponSpeed")),
        "max_str": boxed(element(fx, c, "txtWeaponExtras", 0)),
        "min_damage": boxed(element(fx, c, "txtWeaponExtras", 1)),
        "magic_level": element(fx, c, "cmbWeaponCombos", 0)["ListIndex"],
    })
}

/// `prefix` followed by a number, as the case families are named.
fn numbered(id: &str, prefix: &str) -> bool {
    id.strip_prefix(prefix)
        .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

/// Post every case `wanted` picks with its controls and compare the records listed; answers how
/// many cases were compared.
async fn pinned_cases(
    tab: &str,
    key: &str,
    controls: fn(&Value, &Value) -> Value,
    wanted: fn(&str) -> bool,
) -> usize {
    let fx = filters_fixture();
    let app = filters_router();
    let mut checked = 0;
    for c in fx["cases"].as_array().unwrap() {
        let id = c["id"].as_str().unwrap();
        if !wanted(id) {
            continue;
        }
        let mut options = json!({});
        options[key] = controls(&fx, c);
        let got = ask(&app, tab, &json!({ "options": options })).await;
        assert_eq!(numbers(&got), listed(c, key), "{id}");
        checked += 1;
    }
    checked
}

#[tokio::test]
async fn armour_slot_filters_match_filter_armour() {
    // fixtures/rules/filters.json a-worn-N: FilterArmour(False) with cmbArmourWorn on each of its
    // 18 places
    let checked = pinned_cases("armour", "armour", armour_controls, |id| {
        numbered(id, "a-worn-")
    })
    .await;
    assert_eq!(checked, 18);
}

#[tokio::test]
async fn armour_type_and_flag_filters_match_filter_armour() {
    // fixtures/rules/filters.json a-type-off-N, a-type-only-3, a-nolimit, a-nonmagic, a-combined:
    // FilterArmour(False) with the type boxes, "no limit" and "non-magic" as each case sets them
    let checked = pinned_cases("armour", "armour", armour_controls, |id| {
        numbered(id, "a-type-off-")
            || ["a-type-only-3", "a-nolimit", "a-nonmagic", "a-combined"].contains(&id)
    })
    .await;
    assert_eq!(checked, 11);
}

#[tokio::test]
async fn weapon_filters_match_filter_weapons() {
    // fixtures/rules/filters.json w-handed-off-N, w-handed-only-0, w-speed-N, w-str-N, w-magic-N,
    // w-nonmagic, w-nonmagic-magic3, w-bsonly, w-nolimit, w-mindmg-N: FilterWeapons with the type
    // boxes, the speed, strength and damage boxes, the magic level and the three ticks as each
    // case sets them
    let checked = pinned_cases("weapons", "weapons", weapon_controls, |id| {
        ["w-handed-off-", "w-speed-", "w-magic-", "w-mindmg-"]
            .iter()
            .any(|p| numbered(id, p))
            || [
                "w-handed-only-0",
                // the three whose strength box holds a whole number
                "w-str-0",
                "w-str-30",
                "w-str-60",
                "w-nonmagic",
                "w-nonmagic-magic3",
                "w-bsonly",
                "w-nolimit",
            ]
            .contains(&id)
    })
    .await;
    assert_eq!(checked, 25);
}

/// The level 50 warrior of fixtures/rules/rows.json (`warrior-weapons-plain`), as the wire
/// character.
fn warrior() -> Value {
    let fx = fixture();
    character(&fx, case(&fx, "warrior-weapons-plain"))
}

/// A request that lists for the character.
fn for_character(ch: &Value, level_ahead: i64, options: Value) -> Value {
    json!({
        "character": ch,
        "global_filter": {"use_character": true, "level_ahead": level_ahead},
        "options": options,
    })
}

fn cells_of(got: &Value) -> Vec<&Value> {
    rows(got).iter().map(|r| &r["cells"]).collect()
}

#[tokio::test]
async fn new_fields_left_out_change_nothing() {
    let app = filters_router();
    let ch = warrior();
    for tab in ["weapons", "armour", "spells", "items"] {
        let spelled_out = json!({
            "weapons": {}, "armour": {}, "vs_worn": false, "upgrades_only": false,
        });
        let compared = json!({"vs_worn": true});
        let requests = [
            (
                json!({"options": {}}),
                json!({"options": spelled_out}),
                json!({"options": compared}),
            ),
            (
                json!({"character": ch, "global_filter": {"use_character": true}, "options": {}}),
                for_character(&ch, 0, spelled_out.clone()),
                for_character(&ch, 0, compared.clone()),
            ),
        ];
        for (plain, defaults, with_vs_worn) in requests {
            let got = ask(&app, tab, &plain).await;
            assert!(
                !rows(&got).is_empty(),
                "{tab}: an empty list proves nothing"
            );
            assert_eq!(got, ask(&app, tab, &defaults).await, "{tab}");
            let other = ask(&app, tab, &with_vs_worn).await;
            assert_eq!(got["columns"], other["columns"], "{tab}");
            assert_eq!(cells_of(&got), cells_of(&other), "{tab}");
        }
    }
}

/// How many rows that have a record a response lists.
fn item_rows(got: &Value) -> u64 {
    rows(got).iter().filter(|r| number(r) > 0).count() as u64
}

/// The counts of a facet must be the lengths of the lists its values give, whether or not the
/// request picks one itself. `chosen` puts a value of the facet into the options.
async fn facets_follow(
    app: &axum::Router,
    tab: &str,
    facet: &str,
    keys: &[&str],
    request: &dyn Fn(Value) -> Value,
    chosen: fn(&str) -> Value,
) {
    let open = ask(app, tab, &request(json!({}))).await;
    let counts = &open["facets"][facet];
    assert_eq!(
        counts.as_object().unwrap().len(),
        keys.len(),
        "{tab}: every key is present"
    );
    let mut total = 0;
    for key in keys {
        let got = ask(app, tab, &request(chosen(key))).await;
        assert_eq!(counts[*key], item_rows(&got), "{tab} {key}");
        assert_eq!(
            got["facets"], open["facets"],
            "{tab} {key}: counts do not narrow"
        );
        total += item_rows(&got);
    }
    assert!(total > 0, "{tab}: nothing was counted");
    assert_eq!(total, item_rows(&open), "{tab}: the values split the list");
}

fn slot_chosen(key: &str) -> Value {
    json!({"armour": {"slot": key}})
}

fn type_chosen(key: &str) -> Value {
    json!({"weapons": {"types": [key]}})
}

/// `extra` laid over `options`.
fn merged(mut options: Value, extra: &Value) -> Value {
    for (k, v) in extra.as_object().unwrap() {
        options[k] = v.clone();
    }
    options
}

#[tokio::test]
async fn facet_counts_match_the_filtered_lists() {
    let app = filters_router();
    let plain = |options: Value| json!({ "options": options });
    facets_follow(&app, "armour", "slot", &SLOTS, &plain, slot_chosen).await;
    facets_follow(&app, "weapons", "type", &WEAPON_KINDS, &plain, type_chosen).await;
    // the counts go through the same steps as the list: here the second pass of levels ahead
    let mut ch = warrior();
    ch["level"] = json!(20);
    let ahead = |options: Value| for_character(&ch, 5, options);
    facets_follow(&app, "armour", "slot", &SLOTS, &ahead, slot_chosen).await;
    facets_follow(&app, "weapons", "type", &WEAPON_KINDS, &ahead, type_chosen).await;
    // the other lists have no facets
    for tab in ["spells", "items"] {
        let got = ask(&app, tab, &json!({"options": {}})).await;
        assert!(got.get("facets").is_none(), "{tab}");
    }
}

/// Find a level at which five levels ahead widens the tab's list and check the wider list there:
/// the list at the character's level comes first and unchanged, and every row after it says the
/// level it unlocks at. False when no level from 1 to 60 widens the list.
async fn ahead_widens(app: &axum::Router, tab: &str, level_column: &str) -> bool {
    let mut ch = warrior();
    for level in 1..=60 {
        ch["level"] = json!(level);
        let base = ask(app, tab, &for_character(&ch, 0, json!({}))).await;
        let ahead = ask(app, tab, &for_character(&ch, 5, json!({}))).await;
        let (near, far) = (rows(&base), rows(&ahead));
        if far.len() == near.len() {
            continue;
        }
        assert!(far.len() > near.len(), "{tab} at {level}: the list shrank");
        assert_eq!(base["columns"], ahead["columns"], "{tab} at {level}");
        // whole rows, so a row of the list at the character's level has no unlock_level either
        assert_eq!(near[..], far[..near.len()], "{tab} at {level}");
        assert!(near.iter().all(|r| r.get("unlock_level").is_none()));
        let k = column(&ahead, level_column);
        for r in &far[near.len()..] {
            let unlock = r["unlock_level"]
                .as_i64()
                .unwrap_or_else(|| panic!("{tab} at {level}: record {} has no level", number(r)));
            assert!(
                level < unlock && unlock <= level + 5,
                "{tab} at {level}: {unlock}"
            );
            assert_eq!(r["cells"][k]["sort"], unlock, "{tab} record {}", number(r));
        }
        // the option belongs to "use character": a bar with its own values has no later level
        let own = json!({"use_character": false, "class": 1, "level": level});
        let mut own_ahead = own.clone();
        own_ahead["level_ahead"] = json!(5);
        let request = |bar: &Value| json!({"character": ch, "global_filter": bar, "options": {}});
        assert_eq!(
            ask(app, tab, &request(&own)).await,
            ask(app, tab, &request(&own_ahead)).await,
            "{tab} at {level}"
        );
        return true;
    }
    false
}

#[tokio::test]
async fn levels_ahead_only_adds_rows() {
    let app = filters_router();
    // the level cell of each list: "Level" on Armour, "LVL" on Weapons and Spells
    for (tab, level_column) in [("armour", "level"), ("weapons", "lvl"), ("spells", "lvl")] {
        assert!(
            ahead_widens(&app, tab, level_column).await,
            "no level widens the {tab} list"
        );
    }
}

/// Copies of the first item of `item_type` (1 weapon, 0 armour) without a level rule, one per
/// `(number, from, to)`, usable from level `from` to level `to` only (abilities 135 and 136).
fn windowed(items: &mut Vec<touchstone_model::Item>, item_type: i32, windows: &[(i32, i32, i32)]) {
    let model = items
        .iter()
        .find(|it| {
            it.item_type == item_type
                && it.in_game
                && it.limit == 0
                && (item_type != 0 || it.worn == 2)
                && it
                    .abilities
                    .iter()
                    .all(|a| ![135, 136].contains(&a.ability))
        })
        .unwrap()
        .clone();
    for &(number, from, to) in windows {
        let mut it = model.clone();
        it.number = number;
        let mut free = it.abilities.iter_mut().filter(|a| a.ability == 0);
        for (ability, value) in [(135, from), (136, to)] {
            *free.next().unwrap() = touchstone_model::AbilitySlot { ability, value };
        }
        items.push(it);
    }
}

// touchstone's own: levels ahead lists an item usable at some level from the character's to the
// last one, here one whose window (abilities 135 and 136, as ItemIsUsableByChar reads them) lies
// strictly between the two, which neither the character's level nor the last level can use
#[tokio::test]
async fn levels_ahead_lists_an_item_usable_only_on_the_way() {
    // 90001/90011 open and close inside 20 to 25; 90002/90012 open after 25; 90003/90013 closed
    // before 20
    let windows = |base: i32| [(base + 1, 22, 23), (base + 2, 26, 30), (base + 3, 10, 19)];
    let app = filters_router_with(|items| {
        windowed(items, 1, &windows(90_000));
        windowed(items, 0, &windows(90_010));
    });
    let mut ch = warrior();
    for (tab, base) in [("weapons", 90_000), ("armour", 90_010)] {
        ch["level"] = json!(22);
        let at = ask(&app, tab, &for_character(&ch, 0, json!({}))).await;
        assert_eq!(
            row(&at, i64::from(base + 1))["number"],
            base + 1,
            "{tab}: usable at 22"
        );
        ch["level"] = json!(20);
        let got = ask(&app, tab, &for_character(&ch, 5, json!({}))).await;
        assert_eq!(row(&got, i64::from(base + 1))["unlock_level"], 22, "{tab}");
        for missing in [base + 2, base + 3] {
            assert!(
                rows(&got).iter().all(|r| r["number"] != missing),
                "{tab}: {missing} is listed"
            );
        }
        // a chosen chip lists the same rows as the open list holds of its kind
        let chips: Vec<Value> = if tab == "weapons" {
            WEAPON_KINDS.iter().map(|k| type_chosen(k)).collect()
        } else {
            vec![slot_chosen("head")]
        };
        let mut found = 0;
        for chip in chips {
            let cut = ask(&app, tab, &for_character(&ch, 5, chip)).await;
            found += rows(&cut)
                .iter()
                .filter(|r| r["number"] == base + 1 && r["unlock_level"] == 22)
                .count();
        }
        assert_eq!(found, 1, "{tab}");
    }
}

/// The values the comparison reads from a row, parsed from the texts of its cells.
fn compared_values(got: &Value, r: &Value) -> Vec<f64> {
    got["vs_worn"]["columns"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| {
            let of = c["of"].as_str().unwrap();
            let text = r["cells"][column(got, of)]["text"].as_str().unwrap();
            let part = match (of, c["id"].as_str().unwrap()) {
                ("ac_dr", "ac") => text.split('/').next().unwrap(),
                ("ac_dr", _) => text.split('/').nth(1).unwrap(),
                _ => text,
            };
            part.parse()
                .unwrap_or_else(|_| panic!("{of} is not a number: {text:?}"))
        })
        .collect()
}

fn floats(v: &Value) -> Vec<f64> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|n| n.as_f64().unwrap())
        .collect()
}

fn close(a: &[f64], b: &[f64]) -> bool {
    a.len() == b.len() && a.iter().zip(b).all(|(x, y)| (x - y).abs() < 1e-9)
}

/// Check every compared row of a response against its own cells: the worn item is the one in the
/// row's slot, each delta is the row's value less the worn item's, and "upgrade" follows the rule
/// (more damage per round for a weapon; for armour better in AC, DR, accuracy or crits and worse
/// in none). Answers how many rows were compared.
fn check_vs_worn(tab: &str, got: &Value, equipped: &[i64]) -> usize {
    let decides: &[&str] = if tab == "weapons" {
        &["dmg_rnd"]
    } else {
        &["ac", "dr", "acc", "crits"]
    };
    let columns = got["vs_worn"]["columns"].as_array().unwrap();
    let worn = got["vs_worn"]["worn"].as_array().unwrap();
    for w in worn {
        let slot = w["slot"].as_u64().unwrap() as usize;
        assert_eq!(w["number"], equipped[slot], "{tab} slot {slot}");
        // where the list holds the worn item, its values are that row's
        if let Some(own) = rows(got).iter().find(|r| r["number"] == w["number"]) {
            assert!(
                close(&floats(&w["values"]), &compared_values(got, own)),
                "{tab} slot {slot}"
            );
            assert_eq!(w["name"], own["cells"][column(got, "name")]["text"]);
        }
    }
    let mut compared = 0;
    for r in rows(got) {
        let Some(v) = r.get("vs_worn") else {
            continue;
        };
        let n = number(r);
        let slot = v["slot"].as_u64().unwrap() as usize;
        assert_eq!(v["worn"], equipped[slot], "{tab} record {n}");
        let theirs = worn
            .iter()
            .find(|w| w["slot"] == v["slot"])
            .map_or_else(|| vec![0.0; columns.len()], |w| floats(&w["values"]));
        let want: Vec<f64> = compared_values(got, r)
            .iter()
            .zip(&theirs)
            .map(|(mine, worn)| ((mine - worn) * 100.0).round() / 100.0)
            .collect();
        let deltas = floats(&v["deltas"]);
        assert!(close(&deltas, &want), "{tab} record {n}: {deltas:?}");
        let decided: Vec<f64> = columns
            .iter()
            .zip(&deltas)
            .filter(|(c, _)| decides.contains(&c["id"].as_str().unwrap()))
            .map(|(_, d)| *d)
            .collect();
        assert_eq!(decided.len(), decides.len());
        let upgrade = decided.iter().all(|d| *d >= 0.0) && decided.iter().any(|d| *d > 0.0);
        assert_eq!(v["upgrade"], upgrade, "{tab} record {n}: {deltas:?}");
        compared += 1;
    }
    compared
}

fn equipped_of(ch: &Value) -> Vec<i64> {
    ch["equipped"]
        .as_array()
        .unwrap()
        .iter()
        .map(|n| n.as_i64().unwrap())
        .collect()
}

/// Two records of a list to compare: the first row, and the first after it whose `cell` differs
/// (so the comparison has something to show), else the second row.
fn two_rows(got: &Value, cell: &str) -> (i64, i64) {
    let k = column(got, cell);
    let listed: Vec<&Value> = rows(got).iter().filter(|r| number(r) > 0).collect();
    let first = listed[0];
    let second = listed[1..]
        .iter()
        .find(|r| r["cells"][k]["text"] != first["cells"][k]["text"])
        .unwrap_or(&listed[1]);
    (number(first), number(second))
}

/// What the worn item's own row says: compared with itself.
fn own_row(slot: usize, number: i64) -> Value {
    json!({"slot": slot, "worn": number, "deltas": [0, 0, 0, 0, 0], "upgrade": false})
}

#[tokio::test]
async fn vs_worn_is_the_difference_of_the_cells() {
    let app = filters_router();
    let mut ch = warrior();
    let naked = json!(vec![0; 20]);

    // armour: two rows of one slot, the first of them worn. InvenAddEquip: head is slot 0, torso 4
    ch["equipped"] = naked.clone();
    let mut picked = None;
    for (key, slot, name) in [("head", 0, "Head"), ("torso", 4, "Torso")] {
        let list = ask(&app, "armour", &for_character(&ch, 0, slot_chosen(key))).await;
        if rows(&list).len() >= 2 {
            picked = Some((key, slot, name, two_rows(&list, "ac_dr")));
            break;
        }
    }
    let (key, slot, slot_name, (first, second)) = picked.expect("two rows of one slot");
    ch["equipped"][slot] = json!(first);
    let options = merged(slot_chosen(key), &json!({"vs_worn": true}));
    let got = ask(&app, "armour", &for_character(&ch, 0, options)).await;
    assert_eq!(
        got["vs_worn"]["columns"],
        json!([
            {"id": "ac", "header": "AC", "of": "ac_dr", "better": "higher"},
            {"id": "dr", "header": "DR", "of": "ac_dr", "better": "higher"},
            {"id": "enc", "header": "Enc", "of": "enc", "better": "lower"},
            {"id": "acc", "header": "Acc", "of": "acc", "better": "higher"},
            {"id": "crits", "header": "Crits", "of": "crits", "better": "higher"},
        ])
    );
    assert_eq!(row(&got, first)["vs_worn"], own_row(slot, first));
    assert_eq!(row(&got, second)["vs_worn"]["slot"], slot);
    assert_eq!(row(&got, second)["vs_worn"]["worn"], first);
    assert_eq!(
        check_vs_worn("armour", &got, &equipped_of(&ch)),
        rows(&got).len()
    );
    let worn = got["vs_worn"]["worn"].as_array().unwrap();
    assert_eq!(worn.len(), 1);
    assert_eq!(worn[0]["slot"], slot);
    assert_eq!(worn[0]["slot_name"], slot_name);
    assert_eq!(worn[0]["number"], first);
    assert!(close(
        &floats(&worn[0]["values"]),
        &compared_values(&got, row(&got, first))
    ));

    // weapons: the same against slot 16, with the damage calculated for the character
    ch["equipped"] = naked.clone();
    let calc = json!({"calc_combat": true});
    let list = ask(&app, "weapons", &for_character(&ch, 0, calc.clone())).await;
    let (first, second) = two_rows(&list, "dmg_rnd");
    ch["equipped"][16] = json!(first);
    let options = merged(calc, &json!({"vs_worn": true}));
    let got = ask(&app, "weapons", &for_character(&ch, 0, options)).await;
    assert_eq!(
        got["vs_worn"]["columns"],
        json!([
            {"id": "dmg_rnd", "header": "Dmg/Rnd", "of": "dmg_rnd", "better": "higher"},
            {"id": "acc", "header": "Acc", "of": "acc", "better": "higher"},
            {"id": "crits", "header": "Crits", "of": "crits", "better": "higher"},
            {"id": "speed", "header": "Speed", "of": "speed", "better": "lower"},
            {"id": "enc", "header": "Enc", "of": "enc", "better": "lower"},
        ])
    );
    assert_eq!(row(&got, first)["vs_worn"], own_row(16, first));
    assert_eq!(row(&got, second)["vs_worn"]["slot"], 16);
    assert_eq!(row(&got, second)["vs_worn"]["worn"], first);
    assert_eq!(
        check_vs_worn("weapons", &got, &equipped_of(&ch)),
        item_rows(&got) as usize
    );
    let worn = got["vs_worn"]["worn"].as_array().unwrap();
    assert_eq!(worn.len(), 1);
    assert_eq!(worn[0]["slot_name"], "Weapon");
    assert_eq!(worn[0]["number"], first);

    // the worn weapon's values are those of its own row whatever the filter leaves of the list.
    // FilterWeapons forces the calculation of a backstab list for a character without stealth,
    // and the worn weapon's row must be forced too when no listed row is there to copy from:
    // here the damage box empties the list (the surprise punch is all that is left)
    let backstab = json!({"calc_combat": true, "attack": 4, "vs_worn": true});
    let full = ask(&app, "weapons", &for_character(&ch, 0, backstab.clone())).await;
    assert!(item_rows(&full) > 0);
    assert_ne!(full["vs_worn"]["worn"], got["vs_worn"]["worn"]);
    let nothing = merged(backstab, &json!({"weapons": {"min_damage": 99999}}));
    let cut = ask(&app, "weapons", &for_character(&ch, 0, nothing)).await;
    assert_eq!(item_rows(&cut), 0);
    assert_eq!(cut["vs_worn"], full["vs_worn"]);

    // the two fingers: a worn ring is compared with its own slot, another ring with the first
    // finger while both are taken
    ch["equipped"] = naked.clone();
    let fingers = merged(slot_chosen("finger"), &json!({"vs_worn": true}));
    let list = ask(&app, "armour", &for_character(&ch, 0, fingers.clone())).await;
    let rings: Vec<i64> = rows(&list).iter().map(number).collect();
    assert!(rings.len() >= 3, "three rings are needed: {rings:?}");
    ch["equipped"][9] = json!(rings[0]);
    ch["equipped"][10] = json!(rings[1]);
    let got = ask(&app, "armour", &for_character(&ch, 0, fingers.clone())).await;
    assert_eq!(row(&got, rings[0])["vs_worn"], own_row(9, rings[0]));
    assert_eq!(row(&got, rings[1])["vs_worn"], own_row(10, rings[1]));
    assert_eq!(row(&got, rings[2])["vs_worn"]["slot"], 9);
    assert_eq!(row(&got, rings[2])["vs_worn"]["worn"], rings[0]);
    assert_eq!(
        check_vs_worn("armour", &got, &equipped_of(&ch)),
        rings.len()
    );
    let names: Vec<&Value> = got["vs_worn"]["worn"]
        .as_array()
        .unwrap()
        .iter()
        .map(|w| &w["slot_name"])
        .collect();
    assert_eq!(names, ["Finger 1", "Finger 2"]);

    // and with the first finger free, with that one, which is empty
    ch["equipped"][9] = json!(0);
    let got = ask(&app, "armour", &for_character(&ch, 0, fingers)).await;
    for free in [rings[0], rings[2]] {
        assert_eq!(row(&got, free)["vs_worn"]["slot"], 9);
        assert_eq!(row(&got, free)["vs_worn"]["worn"], 0);
    }
    assert_eq!(row(&got, rings[1])["vs_worn"], own_row(10, rings[1]));
    assert_eq!(
        check_vs_worn("armour", &got, &equipped_of(&ch)),
        rings.len()
    );

    // nothing is compared without a character in use: none sent, or one the bar leaves out
    let own_values = json!({"use_character": false, "class": 1, "level": 50});
    for tab in ["armour", "weapons"] {
        for body in [
            json!({"options": {"vs_worn": true}}),
            json!({"character": ch, "global_filter": own_values, "options": {"vs_worn": true}}),
        ] {
            let got = ask(&app, tab, &body).await;
            assert!(got.get("vs_worn").is_none(), "{tab}");
            assert!(rows(&got).iter().all(|r| r.get("vs_worn").is_none()));
        }
    }
}

/// "Upgrades only" must leave exactly the rows the comparison marks, and the counts must follow.
async fn upgrades_cut(
    app: &axum::Router,
    ch: &Value,
    tab: &str,
    facet: &str,
    keys: &[&str],
    chosen: fn(&str) -> Value,
    options: &Value,
) {
    let compared = merged(options.clone(), &json!({"vs_worn": true}));
    let only = merged(compared.clone(), &json!({"upgrades_only": true}));
    let all = ask(app, tab, &for_character(ch, 0, compared)).await;
    let cut = ask(app, tab, &for_character(ch, 0, only.clone())).await;
    let upgrades: Vec<&Value> = rows(&all)
        .iter()
        .filter(|r| r["vs_worn"]["upgrade"] == true)
        .collect();
    assert!(!upgrades.is_empty(), "{tab}: nothing is an upgrade");
    assert!(
        upgrades.len() < rows(&all).len(),
        "{tab}: everything is an upgrade"
    );
    assert_eq!(rows(&cut).iter().collect::<Vec<_>>(), upgrades, "{tab}");
    assert_eq!(check_vs_worn(tab, &cut, &equipped_of(ch)), upgrades.len());
    assert_eq!(cut["columns"], all["columns"]);
    assert_eq!(cut["vs_worn"], all["vs_worn"]);
    let request = |extra: Value| for_character(ch, 0, merged(only.clone(), &extra));
    facets_follow(app, tab, facet, keys, &request, chosen).await;
}

#[tokio::test]
async fn upgrades_only_keeps_upgrades_and_counts_follow() {
    let app = filters_router();
    // the fixture's warrior wears armour in most slots
    let mut ch = warrior();
    upgrades_cut(&app, &ch, "armour", "slot", &SLOTS, slot_chosen, &json!({})).await;

    // and wields nothing: give it the weapon in the middle of its list, by damage
    let calc = json!({"calc_combat": true});
    let list = ask(&app, "weapons", &for_character(&ch, 0, calc.clone())).await;
    let k = column(&list, "dmg_rnd");
    let mut by_damage: Vec<&Value> = rows(&list).iter().filter(|r| number(r) > 0).collect();
    by_damage.sort_by(|a, b| {
        let damage = |r: &Value| r["cells"][k]["sort"].as_f64().unwrap();
        damage(a).total_cmp(&damage(b))
    });
    ch["equipped"][16] = json!(number(by_damage[by_damage.len() / 2]));
    upgrades_cut(
        &app,
        &ch,
        "weapons",
        "type",
        &WEAPON_KINDS,
        type_chosen,
        &calc,
    )
    .await;

    // without a character in use the flag does nothing
    for tab in ["armour", "weapons"] {
        assert_eq!(
            ask(&app, tab, &json!({"options": {}})).await,
            ask(
                &app,
                tab,
                &json!({"options": {"vs_worn": true, "upgrades_only": true}})
            )
            .await,
            "{tab}"
        );
    }
}

#[tokio::test]
async fn bad_list_filters_are_refused() {
    let app = filters_router();
    for options in [
        json!({"weapons": {"types": ["staff"]}}),
        json!({"weapons": {"max_str": -1}}),
        json!({"armour": {"slot": "tail"}}),
        json!({"armour": {"nonsense": 1}}),
    ] {
        for tab in ["weapons", "armour"] {
            let (status, got) = post(
                &app,
                &format!("/api/evaluate/{tab}"),
                &json!({ "options": options }),
            )
            .await;
            assert_eq!(status, StatusCode::BAD_REQUEST, "{tab} {options}: {got}");
        }
    }
}

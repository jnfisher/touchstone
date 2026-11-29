//! The labels of the monster pane's calculated sections (damage, scripting, lair, reach) over the stock
//! database, against fixtures/data/monster_line_labels.json. The web reads the same file and fails for a
//! label it has no words for (web/src/lib/wording.test.ts), so a label the server starts to send cannot
//! reach the screen as MME's shorthand unnoticed.
//!
//! A pane takes over a tenth of a second in a debug build, so the sweep over every stock monster in
//! every state is `#[ignore]`d (CLAUDE.md rule 7); the test CI runs asks only for the monsters the sweep
//! found to show each label first, which the fixture lists. Refresh both with:
//!
//!   cargo test --release -p touchstone --test all pane_labels::sweep -- --ignored --nocapture

use std::collections::{BTreeMap, BTreeSet};

use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::chests::serve;
use crate::panes::call;

const FIXTURE: &str = "../../fixtures/data/monster_line_labels.json";
const SECTIONS: [&str; 4] = ["damage", "scripting", "lair", "reach"];

/// The requests of the survey: no character, a character (with its default one-shot attack, a weapon
/// attack with backstab, martial arts) and a party of two in lair mode. The weapon list's "vs Mob"
/// choice is left out: it sets the weapon list's boxes, which the monster pane does not read.
fn states() -> Vec<(&'static str, Value)> {
    let attack = |attack_type: i32, backstab: bool, martial_art: i32| {
        json!({
            "attack_type": attack_type, "backstab": backstab, "backstab_weapon": 0,
            "martial_art": martial_art, "spell_num": 0, "spell_lvl": 0, "manual_p": 0, "manual_m": 0,
            "use_meditate": false, "heal_type": 0, "heal_spell_num": 0, "heal_spell_lvl": 5,
            "heal_rounds": 30, "heal_manual": 0
        })
    };
    // the stock Warrior and Human
    let character = |attack: Value| {
        json!({
            "name": "Labels", "class": 1, "race": 1, "level": 20, "global_filter": true,
            "stats": [50, 50, 50, 50, 50, 50], "attack": attack
        })
    };
    let with = |attack: Value| json!({"character": character(attack), "global_filter": {"use_character": true}});
    let mut party = with(attack(0, false, 0));
    party["options"] = json!({"monsters": {"lair": true, "party": {"size": "2"}}});
    vec![
        ("no character", json!({})),
        ("character", with(attack(0, false, 0))),
        ("weapon and backstab", with(attack(1, true, 0))),
        ("martial arts", with(attack(4, false, 1))),
        ("party of two", party),
    ]
}

/// Each label (digits as 0) of the calculated sections, with the first monster asked that shows it.
type Seen = BTreeMap<(String, String), i64>;

async fn collect(numbers: &[i64]) -> Seen {
    let (app, _dir) = serve();
    let mut seen = Seen::new();
    for (state, body) in states() {
        for &n in numbers {
            let (status, pane) =
                call(&app, &format!("/api/detail/monsters/{n}"), Some(&body)).await;
            assert_eq!(status, StatusCode::OK, "{state}, monster {n}: {pane}");
            for line in pane["lines"].as_array().into_iter().flatten() {
                let section = line["section"].as_str().unwrap_or("");
                let label = line["label"].as_str().unwrap_or("").trim();
                // a blank label prints nothing, so it has nothing to word
                if !SECTIONS.contains(&section) || label.is_empty() {
                    continue;
                }
                let label: String = label
                    .chars()
                    .map(|c| if c.is_ascii_digit() { '0' } else { c })
                    .collect();
                seen.entry((section.to_owned(), label)).or_insert(n);
            }
        }
    }
    seen
}

fn fixture() -> Value {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(FIXTURE);
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn labels_of(fx: &Value) -> Vec<(String, String)> {
    fx["labels"]
        .as_array()
        .unwrap()
        .iter()
        .map(|l| {
            (
                l["section"].as_str().unwrap().to_owned(),
                l["label"].as_str().unwrap().to_owned(),
            )
        })
        .collect()
}

/// The fixture as it would be written for what was seen, for the failure message.
fn rewritten(seen: &Seen, monsters: &BTreeSet<i64>) -> String {
    let labels: Vec<Value> = seen
        .keys()
        .map(|(section, label)| json!({"section": section, "label": label}))
        .collect();
    let mut fx = fixture();
    fx["labels"] = json!(labels);
    fx["monsters"] = json!(monsters);
    serde_json::to_string_pretty(&fx).unwrap()
}

#[tokio::test]
async fn calculated_labels_match_the_fixture() {
    let fx = fixture();
    let numbers: Vec<i64> = fx["monsters"]
        .as_array()
        .unwrap()
        .iter()
        .map(|n| n.as_i64().unwrap())
        .collect();
    let seen = collect(&numbers).await;
    let got: Vec<(String, String)> = seen.keys().cloned().collect();
    // fixtures/data/monster_line_labels.json: the labels the ignored sweep below found
    assert_eq!(
        got,
        labels_of(&fx),
        "the calculated sections' labels changed; give the new ones words in web/src/lib/wording.ts and run the \
         sweep to refresh the fixture (a labels list for these monsters alone follows):\n{}",
        rewritten(&seen, &numbers.iter().copied().collect())
    );
}

#[tokio::test]
#[ignore = "every stock monster in five states: over ten minutes in a debug build, two in release"]
async fn sweep() {
    let numbers: Vec<i64> = {
        let (app, _dir) = serve();
        let (status, list) = call(&app, "/api/monsters", None).await;
        assert_eq!(status, StatusCode::OK);
        list.as_array()
            .unwrap()
            .iter()
            .map(|m| m["number"].as_i64().unwrap())
            .collect()
    };
    let seen = collect(&numbers).await;
    let firsts: BTreeSet<i64> = seen.values().copied().collect();
    let text = rewritten(&seen, &firsts);
    println!("{text}");
    let got: Vec<(String, String)> = seen.keys().cloned().collect();
    // fixtures/data/monster_line_labels.json: the file this sweep prints
    assert_eq!(
        got,
        labels_of(&fixture()),
        "write the JSON above to {FIXTURE}"
    );
    let listed: BTreeSet<i64> = fixture()["monsters"]
        .as_array()
        .unwrap()
        .iter()
        .map(|n| n.as_i64().unwrap())
        .collect();
    assert_eq!(listed, firsts, "write the JSON above to {FIXTURE}");
}

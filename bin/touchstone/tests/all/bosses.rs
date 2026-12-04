//! The Bosses tab's route over the stock database (card B-001). The list is touchstone's own (no MME screen
//! has it), so the expected values are the stock data's own columns and the area and level rules worked by
//! hand (docs/differences.md, "Bosses tab").

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

use crate::chests::serve;

async fn list() -> Vec<Value> {
    let (app, _dir) = serve();
    let req = Request::builder()
        .uri("/api/bosses")
        .body(Body::empty())
        .unwrap();
    let res = app.oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    let v: Value = serde_json::from_slice(&bytes).unwrap();
    v["bosses"].as_array().unwrap().clone()
}

fn find(list: &[Value], number: i64) -> &Value {
    list.iter()
        .find(|b| b["number"].as_i64() == Some(number))
        .unwrap_or_else(|| panic!("monster {number} is not in the list"))
}

#[tokio::test]
async fn the_black_fortress_bosses_are_found_from_their_own_rooms() {
    let list = list().await;
    // Stock Monsters 174 (dark bishop), 176 (dark wizard) and 178 (master assassin) stand in rooms named
    // "Elaborate Chamber", "Spartan Bedroom" and "Dark Chamber"; the nearest rooms that share a name with
    // fifteen or more others are "Black Fortress, ...".
    for n in [174, 176, 178] {
        assert_eq!(find(&list, n)["area"], "Black Fortress", "monster {n}");
    }
}

#[tokio::test]
async fn a_row_carries_the_stock_columns() {
    let list = list().await;
    // Stock Monsters 185 (adult red dragon): AC 80, DR from the row, HP 3200, Magical 4, regen 75 hours,
    // EXP 47500 times ExpMulti 60, AvgDmg 238.5.
    let b = find(&list, 185);
    assert_eq!(b["name"], "adult red dragon");
    assert_eq!(b["ac"], 80);
    assert_eq!(b["hp"], 3200);
    assert_eq!(b["magic"], 4);
    assert_eq!(b["regen_hours"], 75);
    assert_eq!(b["exp"].as_f64(), Some(2_850_000.0));
    assert_eq!(b["damage"], 239);
    // 10 ln 238.5 + 6.5 ln 3200 - 59 = 47.5, rounded half away from zero
    assert_eq!(b["level"], 48);
    assert_eq!(b["band"], 45);
    assert_eq!(b["room"], serde_json::json!([7, 1358]));
}

#[tokio::test]
async fn drops_name_their_items_and_mark_chests() {
    let list = list().await;
    // Every drop is a Monsters DropItem with a chance; the chest flag is the item's type 8 (container).
    let mut chests = 0;
    for b in &list {
        for d in b["drops"].as_array().unwrap() {
            assert!(d["percent"].as_i64().unwrap() != 0);
            assert!(!d["name"].as_str().unwrap().is_empty());
            if d["chest"] == true {
                chests += 1;
            }
        }
    }
    assert!(chests > 0, "some boss drops a chest");
}

#[tokio::test]
async fn crowds_townsfolk_and_summoned_helpers_are_left_out() {
    let list = list().await;
    let numbers: Vec<i64> = list.iter().map(|b| b["number"].as_i64().unwrap()).collect();
    // 420 dwarven smith: game limit 20. 22 Aiken: 5 experience; 254 barmaid: 150 (under 500). 541 Vasili: only Vashti's summon spell
    // (Spell #280) brings it.
    for n in [420, 22, 254, 541] {
        assert!(!numbers.contains(&n), "monster {n} should not be a boss");
    }
    // a boss that a script summons is placed by the room that runs the script: 316 frost hydra comes from
    // Textblock #476, the command of room 3/632 "The Iceforge", near the Ancient Ruin
    assert_eq!(find(&list, 316)["area"], "Ancient Ruin");
}

#[test]
fn data_without_stored_averages_gets_simulated_damage() {
    // A live database stores no AvgDmg; the list then runs MME's default-defender simulation
    // (CalculateMonsterAvgDmg, 500 rounds), which lands near the stored figure for the same monster.
    let mut world = touchstone_data::mdb::load(crate::chests::stock_sqlite()).unwrap();
    let stored = world.get_monster(174).unwrap().avg_dmg;
    for m in &mut world.monsters {
        m.avg_dmg = 0.0;
    }
    let out = touchstone::bosses::list(&world, touchstone_rules::Profile::Stock);
    let b = out.bosses.iter().find(|b| b.number == 174).unwrap();
    let simulated = b.damage as f64;
    assert!(
        (simulated - stored).abs() < stored * 0.15,
        "simulated {simulated}, stored {stored}"
    );
    // the same data gives the same list
    let again = touchstone::bosses::list(&world, touchstone_rules::Profile::Stock);
    assert_eq!(again.bosses.len(), out.bosses.len());
    assert_eq!(again.bosses[0].damage, out.bosses[0].damage);
}

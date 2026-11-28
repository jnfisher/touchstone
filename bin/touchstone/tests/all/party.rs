//! `/api/party/*`: the Monsters tab's party boxes. The world is rebuilt from the header of
//! fixtures/rules/paste_party.json, as the rules tests of the same port do.

use axum::http::StatusCode;
use serde_json::json;

use crate::paste::{app_for, fixture, party_world, post};

#[tokio::test]
async fn averages_follow_the_boxes() {
    let fx = fixture("paste_party");
    let (_d, app) = app_for(party_world(&fx["header"]["data"], "v1.83"));
    let form = json!({
        "ac": ["", "40", "60", "", "", "", ""],
        "name": ["", "A", "B", "", "", "", ""],
    });
    let (status, got) = post(&app, "/api/party/average", &json!({ "form": form })).await;
    assert_eq!(status, StatusCode::OK, "{got}");
    // frmPasteChar CalculateAverageParty: AC 40 and 60 average 50, two members
    assert_eq!(got["form"]["ac"][0], "50");
    assert_eq!(got["form"]["party_total"], "2");
}

#[tokio::test]
async fn continue_builds_the_filter() {
    let fx = fixture("paste_party");
    let (_d, app) = app_for(party_world(&fx["header"]["data"], "v1.83"));
    let one = json!({ "form": { "party_total": "1" } });
    let (_, got) = post(&app, "/api/party/continue", &one).await;
    assert_eq!(got["status"], "info");
    // cmdContinue_Click: regen 12 -> Round(12/6)=2, heals 5 -> 7 (all given, so no question)
    let form = json!({
        "party_total": "3",
        "ac": ["50", "", "", "", "", "", ""],
        "regen_hp": ["12", "", "", "", "", "", ""],
        "heals": ["5", "", "", "", "", "", ""],
        "dmg": ["80", "", "", "", "", "", ""],
    });
    let req = json!({ "form": form, "current_damage": 99999 });
    let (_, got) = post(&app, "/api/party/continue", &req).await;
    assert_eq!(got["status"], "applied", "{got}");
    assert_eq!(got["filter"]["damage"], "7");
    assert_eq!(got["filter"]["ac"], "50");
    assert_eq!(got["filter"]["party_size"], "3");
    assert_eq!(got["filter"]["damage_out_phys"], "80");
    // only one of regen/heals given and a different value on the filter: the question comes first
    let form = json!({
        "party_total": "2",
        "regen_hp": ["12", "", "", "", "", "", ""],
    });
    let req = json!({ "form": form, "current_damage": 10 });
    let (_, ask) = post(&app, "/api/party/continue", &req).await;
    assert_eq!(ask["status"], "needs_answer");
    assert!(
        ask["question"]["text"]
            .as_str()
            .unwrap()
            .contains("[HEALS]")
    );
    let mut cancel = req.clone();
    cancel["answer"] = json!(2);
    let (_, got) = post(&app, "/api/party/continue", &cancel).await;
    assert_eq!(got["status"], "canceled");
    let mut no = req.clone();
    no["answer"] = json!(7);
    let (_, got) = post(&app, "/api/party/continue", &no).await;
    assert!(got["filter"]["damage"].is_null());
}

// U-003e removed Paste Party; nothing may answer on its old paths.
#[tokio::test]
async fn paste_party_routes_are_gone() {
    let fx = fixture("paste_party");
    let (_d, app) = app_for(party_world(&fx["header"]["data"], "v1.83"));
    for path in ["/api/paste/party", "/api/paste/party/continue"] {
        let (status, _) = post(&app, path, &json!({})).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
    }
}

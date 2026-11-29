//! The party boxes of the Monsters tab, filled from realm characters: `POST /api/party/average`
//! and `POST /api/party/continue`.
//!
//! The averaging is frmPasteChar `CalculateAverageParty` and the hand-over to the monster filter is
//! frmPasteChar `cmdContinue_Click`. MME reached both from its Paste Party screen; that screen is
//! gone here (U-003e), so the page posts the boxes it built from realm characters instead.

use std::sync::Arc;

use axum::extract::State;
use serde::{Deserialize, Serialize};
use touchstone_model::World;
use touchstone_rules::paste_char::{VB_CANCEL, VB_YES};
use touchstone_rules::paste_party::{self, PartyForm};
use touchstone_vb6 as vb;

use crate::calc::{ApiResult, Body, bad, json};
use crate::detail::nmr_ver;
use crate::paste::{Answer, Prompt};
use crate::state::AppState;

// ---------- the boxes on the wire ----------

/// The party boxes: index 0 is the average box, 1 to 6 the members.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(default)]
pub struct PartyFormJson {
    pub name: Vec<String>,
    pub ac: Vec<String>,
    pub dr: Vec<String>,
    pub mr: Vec<String>,
    pub dodge: Vec<String>,
    pub hitpoints: Vec<String>,
    pub rest_hp: Vec<String>,
    pub regen_hp: Vec<String>,
    pub accy: Vec<String>,
    pub heals: Vec<String>,
    pub dmg: Vec<String>,
    pub spell_dmg: Vec<String>,
    pub swings: Vec<String>,
    pub anti_magic: Vec<i16>,
    pub atk_last: Vec<bool>,
    pub atk_last_tag: Vec<String>,
    pub am_total: String,
    pub party_total: String,
}

fn strings(v: &[String]) -> [String; paste_party::SLOTS] {
    std::array::from_fn(|i| v.get(i).cloned().unwrap_or_default())
}

impl PartyFormJson {
    fn to_form(&self) -> PartyForm {
        PartyForm {
            name: strings(&self.name),
            ac: strings(&self.ac),
            dr: strings(&self.dr),
            mr: strings(&self.mr),
            dodge: strings(&self.dodge),
            hitpoints: strings(&self.hitpoints),
            rest_hp: strings(&self.rest_hp),
            regen_hp: strings(&self.regen_hp),
            accy: strings(&self.accy),
            heals: strings(&self.heals),
            dmg: strings(&self.dmg),
            spell_dmg: strings(&self.spell_dmg),
            swings: strings(&self.swings),
            anti_magic: std::array::from_fn(|i| self.anti_magic.get(i).copied().unwrap_or(0)),
            atk_last: std::array::from_fn(|i| self.atk_last.get(i).copied().unwrap_or(false)),
            atk_last_tag: strings(&self.atk_last_tag),
            am_total: self.am_total.clone(),
            party_total: self.party_total.clone(),
            hold_refresh: false,
        }
    }

    fn from_form(f: &PartyForm) -> Self {
        Self {
            name: f.name.to_vec(),
            ac: f.ac.to_vec(),
            dr: f.dr.to_vec(),
            mr: f.mr.to_vec(),
            dodge: f.dodge.to_vec(),
            hitpoints: f.hitpoints.to_vec(),
            rest_hp: f.rest_hp.to_vec(),
            regen_hp: f.regen_hp.to_vec(),
            accy: f.accy.to_vec(),
            heals: f.heals.to_vec(),
            dmg: f.dmg.to_vec(),
            spell_dmg: f.spell_dmg.to_vec(),
            swings: f.swings.to_vec(),
            anti_magic: f.anti_magic.to_vec(),
            atk_last: f.atk_last.to_vec(),
            atk_last_tag: f.atk_last_tag.to_vec(),
            am_total: f.am_total.clone(),
            party_total: f.party_total.clone(),
        }
    }
}

// ---------- averages ----------

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(default)]
pub struct PartyAverageRequest {
    pub form: PartyFormJson,
}

#[derive(Debug, Serialize)]
pub struct PartyAverageResponse {
    pub form: PartyFormJson,
}

/// The member boxes were filled in: MME recounts every column's average box, the party size and
/// the anti-magic total.
pub fn average(req: &PartyAverageRequest) -> PartyAverageResponse {
    let mut form = req.form.to_form();
    paste_party::calculate_average_party(&mut form, 0);
    PartyAverageResponse {
        form: PartyFormJson::from_form(&form),
    }
}

pub async fn average_route(Body(req): Body<PartyAverageRequest>) -> ApiResult {
    json(&average(&req))
}

// ---------- Continue ----------

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(default)]
pub struct PartyContinueRequest {
    pub form: PartyFormJson,
    /// `frmMain.txtMonsterDamage`: 99999 means "off".
    pub current_damage: f64,
    /// `frmMain.txtMonsterDamageOUT(0)` and `(1)`.
    pub current_damage_out: [f64; 2],
    /// The reply to the "Update the [HEALS] field?" question (6 yes, 7 no, 2 cancel).
    pub answer: Option<i32>,
}

/// What `cmdContinue_Click` writes into the monster filter; a field is present when MME writes it.
#[derive(Debug, Clone, Serialize, Default, PartialEq)]
pub struct PartyFilter {
    pub party_size: Option<String>,
    pub damage: Option<String>,
    pub ac: Option<String>,
    pub dr: Option<String>,
    pub mr: Option<String>,
    pub dodge: Option<String>,
    pub hitpoints: Option<String>,
    pub anti_magic: Option<String>,
    pub rest_hp: Option<String>,
    pub accy: Option<String>,
    pub swings: Option<String>,
    pub damage_out_phys: Option<String>,
    pub damage_out_spell: Option<String>,
}

#[derive(Debug, Serialize, Default)]
pub struct PartyContinueResponse {
    /// "applied", "canceled" (the question was answered Cancel), "needs_answer" or "info".
    pub status: &'static str,
    pub filter: Option<PartyFilter>,
    pub question: Option<Prompt>,
    pub message: Option<String>,
}

fn filled(s: &str) -> Option<String> {
    let t = s.trim_matches(' ');
    (!t.is_empty()).then(|| t.to_owned())
}

/// Port of frmPasteChar `cmdContinue_Click` for the party screen.
pub fn party_continue(
    world: &World,
    req: &PartyContinueRequest,
) -> Result<PartyContinueResponse, String> {
    let f = req.form.to_form();
    let nmr = nmr_ver(&world.info.nmr_version);
    if vb::val(&f.party_total) <= 1.0 {
        return Ok(PartyContinueResponse {
            status: "info",
            message: Some("Data only updated when party size > 1.".into()),
            ..Default::default()
        });
    }
    let mut filter = PartyFilter {
        party_size: Some(vb::cstr(vb::val(&f.party_total))),
        ..PartyFilter::default()
    };
    let regen_set = filled(&f.regen_hp[0]).is_some();
    let heals_set = filled(&f.heals[0]).is_some();
    if regen_set || heals_set {
        let mut update = true;
        let v6 =
            |r: Result<f64, vb::Vb6Error>| r.map_err(|e| format!("calculation error {}", e.code()));
        let healing_f = if nmr < 1.83 && !heals_set {
            v6(vb::round(vb::val(&f.regen_hp[0]) / 2.0, 0))?
                + v6(vb::round(vb::val(&f.rest_hp[0]) / 3.0, 0))?
        } else {
            v6(vb::round(vb::val(&f.regen_hp[0]) / 6.0, 0))? + vb::val(&f.heals[0])
        };
        let healing = vb::clng(healing_f).map_err(|e| format!("calculation error {}", e.code()))?;
        if healing > 0
            && (req.current_damage - 99999.0).abs() > f64::EPSILON
            && (!regen_set || !heals_set)
            && (req.current_damage - f64::from(healing)).abs() > f64::EPSILON
        {
            match req.answer {
                None => {
                    let temp = format!(
                        "Current value of {} would be overwritten to {}",
                        vb::cstr(vb::val(&vb::cstr(req.current_damage))),
                        healing
                    );
                    let (title, text) = if nmr < 1.83 {
                        (
                            "[DMG <=]",
                            "Either regen rate or healing spells not specified. These two fields are normally computed together to update the [DMG <=] field.\r\n\r\nThis is your sustainable damage IN/healing amount before requiring to rest. This is an older database and therefore does not scale this field with more damage. Instead, the filter will simply exclude mobs that deal more damage than this. The in-combat resting rate has been adjusted to compensate for this limitation.",
                        )
                    } else {
                        (
                            "[HEALS]",
                            "Either regen rate or healing spells not specified. These two fields are normally computed together to update the [HEALS] field.\r\n\r\nThis is your sustainable damage IN/healing amount before requiring to rest. If you have no additional healing, you probably want to answer yes.",
                        )
                    };
                    return Ok(PartyContinueResponse {
                        status: "needs_answer",
                        question: Some(Prompt {
                            kind: "yes_no_cancel",
                            text: format!("Update the {title} field? \r\n\r\n{text}\r\n\r\n{temp}"),
                            default: Answer::Button(VB_CANCEL),
                            answer: None,
                        }),
                        ..Default::default()
                    });
                }
                Some(VB_CANCEL) => {
                    return Ok(PartyContinueResponse {
                        status: "canceled",
                        ..Default::default()
                    });
                }
                Some(VB_YES) => {}
                Some(_) => update = false,
            }
        }
        if update && healing > 0 {
            filter.damage = Some(healing.to_string());
        }
    }
    filter.ac = filled(&f.ac[0]);
    filter.dr = filled(&f.dr[0]);
    filter.mr = filled(&f.mr[0]);
    filter.dodge = filled(&f.dodge[0]);
    filter.hitpoints = filled(&f.hitpoints[0]);
    filter.anti_magic = filled(&f.am_total);
    filter.rest_hp = filled(&f.rest_hp[0]);
    filter.accy = filled(&f.accy[0]);
    filter.swings = filled(&f.swings[0]);
    let dmg = filled(&f.dmg[0]);
    let spell = filled(&f.spell_dmg[0]);
    if let Some(d) = dmg.clone() {
        filter.damage_out_phys = Some(d);
        if spell.is_none() && req.current_damage_out[1] >= 9999.0 {
            filter.damage_out_spell = Some("0".into());
        }
    }
    if let Some(s) = spell.clone() {
        filter.damage_out_spell = Some(s);
        if dmg.is_none() && req.current_damage_out[0] >= 9999.0 {
            filter.damage_out_phys = Some("0".into());
        }
    }
    Ok(PartyContinueResponse {
        status: "applied",
        filter: Some(filter),
        ..Default::default()
    })
}

pub async fn continue_route(
    State(state): State<Arc<AppState>>,
    Body(req): Body<PartyContinueRequest>,
) -> ApiResult {
    let loaded = state.current();
    json(&party_continue(&loaded.world, &req).map_err(bad)?)
}

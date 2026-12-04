//! The Bosses tab: `GET /api/bosses` (card B-001).
//!
//! The choice of bosses, their areas and rough levels are `touchstone_rules::bosses`; this module supplies
//! each boss's damage a round and shapes the JSON. The list depends only on the data, so it is worked out
//! once per load and kept. Damage is the stored average where the data has one (MME's `AvgDmg`, from data
//! version 1.8), else MME's default-defender simulation (`CalculateMonsterAvgDmg`) over 500 rounds, which
//! is what a live database needs: it stores no averages.

use std::sync::Arc;

use axum::extract::State;
use axum::http::StatusCode;
use serde::Serialize;
use touchstone_model::{Monster, World};
use touchstone_rules::Profile;
use touchstone_rules::bosses::{Boss, band_start, bosses};
use touchstone_rules::monster_glue::{GlueEnv, calculate_monster_avg_dmg};
use touchstone_rules::monster_sim::MonsterSimInput;
use touchstone_vb6::Rnd;

use crate::calc::{ApiResult, json};
use crate::detail::nmr_ver;
use crate::state::AppState;

/// MME's default simulation length (`nGlobalMonsterSimRounds`).
const SIM_ROUNDS: i32 = 500;

#[derive(Debug, Clone, Serialize)]
pub struct DropJson {
    pub item: i32,
    pub name: String,
    pub percent: i32,
    pub chest: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct BossJson {
    pub number: i32,
    pub name: String,
    pub area: String,
    /// `[map, room]` of the room it spawns in, when one is known.
    pub room: Option<[i32; 2]>,
    pub room_name: String,
    pub level: i32,
    /// The band the level falls in: 1, 5, 10, 15...
    pub band: i32,
    pub magic: i32,
    pub ac: i32,
    pub dr: i32,
    pub mr: i32,
    pub hp: i32,
    pub exp: f64,
    /// Average damage a round, whole.
    pub damage: i64,
    pub regen_hours: i32,
    pub game_limit: i32,
    pub undead: bool,
    pub drops: Vec<DropJson>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ListJson {
    pub bosses: Vec<BossJson>,
}

fn boss_json(b: Boss) -> BossJson {
    BossJson {
        number: b.number,
        name: b.name,
        area: b.area,
        room: b.room.map(|(m, r)| [m, r]),
        room_name: b.room_name,
        level: b.rough_level,
        band: band_start(b.rough_level),
        magic: b.magic,
        ac: b.ac,
        dr: b.dr,
        mr: b.mr,
        hp: b.hp,
        exp: b.exp,
        // a damage figure is far below i64's range
        damage: b.damage.round() as i64,
        regen_hours: b.regen_hours,
        game_limit: b.game_limit,
        undead: b.undead,
        drops: b
            .drops
            .into_iter()
            .map(|d| DropJson {
                item: d.item,
                name: d.name,
                percent: d.percent,
                chest: d.chest,
            })
            .collect(),
    }
}

/// A boss's average damage a round against MME's default defender. Each simulation starts its own
/// generator, so the list is the same on every load of the same data.
fn damage_of(world: &World, profile: Profile, nmr: f64, m: &Monster) -> f64 {
    if nmr >= 1.8 && m.avg_dmg > 0.0 {
        return m.avg_dmg;
    }
    let env = GlueEnv {
        profile,
        nmr_ver: nmr,
    };
    let mut sim = MonsterSimInput::default();
    calculate_monster_avg_dmg(
        world,
        &env,
        m.number,
        SIM_ROUNDS,
        &mut sim,
        &mut Rnd::default(),
    )
    .map(|r| r.average_damage.to_f64())
    .unwrap_or(0.0)
}

/// Every boss of the load, as the tab lists them.
#[must_use]
pub fn list(world: &World, profile: Profile) -> ListJson {
    let nmr = nmr_ver(&world.info.nmr_version);
    let rows = bosses(world, |m| damage_of(world, profile, nmr, m));
    ListJson {
        bosses: rows.into_iter().map(boss_json).collect(),
    }
}

pub async fn list_route(State(state): State<Arc<AppState>>) -> ApiResult {
    let loaded = state.current();
    let out = tokio::task::spawn_blocking(move || loaded.bosses().clone())
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    json(&*out)
}

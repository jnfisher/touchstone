//! The class and race panes' typed fields: the record's own numbers, and the abilities with the
//! text `PullClassDetail` and `PullRaceDetail` join into the box.

use serde::Serialize;
use touchstone_model::{ArmourType, Class, ClassWeaponType, Magery, Race};
use touchstone_rules::ability_text::AbilityEnv;
use touchstone_rules::stats::{get_class_max_hp, get_class_min_hp};

use super::{AbilityJson, CodeLabel, abilities, code_label};

#[derive(Debug, Serialize)]
pub(crate) struct ClassJson {
    /// Percent of the experience table.
    exp_pct: i32,
    combat: i32,
    hp_min: i32,
    hp_max: i32,
    weapon: CodeLabel,
    armour: CodeLabel,
    magery: CodeLabel,
    magery_level: i32,
    abilities: Vec<AbilityJson>,
}

#[derive(Debug, Serialize)]
pub(crate) struct StatRangeJson {
    id: &'static str,
    label: &'static str,
    min: i32,
    max: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct RaceJson {
    exp_pct: i32,
    hp_bonus: i32,
    cp: i32,
    stats: Vec<StatRangeJson>,
    abilities: Vec<AbilityJson>,
}

/// `listed` is false when the pane's box stayed empty: there is then no ability text to mirror.
pub(crate) fn class(env: &AbilityEnv, c: &Class, listed: bool) -> ClassJson {
    ClassJson {
        // The Classes list's figures (AddClass2LV): the stored `MaxHits` is the width of the roll,
        // so a tile built from the raw columns would disagree with the list row beside it.
        exp_pct: c.exp_table.saturating_add(100),
        combat: c.combat_lvl.saturating_sub(2),
        hp_min: get_class_min_hp(Some(c)),
        hp_max: get_class_max_hp(Some(c)),
        weapon: code_label(
            c.weapon_type,
            ClassWeaponType::from_code(c.weapon_type).map(ClassWeaponType::label),
        ),
        armour: code_label(
            c.armour_type,
            ArmourType::from_code(c.armour_type).map(ArmourType::label),
        ),
        magery: code_label(
            c.magery_type,
            Magery::from_code(c.magery_type).map(Magery::label),
        ),
        magery_level: c.magery_lvl,
        // ability 59 only marks the class as allowed; the pane does not print it
        abilities: if listed {
            abilities(env, &c.abilities, |s| s.ability != 0 && s.ability != 59)
        } else {
            Vec::new()
        },
    }
}

/// `listed` as for [`class`].
pub(crate) fn race(env: &AbilityEnv, r: &Race, listed: bool) -> RaceJson {
    let stat = |id, label, min, max| StatRangeJson {
        id,
        label,
        min,
        max,
    };
    RaceJson {
        exp_pct: r.exp_table,
        hp_bonus: r.hp_per_lvl,
        cp: r.base_cp,
        stats: vec![
            stat("str", "Strength", r.m_str, r.x_str),
            stat("int", "Intellect", r.m_int, r.x_int),
            stat("wil", "Willpower", r.m_wil, r.x_wil),
            stat("agl", "Agility", r.m_agl, r.x_agl),
            stat("hea", "Health", r.m_hea, r.x_hea),
            stat("chm", "Charm", r.m_chm, r.x_chm),
        ],
        abilities: if listed {
            abilities(env, &r.abilities, |s| s.ability != 0)
        } else {
            Vec::new()
        },
    }
}

//! The spell pane's typed fields: the record's own numbers, what `CalculateSpellCast` answered
//! for the pane (`SpellDetail::cast`), and the facts the pane words (the effect, what resists it,
//! who may learn it), taken from the rows the text is joined from.

use serde::Serialize;
use touchstone_model::{Magery, Spell, World};
use touchstone_rules::Profile;
use touchstone_rules::ability_text::AbilityEnv;
use touchstone_rules::detail::spell::spell_targets_text;
use touchstone_rules::spell_cast::{SpellCastValues, spell_attack_type_enum};
use touchstone_rules::spells::{MinMaxRequest, get_current_spell_min_max};
use touchstone_vb6::val;

use super::{
    AbilityJson, Badge, CodeLabel, HeaderJson, NamedRef, abilities, class_ref, code_label,
};
use crate::panes::RowJson;

#[derive(Debug, Serialize)]
pub(crate) struct ResistJson {
    /// `TypeOfResists`: 0 never, 1 by anti-magic only, 2 by everything.
    code: i32,
    label: String,
    /// Percent of casts resisted outright; `None` where MME prints none.
    chance: Option<i16>,
}

/// `CalculateSpellCast` for the pane's caster.
#[derive(Debug, Serialize)]
pub(crate) struct CastJson {
    level: i16,
    min: i32,
    avg: i32,
    max: i32,
    /// Casts per round.
    casts: f64,
    duration: i16,
    /// The record's duration at the cast level before `CalculateSpellCast` raises anything below
    /// 1 to 1, so a spell that lasts one round can be told from an instant one.
    base_duration: i32,
    mana_cost: i16,
    /// Percent of casts that go off.
    chance: i16,
    oom_rounds: i16,
    does_damage: bool,
    does_heal: bool,
    round_damage: i32,
    round_heal: i32,
    /// The caster is the filter's character rather than the maximum-level stand-in.
    uses_character: bool,
}

#[derive(Debug, Serialize)]
pub(crate) struct SpellJson {
    short: String,
    req_level: i32,
    cap: i32,
    mana: i32,
    energy: i32,
    difficulty: i32,
    magery: CodeLabel,
    magery_level: i32,
    target: CodeLabel,
    attack_type: CodeLabel,
    resist: Option<ResistJson>,
    learnable: bool,
    effect: String,
    cast: Option<CastJson>,
    abilities: Vec<AbilityJson>,
    classes: Vec<NamedRef>,
    removes: String,
    usable: Option<bool>,
}

fn magery(code: i32) -> CodeLabel {
    code_label(code, Magery::from_code(code).map(Magery::label))
}

/// The pane's header: the record's name and number, and the magery it needs as a badge.
pub(crate) fn header(spell: &Spell) -> HeaderJson {
    let mut h = HeaderJson::plain(spell.name.clone().unwrap_or_default(), spell.number);
    if spell.magery != 0 {
        h.badges.push(Badge {
            id: "magery",
            label: format!("{} {}", magery(spell.magery).label, spell.magery_lvl),
            tone: None,
        });
    }
    h
}

/// What the spell pane hands over.
pub(crate) struct SpellInputs<'a> {
    pub profile: Profile,
    pub world: &'a World,
    pub spell: &'a Spell,
    pub cast: Option<&'a SpellCastValues>,
    pub used_character: bool,
    pub usable: Option<bool>,
    /// The pane's rows; a pane MME's error handler ended has none.
    pub rows: &'a [RowJson],
    pub hide_record_numbers: bool,
    pub avg_level_max_all_stats: f64,
}

/// The class numbers of `Spells.Classes`, which holds them as "(1),(4)".
fn class_numbers(classes: &str) -> Vec<i32> {
    classes
        .split(',')
        .map(|part| val(&part.replace(['(', ')'], "")) as i32)
        .collect()
}

/// The duration `CalculateSpellCast` starts from: the same `GetCurrentSpellMinMax` call at the
/// cast level, read before its floor of 1.
fn base_duration(sp: &Spell, level: i16, avg_level_max_all_stats: f64) -> i32 {
    let mm = get_current_spell_min_max(
        Some(sp),
        avg_level_max_all_stats,
        &MinMaxRequest {
            use_level: level > 0,
            level,
            ..MinMaxRequest::default()
        },
    );
    // the duration is whole rounds by now: the record's number plus a truncated increase
    mm.n_dur.to_f64() as i32
}

pub(crate) fn spell(inp: &SpellInputs) -> SpellJson {
    let SpellInputs {
        profile,
        world,
        spell: sp,
        cast,
        ..
    } = *inp;
    let row = |label: &str| {
        inp.rows
            .iter()
            .find(|r| r.label == label)
            .map(|r| r.value.as_str())
    };
    let mut env = AbilityEnv::for_world(world, profile);
    env.hide_record_numbers = inp.hide_record_numbers;
    env.avg_level_max_all_stats = inp.avg_level_max_all_stats;
    SpellJson {
        short: sp.short.clone().unwrap_or_default(),
        req_level: sp.req_level,
        cap: sp.cap,
        mana: sp.mana_cost,
        energy: sp.energy_cost,
        difficulty: sp.diff,
        magery: magery(sp.magery),
        magery_level: sp.magery_lvl,
        target: CodeLabel {
            code: sp.targets,
            label: spell_targets_text(sp.targets),
        },
        attack_type: CodeLabel {
            code: sp.att_type,
            // a code outside MME's Integer is an error there; the number stands in as it does
            // for any code MME does not name
            label: i16::try_from(sp.att_type).map_or_else(
                |_| sp.att_type.to_string(),
                |n| spell_attack_type_enum(n, false),
            ),
        },
        resist: row("Resist").map(|label| ResistJson {
            code: sp.type_of_resists,
            label: label.to_owned(),
            chance: cast
                .map(|c| c.n_full_resist_chance)
                .filter(|chance| *chance > 0),
        }),
        learnable: sp.learnable,
        effect: row("Effect").unwrap_or_default().to_owned(),
        cast: cast.map(|c| CastJson {
            level: c.n_cast_level,
            min: c.n_min_cast,
            avg: c.n_avg_cast,
            max: c.n_max_cast,
            casts: c.n_num_casts,
            duration: c.n_duration,
            base_duration: base_duration(sp, c.n_cast_level, inp.avg_level_max_all_stats),
            mana_cost: c.n_mana_cost,
            chance: c.n_cast_chance,
            oom_rounds: c.n_oom,
            does_damage: c.b_does_damage,
            does_heal: c.b_does_heal,
            round_damage: c.n_avg_round_dmg,
            round_heal: c.n_avg_round_heals,
            uses_character: inp.used_character,
        }),
        abilities: abilities(&env, &sp.abilities, |s| s.ability != 0),
        // the pane names the classes only for data that restricts by class, so the list follows it
        classes: row("Classes").map_or_else(Vec::new, |_| {
            class_numbers(sp.classes.as_deref().unwrap_or(""))
                .into_iter()
                .map(|n| class_ref(world, n))
                .collect()
        }),
        removes: row("Removes").unwrap_or_default().to_owned(),
        usable: inp.usable,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // The column's shape: detail/spell.rs `class_list` reads it the same way.
    #[test]
    fn class_numbers_come_out_of_their_parentheses() {
        assert_eq!(class_numbers("(1),(4),(12)"), [1, 4, 12]);
        assert_eq!(class_numbers("(7)"), [7]);
    }
}

//! The monster pane's typed fields. The record gives the plain attributes; the figures MME rounds
//! or words on its way to a line (experience, attack chances, the stored damage, a spell's effect)
//! are read back from that line, so a page shows exactly MME's figure. The computed parts of the
//! pane (damage against the monster, the scripting estimate, lair statistics, reachability) stay
//! lines: [`sections`] groups them and `tone_of` says what their colours mean.

use serde::Serialize;
use touchstone_model::{Alignment, Monster, MonsterType, World};
use touchstone_rules::ability_text::{AbilityEnv, get_spell_name};
use touchstone_rules::detail::monster::MonsterRow;

use super::{
    AbilityJson, Badge, CodeLabel, HeaderJson, NamedRef, SourceJson, Tone, abilities, code_label,
    item_ref, monster_ref, spell_ref,
};
use crate::panes::LineJson;

#[derive(Debug, Serialize)]
pub(crate) struct SpellRefJson {
    spell: NamedRef,
    /// `PullSpellEQ` as the line words it.
    effect: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct AttackSpellJson {
    spell: NamedRef,
    effect: String,
    /// The level the monster casts at.
    level: i32,
    /// Percent.
    success: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct AttackJson {
    name: String,
    /// `physical`, `rob` or `spell`.
    kind: &'static str,
    /// Percent of the monster's attacks, as the line prints it.
    chance: i32,
    min: Option<i32>,
    max: Option<i32>,
    accuracy: Option<i32>,
    spell: Option<AttackSpellJson>,
    energy: i32,
    max_per_round: Option<i32>,
    hit_spell: Option<SpellRefJson>,
}

#[derive(Debug, Serialize)]
pub(crate) struct CashJson {
    copper: i64,
    /// The line's wording ("12.5 Gold (1P/25G)").
    text: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct DropJson {
    item: NamedRef,
    /// Percent.
    chance: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct BetweenRoundsJson {
    spell: NamedRef,
    effect: String,
    level: i32,
    /// Percent; MME prints the difference to the slot before, which can be negative.
    chance: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct DamageJson {
    /// Whose defences the figure is against: `none`, `character` or `party`.
    versus: &'static str,
    avg: f64,
    max: Option<f64>,
    note: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct MonsterJson {
    exp: i64,
    hp: i32,
    hp_regen: i32,
    ac: i32,
    dr: i32,
    mr: i32,
    #[serde(rename = "type")]
    kind: CodeLabel,
    alignment: CodeLabel,
    /// `yes`, `no` or `not_to_evil`.
    hostile: &'static str,
    undead: bool,
    regen_hours: i32,
    game_limit: i32,
    follow_pct: i32,
    charm_level: i32,
    bs_defense: i32,
    /// Per round.
    energy: i32,
    cash: Option<CashJson>,
    weapon: Option<NamedRef>,
    create_spell: Option<SpellRefJson>,
    death_spell: Option<SpellRefJson>,
    greet_textblock: Option<i32>,
    abilities: Vec<AbilityJson>,
    guards: Vec<NamedRef>,
    drops: Vec<DropJson>,
    between_rounds: Vec<BetweenRoundsJson>,
    attacks: Vec<AttackJson>,
    damage: Vec<DamageJson>,
}

fn monster_type(code: i32) -> CodeLabel {
    code_label(code, MonsterType::from_code(code).map(MonsterType::label))
}

fn alignment(code: i32) -> CodeLabel {
    code_label(code, Alignment::from_code(code).map(Alignment::label))
}

/// The pane's header: the record's name and number, and what kind of monster it is as badges.
pub(crate) fn header(m: &Monster) -> HeaderJson {
    let badge = |id: &'static str, label: String, tone: Option<Tone>| Badge { id, label, tone };
    let mut badges = vec![
        badge("type", monster_type(m.r#type).label, None),
        badge("alignment", alignment(m.align).label, None),
    ];
    if m.undead == 1 {
        badges.push(badge("undead", "Undead".to_owned(), None));
    }
    if !m.in_game {
        badges.push(badge(
            "not_in_game",
            "Not in game".to_owned(),
            Some(Tone::Muted),
        ));
    }
    HeaderJson {
        name: m.name.clone().unwrap_or_default(),
        number: m.number,
        badges,
    }
}

/// The part of the pane each row belongs to. `PullMonsterDetail` prints its blocks under fixed
/// headings, so a walk over the rows knows where it is: a heading moves it, and every other row
/// (the blank separators too) stays in the block it follows. The character's damage can come
/// before the monster's attacks or after, so the order of the blocks is not fixed.
pub(crate) fn sections(rows: &[MonsterRow]) -> Vec<&'static str> {
    let mut at = "attributes";
    rows.iter()
        .map(|r| {
            // the spawn list ends the pane and its labels are record names, not headings
            if at != "spawns" {
                let label = r.label.as_str();
                at = match label {
                    "Item Drops" => "drops",
                    "Mob's Attacks" => "attacks",
                    "Lair Stats" => "lair",
                    "Reachable" => "reach",
                    "Spawns via ..." => "spawns",
                    _ if label.starts_with("Damage vs ") => "damage",
                    _ if label.starts_with("Scripting") => "scripting",
                    _ => at,
                };
            }
            at
        })
        .collect()
}

fn cell(r: &MonsterRow) -> &str {
    r.cells.first().map_or("", |c| c.text.as_str())
}

/// The N of the first "(N%)" in `s`.
fn first_percent(s: &str) -> Option<i32> {
    s.match_indices('(').find_map(|(at, _)| {
        let rest = &s[at + 1..];
        rest[..rest.find("%)")?].parse().ok()
    })
}

/// What a spell cell says the spell does: the text between "[name, " and the closing bracket.
fn effect_of(cell: &str, name: &str) -> String {
    let open = format!("[{name}, ");
    cell.find(&open)
        .map(|at| &cell[at + open.len()..])
        .and_then(|rest| rest.rfind(']').map(|end| rest[..end].to_owned()))
        .unwrap_or_default()
}

/// The colours `PullMonsterDetail` gives the damage worked out against the character
/// (`RGB(144, 4, 214)`) and against the party.
const VS_CHARACTER: i32 = 144 + 4 * 256 + 214 * 65_536;
const VS_PARTY: i32 = 0x40C0;

/// A "Dmg/Round *" row: "AVG: a[, Max: m | , Max Seen: m]   * note", coloured by whose defences
/// the figure is against.
fn damage(r: &MonsterRow) -> DamageJson {
    let text = cell(r);
    let (figures, note) = text.split_once("   * ").unwrap_or((text, ""));
    let figures = figures.strip_prefix("AVG: ").unwrap_or(figures);
    let (avg, max) = [", Max Seen: ", ", Max: "]
        .iter()
        .find_map(|sep| figures.split_once(sep))
        .map_or((figures, None), |(a, m)| (a, Some(m)));
    DamageJson {
        versus: match r.fore_color {
            Some(VS_CHARACTER) => "character",
            Some(VS_PARTY) => "party",
            _ => "none",
        },
        avg: avg.trim().parse().unwrap_or(0.0),
        max: max.and_then(|m| m.trim().parse().ok()),
        note: note.to_owned(),
    }
}

/// What the monster pane hands over.
pub(crate) struct MonsterInputs<'a> {
    pub world: &'a World,
    pub monster: &'a Monster,
    /// The environment the pane worded its abilities and spells with.
    pub env: &'a AbilityEnv<'a>,
    /// `nNMRVer`: data before 1.71 has no energy column to trust.
    pub nmr: f64,
    pub rows: &'a [MonsterRow],
    /// [`sections`] of `rows`.
    pub sections: &'a [&'static str],
}

pub(crate) fn monster(inp: &MonsterInputs) -> MonsterJson {
    let MonsterInputs {
        world,
        monster: m,
        env,
        nmr,
        rows,
        sections,
    } = *inp;
    let spell_name = |n: i32| get_spell_name(env.names, n, env.hide_record_numbers);
    let in_section = |name: &'static str| {
        rows.iter()
            .zip(sections)
            .enumerate()
            .filter(move |(_, (_, s))| **s == name)
            .map(|(k, (r, _))| (k, r))
    };
    let attribute = |label: &str| {
        in_section("attributes")
            .map(|(_, r)| r)
            .find(|r| r.label == label)
    };
    let spell_row = |label: &str, spell: i32| {
        (spell > 0).then(|| SpellRefJson {
            spell: spell_ref(world, spell),
            effect: attribute(label)
                .map(|r| effect_of(cell(r), &spell_name(spell)))
                .unwrap_or_default(),
        })
    };

    let energy = if nmr >= 1.71 && m.energy != 0 {
        m.energy
    } else {
        1000
    };
    let align_text = attribute("Alignment").map_or("", cell);
    let hostile = if align_text.ends_with("[Not-Hostile]") {
        "no"
    } else if align_text.ends_with("[Not-Hostile to EVIL]") {
        "not_to_evil"
    } else {
        "yes"
    };
    let copper = i64::from(m.r) * 1_000_000
        + i64::from(m.p) * 10_000
        + i64::from(m.g) * 100
        + i64::from(m.s) * 10
        + i64::from(m.c);

    // The attack rows, in the order of the slots MME lists. Data before 1.8 heads them
    // "Attack n (p%)", newer data "(p%) name".
    let attack_rows: Vec<usize> = in_section("attacks")
        .filter(|(_, r)| r.label.starts_with('(') || r.label.starts_with("Attack "))
        .map(|(k, _)| k)
        .collect();
    let attacks = m
        .attacks
        .iter()
        .filter(|a| (1..=3).contains(&a.att_type) && a.pct > 0)
        .enumerate()
        .map(|(y, a)| {
            let at = attack_rows.get(y).copied();
            // the rows that belong to this attack: up to the next attack or the end of the block
            let end = attack_rows.get(y + 1).copied().unwrap_or(rows.len());
            let under = at.map_or(&[][..], |k| {
                let stop = (k + 1..end)
                    .find(|j| sections[*j] != "attacks")
                    .unwrap_or(end);
                &rows[k + 1..stop]
            });
            let own = at.map(|k| &rows[k]);
            let physical = a.att_type != 2;
            let name = a.name.trim_matches(' ');
            AttackJson {
                name: if name.is_empty() {
                    format!("Attack {}", y + 1)
                } else {
                    name.to_owned()
                },
                kind: match a.att_type {
                    1 => "physical",
                    3 => "rob",
                    _ => "spell",
                },
                chance: own.and_then(|r| first_percent(&r.label)).unwrap_or(0),
                min: physical.then_some(a.min),
                max: physical.then_some(a.max),
                accuracy: physical.then_some(a.acc),
                spell: (!physical).then(|| AttackSpellJson {
                    spell: spell_ref(world, a.acc),
                    effect: own
                        .map(cell)
                        .filter(|c| c.starts_with("Spell: ["))
                        .map(|c| effect_of(c, &spell_name(a.acc)))
                        .unwrap_or_default(),
                    level: a.max,
                    success: a.min,
                }),
                energy: a.energy,
                max_per_round: (a.energy > 0).then(|| energy / a.energy),
                hit_spell: (a.hit_spell != 0).then(|| SpellRefJson {
                    spell: spell_ref(world, a.hit_spell),
                    effect: under
                        .iter()
                        .map(cell)
                        .find(|c| c.starts_with("Hit Spell: ["))
                        .map(|c| effect_of(c, &spell_name(a.hit_spell)))
                        .unwrap_or_default(),
                }),
            }
        })
        .collect();

    // "Between Rounds" heads the first of these rows; the rest have no label
    let between_rows: Vec<&MonsterRow> = in_section("attacks")
        .map(|(_, r)| r)
        .skip_while(|r| r.label != "Between Rounds")
        .enumerate()
        .take_while(|(k, r)| *k == 0 || (r.label.is_empty() && cell(r).starts_with('(')))
        .map(|(_, r)| r)
        .collect();
    let between_rounds = m
        .mid_spells
        .iter()
        .filter(|s| s.spell != 0)
        .enumerate()
        .map(|(k, s)| {
            let text = between_rows.get(k).map_or("", |r| cell(r));
            BetweenRoundsJson {
                spell: spell_ref(world, s.spell),
                effect: effect_of(text, &spell_name(s.spell)),
                level: s.lvl,
                chance: text
                    .starts_with('(')
                    .then(|| first_percent(text))
                    .flatten()
                    .unwrap_or(0),
            }
        })
        .collect();

    // MME stops at an ability it cannot convert, before the row is added: no row, none to list
    let abilities = if attribute("Abilities: ").is_some() {
        abilities(env, &m.abilities, |s| s.ability > 0 && s.ability != 146)
    } else {
        Vec::new()
    };

    MonsterJson {
        exp: attribute("Experience")
            .and_then(|r| cell(r).replace(',', "").parse().ok())
            .unwrap_or(0),
        hp: m.hp,
        hp_regen: m.hp_regen,
        ac: m.armour_class,
        dr: m.damage_resist,
        mr: m.magic_res,
        kind: monster_type(m.r#type),
        alignment: alignment(m.align),
        hostile,
        undead: m.undead == 1,
        regen_hours: m.regen_time,
        game_limit: m.game_limit,
        follow_pct: m.follow_pct,
        charm_level: m.charm_lvl,
        bs_defense: m.bs_defense,
        energy,
        cash: attribute("Cash (up to)").map(|r| CashJson {
            copper,
            text: cell(r).to_owned(),
        }),
        weapon: (m.weapon != 0).then(|| item_ref(world, m.weapon)),
        create_spell: spell_row("Create Spell:", m.create_spell),
        death_spell: spell_row("Death Spell", m.death_spell),
        greet_textblock: rows
            .iter()
            .any(|r| r.tag.as_deref() == Some("greet_text"))
            .then_some(m.greet_txt),
        abilities,
        guards: m
            .abilities
            .iter()
            .filter(|s| s.ability == 146 && s.value > 0)
            .map(|s| monster_ref(world, s.value))
            .collect(),
        drops: m
            .drops
            .iter()
            .filter(|d| d.item != 0)
            .map(|d| DropJson {
                item: item_ref(world, d.item),
                chance: d.pct,
            })
            .collect(),
        between_rounds,
        attacks,
        damage: in_section("attacks")
            .map(|(_, r)| r)
            .filter(|r| r.label == "Dmg/Round *")
            .map(damage)
            .collect(),
    }
}

/// Where the monster spawns, as typed sources: one per line under the "Spawns via ..." heading, in
/// the lines' order. `GetLocations` lays these rows out in two columns: the left cell says what the
/// place is ("Lair 3 (50%) - 5m", "Group: "), the right names it, with the lair's figures after the
/// room's name, and the row's tag is the kind of record.
pub(crate) fn sources(lines: &[LineJson]) -> Vec<SourceJson> {
    lines
        .iter()
        .filter(|l| l.section == "spawns")
        .skip(1)
        .map(|l| {
            let note = l.label.trim_end();
            let note = note.strip_suffix(':').unwrap_or(note);
            SourceJson {
                group: match l.kind.as_str() {
                    "room" => "rooms",
                    "monster" => "monsters",
                    "textblock" => "scripts",
                    "item" => "items",
                    "spell" => "spells",
                    _ => "other",
                },
                relation: None,
                label: l.cells.first().map_or_else(String::new, |c| c.text.clone()),
                note: (!note.is_empty()).then(|| note.to_owned()),
                chance: None,
                buy: None,
                sell: None,
                via: None,
                target: l.target.clone(),
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use touchstone_rules::detail::monster::MonsterCell;

    fn row(label: &str, text: Option<&str>) -> MonsterRow {
        MonsterRow {
            label: label.to_owned(),
            cells: text
                .map(|t| {
                    vec![MonsterCell {
                        text: t.to_owned(),
                        ..MonsterCell::default()
                    }]
                })
                .unwrap_or_default(),
            ..MonsterRow::default()
        }
    }

    fn labelled(labels: &[&str]) -> Vec<MonsterRow> {
        labels.iter().map(|l| row(l, None)).collect()
    }

    // Headings: detail/monster.rs `detail_steps`, `mob_attacks`, `char_damage_out` (the header of
    // `add_damage_out_text`), `scripting_and_lair`; reachability.rs for "Reachable".
    #[test]
    fn sections_follow_the_headings_with_the_attacks_first() {
        let rows = labelled(&[
            "Name",
            "Experience",
            "",
            "Item Drops",
            "",
            "",
            "Mob's Attacks",
            "",
            "Dmg/Round *",
            "(60%) bites you",
            "",
            "Damage vs Mob",
            "",
            "Damage vs Lair",
            "",
            "Scripting vs Lair",
            "Scripting Estimate",
            "",
            "Lair Stats",
            "Total Lairs",
            "Other Lair Mobs",
            "",
            "Reachable",
            "",
            "Spawns via ...",
            "Lair 2 (36%) - 2m",
            "Group: ",
        ]);
        assert_eq!(
            sections(&rows),
            [
                "attributes",
                "attributes",
                "attributes",
                "drops",
                "drops",
                "drops",
                "attacks",
                "attacks",
                "attacks",
                "attacks",
                "attacks",
                "damage",
                "damage",
                "damage",
                "damage",
                "scripting",
                "scripting",
                "scripting",
                "lair",
                "lair",
                "lair",
                "lair",
                "reach",
                "reach",
                "spawns",
                "spawns",
                "spawns",
            ]
        );
    }

    // `bMobPrintCharDamageOutFirst`: detail/monster.rs `detail_steps` then prints the character's
    // damage, the scripting estimate and the lair statistics ahead of the drops and attacks.
    #[test]
    fn sections_follow_the_headings_with_the_damage_first() {
        let rows = labelled(&[
            "Name",
            "",
            "Damage vs Mob",
            "",
            "Scripting",
            "Scripting Estimate",
            "",
            "Lair Stats",
            "Avg # Mobs / Lair",
            "Item Drops",
            "",
            "Mob's Attacks",
            "Attack 1 (40%)",
            "",
            "Spawns via ...",
            // a spawn row is a record's name and cannot start a block
            "Scripting hall",
            "Lair Stats",
        ]);
        assert_eq!(
            sections(&rows),
            [
                "attributes",
                "attributes",
                "damage",
                "damage",
                "scripting",
                "scripting",
                "scripting",
                "lair",
                "lair",
                "drops",
                "drops",
                "attacks",
                "attacks",
                "attacks",
                "spawns",
                "spawns",
                "spawns",
            ]
        );
    }

    // Wording: detail/monster.rs `mob_attacks` (the attack label of both data versions, the
    // between-rounds cell, the three "Dmg/Round *" rows).
    #[test]
    fn figures_are_read_back_from_the_lines() {
        assert_eq!(first_percent("(85%) bludgeons you"), Some(85));
        assert_eq!(first_percent("Attack 2 (15%)"), Some(15));
        assert_eq!(first_percent("(-5%) [chill(7), Damage 1 to 2]"), Some(-5));
        // a bracket in the name is not the chance
        assert_eq!(first_percent("(40%) claws (twice)"), Some(40));
        assert_eq!(first_percent("claws (twice)"), None);

        assert_eq!(
            effect_of(
                "Spell: [break(757), Damage 10 to 20, EvilInCombat]",
                "break(757)"
            ),
            "Damage 10 to 20, EvilInCombat"
        );
        // the effect can hold brackets of its own: the cell's last one closes it
        assert_eq!(
            effect_of("(25%) [hex, CastsSp [doom, Damage 5]]", "hex"),
            "CastsSp [doom, Damage 5]"
        );
        assert_eq!(effect_of("Min-Max: 4-15", "break(757)"), "");

        let mut stored = row(
            "Dmg/Round *",
            Some("AVG: 17.8, Max: 45   * before character defenses, calculated when DB created"),
        );
        stored.fore_color = Some(204);
        let d = damage(&stored);
        assert_eq!((d.versus, d.avg, d.max), ("none", 17.8, Some(45.0)));
        assert_eq!(
            d.note,
            "before character defenses, calculated when DB created"
        );
        let mut vs_char = row(
            "Dmg/Round *",
            Some("AVG: 14, Max Seen: 31   * versus current character defenses, 500 round sim"),
        );
        vs_char.fore_color = Some(VS_CHARACTER);
        let d = damage(&vs_char);
        assert_eq!((d.versus, d.avg, d.max), ("character", 14.0, Some(31.0)));
        let mut vs_party = row(
            "Dmg/Round *",
            Some("AVG: 9.5   * versus current PARTY defenses, 500 round sim"),
        );
        vs_party.fore_color = Some(VS_PARTY);
        let d = damage(&vs_party);
        assert_eq!((d.versus, d.avg, d.max), ("party", 9.5, None));
    }
}

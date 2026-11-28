//! The item pane's typed fields: the record's own stats, what `PullItemDetail` worked out
//! (`ItemFacts`), the requirements judged for the filter's character, and the "Compared to" blocks
//! as tables.

use serde::Serialize;
use touchstone_model::{ArmourType, Currency, Item, ItemType, WeaponType, World, WornSlot};
use touchstone_rules::Profile;
use touchstone_rules::attack::AttackDamage;
use touchstone_rules::detail::item::{ItemFacts, compare_armour, compare_weapons};
use touchstone_rules::gear::item_is_usable_by_char;
use touchstone_vb6::{cstr, fix, val};

use super::{
    AbilityJson, Badge, CodeLabel, HeaderJson, NamedRef, Tone, ability, ability_name, code_label,
};
use crate::evaluate::Ctx;
use crate::panes::CompareJson;

#[derive(Debug, Serialize)]
pub(crate) struct WeaponJson {
    #[serde(rename = "type")]
    kind: CodeLabel,
    hands: u8,
    min: i32,
    max: i32,
    speed: i32,
    str_req: i32,
    bs_accuracy: i16,
}

#[derive(Debug, Serialize)]
pub(crate) struct PriceJson {
    amount: i32,
    coin: CodeLabel,
}

#[derive(Debug, Serialize)]
pub(crate) struct UsesJson {
    count: i32,
    retained: bool,
}

#[derive(Debug, Serialize)]
pub(crate) struct FlagsJson {
    not_getable: bool,
    not_droppable: bool,
    destroys_on_death: bool,
}

#[derive(Debug, Serialize)]
pub(crate) struct CastJson {
    spell: NamedRef,
    /// `PullSpellEQ` for the spell.
    effect: String,
    /// Percent; `None` where MME prints none.
    chance: Option<i16>,
}

#[derive(Debug, Serialize)]
pub(crate) struct RequirementJson {
    id: &'static str,
    label: &'static str,
    need: String,
    /// The character's value; `None` when there is none to judge by.
    have: Option<String>,
    met: Option<bool>,
}

#[derive(Debug, Serialize)]
pub(crate) struct CritJson {
    chance: i16,
    avg: i32,
    max: i32,
    quick_and_deadly: i16,
}

#[derive(Debug, Serialize)]
pub(crate) struct ExtraJson {
    avg_hit: i32,
    avg_swing: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct FirstRoundJson {
    damage: i32,
    swings: i32,
}

/// The weapon-damage row as numbers.
#[derive(Debug, Serialize)]
pub(crate) struct DamageJson {
    attack: CodeLabel,
    /// The "(@lvl N)" of the row label; `None` with a character.
    at_level: Option<i32>,
    per_round: i32,
    swings: f64,
    hit_chance: i16,
    avg_hit: i32,
    min_hit: i32,
    max_hit: i32,
    crit: Option<CritJson>,
    extra: Option<ExtraJson>,
    first_round: Option<FirstRoundJson>,
    forced_stealth: bool,
}

#[derive(Debug, Serialize)]
pub(crate) struct StatDiffJson {
    id: &'static str,
    label: &'static str,
    before: f64,
    after: f64,
    diff: f64,
}

#[derive(Debug, Serialize)]
pub(crate) struct KindDiffJson {
    id: &'static str,
    before: String,
    after: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub(crate) struct ChangeJson {
    label: String,
    text: String,
}

/// A "Compared to" block as a table: the worn item is `before`, the item shown `after`.
#[derive(Debug, Serialize)]
pub(crate) struct CompareBlockJson {
    against: NamedRef,
    /// The index into the character's equipped slots.
    slot: usize,
    stats: Vec<StatDiffJson>,
    kinds: Vec<KindDiffJson>,
    changes: Vec<ChangeJson>,
    /// The block's MME text, as in the pane's `compare`.
    text: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct ItemJson {
    #[serde(rename = "type")]
    kind: CodeLabel,
    slot: Option<CodeLabel>,
    armour_type: Option<CodeLabel>,
    weapon: Option<WeaponJson>,
    /// In points: the record keeps tenths.
    ac: f64,
    dr: f64,
    accuracy: i16,
    weight: i32,
    limit: i32,
    level_req: i16,
    price: PriceJson,
    uses: Option<UsesJson>,
    flags: FlagsJson,
    in_game: bool,
    abilities: Vec<AbilityJson>,
    casts: Vec<CastJson>,
    class_ok: Vec<NamedRef>,
    classes: Vec<NamedRef>,
    races: Vec<NamedRef>,
    negates: Vec<NamedRef>,
    requirements: Vec<RequirementJson>,
    usable: Option<bool>,
    damage: Option<DamageJson>,
    compare: Vec<CompareBlockJson>,
}

fn item_type(code: i32) -> CodeLabel {
    code_label(code, ItemType::from_code(code).map(ItemType::label))
}

fn weapon_type(code: i32) -> CodeLabel {
    code_label(code, WeaponType::from_code(code).map(WeaponType::label))
}

fn armour_type(code: i32) -> CodeLabel {
    code_label(code, ArmourType::from_code(code).map(ArmourType::label))
}

fn worn_slot(code: i32) -> CodeLabel {
    code_label(code, WornSlot::from_code(code).map(WornSlot::label))
}

fn is_worn_armour(item: &Item) -> bool {
    item.item_type == 0 && item.worn > 0
}

/// The pane's header: the record's name and number, and what kind of thing it is as badges.
pub(crate) fn header(item: &Item) -> HeaderJson {
    let badge = |id: &'static str, label: String| Badge {
        id,
        label,
        tone: None,
    };
    let mut badges = vec![badge("type", item_type(item.item_type).label)];
    if item.item_type == 1 {
        badges.push(badge("weapon_type", weapon_type(item.weapon_type).label));
    }
    if is_worn_armour(item) {
        badges.push(badge("slot", worn_slot(item.worn).label));
        badges.push(badge("armour_type", armour_type(item.armour_type).label));
    }
    if item.limit > 0 {
        badges.push(badge("limited", format!("Limit {}", item.limit)));
    }
    if !item.in_game {
        badges.push(Badge {
            id: "not_in_game",
            label: "Not in game".to_owned(),
            tone: Some(Tone::Muted),
        });
    }
    HeaderJson {
        name: item.name.clone(),
        number: item.number,
        badges,
    }
}

/// What the item pane hands over.
pub(crate) struct ItemInputs<'a> {
    pub profile: Profile,
    pub world: &'a World,
    pub item: &'a Item,
    pub facts: &'a ItemFacts,
    /// The pane's "Compared to" blocks, in the order of `facts.compared`.
    pub compare: &'a [CompareJson],
    pub ctx: &'a Ctx<'a>,
    /// `txtCharStats(0).Tag`, the strength the pane's notice compares.
    pub strength_tag: &'a str,
}

fn class_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_class(number)
            .map_or_else(String::new, |c| c.name.clone()),
    }
}

fn race_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_race(number)
            .map_or_else(String::new, |r| r.name.clone()),
    }
}

fn spell_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_spell(number)
            .and_then(|s| s.name.clone())
            .unwrap_or_default(),
    }
}

fn names(list: &[NamedRef]) -> String {
    list.iter()
        .map(|r| r.name.as_str())
        .collect::<Vec<_>>()
        .join(", ")
}

/// The last slot holding `ability` with a value above zero, as `PullItemDetail` and
/// `ItemIsUsableByChar` leave it when a record repeats one.
fn last_value(item: &Item, ability: i32) -> Option<i32> {
    item.abilities
        .iter()
        .rev()
        .find(|s| s.ability == ability && s.value > 0)
        .map(|s| s.value)
}

/// The requirements the record sets, each judged for the filter's character where there is one.
/// The level, class and alignment tests are `ItemIsUsableByChar`'s; race and strength are not part
/// of that rule and are shown beside it.
fn requirements(
    inp: &ItemInputs,
    class_ok: &[NamedRef],
    classes: &[NamedRef],
    races: &[NamedRef],
) -> Vec<RequirementJson> {
    let ItemInputs {
        profile,
        world,
        item,
        facts,
        ctx,
        ..
    } = *inp;
    let who = &ctx.who;
    // `ItemIsUsableByChar` lets the filter bar's untouched state (level 999, any class, any
    // alignment) use every item, so nothing is judged against it
    let anyone = who.level >= 999 && who.class < 1 && who.alignment == 0;
    let judge = ctx.filter_on && !anyone;
    let mut out = Vec::new();

    let level = judge.then(|| who.level.to_string());
    if let Some(v) = last_value(item, 135) {
        out.push(RequirementJson {
            id: "level",
            label: "Level",
            need: v.to_string(),
            have: level.clone(),
            met: judge.then_some(who.level >= v),
        });
    }
    if let Some(v) = last_value(item, 136) {
        out.push(RequirementJson {
            id: "max_level",
            label: "Level at most",
            need: v.to_string(),
            have: level,
            met: judge.then_some(who.level <= v),
        });
    }
    if item.str_req > 0 {
        // the notice row compares the same two numbers, and only with a character loaded
        let have = ctx.state.is_some().then(|| val(inp.strength_tag));
        out.push(RequirementJson {
            id: "strength",
            label: "Strength",
            need: item.str_req.to_string(),
            have: have.map(cstr),
            met: have.map(|h| h >= f64::from(item.str_req)),
        });
    }
    if !classes.is_empty() {
        let class = (judge && who.class > 0)
            .then(|| world.get_class(who.class))
            .flatten();
        out.push(RequirementJson {
            id: "class",
            label: "Class",
            need: names(classes),
            have: class.map(|c| c.name.clone()),
            met: class.map(|c| {
                classes.iter().any(|r| r.number == c.number)
                    || class_ok.iter().any(|r| r.number == c.number)
            }),
        });
    }
    if !races.is_empty() {
        let race = (judge && who.race > 0)
            .then(|| world.get_race(who.race))
            .flatten();
        out.push(RequirementJson {
            id: "race",
            label: "Race",
            need: names(races),
            have: race.map(|r| r.name.clone()),
            met: race.map(|r| races.iter().any(|x| x.number == r.number)),
        });
    }
    // `cmbGlobalAlignment`: 1 good, 2 neutral, 3 evil
    let (have, needs, barred) = match who.alignment {
        1 if judge => (Some("Good"), 97, 110),
        2 if judge => (Some("Neutral"), 112, 113),
        3 if judge => (Some("Evil"), 98, 111),
        _ => (None, 0, 0),
    };
    for slot in item.abilities.iter().filter(|s| s.ability > 0) {
        let met = match slot.ability {
            97 | 98 | 112 => have.map(|_| slot.ability == needs),
            110 | 111 | 113 => have.map(|_| slot.ability != barred),
            _ => continue,
        };
        let text = facts
            .abilities
            .iter()
            .find(|a| a.ability == slot.ability && a.value == slot.value)
            .map_or_else(|| ability_name(profile, slot.ability), |a| a.text.clone());
        out.push(RequirementJson {
            id: "alignment",
            label: "Alignment",
            need: text,
            have: have.map(str::to_owned),
            met,
        });
    }
    out
}

/// The label of the weapon-damage row for an attack, without its "(@lvl N)".
fn attack_label(attack: i32) -> &'static str {
    match attack {
        1 => "Punch Damage",
        2 => "Kick Damage",
        3 => "Jumpkick Damage",
        4 => "Backstab Damage",
        6 => "Bash Damage",
        7 => "Smash Damage",
        _ => "Damage",
    }
}

/// The numbers of the weapon-damage row. Each optional part is present exactly when the row prints
/// it, so the row can be rebuilt from this (the test does).
fn damage(facts: &ItemFacts, dmg: &AttackDamage) -> DamageJson {
    let whole = fix(dmg.swings);
    DamageJson {
        attack: CodeLabel {
            code: facts.attack_type,
            label: attack_label(facts.attack_type).to_owned(),
        },
        at_level: facts.attack_level,
        per_round: dmg.round_total,
        // `Truncate(swings, 1)`: the row cuts, it does not round
        swings: fix(dmg.swings * 10.0) / 10.0,
        hit_chance: dmg.hit_chance,
        avg_hit: dmg.avg_hit,
        min_hit: dmg.min_dmg,
        max_hit: dmg.max_dmg,
        crit: (dmg.max_crit > 0 && dmg.crit_chance > 0).then_some(CritJson {
            chance: dmg.crit_chance,
            avg: dmg.avg_crit,
            max: dmg.max_crit,
            quick_and_deadly: dmg.qnd_bonus,
        }),
        extra: (dmg.avg_extra_hit > 0).then_some(ExtraJson {
            avg_hit: dmg.avg_extra_hit,
            avg_swing: dmg.avg_extra_swing,
        }),
        first_round: (dmg.round_total > 0
            && dmg.round_total != dmg.first_round_damage
            && dmg.swings != whole)
            .then_some(FirstRoundJson {
                damage: dmg.first_round_damage,
                // swings per round are a handful; the cast cannot lose anything
                swings: whole as i32,
            }),
        forced_stealth: facts.forced_stealth,
    }
}

/// The heads `PullItemDetail` gives the parts of a compare text after the stat differences.
const CHANGE_HEADS: [&str; 6] = [
    "Abilities",
    "Casts",
    "ClassOk",
    "Classes",
    "Races",
    "Negate",
];

/// A compare text after its stat differences (`prefix`, what `CompareWeapons` or `CompareArmor`
/// printed), split into its headed parts. Joining the parts back gives the text: a part without one
/// of the heads belongs to the part before it (an ability's own text may hold the separator).
fn changes(prefix: &str, text: &str) -> Vec<ChangeJson> {
    let rest = text
        .strip_prefix(prefix)
        .map_or(text, |r| r.strip_prefix(", ").unwrap_or(r));
    let mut out: Vec<ChangeJson> = Vec::new();
    if rest.is_empty() {
        return out;
    }
    for piece in rest.split(" -- ") {
        let (head, tail) = piece.split_once(": ").unwrap_or((piece, ""));
        if CHANGE_HEADS.iter().any(|h| head.starts_with(h)) {
            out.push(ChangeJson {
                label: head.to_owned(),
                text: tail.to_owned(),
            });
        } else if let Some(last) = out.last_mut() {
            last.text.push_str(" -- ");
            last.text.push_str(piece);
        } else {
            out.push(ChangeJson {
                label: String::new(),
                text: piece.to_owned(),
            });
        }
    }
    out
}

fn compare_block(item: &Item, other: &Item, slot: usize, text: &str) -> CompareBlockJson {
    let weapon = item.item_type == 1;
    let whole = |id, label, get: fn(&Item) -> i32| {
        let (before, after) = (get(other), get(item));
        StatDiffJson {
            id,
            label,
            before: f64::from(before),
            after: f64::from(after),
            diff: f64::from(after - before),
        }
    };
    // the difference is taken in tenths so 2.5 - 1.3 is 1.2 and not a float's near miss
    let tenths = |id, label, get: fn(&Item) -> i32| {
        let (before, after) = (get(other), get(item));
        StatDiffJson {
            id,
            label,
            before: f64::from(before) / 10.0,
            after: f64::from(after) / 10.0,
            diff: f64::from(after - before) / 10.0,
        }
    };
    let mut stats = Vec::new();
    if weapon {
        stats.push(whole("min", "Minimum hit", |i| i.min));
        stats.push(whole("max", "Maximum hit", |i| i.max));
        stats.push(whole("speed", "Speed", |i| i.speed));
    }
    stats.push(whole("weight", "Weight", |i| i.encum));
    stats.push(whole("accuracy", "Accuracy", |i| i.accy));
    stats.push(tenths("ac", "AC", |i| i.armour_class));
    stats.push(tenths("dr", "DR", |i| i.damage_resist));
    if weapon {
        stats.push(whole("str_req", "Strength", |i| i.str_req));
    }
    stats.push(whole("limit", "Limit", |i| i.limit));

    let mut kinds = Vec::new();
    let mut kind = |id, before: CodeLabel, after: CodeLabel| {
        if before.label != after.label {
            kinds.push(KindDiffJson {
                id,
                before: before.label,
                after: after.label,
            });
        }
    };
    if weapon {
        kind(
            "weapon_type",
            weapon_type(other.weapon_type),
            weapon_type(item.weapon_type),
        );
    } else {
        kind("slot", worn_slot(other.worn), worn_slot(item.worn));
        kind(
            "armour_type",
            armour_type(other.armour_type),
            armour_type(item.armour_type),
        );
    }
    let prefix = if weapon {
        compare_weapons(item, other)
    } else {
        compare_armour(item, other)
    };
    CompareBlockJson {
        against: NamedRef {
            number: other.number,
            name: other.name.clone(),
        },
        slot,
        stats,
        kinds,
        changes: changes(&prefix, text),
        text: text.to_owned(),
    }
}

/// The item's typed fields. Built from the record even when the procedure ended in an error (the
/// text is then empty and `facts` at its default).
pub(crate) fn item(inp: &ItemInputs) -> ItemJson {
    let ItemInputs {
        profile,
        world,
        item,
        facts,
        ctx,
        ..
    } = *inp;
    let class_ok: Vec<NamedRef> = item
        .abilities
        .iter()
        .filter(|s| s.ability == 59)
        .map(|s| class_ref(world, s.value))
        .collect();
    let nonzero = |list: &[i32; 10], name: fn(&World, i32) -> NamedRef| -> Vec<NamedRef> {
        list.iter()
            .filter(|n| **n != 0)
            .map(|n| name(world, *n))
            .collect()
    };
    let classes = nonzero(&item.class_rest, class_ref);
    let races = nonzero(&item.race_rest, race_ref);
    let negates = nonzero(&item.negate_spell, spell_ref);
    let requirements = requirements(inp, &class_ok, &classes, &races);
    let usable = ctx.filter_on.then(|| {
        item_is_usable_by_char(
            profile,
            world,
            &ctx.who,
            &ctx.equipped_items,
            item.number,
            true,
            false,
        )
    });
    let compare = facts
        .compared
        .iter()
        .zip(inp.compare)
        .filter_map(|(c, block)| {
            let other = world.get_item(c.number)?;
            Some(compare_block(item, other, c.slot, &block.text))
        })
        .collect();
    ItemJson {
        kind: item_type(item.item_type),
        slot: is_worn_armour(item).then(|| worn_slot(item.worn)),
        armour_type: (item.item_type == 0).then(|| armour_type(item.armour_type)),
        weapon: (item.item_type == 1).then(|| WeaponJson {
            kind: weapon_type(item.weapon_type),
            hands: if matches!(item.weapon_type, 1 | 3) {
                2
            } else {
                1
            },
            min: item.min,
            max: item.max,
            speed: item.speed,
            str_req: item.str_req,
            bs_accuracy: facts.bs_accuracy,
        }),
        ac: f64::from(item.armour_class) / 10.0,
        dr: f64::from(item.damage_resist) / 10.0,
        accuracy: facts.accuracy,
        weight: item.encum,
        limit: item.limit,
        level_req: facts.level_req,
        price: PriceJson {
            amount: item.price,
            coin: code_label(
                item.currency,
                Currency::from_code(item.currency).map(Currency::label),
            ),
        },
        uses: (item.use_count > 0).then_some(UsesJson {
            count: item.use_count,
            retained: item.retain_after_uses,
        }),
        flags: FlagsJson {
            not_getable: !item.gettable,
            not_droppable: item.not_droppable,
            destroys_on_death: item.destroy_on_death,
        },
        in_game: item.in_game,
        abilities: facts
            .abilities
            .iter()
            .filter_map(|a| ability(profile, a.ability, a.value, a.text.clone()))
            .collect(),
        casts: facts
            .casts
            .iter()
            .map(|c| CastJson {
                spell: spell_ref(world, c.spell),
                effect: c.effect.clone(),
                chance: (c.percent > 0).then_some(c.percent),
            })
            .collect(),
        class_ok,
        classes,
        races,
        negates,
        requirements,
        usable,
        damage: facts.attack.as_ref().map(|d| damage(facts, d)),
        compare,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn change(label: &str, text: &str) -> ChangeJson {
        ChangeJson {
            label: label.to_owned(),
            text: text.to_owned(),
        }
    }

    // The wording is PullItemDetail's: stat differences, then ", ", then parts joined by " -- ".
    #[test]
    fn compare_text_splits_into_headed_parts() {
        assert_eq!(
            changes(
                "Speed: +200",
                "Speed: +200, Uses: 5 start/max, +Getable -- Abilities: +Illu 10 -- Classes [not-restricted]"
            ),
            [
                change("", "Uses: 5 start/max, +Getable"),
                change("Abilities", "+Illu 10"),
                change("Classes [not-restricted]", ""),
            ]
        );
        // nothing but the stat differences
        assert_eq!(changes("Weight: -5", "Weight: -5"), []);
        // no stat differences; an unheaded part stays with the one before it
        assert_eq!(
            changes("", "Casts [none]: -[x, a -- b] -- Negate: +y(3)"),
            [
                change("Casts [none]", "-[x, a -- b]"),
                change("Negate", "+y(3)")
            ]
        );
    }
}

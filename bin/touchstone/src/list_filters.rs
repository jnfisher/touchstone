//! The Weapons and Armour tabs' filter controls on the wire, and what the evaluate endpoint
//! answers beside MME's rows. Card U-020a.
//!
//! The controls map onto the ported `WeaponFilter` and `ArmourFilter`, so which records a list
//! holds is still `FilterWeapons` and `FilterArmour` deciding. Everything else here is
//! touchstone's own and only adds to a response: the level a row unlocks at ("levels ahead"), the
//! difference between a row and what the character wears in that slot ("vs worn", with its
//! "upgrades only" cut) and how many rows each slot or weapon type would list (the facet counts).

use std::collections::{BTreeMap, HashSet};

use axum::http::StatusCode;
use serde::{Deserialize, Serialize};
use touchstone_model::{Item, World};
use touchstone_rules::equip::{FINGER_SLOTS, WRIST_SLOTS, list_slots, main_slot};
use touchstone_rules::filters::{ArmourFilter, WeaponFilter};
use touchstone_rules::gear::EQUIP_SLOTS;
use touchstone_rules::rows::Row;

use crate::calc::bad;
use crate::evaluate::{SortKey, numeric_value, sort_number};
use crate::gear_plan::SLOT_NAMES;

// ---------- the controls ----------

/// An item's weapon type, which is also the index of its `chkHanded` box.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum WeaponKind {
    #[serde(rename = "1h_blunt")]
    OneHandBlunt,
    #[serde(rename = "2h_blunt")]
    TwoHandBlunt,
    #[serde(rename = "1h_sharp")]
    OneHandSharp,
    #[serde(rename = "2h_sharp")]
    TwoHandSharp,
}

impl WeaponKind {
    pub const ALL: [Self; 4] = [
        Self::OneHandBlunt,
        Self::TwoHandBlunt,
        Self::OneHandSharp,
        Self::TwoHandSharp,
    ];

    /// `Items.WeaponType`, and the index into `WeaponFilter::handed`.
    #[must_use]
    pub const fn index(self) -> usize {
        self as usize
    }

    /// The name on the wire.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            Self::OneHandBlunt => "1h_blunt",
            Self::TwoHandBlunt => "2h_blunt",
            Self::OneHandSharp => "1h_sharp",
            Self::TwoHandSharp => "2h_sharp",
        }
    }
}

/// The `chkArmourType` boxes; MME folds the four leather types into one box.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ArmourKind {
    Natural,
    Silk,
    Ninja,
    Leather,
    Chainmail,
    Scalemail,
    Platemail,
}

impl ArmourKind {
    /// The index into `ArmourFilter::types`.
    #[must_use]
    pub const fn index(self) -> usize {
        self as usize
    }
}

/// The entries of `cmbArmourWorn` after "anywhere", in the combo's order.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ArmourSlot {
    Nowhere,
    Head,
    Hands,
    Finger,
    Feet,
    Arms,
    Back,
    Neck,
    Legs,
    Waist,
    Torso,
    OffHand,
    Wrist,
    Ears,
    Worn,
    Eyes,
    Face,
    Everywhere,
}

impl ArmourSlot {
    pub const ALL: [Self; 18] = [
        Self::Nowhere,
        Self::Head,
        Self::Hands,
        Self::Finger,
        Self::Feet,
        Self::Arms,
        Self::Back,
        Self::Neck,
        Self::Legs,
        Self::Waist,
        Self::Torso,
        Self::OffHand,
        Self::Wrist,
        Self::Ears,
        Self::Worn,
        Self::Eyes,
        Self::Face,
        Self::Everywhere,
    ];

    /// The combo's `ItemData`, which is what `ArmourFilter::worn` takes (0 is "anywhere").
    #[must_use]
    pub const fn worn_filter(self) -> i32 {
        self as i32 + 1
    }

    /// The name on the wire.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            Self::Nowhere => "nowhere",
            Self::Head => "head",
            Self::Hands => "hands",
            Self::Finger => "finger",
            Self::Feet => "feet",
            Self::Arms => "arms",
            Self::Back => "back",
            Self::Neck => "neck",
            Self::Legs => "legs",
            Self::Waist => "waist",
            Self::Torso => "torso",
            Self::OffHand => "off_hand",
            Self::Wrist => "wrist",
            Self::Ears => "ears",
            Self::Worn => "worn",
            Self::Eyes => "eyes",
            Self::Face => "face",
            Self::Everywhere => "everywhere",
        }
    }

    /// The entry `FilterArmour` lists an item's `Worn` code under: the inverse of its test, so a
    /// count by this is the length of the list that entry gives.
    #[must_use]
    pub const fn of_item(worn: i32) -> Option<Self> {
        Some(match worn {
            0 => Self::Nowhere,
            1 => Self::Everywhere,
            2 => Self::Head,
            3 => Self::Hands,
            4 | 13 => Self::Finger,
            5 => Self::Feet,
            6 => Self::Arms,
            7 => Self::Back,
            8 => Self::Neck,
            9 => Self::Legs,
            10 => Self::Waist,
            11 => Self::Torso,
            12 => Self::OffHand,
            14 | 17 => Self::Wrist,
            15 => Self::Ears,
            16 => Self::Worn,
            18 => Self::Eyes,
            19 => Self::Face,
            _ => return None,
        })
    }
}

/// The Weapons tab's filter boxes. A number left out keeps what `ResetFilterOptions` writes in
/// its box, so a request without `weapons` filters nothing.
#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(default, deny_unknown_fields)]
pub struct WeaponControls {
    /// `chkHanded(0..3)`: the types listed; empty lists all four.
    pub types: Vec<WeaponKind>,
    /// `chkWeaponOptions(2)`.
    pub include_limited: bool,
    /// `txtWeaponSpeed`.
    pub max_speed: Option<i32>,
    /// `txtWeaponExtras(0)`: the largest strength requirement.
    pub max_str: Option<i32>,
    /// `txtWeaponExtras(1)`: the least damage per round.
    pub min_damage: Option<i32>,
    /// `cmbWeaponCombos(0).ListIndex`: the least magic level.
    pub magic_level: i32,
    /// `chkWeaponOptions(0)`.
    pub non_magic: bool,
    /// `chkWeaponOptions(1)`.
    pub backstab_only: bool,
}

impl Default for WeaponControls {
    fn default() -> Self {
        let d = WeaponFilter::default();
        Self {
            types: Vec::new(),
            include_limited: d.include_limited,
            max_speed: None,
            max_str: None,
            min_damage: None,
            magic_level: d.magic_level,
            non_magic: d.non_magic,
            backstab_only: d.backstab_only,
        }
    }
}

impl WeaponControls {
    /// Write the controls into the ported filter.
    pub fn apply(&self, f: &mut WeaponFilter) {
        f.handed = std::array::from_fn(|k| {
            self.types.is_empty() || self.types.iter().any(|t| t.index() == k)
        });
        f.include_limited = self.include_limited;
        if let Some(n) = self.max_speed {
            f.max_speed_text = n.to_string();
        }
        if let Some(n) = self.max_str {
            f.max_str_text = n.to_string();
        }
        if let Some(n) = self.min_damage {
            f.min_dmg_text = n.to_string();
        }
        f.magic_level = self.magic_level;
        f.non_magic = self.non_magic;
        f.backstab_only = self.backstab_only;
    }

    /// # Errors
    /// 400 for a number its box cannot hold.
    pub fn validate(&self) -> Result<(), (StatusCode, String)> {
        // the widths of MME's boxes; the magic level combo has far fewer entries than 100
        for (name, value, max) in [
            ("max_speed", self.max_speed, 999_999),
            ("max_str", self.max_str, 999),
            ("min_damage", self.min_damage, 99_999),
            ("magic_level", Some(self.magic_level), 100),
        ] {
            if value.is_some_and(|v| !(0..=max).contains(&v)) {
                return Err(bad(format!("weapons.{name} must be 0 to {max}")));
            }
        }
        Ok(())
    }
}

/// The Armour tab's filter boxes; the defaults filter nothing.
#[derive(Debug, Clone, Default, Deserialize, PartialEq, Eq)]
#[serde(default, deny_unknown_fields)]
pub struct ArmourControls {
    /// `cmbArmourWorn`; absent is "anywhere".
    pub slot: Option<ArmourSlot>,
    /// `chkArmourType(0..6)`: the types listed; empty lists all seven.
    pub types: Vec<ArmourKind>,
    /// `chkArmourNoLimit`.
    pub no_limit: bool,
    /// `chkArmourNonMagic`.
    pub non_magic: bool,
}

impl ArmourControls {
    /// Write the controls into the ported filter.
    pub fn apply(&self, f: &mut ArmourFilter) {
        f.worn = self.slot.map_or(0, ArmourSlot::worn_filter);
        f.types = std::array::from_fn(|k| {
            self.types.is_empty() || self.types.iter().any(|t| t.index() == k)
        });
        f.no_limit = self.no_limit;
        f.non_magic = self.non_magic;
    }
}

// ---------- levels ahead ----------

/// The entries of the passes at later levels for records no earlier pass holds, the first pass's
/// first and each in its own order. `record` is the record number of an entry, `None` for an
/// entry without one (those belong to the pass at the character's level alone).
pub(crate) fn only_ahead<T>(
    base: &[T],
    passes: impl IntoIterator<Item = Vec<T>>,
    record: impl Fn(&T) -> Option<i32>,
) -> Vec<T> {
    let mut held: HashSet<i32> = base.iter().filter_map(&record).collect();
    let mut out = Vec::new();
    for pass in passes {
        let from = out.len();
        out.extend(
            pass.into_iter()
                .filter(|e| record(e).is_some_and(|n| !held.contains(&n))),
        );
        // marked after the pass: a filter may list a record more than once (the maximum-effort
        // weapon list has a row per attack), and a new record keeps all of its entries
        held.extend(out[from..].iter().filter_map(&record));
    }
    out
}

/// The level `ItemIsUsableByChar` asks of an item: every ability-135 slot must be met, so the
/// highest one.
pub(crate) fn unlock_level(item: &Item) -> i32 {
    item.abilities
        .iter()
        .filter(|s| s.ability == 135)
        .map(|s| s.value)
        .max()
        .unwrap_or(0)
}

// ---------- vs worn ----------

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Better {
    Higher,
    Lower,
}

/// Which part of a list cell a compared column reads.
#[derive(Debug, Clone, Copy)]
enum Part {
    Whole,
    /// The AC of an "AC/DR" cell.
    BeforeSlash,
    /// Its DR.
    AfterSlash,
}

impl Part {
    /// The number the list shows there, read as the list's own numeric sort reads a cell.
    fn value(self, text: &str) -> f64 {
        let (before, after) = text.split_once('/').unwrap_or((text, ""));
        numeric_value(match self {
            Self::Whole => text,
            Self::BeforeSlash => before,
            Self::AfterSlash => after,
        })
    }
}

/// One column of the comparison with the worn item.
#[derive(Debug)]
pub(crate) struct Compared {
    id: &'static str,
    header: &'static str,
    /// The id of the list column whose cell holds the value.
    of: &'static str,
    better: Better,
    part: Part,
    /// Counts towards "upgrade"; weight is shown but does not decide.
    decides: bool,
}

const fn compared(
    id: &'static str,
    header: &'static str,
    of: &'static str,
    better: Better,
    part: Part,
    decides: bool,
) -> Compared {
    Compared {
        id,
        header,
        of,
        better,
        part,
        decides,
    }
}

pub(crate) const ARMOUR_COMPARED: [Compared; 5] = [
    compared("ac", "AC", "ac_dr", Better::Higher, Part::BeforeSlash, true),
    compared("dr", "DR", "ac_dr", Better::Higher, Part::AfterSlash, true),
    compared("enc", "Enc", "enc", Better::Lower, Part::Whole, false),
    compared("acc", "Acc", "acc", Better::Higher, Part::Whole, true),
    compared("crits", "Crits", "crits", Better::Higher, Part::Whole, true),
];

/// A weapon is an upgrade when it does more damage per round, whatever else it costs.
pub(crate) const WEAPON_COMPARED: [Compared; 5] = [
    compared(
        "dmg_rnd",
        "Dmg/Rnd",
        "dmg_rnd",
        Better::Higher,
        Part::Whole,
        true,
    ),
    compared("acc", "Acc", "acc", Better::Higher, Part::Whole, false),
    compared(
        "crits",
        "Crits",
        "crits",
        Better::Higher,
        Part::Whole,
        false,
    ),
    compared("speed", "Speed", "speed", Better::Lower, Part::Whole, false),
    compared("enc", "Enc", "enc", Better::Lower, Part::Whole, false),
];

/// A row against the item worn in its slot.
#[derive(Debug, Serialize, PartialEq)]
pub struct RowVsWorn {
    /// The equipment slot (0..19) the row is compared with.
    pub slot: usize,
    /// The item in it, 0 for an empty slot.
    pub worn: i32,
    /// The row's value less the worn item's, one per compared column.
    pub deltas: Vec<SortKey>,
    pub upgrade: bool,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct VsWornColumn {
    pub id: &'static str,
    pub header: &'static str,
    /// The list column the value is read from.
    pub of: &'static str,
    pub better: Better,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct WornJson {
    pub slot: usize,
    pub slot_name: &'static str,
    pub number: i32,
    pub name: String,
    pub values: Vec<SortKey>,
}

/// What the rows of a list were compared with.
#[derive(Debug, Serialize, PartialEq)]
pub struct VsWornTable {
    pub columns: Vec<VsWornColumn>,
    /// The occupied slots the list can compare with.
    pub worn: Vec<WornJson>,
}

/// What a row carries beside its cells.
#[derive(Debug, Default, PartialEq)]
pub(crate) struct RowExtra {
    /// The level a row beyond the character's level unlocks at.
    pub unlock_level: Option<i32>,
    pub vs_worn: Option<RowVsWorn>,
}

/// The slot a listed item is compared with: its own slot when it is worn, so a worn item is
/// compared with itself; for a ring the first empty finger, else the first; for a wrist item the
/// first wrist, as the lists have no say in MME's second-wrist option. `None` for an item that
/// cannot be worn.
fn compare_slot(item: &Item, equipped: &[i32; EQUIP_SLOTS]) -> Option<usize> {
    let first = main_slot(item.item_type, item.worn)?;
    let slots = list_slots(item.item_type, item.worn);
    if let Some(s) = slots.iter().find(|s| equipped[**s] == item.number) {
        return Some(*s);
    }
    Some(if slots == FINGER_SLOTS {
        FINGER_SLOTS
            .into_iter()
            .find(|s| equipped[*s] <= 0)
            .unwrap_or(FINGER_SLOTS[0])
    } else if slots == WRIST_SLOTS {
        WRIST_SLOTS[0]
    } else {
        first
    })
}

/// The text of the cell under a list column; column 0 is the row's own text.
fn cell_text(row: &Row, column: usize) -> &str {
    match column.checked_sub(1) {
        None => &row.text,
        // a row MME left half built has no cell there, and the list shows it empty
        Some(k) => row.cells.get(k).map_or("", |c| c.text.as_str()),
    }
}

fn two_decimals(n: f64) -> f64 {
    (n * 100.0).round() / 100.0
}

// ---------- the rows of an item list ----------

/// One row of the Weapons or Armour list with the record behind it.
pub(crate) struct ItemRow<'a> {
    pub row: Row,
    /// `None` for a row MME builds without a record (the surprise punch, martial arts).
    pub item: Option<&'a Item>,
    pub extra: RowExtra,
}

/// An item list on its way to the wire.
#[derive(Default)]
pub(crate) struct ItemRows<'a> {
    pub rows: Vec<ItemRow<'a>>,
    pub vs_worn: Option<VsWornTable>,
}

impl<'a> ItemRows<'a> {
    pub(crate) fn push(&mut self, row: Row, item: Option<&'a Item>, unlock_level: Option<i32>) {
        self.rows.push(ItemRow {
            row,
            item,
            extra: RowExtra {
                unlock_level,
                vs_worn: None,
            },
        });
    }

    /// Compare every row with the item worn in its slot.
    ///
    /// `column_ids` are the list's columns in order; each compared value is read back from the
    /// row's own cell, so a difference can never disagree with the numbers beside it. `comparable`
    /// picks the slots this list has rows for. `worn_row` builds the row of a worn item the list
    /// does not hold, with the arguments the list's rows were built with.
    pub(crate) fn compare(
        &mut self,
        columns: &[Compared],
        column_ids: &[&str],
        world: &World,
        equipped: &[i32; EQUIP_SLOTS],
        comparable: impl Fn(usize) -> bool,
        worn_row: impl Fn(&Item) -> Option<Row>,
    ) {
        let cells: Vec<Option<usize>> = columns
            .iter()
            .map(|c| column_ids.iter().position(|id| *id == c.of))
            .collect();
        let values = |row: &Row| -> Vec<f64> {
            columns
                .iter()
                .zip(&cells)
                .map(|(c, k)| k.map_or(0.0, |k| c.part.value(cell_text(row, k))))
                .collect()
        };

        let mut worn: Vec<(usize, &Item, Vec<f64>)> = Vec::new();
        for (slot, number) in equipped.iter().enumerate() {
            if !comparable(slot) || *number <= 0 {
                continue;
            }
            let Some(item) = world.get_item(*number) else {
                continue;
            };
            let listed = self
                .rows
                .iter()
                .find(|r| r.item.is_some_and(|i| i.number == item.number));
            let built = match listed {
                Some(r) => Some(values(&r.row)),
                None => worn_row(item).map(|row| values(&row)),
            };
            if let Some(v) = built {
                worn.push((slot, item, v));
            }
        }

        for r in &mut self.rows {
            let Some(slot) = r.item.and_then(|i| compare_slot(i, equipped)) else {
                continue;
            };
            if !comparable(slot) {
                continue;
            }
            let theirs = worn.iter().find(|(s, ..)| *s == slot);
            let deltas: Vec<f64> = values(&r.row)
                .iter()
                .enumerate()
                // an empty slot compares against zeros
                .map(|(k, mine)| two_decimals(mine - theirs.map_or(0.0, |(_, _, v)| v[k])))
                .collect();
            let decided = || {
                deltas
                    .iter()
                    .zip(columns)
                    .filter(|(_, c)| c.decides)
                    .map(|(d, _)| *d)
            };
            r.extra.vs_worn = Some(RowVsWorn {
                slot,
                worn: theirs.map_or(0, |(_, item, _)| item.number),
                upgrade: decided().all(|d| d >= 0.0) && decided().any(|d| d > 0.0),
                deltas: deltas.iter().map(|d| sort_number(*d)).collect(),
            });
        }

        self.vs_worn = Some(VsWornTable {
            columns: columns
                .iter()
                .map(|c| VsWornColumn {
                    id: c.id,
                    header: c.header,
                    of: c.of,
                    better: c.better,
                })
                .collect(),
            worn: worn
                .into_iter()
                .map(|(slot, item, values)| WornJson {
                    slot,
                    slot_name: SLOT_NAMES[slot],
                    number: item.number,
                    name: item.name.clone(),
                    values: values.into_iter().map(sort_number).collect(),
                })
                .collect(),
        });
    }

    /// "Upgrades only": drop the rows that are not better than what is worn, and the rows that
    /// have nothing to be compared with.
    pub(crate) fn keep_upgrades(&mut self) {
        self.rows
            .retain(|r| r.extra.vs_worn.as_ref().is_some_and(|v| v.upgrade));
    }

    /// A copy of the rows whose record `keep` accepts, and of every row without a record, as they
    /// were before any comparison.
    pub(crate) fn cut(&self, keep: impl Fn(&Item) -> bool) -> Self {
        let rows = self
            .rows
            .iter()
            .filter(|r| r.item.is_none_or(&keep))
            .map(|r| ItemRow {
                row: r.row.clone(),
                item: r.item,
                extra: RowExtra {
                    unlock_level: r.extra.unlock_level,
                    vs_worn: None,
                },
            })
            .collect();
        Self {
            rows,
            vs_worn: None,
        }
    }

    /// How many rows each `cmbArmourWorn` entry would list, every entry present.
    pub(crate) fn slot_counts(&self) -> Counts {
        let mut counts: Counts = ArmourSlot::ALL.iter().map(|s| (s.key(), 0)).collect();
        for slot in self
            .rows
            .iter()
            .filter_map(|r| ArmourSlot::of_item(r.item?.worn))
        {
            *counts.entry(slot.key()).or_default() += 1;
        }
        counts
    }

    /// How many rows each weapon type would list; a row without a record has no type.
    pub(crate) fn type_counts(&self) -> Counts {
        let mut counts: Counts = WeaponKind::ALL.iter().map(|t| (t.key(), 0)).collect();
        for item in self.rows.iter().filter_map(|r| r.item) {
            let own = WeaponKind::ALL
                .into_iter()
                .find(|t| usize::try_from(item.weapon_type) == Ok(t.index()));
            for kind in WeaponKind::ALL {
                // FilterWeapons hides a weapon only under an unticked box of its own type, so
                // one whose type has no box is listed whatever is ticked
                if own.is_none_or(|t| t == kind) {
                    *counts.entry(kind.key()).or_default() += 1;
                }
            }
        }
        counts
    }

    /// The rows and what each carries beside its cells, in step.
    pub(crate) fn into_parts(self) -> (Vec<Row>, Vec<RowExtra>, Option<VsWornTable>) {
        let (rows, extras) = self.rows.into_iter().map(|r| (r.row, r.extra)).unzip();
        (rows, extras, self.vs_worn)
    }
}

/// The count of each key of one facet.
pub(crate) type Counts = BTreeMap<&'static str, u32>;

/// A response's facets: the facet's name, then its counts.
pub(crate) type Facets = BTreeMap<&'static str, Counts>;

#[cfg(test)]
mod tests {
    use super::only_ahead;

    // touchstone's own: an entry is (record, row), record 0 standing for a row without a record
    #[test]
    fn later_passes_add_whole_records_once() {
        let record = |e: &(i32, char)| (e.0 > 0).then_some(e.0);
        let base = [(1, 'a'), (0, 'p')];
        let passes = vec![
            // 1 is held; 2 is new and keeps both of its rows; a row without a record is the
            // first pass's alone
            vec![(1, 'a'), (2, 'a'), (2, 'b'), (0, 'p')],
            // 2 came with an earlier pass; 3 is new
            vec![(2, 'a'), (3, 'a')],
        ];
        assert_eq!(
            only_ahead(&base, passes, record),
            [(2, 'a'), (2, 'b'), (3, 'a')]
        );
        assert_eq!(only_ahead(&base, Vec::new(), record), []);
    }
}

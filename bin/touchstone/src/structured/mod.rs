//! Typed fields of the detail panes, beside MME's text.
//!
//! `/api/detail/{kind}/{n}` answers MME's text and rows (the parity tests pin them and "Copy
//! details" yields them). A page that shows tiles, tables and links needs the same facts as
//! values, so this module builds them: from the record, from values the rules crate works out on
//! its way to the text, and, where the rules crate only has text ([`sources`], the compare
//! changes, the figures MME rounds or words on the way to a monster line), by reading that text
//! back. `tests/all/structured.rs` pins each field to the text it mirrors.

pub(crate) mod class_race;
pub(crate) mod item;
pub(crate) mod monster;
pub(crate) mod shop;
pub(crate) mod spell;

use serde::Serialize;
use touchstone_model::{AbilitySlot, World};
use touchstone_rules::Profile;
use touchstone_rules::ability_text::{AbilityEnv, get_ability_name};
use touchstone_vb6::val;

use crate::panes::{RefJson, Target};

/// The semantic colour a page gives a badge or a line; the theme decides the actual colour.
#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub(crate) enum Tone {
    Positive,
    Destructive,
    Info,
    Warning,
    Violet,
    Muted,
}

/// A database code and MME's word for it.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub(crate) struct CodeLabel {
    pub code: i32,
    pub label: String,
}

/// A record: its number and its own name without the number ('' when the record is missing).
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub(crate) struct NamedRef {
    pub number: i32,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub(crate) struct Badge {
    pub id: &'static str,
    pub label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tone: Option<Tone>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub(crate) struct HeaderJson {
    pub name: String,
    pub number: i32,
    pub badges: Vec<Badge>,
}

impl HeaderJson {
    pub(crate) fn plain(name: impl Into<String>, number: i32) -> Self {
        HeaderJson {
            name: name.into(),
            number,
            badges: Vec::new(),
        }
    }
}

/// One ability slot as `GetAbilityStats` words it.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub(crate) struct AbilityJson {
    pub ability: i32,
    pub value: i32,
    /// `GetAbilityName`.
    pub name: String,
    pub text: String,
}

/// What a reference row says, in parts. `sources[i]` describes `references[i]`.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub(crate) struct SourceJson {
    /// What the row is: `monsters`, `items`, `shops`, `scripts`, `rooms`, `spells` or `other`.
    pub group: &'static str,
    /// `learn`, `casts`, `buys_only` or `no_restock`.
    pub relation: Option<&'static str>,
    /// What the row names, without MME's prefix, the chance and the value.
    pub label: String,
    /// The left cell of a two-column row.
    pub note: Option<String>,
    /// Percent.
    pub chance: Option<f64>,
    /// An item's shop rows: the prices as MME words them.
    pub buy: Option<String>,
    pub sell: Option<String>,
    /// The chest a monster's drop comes in.
    pub via: Option<String>,
    pub target: Option<Target>,
}

/// `label` is the model enum's word for the code (`ItemType::from_code(c).map(ItemType::label)`);
/// a code MME does not name reads "Unknown (n)".
pub(crate) fn code_label(code: i32, label: Option<&'static str>) -> CodeLabel {
    CodeLabel {
        code,
        label: label.map_or_else(|| format!("Unknown ({code})"), str::to_owned),
    }
}

/// What a VB `ForeColor` of the monster pane means. MME colours by hand: reds for the stored
/// damage and warnings, green for good news, blue for abilities, orange and brown for scripting
/// figures, purples for what was worked out against this character or party, greys (a system
/// colour is negative) for what does not apply. The colours are the constants of the rules
/// crate's `detail/monster.rs` and `rows/monster.rs`; a colour MME does not use has no tone.
pub(crate) fn tone_of(color: i32) -> Option<Tone> {
    const fn rgb(r: i32, g: i32, b: i32) -> i32 {
        r + g * 256 + b * 65_536
    }
    const VS_CHARACTER: i32 = rgb(144, 4, 214);
    const VS_PARTY_LIST: i32 = rgb(193, 0, 232);
    const GREY: i32 = rgb(192, 192, 192);
    Some(match color {
        204 | 0xC0 | 0xFF => Tone::Destructive,
        0x8000 => Tone::Positive,
        0xCC_6600 => Tone::Info,
        0x80FF | 0x40C0 => Tone::Warning,
        0x80_0080 | VS_CHARACTER | VS_PARTY_LIST => Tone::Violet,
        GREY => Tone::Muted,
        c if c < 0 => Tone::Muted,
        _ => return None,
    })
}

pub(crate) fn class_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_class(number)
            .map_or_else(String::new, |c| c.name.clone()),
    }
}

pub(crate) fn race_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_race(number)
            .map_or_else(String::new, |r| r.name.clone()),
    }
}

pub(crate) fn spell_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_spell(number)
            .and_then(|s| s.name.clone())
            .unwrap_or_default(),
    }
}

pub(crate) fn item_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_item(number)
            .map_or_else(String::new, |i| i.name.clone()),
    }
}

pub(crate) fn monster_ref(world: &World, number: i32) -> NamedRef {
    NamedRef {
        number,
        name: world
            .get_monster(number)
            .and_then(|m| m.name.clone())
            .unwrap_or_default(),
    }
}

/// The slots a pane lists, each with the text `GetAbilityStats` gives it there; a slot MME words
/// with nothing is left out.
pub(crate) fn abilities(
    env: &AbilityEnv,
    slots: &[AbilitySlot],
    keep: impl Fn(&AbilitySlot) -> bool,
) -> Vec<AbilityJson> {
    slots
        .iter()
        .filter(|s| keep(s))
        .filter_map(|s| {
            ability(
                env.profile,
                s.ability,
                s.value,
                crate::detail::stats(env, *s, false),
            )
        })
        .collect()
}

/// `GetAbilityName` for an ability number; '' for one that does not fit MME's Integer.
pub(crate) fn ability_name(profile: Profile, ability: i32) -> String {
    i16::try_from(ability)
        .map(|n| get_ability_name(profile, n, false))
        .unwrap_or_default()
}

/// An ability slot with the text a detail procedure printed for it. `None` for an empty text: a
/// slot MME prints nothing for is not listed, for any kind of record.
pub(crate) fn ability(
    profile: Profile,
    ability: i32,
    value: i32,
    text: String,
) -> Option<AbilityJson> {
    if text.is_empty() {
        return None;
    }
    Some(AbilityJson {
        ability,
        value,
        name: ability_name(profile, ability),
        text,
    })
}

/// The list an item is shown in: MME lists weapons, worn armour and everything else apart. The
/// same rule as `itemSlug` in the web's `detail.ts`, so a link needs no items table in the browser.
pub(crate) fn section_of_item(world: &World, number: i32) -> &'static str {
    match world.get_item(number) {
        Some(it) if it.item_type == 1 => "weapons",
        Some(it) if it.item_type == 0 && it.worn != 0 => "armour",
        _ => "items",
    }
}

/// The prefixes `GetLocations` and the item pane head a row with, and the relation two of the shop
/// headers and "Casts" carry.
const PREFIXES: [(&str, Option<&str>); 10] = [
    ("Shop (sell): ", Some("buys_only")),
    ("Shop (nogen): ", Some("no_restock")),
    ("Shop: ", None),
    ("Monster: ", None),
    ("NPC: ", None),
    ("Item: ", None),
    ("Spell: ", None),
    ("Group: ", None),
    ("Room: ", None),
    ("Casts: ", Some("casts")),
];

/// `s` without a trailing " (N%)", and N.
fn trailing_percent(s: &str) -> Option<(&str, f64)> {
    let body = s.strip_suffix("%)")?;
    let open = body.rfind(" (")?;
    let digits = &body[open + 2..];
    if digits.is_empty() || !digits.chars().all(|c| c.is_ascii_digit() || c == '.') {
        return None;
    }
    let n = digits.parse::<f64>().ok()?;
    Some((&body[..open], n))
}

fn source(r: &RefJson) -> SourceJson {
    let first = r.cells.first().map(|c| c.text.as_str());
    let display = match first {
        Some(t) if !t.trim().is_empty() => t,
        _ => r.text.as_str(),
    };
    let tag = r.tag.as_deref().unwrap_or("");
    // a percent-column row keeps its percent as a number in the tag; a two-column row a word
    let percent_row = tag.trim().parse::<f64>().is_ok();
    let has_cells = !r.cells.is_empty();
    // the left cell is a heading such as "Monster: ": its trailing blanks and colon are layout
    let note = (has_cells && !r.text.trim().is_empty() && !percent_row).then(|| {
        let t = r.text.trim_end();
        t.strip_suffix(':').unwrap_or(t).to_owned()
    });
    let mut chance = (has_cells && val(tag) > 0.0).then(|| val(tag));

    let mut rest = display;
    let (mut buy, mut sell) = (None, None);
    if let Some(at) = rest.rfind(" - Value: ") {
        let value = &rest[at + " - Value: ".len()..];
        match value.split_once('/') {
            Some((b, s)) => {
                buy = Some(b.to_owned());
                sell = Some(s.to_owned());
            }
            None => sell = Some(value.to_owned()),
        }
        rest = &rest[..at];
    }
    let mut via = None;
    if let Some(at) = rest.rfind(" -> ") {
        // a percent row moves the chest's chance into the percent column and leaves a space behind
        via = Some(rest[at + " -> ".len()..].trim().to_owned());
        rest = &rest[..at];
    }
    let mut relation = None;
    for (prefix, rel) in PREFIXES {
        if let Some(tail) = rest.strip_prefix(prefix) {
            rest = tail;
            relation = rel;
            break;
        }
    }
    if let Some(tail) = rest.strip_prefix("(learn) ") {
        rest = tail;
        relation = Some("learn");
    }
    rest = rest.trim();
    if chance.is_none()
        && let Some((head, n)) = trailing_percent(rest)
    {
        rest = head.trim_end();
        chance = Some(n);
    }

    // `LV_RowIsShop`, the test the reference sort and the row's target use
    let shop = display
        .trim_start()
        .chars()
        .take(4)
        .collect::<String>()
        .eq_ignore_ascii_case("shop");
    let group = if shop {
        "shops"
    } else {
        match r.kind {
            "monster" => "monsters",
            "npc" | "textblock" | "room_cmd" => "scripts",
            "item" => "items",
            "spell" => "spells",
            "room" | "lair" | "group" => "rooms",
            _ => "other",
        }
    };
    SourceJson {
        group,
        relation,
        label: rest.to_owned(),
        note,
        chance,
        buy,
        sell,
        via,
        target: r.target.clone(),
    }
}

/// The reference rows as typed sources, one per row and in the rows' order. The rules crate words
/// these rows in many places, so they are read back from the text rather than built twice.
pub(crate) fn sources(refs: &[RefJson]) -> Vec<SourceJson> {
    refs.iter().map(source).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::panes::CellJson;
    use touchstone_model::{AbilitySlot, Info, Item, World, WorldParts};

    fn row(kind: &'static str, text: &str, tag: Option<&str>, cell: Option<&str>) -> RefJson {
        RefJson {
            kind,
            text: text.to_owned(),
            tag: tag.map(str::to_owned),
            cells: cell
                .map(|t| {
                    vec![CellJson {
                        text: t.to_owned(),
                        tag: Some("7".to_owned()),
                    }]
                })
                .unwrap_or_default(),
            target: None,
        }
    }

    // Row shapes: locations.rs (`value_row`, `shop_rows`, `lair_row`, `more_row`) words them so.
    #[test]
    fn a_percent_monster_row_through_a_chest() {
        let s = source(&row(
            "monster",
            "5%",
            Some("5"),
            Some("Monster: orc(7) -> iron chest "),
        ));
        assert_eq!(
            (s.group, s.label.as_str(), s.chance),
            ("monsters", "orc(7)", Some(5.0))
        );
        assert_eq!(s.via.as_deref(), Some("iron chest"));
        assert_eq!(
            (s.note, s.relation, s.buy, s.sell),
            (None, None, None, None)
        );
        // the single-column wording keeps both chances in the text
        let s = source(&row(
            "monster",
            "Monster: orc(7) (5%) -> iron chest (10%)",
            Some("7"),
            None,
        ));
        assert_eq!((s.label.as_str(), s.chance), ("orc(7)", Some(5.0)));
        assert_eq!(s.via.as_deref(), Some("iron chest (10%)"));
    }

    // Wording: locations.rs `shop_rows` (the three shop headers and the " - Value: " footer).
    #[test]
    fn a_shop_row_with_a_value() {
        let s = source(&row(
            "room",
            "25%",
            Some("25"),
            Some("Shop: Armoury (1/20) - Value: 12 gold/3 gold"),
        ));
        assert_eq!((s.group, s.label.as_str()), ("shops", "Armoury (1/20)"));
        assert_eq!(
            (s.buy.as_deref(), s.sell.as_deref(), s.chance),
            (Some("12 gold"), Some("3 gold"), Some(25.0))
        );
        let s = source(&row(
            "room",
            "",
            Some("0"),
            Some("Shop (sell): Pawn (1/21) - Value: 3 gold"),
        ));
        assert_eq!(
            (s.relation, s.label.as_str()),
            (Some("buys_only"), "Pawn (1/21)")
        );
        assert_eq!(
            (s.buy, s.sell.as_deref(), s.chance),
            (None, Some("3 gold"), None)
        );
        let s = source(&row(
            "room",
            "",
            Some("0"),
            Some("Shop (nogen): Stall (1/22)"),
        ));
        assert_eq!((s.group, s.relation), ("shops", Some("no_restock")));
    }

    // Wording: detail/spell.rs heads learned-from rows "(learn) "; detail/item.rs adds "Casts: ".
    #[test]
    fn a_learn_row() {
        let s = source(&row(
            "item",
            "Item: (learn) scroll of light(40)",
            Some("40"),
            None,
        ));
        assert_eq!(
            (s.group, s.relation, s.label.as_str()),
            ("items", Some("learn"), "scroll of light(40)")
        );
        let s = source(&row("spell", "", None, Some("Casts: bless(3)")));
        assert_eq!(
            (s.group, s.relation, s.label.as_str()),
            ("spells", Some("casts"), "bless(3)")
        );
    }

    // Wording: locations.rs `lair_row`, two-column and single-column.
    #[test]
    fn a_lair_row_keeps_its_wording() {
        // two columns: the left cell is the note
        let s = source(&row(
            "lair",
            "Lair 3 (50%) - 5m",
            Some("Room"),
            Some("Cave (2/9)"),
        ));
        assert_eq!((s.group, s.label.as_str()), ("rooms", "Cave (2/9)"));
        assert_eq!(
            (s.note.as_deref(), s.chance),
            (Some("Lair 3 (50%) - 5m"), None)
        );
        // a heading cell loses its trailing blank and colon; the name stands alone in the label
        let s = source(&row(
            "monster",
            "Monster: ",
            Some("monster"),
            Some("orc(7) (5%)"),
        ));
        assert_eq!(
            (s.note.as_deref(), s.label.as_str(), s.chance),
            (Some("Monster"), "orc(7)", Some(5.0))
        );
        // one column: no known prefix, so nothing is cut off the front
        let s = source(&row("lair", "Lair 3: Cave (2/9) (20%)", Some("2/9"), None));
        assert_eq!(
            (s.label.as_str(), s.chance),
            ("Lair 3: Cave (2/9)", Some(20.0))
        );
    }

    // Wording: locations.rs `more_row` and `add_room_cmd_row`.
    #[test]
    fn a_plus_more_row() {
        let s = source(&row("more", "", Some("0"), Some("... plus more.")));
        assert_eq!((s.group, s.label.as_str()), ("other", "... plus more."));
        assert_eq!((s.note, s.chance, s.relation), (None, None, None));
        // a percent row whose footer held only a chance keeps the blank the chance left behind
        let s = source(&row("monster", "5%", Some("5"), Some("Monster: orc(7) ")));
        assert_eq!((s.label.as_str(), s.chance), ("orc(7)", Some(5.0)));
        // "(?%)" is not a chance
        let s = source(&row(
            "room_cmd",
            "Room cmd pull: Vault (1/5) (?%)",
            Some("1/5"),
            None,
        ));
        assert_eq!(
            (s.group, s.label.as_str(), s.chance),
            ("scripts", "Room cmd pull: Vault (1/5) (?%)", None)
        );
    }

    fn made_up(number: i32, item_type: i32, worn: i32) -> Item {
        Item {
            number,
            name: format!("thing {number}"),
            limit: 0,
            encum: 0,
            item_type,
            use_count: 0,
            price: 0,
            currency: 0,
            min: 0,
            max: 0,
            armour_class: 0,
            damage_resist: 0,
            weapon_type: 0,
            armour_type: 0,
            worn,
            accy: 0,
            gettable: true,
            str_req: 0,
            speed: 0,
            not_droppable: false,
            destroy_on_death: false,
            retain_after_uses: false,
            class_rest: [0; 10],
            race_rest: [0; 10],
            negate_spell: [0; 10],
            abilities: [AbilitySlot::default(); 20],
            in_game: true,
            obtained_from: None,
            references: None,
            description: None,
        }
    }

    // The rule of `itemSlug` in web/src/lib/detail.ts.
    #[test]
    fn items_belong_to_the_list_mme_shows_them_in() {
        let world = World::new(WorldParts {
            info: Info {
                nmr_version: String::new(),
                dat_file_version: String::new(),
                content_version: None,
                date: String::new(),
                time: String::new(),
                custom: String::new(),
                legit: false,
                disable_kai: false,
                update_url: String::new(),
            },
            items: vec![
                made_up(1, 1, 0),
                made_up(2, 0, 5),
                made_up(3, 0, 0),
                made_up(4, 8, 0),
            ],
            monsters: vec![],
            spells: vec![],
            rooms: vec![],
            shops: vec![],
            classes: vec![],
            races: vec![],
            lairs: vec![],
            tbinfo: vec![],
        })
        .unwrap();
        let got: Vec<&str> = (1..=5).map(|n| section_of_item(&world, n)).collect();
        assert_eq!(got, ["weapons", "armour", "items", "items", "items"]);
    }

    // Names: ability_text.rs `get_ability_name` (135 is the level an item needs).
    #[test]
    fn an_ability_mme_prints_nothing_for_is_not_listed() {
        assert_eq!(ability(Profile::Stock, 135, 10, String::new()), None);
        let a = ability(Profile::Stock, 135, 10, "MinLevel 10".to_owned()).unwrap();
        assert_eq!(
            (a.ability, a.value, a.text.as_str()),
            (135, 10, "MinLevel 10")
        );
        assert!(!a.name.is_empty());
        // a number MME's Integer cannot hold has no name
        assert_eq!(ability_name(Profile::Stock, 70_000), "");
    }

    // The colours: the constants at the top of detail/monster.rs, and those of rows/monster.rs
    // for the two the list view adds (RGB(193, 0, 232) and the grey).
    #[test]
    fn every_colour_mme_uses_has_a_tone() {
        let rgb = |r: i32, g: i32, b: i32| r + g * 256 + b * 65_536;
        for (color, tone) in [
            (204, Tone::Destructive),
            (0xC0, Tone::Destructive),
            (0xFF, Tone::Destructive),
            (0x8000, Tone::Positive),
            (0xCC_6600, Tone::Info),
            (0x80FF, Tone::Warning),
            (0x40C0, Tone::Warning),
            (0x80_0080, Tone::Violet),
            (rgb(144, 4, 214), Tone::Violet),
            (rgb(193, 0, 232), Tone::Violet),
            (rgb(192, 192, 192), Tone::Muted),
            // `&H80000015`, the system colour of the "double-click to compute" row
            (-2_147_483_627, Tone::Muted),
        ] {
            assert_eq!(tone_of(color), Some(tone), "{color}");
        }
        // black, and a colour MME gives no line
        assert_eq!(tone_of(0), None);
        assert_eq!(tone_of(0x12_3456), None);
    }

    fn badge_ids(it: &Item) -> Vec<(&'static str, String)> {
        item::header(it)
            .badges
            .into_iter()
            .map(|b| (b.id, b.label))
            .collect()
    }

    // Labels: touchstone-model enums.rs (ItemType, WeaponType, WornSlot, ArmourType).
    #[test]
    fn item_badges_follow_the_record() {
        let mut weapon = made_up(1, 1, 0);
        weapon.weapon_type = 3;
        assert_eq!(
            badge_ids(&weapon),
            [
                ("type", "Weapon".to_owned()),
                ("weapon_type", "2H Sharp".to_owned())
            ]
        );
        let mut helm = made_up(2, 0, 2);
        helm.armour_type = 7;
        assert_eq!(
            badge_ids(&helm),
            [
                ("type", "Armour".to_owned()),
                ("slot", "Head".to_owned()),
                ("armour_type", "Chainmail".to_owned())
            ]
        );
        let mut rare = made_up(3, 7, 0);
        rare.limit = 2;
        rare.in_game = false;
        let h = item::header(&rare);
        assert_eq!((h.name.as_str(), h.number), ("thing 3", 3));
        assert_eq!(
            badge_ids(&rare),
            [
                ("type", "Key".to_owned()),
                ("limited", "Limit 2".to_owned()),
                ("not_in_game", "Not in game".to_owned())
            ]
        );
        assert_eq!(h.badges[1].tone, None);
        assert_eq!(h.badges[2].tone, Some(Tone::Muted));
        // a code MME does not name
        assert_eq!(
            badge_ids(&made_up(4, 42, 0)),
            [("type", "Unknown (42)".to_owned())]
        );
    }
}

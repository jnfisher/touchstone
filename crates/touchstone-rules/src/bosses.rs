//! The Bosses tab (card B-001): the monsters worth planning a character's progress around, with the area
//! each lives in and a rough level to take it on at.
//!
//! This is touchstone's own view, not an MME screen, so nothing here is a port. A boss is a monster the
//! game keeps few of: one on a regen timer, or one the game allows only once at a time. Its area is the
//! name of the nearest stretch of rooms that share a name ("Black Fortress", "Copper Mine"), found by
//! walking the exits out from where it spawns, because the room it stands in is often called something
//! of its own ("Elaborate Chamber"). The rough level is a guide made from the boss's damage and hit
//! points; the game gives monsters no level. docs/differences.md ("Bosses tab") says how both are made.

use std::collections::{HashMap, HashSet, VecDeque};

use regex::Regex;
use touchstone_model::{Monster, World};

use crate::textblock::{TextblockData, extract_map_room, get_textblock_teleport};

/// The monster and item ability that holds the magic level: what a monster needs to be hit, what a
/// weapon brings.
pub const ABILITY_MAGICAL: i32 = 28;
/// MME's item type for a container (a chest).
const CONTAINER: i32 = 8;
/// A room name shared by at least this many rooms names an area rather than one room.
pub const AREA_MIN_ROOMS: usize = 15;
/// How far the walk out from a spawn room looks for an area name, in exits.
const AREA_MAX_STEPS: u32 = 40;
/// Bosses below this much experience are townsfolk, trainers and shop keepers.
pub const MIN_EXP: f64 = 500.0;
/// A monster the game allows more of than this at once is a crowd, not a boss.
const MAX_GAME_LIMIT: i32 = 3;
/// How many textblocks or monsters back a script's caller is followed to find its room.
const MAX_SCRIPT_DEPTH: u32 = 6;
/// The spawn rooms an area is voted from; a lair spread over hundreds of rooms needs no more.
const MAX_ORIGINS: usize = 40;
/// The area of a boss whose rooms could not be found (a script nothing calls, say).
pub const UNPLACED: &str = "No fixed room";

/// One drop of a boss.
#[derive(Debug, Clone, PartialEq)]
pub struct BossDrop {
    pub item: i32,
    pub name: String,
    /// The drop chance in percent, as stored.
    pub percent: i32,
    /// The item is a chest, which holds the real loot.
    pub chest: bool,
}

/// One row of the Bosses tab.
#[derive(Debug, Clone, PartialEq)]
pub struct Boss {
    pub number: i32,
    pub name: String,
    pub area: String,
    /// The room it spawns in (the first one when there are several), as `(map, room)`.
    pub room: Option<(i32, i32)>,
    pub room_name: String,
    pub rough_level: i32,
    /// The magic level a weapon needs to hit it; 0 when any weapon does.
    pub magic: i32,
    pub ac: i32,
    pub dr: i32,
    pub mr: i32,
    pub hp: i32,
    /// Experience as the Monsters list shows it (with the multiplier).
    pub exp: f64,
    /// Average damage a round against the default defender (no armour, 50 magic resistance).
    pub damage: f64,
    pub regen_hours: i32,
    pub game_limit: i32,
    pub undead: bool,
    pub drops: Vec<BossDrop>,
}

/// The rough level a character takes this boss on at: grows with the log of the boss's damage a round
/// and of its hit points, fitted by eye to where players meet the well-known bosses of the stock game
/// (Black Fortress around 15, Goru-Nezar around 30, the old dragons in the 40s and 50s). Clamped to 1..=75.
#[must_use]
pub fn rough_level(damage: f64, hp: i32) -> i32 {
    let d = damage.max(1.0).ln();
    let h = f64::from(hp.max(1)).ln();
    let level = 10.0 * d + 6.5 * h - 59.0;
    // the clamp keeps the cast in range
    level.round().clamp(1.0, 75.0) as i32
}

/// The monster's value of ability `ability`, 0 when it has none (the last slot wins, as the game reads it).
#[must_use]
pub fn ability_value(m: &Monster, ability: i32) -> i32 {
    m.abilities
        .iter()
        .filter(|a| a.ability == ability)
        .map(|a| a.value)
        .next_back()
        .unwrap_or(0)
}

/// Whether the monster is a boss: in the game, worth some experience, and kept rare by a regen timer or
/// by a game limit of one. Townsfolk with a token experience fall under [`MIN_EXP`].
#[must_use]
pub fn is_boss(m: &Monster) -> bool {
    let name = m.name.as_deref().unwrap_or("").trim();
    if !m.in_game || name.is_empty() || name.to_ascii_lowercase().starts_with("sdf") {
        return false;
    }
    if shown_exp(m) < MIN_EXP || m.game_limit > MAX_GAME_LIMIT {
        return false;
    }
    m.regen_time > 0 || m.game_limit == 1
}

/// Experience with the multiplier, as the Monsters list shows it.
#[must_use]
pub fn shown_exp(m: &Monster) -> f64 {
    if m.exp_multi > 0.0 {
        m.exp * m.exp_multi
    } else {
        m.exp
    }
}

/// The part of a room name before its first comma: "Black Fortress, Hallway" is in "Black Fortress".
#[must_use]
pub fn name_stem(name: &str) -> &str {
    name.split(',').next().unwrap_or("").trim()
}

/// What the area lookup needs from the rooms, built once per load.
pub struct AreaIndex {
    stems: HashMap<String, usize>,
}

impl AreaIndex {
    #[must_use]
    pub fn new(world: &World) -> Self {
        let mut stems: HashMap<String, usize> = HashMap::new();
        for r in &world.rooms {
            let stem = name_stem(r.name.as_deref().unwrap_or(""));
            if !stem.is_empty() {
                *stems.entry(stem.to_owned()).or_default() += 1;
            }
        }
        Self { stems }
    }

    fn rooms_named(&self, stem: &str) -> usize {
        self.stems.get(stem).copied().unwrap_or(0)
    }

    /// A stem shared by enough rooms to name an area. "Blank" is the editor's placeholder.
    fn is_area(&self, stem: &str) -> bool {
        !stem.is_empty() && stem != "Blank" && self.rooms_named(stem) >= AREA_MIN_ROOMS
    }

    /// The area around one room: the area name nearest to it by exits, the one with more rooms on a tie.
    #[must_use]
    pub fn area_near(&self, world: &World, start: (i32, i32)) -> Option<String> {
        world.get_room(start.0, start.1)?;
        let mut seen: HashSet<(i32, i32)> = HashSet::from([start]);
        let mut queue = VecDeque::from([(start, 0u32)]);
        let mut best: Option<(u32, &str)> = None;
        while let Some((at, steps)) = queue.pop_front() {
            if best.is_some_and(|(d, _)| steps > d) {
                break;
            }
            let Some(room) = world.get_room(at.0, at.1) else {
                continue;
            };
            let stem = name_stem(room.name.as_deref().unwrap_or(""));
            if self.is_area(stem) {
                let better = match best {
                    None => true,
                    Some((_, b)) => self.rooms_named(stem) > self.rooms_named(b),
                };
                if better {
                    best = Some((steps, stem));
                }
                continue;
            }
            if steps >= AREA_MAX_STEPS {
                continue;
            }
            for exit in [
                &room.n, &room.s, &room.e, &room.w, &room.ne, &room.nw, &room.se, &room.sw,
                &room.u, &room.d,
            ] {
                let to = extract_map_room(exit);
                if to.map > 0 && to.room > 0 && seen.insert((to.map, to.room)) {
                    queue.push_back(((to.map, to.room), steps + 1));
                }
            }
        }
        best.map(|(_, s)| s.to_owned())
    }
}

fn origin_patterns() -> (Regex, Regex) {
    (
        Regex::new(r"(?:Room|Group(?:\(lair\))?:)\s*(\d+)/(\d+)").expect("room pattern"),
        Regex::new(r"Textblock #(\d+)").expect("textblock pattern"),
    )
}

/// Walks back from scripts to the rooms they run in.
struct Origins<'a> {
    world: &'a World,
    room: Regex,
    textblock: Regex,
    caller: Regex,
}

impl<'a> Origins<'a> {
    fn new(world: &'a World) -> Self {
        let (room, textblock) = origin_patterns();
        Self {
            world,
            room,
            textblock,
            caller: Regex::new(r"^(Room|Textblock(?:\(rndm\))?|Monster) #?(\d+)(?:/(\d+))?")
                .expect("caller pattern"),
        }
    }

    /// The rooms a monster comes from: its own room and lair rooms first, then the rooms of the scripts
    /// that summon it. A summon spell is left out: a summoned monster appears beside whoever casts it.
    fn of_monster(&self, m: &Monster, depth: u32, seen: &mut HashSet<i32>) -> Vec<(i32, i32)> {
        let text = m.summoned_by.as_deref().unwrap_or("");
        let mut out: Vec<(i32, i32)> = self
            .room
            .captures_iter(text)
            .filter_map(|c| Some((c[1].parse().ok()?, c[2].parse().ok()?)))
            .collect();
        for c in self.textblock.captures_iter(text) {
            if let Ok(tb) = c[1].parse::<i32>() {
                out.extend(self.of_textblock(tb, depth, seen));
            }
        }
        dedup(out)
    }

    /// The room a script puts its monster in: where it teleports the player to, else the rooms that
    /// run it, followed back through the textblocks and monsters that call it.
    fn of_textblock(&self, tb: i32, depth: u32, seen: &mut HashSet<i32>) -> Vec<(i32, i32)> {
        if depth > MAX_SCRIPT_DEPTH || !seen.insert(tb) {
            return Vec::new();
        }
        if depth == 0
            && let Some((room, map)) = get_textblock_teleport(self.world, tb)
            && map > 0
            && self.world.get_room(map, room).is_some()
        {
            return vec![(map, room)];
        }
        let Some(row) = self.world.tbinfo(tb) else {
            return Vec::new();
        };
        let mut out = Vec::new();
        for part in row.called_from.split(',') {
            let Some(c) = self.caller.captures(part.trim()) else {
                continue;
            };
            let n: i32 = c[2].parse().unwrap_or(0);
            match &c[1] {
                "Room" => {
                    if let Some(room) = c.get(3).and_then(|r| r.as_str().parse().ok()) {
                        out.push((n, room));
                    }
                }
                "Monster" => {
                    if let Some(m) = self.world.get_monster(n) {
                        out.extend(self.of_monster(m, depth + 1, seen));
                    }
                }
                _ => out.extend(self.of_textblock(n, depth + 1, seen)),
            }
        }
        out
    }
}

fn dedup(v: Vec<(i32, i32)>) -> Vec<(i32, i32)> {
    let mut seen = HashSet::new();
    v.into_iter().filter(|r| seen.insert(*r)).collect()
}

/// The rooms a monster spawns in, nearest the data first: its own rooms, its lair rooms, then the rooms
/// its summoning scripts run in.
#[must_use]
pub fn spawn_rooms(world: &World, m: &Monster) -> Vec<(i32, i32)> {
    Origins::new(world).of_monster(m, 0, &mut HashSet::new())
}

/// The area a monster lives in: the area most of its spawn rooms are nearest to (the first such room's
/// on a tie), else the name of the room it stands in, else [`UNPLACED`].
#[must_use]
pub fn area_of(world: &World, index: &AreaIndex, rooms: &[(i32, i32)]) -> String {
    let mut votes: Vec<(String, usize)> = Vec::new();
    for r in rooms.iter().take(MAX_ORIGINS) {
        if let Some(a) = index.area_near(world, *r) {
            match votes.iter_mut().find(|(n, _)| *n == a) {
                Some(v) => v.1 += 1,
                None => votes.push((a, 1)),
            }
        }
    }
    // max_by_key keeps the last of equals; the first vote should win a tie
    let mut best: Option<&(String, usize)> = None;
    for v in &votes {
        if best.is_none_or(|b| v.1 > b.1) {
            best = Some(v);
        }
    }
    if let Some((a, _)) = best {
        return a.clone();
    }
    rooms
        .iter()
        .find_map(|(m, r)| world.get_room(*m, *r))
        .map(|r| name_stem(r.name.as_deref().unwrap_or("")).to_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| UNPLACED.to_owned())
}

fn drops(world: &World, m: &Monster) -> Vec<BossDrop> {
    m.drops
        .iter()
        .filter(|d| d.item > 0 && d.pct != 0)
        .map(|d| {
            let item = world.get_item(d.item);
            BossDrop {
                item: d.item,
                name: item.map_or_else(|| format!("item {}", d.item), |i| i.name.clone()),
                percent: d.pct,
                chest: item.is_some_and(|i| i.item_type == CONTAINER),
            }
        })
        .collect()
}

/// Every boss of the world, in record order. `damage` gives a monster's average damage a round against
/// the default defender (the stored figure, or a simulation where the data stores none); a boss that
/// does no damage is left out, as it is no fight.
pub fn bosses(world: &World, mut damage: impl FnMut(&Monster) -> f64) -> Vec<Boss> {
    let index = AreaIndex::new(world);
    let origins = Origins::new(world);
    let mut out = Vec::new();
    for m in world.monsters.iter().filter(|m| is_boss(m)) {
        let rooms = origins.of_monster(m, 0, &mut HashSet::new());
        if rooms.is_empty() && !has_script_origin(m) {
            // only a summon spell brings it: it fights beside the boss that casts it
            continue;
        }
        let dmg = damage(m);
        if dmg <= 0.0 {
            continue;
        }
        let room = rooms.first().copied();
        let room_name = room
            .and_then(|(map, r)| world.get_room(map, r))
            .and_then(|r| r.name.clone())
            .unwrap_or_default();
        out.push(Boss {
            number: m.number,
            name: m.name.clone().unwrap_or_default(),
            area: area_of(world, &index, &rooms),
            room,
            room_name,
            rough_level: rough_level(dmg, m.hp),
            magic: ability_value(m, ABILITY_MAGICAL),
            ac: m.armour_class,
            dr: m.damage_resist,
            mr: m.magic_res,
            hp: m.hp,
            exp: shown_exp(m),
            damage: dmg,
            regen_hours: m.regen_time,
            game_limit: m.game_limit,
            undead: m.undead != 0,
            drops: drops(world, m),
        });
    }
    out
}

fn has_script_origin(m: &Monster) -> bool {
    m.summoned_by
        .as_deref()
        .is_some_and(|s| s.contains("Textblock #"))
}

/// A level band's first level: 1-4, 5-9, 10-14 and so on.
#[must_use]
pub fn band_start(level: i32) -> i32 {
    if level < 5 { 1 } else { level / 5 * 5 }
}

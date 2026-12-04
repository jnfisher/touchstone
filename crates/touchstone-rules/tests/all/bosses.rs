// The Bosses tab's own rules (card B-001). Not an MME port: the expected values are the formulas in
// touchstone_rules::bosses worked by hand.
use touchstone_rules::bosses::{band_start, name_stem, rough_level};

#[test]
fn rough_level_grows_with_damage_and_hit_points() {
    // 10 ln 56 + 6.5 ln 240 - 59 = 16.88 (stock dark bishop)
    assert_eq!(rough_level(56.0, 240), 17);
    // 10 ln 17 + 6.5 ln 200 - 59 = 3.77 (stock Commander Markus)
    assert_eq!(rough_level(17.0, 200), 4);
    // 10 ln 502 + 6.5 ln 2500 - 59 = 53.9 (stock Lord of the Hunt)
    assert_eq!(rough_level(502.0, 2500), 54);
}

#[test]
fn rough_level_stays_between_1_and_75() {
    assert_eq!(rough_level(0.0, 0), 1);
    assert_eq!(rough_level(5.0, 10), 1);
    assert_eq!(rough_level(100_000.0, 1_000_000), 75);
}

#[test]
fn bands_are_five_levels_wide_after_the_first() {
    assert_eq!(band_start(1), 1);
    assert_eq!(band_start(4), 1);
    assert_eq!(band_start(5), 5);
    assert_eq!(band_start(17), 15);
    assert_eq!(band_start(75), 75);
}

#[test]
fn a_room_name_stem_is_the_part_before_the_comma() {
    assert_eq!(name_stem("Black Fortress, Hallway"), "Black Fortress");
    assert_eq!(name_stem("Elaborate Chamber"), "Elaborate Chamber");
    assert_eq!(name_stem(" Copper Mine , Cart Track"), "Copper Mine");
    assert_eq!(name_stem(""), "");
}

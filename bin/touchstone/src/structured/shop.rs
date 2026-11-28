//! The shop pane's typed fields: the record's own numbers and the stock or training lines
//! `PullShopDetail` built, with each price beside its copper value.

use serde::Serialize;
use touchstone_model::{Shop, ShopType, World};
use touchstone_rules::detail::shop::ShopLines;
use touchstone_vb6::val;

use super::{Badge, CodeLabel, HeaderJson, NamedRef, class_ref, code_label, item_ref};

#[derive(Debug, Serialize)]
pub(crate) struct RegenJson {
    minutes: i32,
    pct: i32,
    amount: i32,
}

#[derive(Debug, Serialize)]
pub(crate) struct StockJson {
    item: NamedRef,
    max: i32,
    /// How the shop restocks; `None` for a slot that never does.
    regen: Option<RegenJson>,
    regen_text: String,
    copper: f64,
    /// The price as MME words it, for the charm and direction the pane was asked for.
    price: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct TrainingJson {
    level: i32,
    copper: f64,
    price: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct ShopJson {
    #[serde(rename = "type")]
    kind: CodeLabel,
    min_level: i32,
    max_level: i32,
    markup_pct: i32,
    class: Option<NamedRef>,
    charm: i32,
    charm_label: String,
    show_sell: bool,
    stock: Vec<StockJson>,
    training: Vec<TrainingJson>,
}

fn shop_type(code: i32) -> CodeLabel {
    code_label(code, ShopType::from_code(code).map(ShopType::label))
}

/// The pane's header: the record's name and number, and the kind of shop as a badge.
pub(crate) fn header(shop: &Shop) -> HeaderJson {
    let mut h = HeaderJson::plain(&shop.name, shop.number);
    h.badges.push(Badge {
        id: "type",
        label: shop_type(shop.shop_type).label,
        tone: None,
    });
    h
}

/// `charm`, `charm_label` and `show_sell` are what the pane priced the lines with.
pub(crate) fn shop(
    world: &World,
    shop: &Shop,
    lines: &ShopLines,
    charm: i32,
    charm_label: &str,
    show_sell: bool,
) -> ShopJson {
    // `PullShopDetail` adds a line for every slot that holds an item, in slot order
    let stock = match lines {
        ShopLines::Stock(rows) => shop
            .stock
            .iter()
            .filter(|s| s.item != 0)
            .zip(rows)
            .map(|(s, row)| StockJson {
                item: item_ref(world, s.item),
                max: s.max,
                regen: (s.time > 0 && s.pct > 0 && s.amount > 0).then_some(RegenJson {
                    minutes: s.time,
                    pct: s.pct,
                    amount: s.amount,
                }),
                regen_text: row.regen.clone(),
                copper: val(&row.copper),
                price: row.cost.clone(),
            })
            .collect(),
        _ => Vec::new(),
    };
    let training = match lines {
        ShopLines::Training(rows) => rows
            .iter()
            .map(|row| TrainingJson {
                level: val(&row.level) as i32,
                copper: val(&row.copper),
                price: row.cost.clone(),
            })
            .collect(),
        _ => Vec::new(),
    };
    ShopJson {
        kind: shop_type(shop.shop_type),
        min_level: shop.min_lvl,
        max_level: shop.max_lvl,
        markup_pct: shop.markup_pct,
        class: (shop.class_rest != 0).then(|| class_ref(world, shop.class_rest)),
        charm,
        charm_label: charm_label.to_owned(),
        show_sell,
        stock,
        training,
    }
}

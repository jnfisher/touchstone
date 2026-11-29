//! The touchstone server: JSON API plus the web UI.

mod api;
pub mod art;
pub mod calc;
pub mod character;
pub mod chests;
pub mod class_race_builder;
pub mod clipboard;
pub mod combat_setup;
pub mod compare;
pub mod config;
mod detail;
pub mod equip;
pub mod evaluate;
pub mod gear_plan;
pub mod list_filters;
pub mod map;
pub mod monster_damage;
pub mod monster_sim;
pub mod panes;
pub mod party;
pub mod paste;
pub mod profile;
pub mod reach;
pub mod realm;
pub mod rooms;
pub mod route;
pub mod settings;
pub mod source;
pub mod spell_tools;
pub mod state;
mod structured;
mod usable;
pub mod weapon_sim;
mod web;

use std::sync::Arc;

use axum::routing::get;
use axum::{Json, Router};
use serde_json::{Value, json};
use tower_http::compression::CompressionLayer;

pub use state::AppState;

async fn health() -> Json<Value> {
    Json(json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") }))
}

pub fn app(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .merge(api::router(state))
        .merge(web::router())
        // Whole tables are large and repetitive; gzip/brotli cut them by an order of magnitude.
        .layer(CompressionLayer::new())
}

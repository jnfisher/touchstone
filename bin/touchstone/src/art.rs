//! Generated item art: `<art_dir>/items/<number>.webp`, made off the server (tools/item-art).

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::UNIX_EPOCH;

use axum::extract::rejection::{PathRejection, QueryRejection};
use axum::extract::{Path as UrlPath, Query, State};
use axum::http::StatusCode;
use axum::http::header::{CACHE_CONTROL, CONTENT_TYPE, X_CONTENT_TYPE_OPTIONS};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use serde_json::json;

use crate::state::AppState;

/// The image URL changes with the file (`?v=<modification time>`), so a versioned answer never
/// needs asking for again.
const CACHE_VERSIONED: &str = "public, max-age=31536000, immutable";

/// An item number exactly as `to_string` writes it: one spelling per image, so no sign, leading
/// zero, extension or path can reach the file system.
fn item_number(s: &str) -> Option<u32> {
    if s.is_empty() || s.len() > 10 || !s.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let n: u32 = s.parse().ok()?;
    (n >= 1 && n.to_string() == s).then_some(n)
}

pub fn item_path(dir: &Path, number: u32) -> PathBuf {
    dir.join("items").join(format!("{number}.webp"))
}

/// The RIFF container's own marks; enough to refuse a file that was only named `.webp`.
fn is_webp(bytes: &[u8]) -> bool {
    bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP"
}

/// Which items have an image, each with its modification time in seconds as the version, sorted
/// by number. A missing or unreadable directory is no images. Blocking; opens no file.
pub fn scan(dir: &Path) -> Vec<(u32, u64)> {
    let Ok(entries) = std::fs::read_dir(dir.join("items")) else {
        return Vec::new();
    };
    let mut found: Vec<(u32, u64)> = entries
        .flatten()
        .filter_map(|entry| {
            let name = entry.file_name();
            let number = item_number(name.to_str()?.strip_suffix(".webp")?)?;
            // Not the entry's own metadata: that would not follow a symbolic link, and the image
            // route's read does.
            let meta = std::fs::metadata(entry.path()).ok()?;
            if !meta.is_file() || meta.len() == 0 {
                return None;
            }
            let version = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_secs());
            Some((number, version))
        })
        .collect();
    found.sort_unstable();
    found
}

/// `{"items": [[number, version], ...]}`. Read from disk each time, so copying new images onto
/// the server needs no restart.
pub async fn index_route(State(state): State<Arc<AppState>>) -> Response {
    let dir = state.art_dir().to_owned();
    let items = tokio::task::spawn_blocking(move || scan(&dir))
        .await
        .unwrap_or_default();
    (
        [(CACHE_CONTROL, "no-cache")],
        axum::Json(json!({ "items": items })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub struct ArtQuery {
    /// Never looked at: it only makes the URL change when the file does.
    v: Option<String>,
}

/// One item's image. Every failure is a plain 404, so nothing about the file system shows.
pub async fn item_route(
    State(state): State<Arc<AppState>>,
    // Taken as results so the extractors' own refusals (a 400 with their text) never answer: a
    // number that is not UTF-8 (`%ff`) is as malformed as any other.
    number: Result<UrlPath<String>, PathRejection>,
    query: Result<Query<ArtQuery>, QueryRejection>,
) -> Response {
    let Some(number) = number.ok().and_then(|UrlPath(s)| item_number(&s)) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let Ok(bytes) = tokio::fs::read(item_path(state.art_dir(), number)).await else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if !is_webp(&bytes) {
        return StatusCode::NOT_FOUND.into_response();
    }
    // A query that cannot be read (`v` given twice) is no version: the image still answers, it is
    // only not kept.
    let versioned = query.is_ok_and(|Query(q)| q.v.is_some());
    let cache = if versioned {
        CACHE_VERSIONED
    } else {
        "no-cache"
    };
    (
        [
            (CONTENT_TYPE, "image/webp"),
            (X_CONTENT_TYPE_OPTIONS, "nosniff"),
            (CACHE_CONTROL, cache),
        ],
        bytes,
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn item_number_takes_only_the_canonical_spelling() {
        assert_eq!(item_number("1"), Some(1));
        assert_eq!(item_number("7"), Some(7));
        assert_eq!(item_number("4294967295"), Some(u32::MAX));
        for bad in [
            "",
            "0",
            "007",
            "-1",
            "+1",
            "7.webp",
            "1e3",
            "4294967296",
            "../7",
            "7 ",
        ] {
            assert_eq!(item_number(bad), None, "{bad:?}");
        }
    }

    #[test]
    fn item_path_is_built_from_the_number() {
        assert_eq!(
            item_path(Path::new("/a"), 7),
            PathBuf::from("/a/items/7.webp")
        );
    }

    #[test]
    fn is_webp_reads_the_container_header() {
        assert!(is_webp(b"RIFF\x04\x00\x00\x00WEBP"));
        assert!(!is_webp(b"RIFF\x04\x00\x00\x00WEB"));
        assert!(!is_webp(b""));
        assert!(!is_webp(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"));
    }
}

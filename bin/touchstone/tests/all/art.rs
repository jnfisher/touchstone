//! Item art: the index and image routes over a temporary `art_dir`. Image bytes are built here;
//! no image file is committed.
use std::path::{Path, PathBuf};

use axum::body::Body;
use axum::http::{HeaderMap, Request, StatusCode};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tempfile::TempDir;
use touchstone::config::Config;
use touchstone::source;
use tower::ServiceExt;

use crate::common::{Fixture, config_for};

const PNG_SIGNATURE: &[u8] = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR";

/// A server whose `data_dir` is the returned temporary directory. The fixture (the database) and
/// the directory are returned so they outlive the test.
fn served(art_dir: Option<PathBuf>) -> (Fixture, TempDir, axum::Router) {
    let fx = Fixture::new();
    let data = TempDir::new().unwrap();
    let started = source::start(&Config {
        source: Some(config_for(&fx.path)),
        data_dir: data.path().to_owned(),
        art_dir,
        ..Config::default()
    })
    .unwrap();
    let app = touchstone::app(started.state);
    (fx, data, app)
}

async fn get(app: &axum::Router, uri: &str) -> (StatusCode, HeaderMap, Vec<u8>) {
    let res = app
        .clone()
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let (parts, body) = res.into_parts();
    (
        parts.status,
        parts.headers,
        body.collect().await.unwrap().to_bytes().to_vec(),
    )
}

async fn index(app: &axum::Router) -> Value {
    let (status, headers, body) = get(app, "/api/art/index").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers["cache-control"], "no-cache");
    serde_json::from_slice(&body).unwrap()
}

/// The WebP container's header and a payload that tells one image from another.
fn webp(tag: u8) -> Vec<u8> {
    let mut bytes = b"RIFF\x08\x00\x00\x00WEBP".to_vec();
    bytes.extend([tag; 4]);
    bytes
}

fn write(dir: &Path, name: &str, bytes: &[u8]) {
    let items = dir.join("items");
    std::fs::create_dir_all(&items).unwrap();
    std::fs::write(items.join(name), bytes).unwrap();
}

#[tokio::test]
async fn index_is_empty_without_a_directory() {
    let (_fx, _data, app) = served(None);
    assert_eq!(index(&app).await, json!({ "items": [] }));
}

#[tokio::test]
async fn index_lists_only_item_images() {
    let (_fx, data, app) = served(None);
    let art = data.path().join("art");
    for name in ["7.webp", "12.webp", "007.webp", "0.webp", "x.webp", "9.png"] {
        write(&art, name, &webp(1));
    }
    write(&art, "5.webp", b"");
    std::fs::create_dir(art.join("items/8.webp")).unwrap();

    let v = index(&app).await;
    let items = v["items"].as_array().unwrap();
    assert_eq!(items.len(), 2, "{v}");
    assert_eq!(items[0][0], 7);
    assert_eq!(items[1][0], 12);
    for pair in items {
        assert_eq!(pair.as_array().unwrap().len(), 2);
        assert!(pair[1].as_u64().unwrap() > 0, "{v}");
    }
}

#[tokio::test]
async fn an_image_is_served_as_webp() {
    let (_fx, data, app) = served(None);
    let bytes = webp(7);
    write(&data.path().join("art"), "7.webp", &bytes);

    let (status, headers, body) = get(&app, "/api/art/items/7").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers["content-type"], "image/webp");
    assert_eq!(headers["x-content-type-options"], "nosniff");
    assert_eq!(headers["cache-control"], "no-cache");
    assert_eq!(body, bytes);

    let (status, headers, body) = get(&app, "/api/art/items/7?v=1").await;
    assert_eq!(status, StatusCode::OK);
    let cache = headers["cache-control"].to_str().unwrap();
    assert!(cache.contains("immutable"), "{cache}");
    assert!(cache.contains("max-age=31536000"), "{cache}");
    assert_eq!(body, bytes);

    // `v` is never read, so a query that does not parse still gets the image, uncached.
    let (status, headers, body) = get(&app, "/api/art/items/7?v=1&v=2").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers["cache-control"], "no-cache");
    assert_eq!(body, bytes);
}

#[tokio::test]
async fn missing_and_malformed_numbers_are_404() {
    let (_fx, data, app) = served(None);
    write(&data.path().join("art"), "7.webp", &webp(7));
    for uri in [
        "/api/art/items/8",
        "/api/art/items/abc",
        "/api/art/items/007",
        "/api/art/items/7.webp",
        "/api/art/items/-7",
        "/api/art/items/0",
        "/api/art/items/..%2F..%2Fworld.db",
        // Not UTF-8: refused here, not by the router with a 400 and its own text.
        "/api/art/items/%ff",
        "/api/art/items/7/extra",
    ] {
        let (status, _, body) = get(&app, uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert!(body.is_empty(), "{uri}");
    }
}

#[tokio::test]
async fn a_file_that_is_not_webp_is_404() {
    let (_fx, data, app) = served(None);
    write(&data.path().join("art"), "3.webp", PNG_SIGNATURE);
    // The index may list it: the scan opens no file.
    index(&app).await;
    let (status, _, _) = get(&app, "/api/art/items/3").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn art_dir_can_be_set() {
    let elsewhere = TempDir::new().unwrap();
    let (_fx, data, app) = served(Some(elsewhere.path().to_owned()));
    write(elsewhere.path(), "7.webp", &webp(7));
    write(&data.path().join("art"), "12.webp", &webp(12));

    let (status, _, body) = get(&app, "/api/art/items/7").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, webp(7));
    let (status, _, _) = get(&app, "/api/art/items/12").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    let v = index(&app).await;
    assert_eq!(v["items"].as_array().unwrap().len(), 1, "{v}");
    assert_eq!(v["items"][0][0], 7);
}

#[tokio::test]
async fn the_tables_still_answer() {
    let (_fx, _data, app) = served(None);
    let (status, _, _) = get(&app, "/api/items").await;
    assert_eq!(status, StatusCode::OK);
    let (status, _, _) = get(&app, "/api/art").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

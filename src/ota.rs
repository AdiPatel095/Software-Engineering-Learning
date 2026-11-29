//! The over-the-air update folder: serves `<data>/ota` (an install page, a manifest, a build) on 127.0.0.1 only,
//! for `tailscale serve` to put behind HTTPS on the tailnet. Kept from the earlier app so the address keeps
//! working; this stack has no iPhone build of its own to put there (README, "Installing").

use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use crate::http::{self, Request, Response};

fn content_type(p: &Path) -> &'static str {
    match p.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "plist" => "application/xml",
        "json" => "application/json",
        "html" => "text/html; charset=utf-8",
        "png" => "image/png",
        _ => "application/octet-stream",
    }
}

fn answer(dir: &Path, req: &Request) -> Response {
    if req.method != "GET" && req.method != "HEAD" {
        return Response::new(405, "text/plain", "");
    }
    let path = crate::util::url_decode(&req.path);
    let rel = if path == "/" { "index.html".to_string() } else { path.trim_start_matches('/').to_string() };
    let Some(mut file) = crate::safe_join(dir, &rel) else { return Response::new(403, "text/plain", "") };
    if !file.is_file() {
        file = dir.join("index.html");
    }
    match std::fs::read(&file) {
        Ok(body) => Response::new(200, content_type(&file), body).with("cache-control", "no-store"),
        Err(_) => Response::new(404, "text/plain", "No build published yet."),
    }
}

pub fn start(dir: PathBuf, port: u16) {
    match TcpListener::bind(("127.0.0.1", port)) {
        Ok(listener) => {
            println!("OTA updates on http://127.0.0.1:{port} (exposed over Tailscale HTTPS)");
            let dir = Arc::new(dir);
            std::thread::spawn(move || http::serve(listener, Arc::new(move |req| answer(&dir, &req))));
        }
        // A second server on this machine (a scratch one for tests) must not fall over because the port is taken.
        Err(e) => println!("OTA updates are off: {e}"),
    }
}

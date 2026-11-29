//! Where things are and how the server is set, from the environment. Every variable the Node server read keeps
//! its name and default; `SEL_ROOT` is new (the checkout whose `engine/` and `dist/` are used).

use std::env;
use std::path::PathBuf;

pub fn var(name: &str, fallback: &str) -> String {
    env::var(name).ok().filter(|v| !v.is_empty()).unwrap_or_else(|| fallback.to_string())
}

pub fn home() -> PathBuf {
    PathBuf::from(var("HOME", "/"))
}

/// The checkout: the curriculum is read from `<root>/engine`, the web app served from `<root>/dist`.
pub fn root() -> PathBuf {
    env::var("SEL_ROOT").ok().filter(|v| !v.is_empty()).map(PathBuf::from).unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")))
}

pub fn port() -> u16 {
    var("PORT", "4777").parse().unwrap_or(4777)
}

pub fn ota_port() -> u16 {
    var("SEL_OTA_PORT", "4778").parse().unwrap_or(4778)
}

/// The data folder: `~/Library/Application Support/SEL` on a Mac, `~/.local/share/SEL` elsewhere, unless
/// `SEL_DATA` says otherwise.
pub fn data_dir() -> PathBuf {
    if let Ok(d) = env::var("SEL_DATA")
        && !d.is_empty()
    {
        return PathBuf::from(d);
    }
    if cfg!(target_os = "macos") { home().join("Library").join("Application Support").join("SEL") } else { home().join(".local").join("share").join("SEL") }
}

/// The personal overlay: files that replace the checkout's files of the same relative path (one learner's own
/// content, kept outside the repository). `SEL_PERSONAL` when set (`off` turns it off), else
/// `<data folder>/personal`; only when the folder exists. tools/personal.mjs finds it the same way for the build.
pub fn personal_dir() -> Option<PathBuf> {
    personal_dir_from(env::var("SEL_PERSONAL").ok().as_deref(), &data_dir())
}

fn personal_dir_from(set: Option<&str>, data: &std::path::Path) -> Option<PathBuf> {
    let dir = match set.filter(|v| !v.is_empty()) {
        Some(v) if ["off", "none", "0", "false"].contains(&v.to_lowercase().as_str()) => return None,
        Some(v) => PathBuf::from(v),
        None => data.join("personal"),
    };
    dir.is_dir().then_some(dir)
}

/// A file of the checkout by its relative path (`engine/content/tracks.ts`), from the overlay when it has one.
pub fn source(rel: &str) -> PathBuf {
    if let Some(p) = personal_dir().map(|d| d.join(rel)).filter(|p| p.is_file()) {
        return p;
    }
    root().join(rel)
}

pub fn web_dir() -> PathBuf {
    env::var("SEL_WEB").ok().filter(|v| !v.is_empty()).map(PathBuf::from).unwrap_or_else(|| root().join("dist"))
}

/// The model proxy's key, read on every call and never logged or sent anywhere else.
pub fn key_file(var_name: &str) -> PathBuf {
    env::var(var_name).ok().filter(|v| !v.is_empty()).map(PathBuf::from).unwrap_or_else(|| home().join(".config").join("cliproxyapi").join("client-key"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_overlay_is_found_only_where_it_exists() {
        let data = env::temp_dir().join(format!("sel-config-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&data);
        assert_eq!(personal_dir_from(None, &data), None);
        std::fs::create_dir_all(data.join("personal")).unwrap();
        assert_eq!(personal_dir_from(None, &data), Some(data.join("personal")));
        assert_eq!(personal_dir_from(Some(""), &data), Some(data.join("personal")));
        assert_eq!(personal_dir_from(Some("off"), &data), None);
        assert_eq!(personal_dir_from(Some("OFF"), &data), None);
        assert_eq!(personal_dir_from(Some(data.to_str().unwrap()), &data), Some(data.clone()));
        assert_eq!(personal_dir_from(Some("/no/such/folder"), &data), None);
        std::fs::remove_dir_all(&data).unwrap();
    }
}

// Builds the web app before the server is compiled, so `cargo run --release` is the one command that starts
// everything. std only. Steps:
//   1. web/src/games/found.ts: the list of game folders (the registry loads every game in it).
//   2. tsc (the pinned dev dependency in node_modules; `npm ci` first when it is missing): the strict check
//      and the browser build of web/src and engine into dist.next/js, then the service worker.
//   3. dist.next: index.html, everything in web/public, every stylesheet under css/ (each part of the app links
//      its own when it loads: web/src/ui/css.ts), sw.js (the build id, then the compiled worker) and files.json
//      (what the worker keeps for offline use).
//   4. dist.next replaces dist in one rename, so a running server never serves half a build.
// Set SEL_SKIP_WEB=1 to compile the server alone (the web app in dist is left as it is).
//
// With a personal overlay (tools/personal.mjs: `$SEL_PERSONAL`, else `$SEL_DATA/personal`), steps 1 to 3 read
// the merged tree in target/personal/ that the tool writes, so the overlay's files replace the public ones.

use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::Hasher;
use std::path::{Path, PathBuf};
use std::process::Command;

fn main() {
    let root = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap());
    for p in ["web", "engine", "tsconfig.json", "tsconfig.sw.json", "package.json", "package-lock.json"] {
        println!("cargo:rerun-if-changed={}", root.join(p).display());
    }
    for v in ["SEL_SKIP_WEB", "SEL_PERSONAL", "SEL_DATA", "HOME"] {
        println!("cargo:rerun-if-env-changed={v}");
    }
    if std::env::var("SEL_SKIP_WEB").is_ok_and(|v| v == "1") {
        return;
    }
    if let Err(e) = build_web(&root) {
        panic!("building the web app failed: {e}");
    }
}

/// The tree the web app is built from: the checkout, or the merged tree when there is a personal overlay.
fn source_tree(root: &Path) -> Result<PathBuf, String> {
    let out = |args: &[&str]| -> Result<String, String> {
        let o = Command::new("node").args(args).current_dir(root).output().map_err(|e| format!("node tools/personal.mjs: {e}"))?;
        if !o.status.success() {
            return Err(format!("node tools/personal.mjs failed:\n{}", String::from_utf8_lossy(&o.stderr)));
        }
        Ok(String::from_utf8_lossy(&o.stdout).trim().to_string())
    };
    let dir = out(&["tools/personal.mjs", "dir"])?;
    if dir.is_empty() {
        return Ok(root.to_path_buf());
    }
    println!("cargo:rerun-if-changed={dir}");
    println!("cargo:warning=personal overlay: {dir}");
    Ok(PathBuf::from(out(&["tools/personal.mjs", "stage"])?))
}

fn build_web(root: &Path) -> Result<(), String> {
    write_found(root)?;

    let tsc = root.join("node_modules").join(".bin").join("tsc");
    if !tsc.exists() {
        run(Command::new("npm").args(["ci", "--no-audit", "--no-fund"]).current_dir(root), "npm ci")?;
    }
    let src = source_tree(root)?;
    if src != root {
        write_found(&src)?;
    }
    let next = root.join("dist.next");
    let _ = fs::remove_dir_all(&next);
    fs::create_dir_all(&next).map_err(|e| e.to_string())?;
    let js = next.join("js");
    let sw = next.join("sw");
    run(Command::new(&tsc).args(["-p", "tsconfig.json", "--outDir"]).arg(&js).current_dir(&src), "tsc (web)")?;
    run(Command::new(&tsc).args(["-p", "tsconfig.sw.json", "--outDir"]).arg(&sw).current_dir(&src), "tsc (service worker)")?;

    copy_dir(&src.join("web").join("public"), &next)?;
    let index = fs::read_to_string(src.join("web").join("index.html")).map_err(|e| e.to_string())?;
    fs::write(next.join("index.html"), index).map_err(|e| e.to_string())?;
    copy_css(&src.join("web").join("src"), &src.join("web").join("src"), &next.join("css"))?;

    // Every file a page can ask for, then the build id: a hash of all of them.
    let worker = fs::read_to_string(next.join("sw").join("sw.js")).map_err(|e| e.to_string())?;
    fs::remove_dir_all(next.join("sw")).map_err(|e| e.to_string())?;
    let mut files = Vec::new();
    list(&next, &next, &mut files)?;
    files.sort();
    let mut hash = DefaultHasher::new();
    for f in &files {
        hash.write(f.as_bytes());
        hash.write(&fs::read(next.join(f.trim_start_matches('/'))).map_err(|e| e.to_string())?);
    }
    hash.write(worker.as_bytes());
    let build = format!("{:016x}", hash.finish());
    let build = &build[..12];
    let mut listed: Vec<String> = vec!["/".into()];
    listed.extend(files.iter().filter(|f| !f.ends_with(".txt")).cloned());
    let json = format!("[{}]", listed.iter().map(|f| format!("\"{f}\"")).collect::<Vec<_>>().join(","));
    fs::write(next.join("files.json"), json).map_err(|e| e.to_string())?;
    fs::write(next.join("build.txt"), build).map_err(|e| e.to_string())?;
    fs::write(next.join("sw.js"), format!("const BUILD = '{build}';\n{worker}")).map_err(|e| e.to_string())?;

    let dist = root.join("dist");
    let old = root.join("dist.old");
    let _ = fs::remove_dir_all(&old);
    if dist.exists() {
        fs::rename(&dist, &old).map_err(|e| e.to_string())?;
    }
    fs::rename(&next, &dist).map_err(|e| e.to_string())?;
    let _ = fs::remove_dir_all(&old);
    Ok(())
}

fn run(cmd: &mut Command, what: &str) -> Result<(), String> {
    let out = cmd.output().map_err(|e| format!("{what}: {e}"))?;
    if !out.status.success() {
        return Err(format!("{what} failed:\n{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr)));
    }
    Ok(())
}

/// web/src/games/found.ts, written only when the folders changed.
fn write_found(root: &Path) -> Result<(), String> {
    let games = root.join("web").join("src").join("games");
    let mut ids: Vec<String> = fs::read_dir(&games)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .filter(|e| e.path().join("index.ts").is_file())
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .collect();
    ids.sort();
    let mut s = String::new();
    s.push_str("// Every game folder that has an index.ts, written by build.rs from the folders under web/src/games (so a new\n");
    s.push_str("// game needs no registration). Do not edit: `cargo build` rewrites it, and tests/web/games/registry.test.ts checks it.\n");
    s.push_str("import type { GameDef } from './types.ts';\n\n");
    s.push_str("export const FOUND: Record<string, () => Promise<{ default: GameDef }>> = {\n");
    for id in &ids {
        s.push_str(&format!("  './{id}/index.ts': () => import('./{id}/index.ts'),\n"));
    }
    s.push_str("};\n");
    let path = games.join("found.ts");
    if fs::read_to_string(&path).ok().as_deref() != Some(s.as_str()) {
        fs::write(&path, s).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Every stylesheet under web/src, at the same path under css/.
fn copy_css(base: &Path, dir: &Path, out: &Path) -> Result<(), String> {
    for e in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let p = e.map_err(|e| e.to_string())?.path();
        if p.is_dir() {
            copy_css(base, &p, out)?;
        } else if p.extension().is_some_and(|x| x == "css") {
            let target = out.join(p.strip_prefix(base).unwrap());
            fs::create_dir_all(target.parent().unwrap()).map_err(|e| e.to_string())?;
            fs::copy(&p, target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for e in fs::read_dir(from).map_err(|e| e.to_string())? {
        let e = e.map_err(|e| e.to_string())?;
        let target = to.join(e.file_name());
        if e.path().is_dir() {
            copy_dir(&e.path(), &target)?;
        } else {
            fs::copy(e.path(), target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Paths of every file under `dir`, as `/a/b.js` relative to `base`.
fn list(base: &Path, dir: &Path, out: &mut Vec<String>) -> Result<(), String> {
    for e in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let e = e.map_err(|e| e.to_string())?;
        let p = e.path();
        if p.is_dir() {
            list(base, &p, out)?;
        } else {
            let rel = p.strip_prefix(base).unwrap().to_string_lossy().replace('\\', "/");
            out.push(format!("/{rel}"));
        }
    }
    Ok(())
}

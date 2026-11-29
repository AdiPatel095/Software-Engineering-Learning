//! The confidentiality check: no tracked file of the repository may contain a protected term (one learner's
//! employers, projects, names, places, machines and addresses, which belong in their personal overlay). The terms
//! are in `checks/confidential-terms.txt` as SHA-256 hashes only, so the public file does not publish what it
//! protects. Matching is case-insensitive (ASCII) and on word edges (see `matches`).
//!
//! Run by `cargo test` (`tracked_files_hold_no_confidential_term`) and by `sel confidential-check`. Print the line
//! for a new term with `sel confidential-hash "<term>"`. `CONFIDENTIAL_TERMS_FILE` names a private plain-text list
//! (one term per line) checked as well.

use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::util;

/// Files that may name a protected term: the license names its copyright holder.
const EXEMPT: &[&str] = &["LICENSE"];

pub struct Term {
    hash: String,
    length: usize,
    word: bool,
}

/// The line that adds `term` to `checks/confidential-terms.txt`: `<sha256 of the lowercase term> <length> <b|s>`.
pub fn term_line(term: &str) -> String {
    let lower = term.trim().to_ascii_lowercase();
    let word = lower.bytes().all(|b| b.is_ascii_alphanumeric());
    format!("{} {} {}", util::hex(&util::sha256(lower.as_bytes())), lower.len(), if word { "b" } else { "s" })
}

fn parse_line(line: &str, from: &str) -> Result<Term, String> {
    let parts: Vec<&str> = line.split_whitespace().collect();
    let [hash, length, kind] = parts[..] else {
        return Err(format!("{from}: malformed line {line}"));
    };
    if hash.len() != 64 || !["b", "s"].contains(&kind) {
        return Err(format!("{from}: malformed line {line}"));
    }
    Ok(Term { hash: hash.to_string(), length: length.parse().map_err(|_| format!("{from}: bad length in {line}"))?, word: kind == "b" })
}

/// The hashed terms of `<root>/checks/confidential-terms.txt`, plus any plain terms in `CONFIDENTIAL_TERMS_FILE`.
pub fn load_terms(root: &Path) -> Result<Vec<Term>, String> {
    let path = root.join("checks").join("confidential-terms.txt");
    let text = fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    let mut terms = Vec::new();
    for line in text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
        terms.push(parse_line(line, &path.display().to_string())?);
    }
    if let Ok(extra) = std::env::var("CONFIDENTIAL_TERMS_FILE")
        && !extra.is_empty()
    {
        let text = fs::read_to_string(&extra).map_err(|e| format!("{extra}: {e}"))?;
        for line in text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
            terms.push(parse_line(&term_line(line), &extra)?);
        }
    }
    Ok(terms)
}

/// Where in `text` a term matches, as "line N (sha256 abcdef123456…)". A term matches as whole words: it starts
/// where a word starts (a letter or digit, or a `/` for a path, after anything else) and ends where a word ends.
/// Only those windows are hashed, which keeps the check fast. A `b` term must also be letters and digits only.
pub fn matches(text: &[u8], terms: &[Term]) -> Vec<String> {
    let lower: Vec<u8> = text.iter().map(|b| b.to_ascii_lowercase()).collect();
    let n = lower.len();
    let an = |i: usize| lower[i].is_ascii_alphanumeric();
    let mut by_length: Vec<(usize, HashSet<&str>, HashSet<&str>)> = Vec::new();
    for t in terms.iter().filter(|t| t.length > 0) {
        let slot = match by_length.iter().position(|(l, _, _)| *l == t.length) {
            Some(i) => i,
            None => {
                by_length.push((t.length, HashSet::new(), HashSet::new()));
                by_length.len() - 1
            }
        };
        if t.word { by_length[slot].1.insert(&t.hash) } else { by_length[slot].2.insert(&t.hash) };
    }
    let mut found = BTreeSet::new();
    for start in 0..n {
        let opens = (an(start) || lower[start] == b'/') && (start == 0 || !an(start - 1));
        if !opens {
            continue;
        }
        for (length, words, phrases) in &by_length {
            let end = start + length;
            // The window ends on a letter or digit that ends a word.
            if end > n || !an(end - 1) || (end < n && an(end)) {
                continue;
            }
            let window = &lower[start..end];
            let alnum = window.iter().all(|b| b.is_ascii_alphanumeric());
            if phrases.is_empty() && !(alnum && !words.is_empty()) {
                continue;
            }
            let hash = util::hex(&util::sha256(window));
            if phrases.contains(hash.as_str()) || (alnum && words.contains(hash.as_str())) {
                let line = lower[..start].iter().filter(|&&b| b == b'\n').count() + 1;
                found.insert((line, format!("line {line} (sha256 {}…)", &hash[..12])));
            }
        }
    }
    found.into_iter().map(|(_, s)| s).collect()
}

/// The repository's tracked files (`git ls-files`); without git, every file but build output and dependencies.
pub fn tracked_files(root: &Path) -> Result<Vec<PathBuf>, String> {
    if let Ok(out) = Command::new("git").args(["ls-files", "-z"]).current_dir(root).output()
        && out.status.success()
    {
        let mut files: Vec<PathBuf> = out.stdout.split(|&b| b == 0).filter(|p| !p.is_empty()).map(|p| PathBuf::from(String::from_utf8_lossy(p).into_owned())).collect();
        files.retain(|p| root.join(p).is_file());
        files.sort();
        return Ok(files);
    }
    let skip = ["target", "node_modules", "dist", "dist.next", ".git"];
    let mut found = Vec::new();
    let mut stack = vec![PathBuf::new()];
    while let Some(dir) = stack.pop() {
        for e in fs::read_dir(root.join(&dir)).map_err(|e| e.to_string())? {
            let e = e.map_err(|e| e.to_string())?;
            let rel = dir.join(e.file_name());
            if e.file_type().map_err(|e| e.to_string())?.is_dir() {
                if !(dir.as_os_str().is_empty() && skip.contains(&e.file_name().to_string_lossy().as_ref())) {
                    stack.push(rel);
                }
            } else {
                found.push(rel);
            }
        }
    }
    found.sort();
    Ok(found)
}

/// Every protected term found in a tracked file, as "path: line N (sha256 …)". Binary files are skipped.
pub fn check(root: &Path) -> Result<Vec<String>, String> {
    let terms = load_terms(root)?;
    let mut failures = Vec::new();
    for rel in tracked_files(root)? {
        let name = rel.to_string_lossy().replace('\\', "/");
        if EXEMPT.contains(&name.as_str()) {
            continue;
        }
        let bytes = fs::read(root.join(&rel)).map_err(|e| format!("{name}: {e}"))?;
        if bytes.contains(&0) {
            continue;
        }
        for m in matches(&bytes, &terms) {
            failures.push(format!("{name}: {m}"));
        }
    }
    Ok(failures)
}

/// `sel confidential-check`: prints what it found and gives the exit code.
pub fn run_check(root: &Path) -> i32 {
    match check(root) {
        Ok(f) if f.is_empty() => {
            println!("confidential check: no protected term in the tracked files");
            0
        }
        Ok(f) => {
            for line in &f {
                eprintln!("{line}");
            }
            eprintln!("confidential check: {} protected term(s) found", f.len());
            1
        }
        Err(e) => {
            eprintln!("confidential check: {e}");
            2
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn terms(list: &[&str]) -> Vec<Term> {
        list.iter().map(|t| parse_line(&term_line(t), "test").unwrap()).collect()
    }

    #[test]
    fn words_match_on_boundaries_and_phrases_anywhere() {
        let t = terms(&["acme", "big corp"]);
        assert_eq!(matches(b"At ACME we ship.", &t).len(), 1);
        assert_eq!(matches(b"pj-acme-overview", &t).len(), 1);
        assert!(matches(b"acmes and xacme", &t).is_empty());
        assert_eq!(matches(b"one\nthe BIG CORP way", &t), vec!["line 2 (sha256 ".to_string() + &util::hex(&util::sha256(b"big corp"))[..12] + "…)"]);
        assert!(matches(b"bigcorp", &t).is_empty());
    }

    #[test]
    fn the_term_file_is_well_formed() {
        let root = crate::config::root();
        let t = load_terms(&root).unwrap();
        assert!(t.len() >= 10, "{} terms", t.len());
    }

    /// The check itself: run by every `cargo test`.
    #[test]
    fn tracked_files_hold_no_confidential_term() {
        let failures = check(&crate::config::root()).unwrap();
        assert!(failures.is_empty(), "protected terms in tracked files:\n{}", failures.join("\n"));
    }
}

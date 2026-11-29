//! The curriculum, read straight from its TypeScript sources in `engine/content` (the same files the web app
//! compiles): `tracks.ts` for the tracks, each `tracks/<track>/index.ts` for its units in order, and each unit's
//! object literal. Content files are pure data (no expressions), which tests/engine/content.test.ts checks, so
//! `json::parse_literal` can read them. The server needs questions (grading), ideas and their code (new
//! problems), and titles (the tutor's catalog).

use std::collections::HashMap;
use std::fs;
use std::sync::OnceLock;

use crate::json::{self, Value};

pub struct Content {
    pub tracks: Vec<Value>,
    pub units: Vec<Value>,
    questions: HashMap<String, Value>,
    concepts: HashMap<String, (usize, Value)>,
}

static CONTENT: OnceLock<Content> = OnceLock::new();

/// The curriculum, loaded on first use from `<root>/engine/content`, each file from the personal overlay when it
/// has one (`config::source`).
pub fn get() -> &'static Content {
    CONTENT.get_or_init(|| Content::load(&read_source).unwrap_or_else(|e| panic!("the curriculum could not be read: {e}")))
}

/// A file under `engine/content`, by its path there.
fn read_source(rel: &str) -> Result<String, String> {
    let p = crate::config::source(&format!("engine/content/{rel}"));
    fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))
}

static PROFILE: OnceLock<Value> = OnceLock::new();

/// The learner's profile (`engine/content/profile.ts`, `PROFILE`): the background the tutor is told and the
/// projects a deep dive can read.
pub fn profile() -> &'static Value {
    PROFILE.get_or_init(|| {
        let src = read_source("profile.ts").unwrap_or_else(|e| panic!("the profile could not be read: {e}"));
        literal_of(&src, "PROFILE", "profile.ts").unwrap_or_else(|e| panic!("the profile could not be read: {e}"))
    })
}

/// The literal assigned to `export const <name>` in a TypeScript source. The file's own top-level
/// `const NAME = <literal>;` values may be named inside it (a unit's diagram, for one).
fn literal_of(src: &str, name: &str, file: &str) -> Result<Value, String> {
    let mut consts = HashMap::new();
    let mut from = 0;
    while let Some(p) = src[from..].find("\nconst ") {
        let start = from + p + 7;
        let Some(eq) = src[start..].find('=').map(|e| e + start) else { break };
        let cname = src[start..eq].trim().to_string();
        let (v, end) = json::parse_literal(src, eq + 1, Some(&consts)).map_err(|e| format!("{file}: {cname}: {e}"))?;
        consts.insert(cname, v);
        from = end;
    }
    let marker = format!("export const {name}");
    let at = src.find(&marker).ok_or_else(|| format!("{file}: no export {name}"))?;
    let eq = src[at..].find('=').ok_or_else(|| format!("{file}: {name} has no value"))? + at + 1;
    json::parse_literal(src, eq, Some(&consts)).map(|(v, _)| v).map_err(|e| format!("{file}: {e}"))
}

impl Content {
    /// Reads the curriculum through `read`, which gives a file under `engine/content` by its path there.
    pub fn load(read: &dyn Fn(&str) -> Result<String, String>) -> Result<Content, String> {
        let tracks_src = read("tracks.ts")?;
        let tracks = match literal_of(&tracks_src, "TRACKS", "tracks.ts")? {
            Value::Arr(a) => a,
            _ => return Err("tracks.ts: TRACKS is not a list".into()),
        };
        let mut units = Vec::new();
        for t in &tracks {
            let id = t.text("id");
            let index = read(&format!("tracks/{id}/index.ts"))?;
            // `import { name } from './NN-file.ts';` lines, then `export const X: Unit[] = [a, b, c];`.
            let mut files = HashMap::new();
            for line in index.lines() {
                let line = line.trim();
                if let Some(rest) = line.strip_prefix("import { ")
                    && let Some((name, from)) = rest.split_once(" } from '")
                {
                    files.insert(name.trim().to_string(), from.trim_end_matches("';").to_string());
                }
            }
            let open = index.find("= [").ok_or_else(|| format!("{id}/index.ts: no list of units"))? + 3;
            let close = index[open..].find(']').ok_or_else(|| format!("{id}/index.ts: unclosed list"))? + open;
            for name in index[open..close].split(',').map(str::trim).filter(|s| !s.is_empty()) {
                let file = files.get(name).ok_or_else(|| format!("{id}/index.ts: {name} is not imported"))?;
                let src = read(&format!("tracks/{id}/{}", file.trim_start_matches("./")))?;
                units.push(literal_of(&src, name, file)?);
            }
        }
        let mut questions = HashMap::new();
        let mut concepts = HashMap::new();
        for (ui, u) in units.iter().enumerate() {
            for c in u.get("concepts").arr().into_iter().flatten() {
                for q in c.get("checks").arr().into_iter().flatten() {
                    questions.insert(q.text("id").to_string(), q.clone());
                }
                concepts.insert(c.text("id").to_string(), (ui, c.clone()));
            }
            for q in u.get("boss").arr().into_iter().flatten() {
                questions.insert(q.text("id").to_string(), q.clone());
            }
        }
        Ok(Content { tracks, units, questions, concepts })
    }

    pub fn question(&self, id: &str) -> Option<&Value> {
        self.questions.get(id)
    }

    pub fn concept(&self, id: &str) -> Option<&Value> {
        self.concepts.get(id).map(|(_, c)| c)
    }

    /// The unit an idea is in.
    pub fn unit_of(&self, concept: &str) -> Option<&Value> {
        self.concepts.get(concept).map(|(u, _)| &self.units[*u])
    }

    /// Every track, unit and idea id with its title.
    pub fn skills(&self) -> HashMap<String, String> {
        let mut m = HashMap::new();
        for t in &self.tracks {
            m.insert(t.text("id").to_string(), t.text("title").to_string());
        }
        for u in &self.units {
            m.insert(u.text("id").to_string(), u.text("title").to_string());
            for c in u.get("concepts").arr().into_iter().flatten() {
                m.insert(c.text("id").to_string(), c.text("title").to_string());
            }
        }
        m
    }
}

#[cfg(test)]
pub fn for_tests() -> &'static Content {
    get()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_whole_curriculum() {
        let c = for_tests();
        assert_eq!(c.tracks.len(), 7);
        assert_eq!(c.tracks[0].text("id"), "coding");
        assert!(c.units.len() >= 40, "{} units", c.units.len());
        assert_eq!(c.units[0].text("id"), "cd-foundations");
        let q = c.question("cd-big-o-q1").unwrap();
        assert!(!q.text("prompt").is_empty());
        assert_eq!(c.unit_of("cd-two-pointers").unwrap().text("track"), "coding");
        // Every idea and question id is unique, as tests/engine/content.test.ts also checks.
        let concepts: usize = c.units.iter().map(|u| u.get("concepts").arr().unwrap().len()).sum();
        assert_eq!(concepts, c.concepts.len());
    }

    /// The same counts the TypeScript curriculum gives (tests/fixtures/curriculum.json, checked against it by
    /// tests/engine/content.test.ts): both read the same files the same way.
    #[test]
    fn matches_the_typescript_reading() {
        let fixture = fs::read_to_string(crate::config::source("tests/fixtures/curriculum.json")).unwrap();
        let f = json::parse(&fixture).unwrap();
        let c = for_tests();
        let units: Vec<&str> = c.units.iter().map(|u| u.text("id")).collect();
        let want: Vec<&str> = f.get("units").arr().unwrap().iter().map(|u| u.str().unwrap()).collect();
        assert_eq!(units, want);
        assert_eq!(c.questions.len() as f64, f.get("questions").num().unwrap());
        // A sample of text, byte for byte: escapes, quotes and backticks all read the same.
        for s in f.get("samples").arr().unwrap() {
            let q = c.question(s.text("id")).unwrap();
            assert_eq!(q.text("prompt"), s.text("prompt"), "{}", s.text("id"));
            assert_eq!(q.get("context").str().unwrap_or(""), s.text("context"), "{}", s.text("id"));
        }
        let concept = c.concept(f.text("codeConcept")).unwrap();
        assert_eq!(concept.get("explain").get("example").text("code"), f.text("code"));
    }

    #[test]
    fn reads_the_profile() {
        let p = profile();
        // The public profile is empty (no name, no background); a personal overlay's fills them.
        assert!(p.get("name").str().is_some() && p.get("background").str().is_some());
        let deep = p.get("deepDive");
        assert!(!deep.text("blurb").is_empty() && !deep.text("placeholder").is_empty() && !deep.text("fallback").is_empty());
        assert!(deep.get("projects").arr().is_some());
    }
}

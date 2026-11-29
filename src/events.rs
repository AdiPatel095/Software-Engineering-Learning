//! Which events the server stores: `isValidEvent` of `engine/learner/model.ts`, field for field. An event the
//! engine would skip on replay is never stored. tests/fixtures/events.json holds cases both sides must agree on
//! (checked by `cargo test` here and by tests/engine/learner.test.ts there).

use crate::json::Value;

const LENSES: [&str; 4] = ["visual", "story", "math", "example"];
const WAYS: [&str; 7] = ["play", "call", "rebuild", "fault", "recall", "pick", "tell"];

/// Required fields per event type, as `SHAPES` in model.ts. A `?` means it may be missing or null.
fn shape(kind: &str) -> Option<&'static [(&'static str, &'static str)]> {
    Some(match kind {
        "onboard" => &[("name", "string"), ("level", "string"), ("mathComfort", "string"), ("dailyMinutes", "number"), ("self", "object"), ("clicked", "array")],
        "settings" => &[("name", "string?"), ("level", "string?"), ("mathComfort", "string?"), ("dailyMinutes", "number?"), ("self", "object?")],
        "target" => &[("target", "object")],
        "targetRemove" => &[("id", "string")],
        "time" => &[("day", "string"), ("area", "string"), ("seconds", "number")],
        "lensShown" | "lensClicked" => &[("lens", "lens")],
        "answer" => &[("questionId", "string"), ("correct", "boolean"), ("firstTry", "boolean"), ("lens", "lens?"), ("mode", "string"), ("combo", "number")],
        "labSolved" => &[("conceptId", "string")],
        "brief" => &[("conceptId", "string"), ("good", "number"), ("total", "number")],
        "conceptDone" => &[("conceptId", "string"), ("title", "string"), ("accuracy", "number")],
        "bossDone" => &[("unitId", "string"), ("title", "string"), ("accuracy", "number")],
        "rehearse" => &[("id", "string"), ("prompt", "string"), ("hit", "number"), ("total", "number"), ("seconds", "number"), ("concept", "string?")],
        "play" => &[
            ("game", "string"),
            ("level", "string"),
            ("title", "string"),
            ("concepts", "array"),
            ("cost", "number"),
            ("par", "number"),
            ("stars", "number"),
            ("seconds", "number"),
            ("finished", "boolean"),
            ("score", "number"),
            ("proves", "boolean?"),
            ("call", "number?"),
        ],
        "assess" => &[("skill", "string"), ("label", "string"), ("level", "number"), ("note", "string"), ("source", "string")],
        "baseline" => &[("version", "string"), ("summary", "string"), ("assessments", "array")],
        "reset" => &[],
        "learn" => &[("concept", "string"), ("title", "string"), ("way", "string"), ("score", "number"), ("seconds", "number")],
        _ => return None,
    })
}

const TARGET: &[(&str, &str)] = &[("id", "string"), ("company", "string"), ("role", "string"), ("date", "string?"), ("stage", "string"), ("notes", "string")];
const BASELINE_ITEM: &[(&str, &str)] = &[("skill", "string"), ("level", "number"), ("note", "string")];

fn field_ok(v: &Value, t: &str) -> bool {
    let (t, optional) = match t.strip_suffix('?') {
        Some(t) => (t, true),
        None => (t, false),
    };
    if optional && v.is_null() {
        return true;
    }
    match t {
        "string" => v.str().is_some(),
        "number" => v.num().is_some_and(f64::is_finite),
        "boolean" => v.bool().is_some(),
        "object" => v.obj().is_some(),
        "array" => v.arr().is_some(),
        "lens" => v.str().is_some_and(|s| LENSES.contains(&s)),
        _ => false,
    }
}

fn shape_ok(o: &Value, shape: &[(&str, &str)]) -> bool {
    shape.iter().all(|(k, t)| field_ok(o.get(k), t))
}

/// True when an event has the type and fields the engine understands.
pub fn is_valid(e: &Value) -> bool {
    if e.obj().is_none() {
        return false;
    }
    let kind = e.get("type").str().unwrap_or("");
    let Some(s) = shape(kind) else { return false };
    if !shape_ok(e, s) {
        return false;
    }
    match kind {
        "target" => shape_ok(e.get("target"), TARGET),
        "onboard" => {
            e.get("clicked").arr().unwrap().iter().all(|l| l.str().is_some_and(|s| LENSES.contains(&s)))
                && e.get("self").obj().unwrap().iter().all(|(_, v)| v.num().is_some())
        }
        "learn" => WAYS.contains(&e.text("way")),
        "play" => e.get("concepts").arr().unwrap().iter().all(|c| c.str().is_some()),
        "baseline" => e.get("assessments").arr().unwrap().iter().all(|a| a.obj().is_some() && shape_ok(a, BASELINE_ITEM)),
        _ => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::json;

    #[test]
    fn agrees_with_the_engine_on_every_fixture() {
        let text = std::fs::read_to_string(crate::config::source("tests/fixtures/events.json")).unwrap();
        let cases = json::parse(&text).unwrap();
        let cases = cases.arr().unwrap();
        assert!(cases.len() > 30);
        for c in cases {
            assert_eq!(is_valid(c.get("event")), c.get("valid").bool().unwrap(), "{}", c.get("event").to_json());
        }
    }
}

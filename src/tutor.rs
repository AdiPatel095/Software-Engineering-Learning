//! Tutor prompts and reply parsing. Pure: no I/O.
//!
//! Each tutor reply ends with a fenced ```sel block of JSON the server turns into `assess` events:
//!   {"assess":[{"skill":"<track|unit|concept id>","level":0.0-1.0,"note":"<why>"}],"next":["<concept id>"]}
//! Unknown skill ids are dropped, levels are clamped, notes are capped.
//!
//! The learner summary in the first message ("About the learner") is written by the web app with the same
//! engine that keeps the learner's state (web/src/core/about.ts) and sent with the request as `about`; the
//! server keeps the newest one in `kv` (`tutor.about`) for turns that come without one.

use std::collections::HashMap;
use std::sync::OnceLock;

use crate::content;
use crate::json::{self, Value};
use crate::obj;

pub const MODES: [(&str, &str, &str); 5] = [
    ("chat", "Ask the tutor", "Explain a topic, go deeper on a lesson, or plan your prep."),
    ("diagnose", "Find my level", "A short adaptive quiz on a topic; updates your skill map."),
    ("mock", "Mock interview", "A realistic round with a scorecard at the end."),
    ("review", "Review my answer", "Paste a story, design or solution and get a critique."),
    ("deepdive", "Project deep dive", ""),
];

pub fn is_mode(m: &str) -> bool {
    MODES.iter().any(|(id, _, _)| *id == m)
}

/// `MODES` as the API gives it: `{chat: {label, blurb}, ...}`. The deep dive's line is the profile's.
pub fn modes_value() -> Value {
    let deep = content::profile().get("deepDive").text("blurb");
    Value::Obj(MODES.iter().map(|(id, label, blurb)| (id.to_string(), obj![("label", *label), ("blurb", if *id == "deepdive" { deep } else { *blurb })])).collect())
}

fn skills() -> &'static HashMap<String, String> {
    static S: OnceLock<HashMap<String, String>> = OnceLock::new();
    S.get_or_init(|| content::get().skills())
}

pub fn skill_label(id: &str) -> Option<&'static str> {
    skills().get(id).map(String::as_str)
}

/// The catalog the tutor names skills from: tracks, units, concept ids.
pub fn catalog() -> String {
    let c = content::get();
    let mut lines = Vec::new();
    for t in &c.tracks {
        lines.push(format!("{} — {}", t.text("id"), t.text("title")));
        for u in c.units.iter().filter(|u| u.text("track") == t.text("id")) {
            let ids: Vec<&str> = u.get("concepts").arr().into_iter().flatten().map(|c| c.text("id")).collect();
            lines.push(format!("  {} — {}: {}", u.text("id"), u.text("title"), ids.join(", ")));
        }
    }
    lines.join("\n")
}

const GOAL: &str = "The learner's goal: a resume that passes every screen and interviews strong enough to land the HIGHEST level band they can credibly reach (aim one band above where the evidence sits today). Hold them to that bar: when grading, say which level an answer reads as (e.g. \"solid L4, not yet L5\") and exactly what would lift it a band (scope, trade-offs, failure modes, numbers, ownership). Be honest when the evidence doesn't support a level; never inflate.";

const PROTOCOL: &str = "Reply format:
- Plain conversational text. Short paragraphs. Code in fenced blocks. No tables wider than 4 columns.
- Do not use tools, run commands, or read or edit files. This is a conversation only.
- End EVERY reply with one fenced block tagged sel containing JSON, for the app to read (the learner does not see it):
```sel
{\"assess\":[{\"skill\":\"<id from the catalog>\",\"level\":0.0,\"note\":\"<one short reason>\"}],\"next\":[\"<concept id to study next>\"]}
```
  Use \"assess\" only when this exchange gave real evidence about a skill (level 0 = no grasp, 0.5 = partial, 0.8 = interview-ready, 1 = expert). Use [] when there is no new evidence. Prefer concept or unit ids; use a track id only for broad judgments.";

/// What the server says about the learner when no summary has come from the app yet, from the profile
/// (`engine/content/profile.ts`), as web/src/core/about.ts says it.
pub fn about_fallback() -> String {
    let p = content::profile();
    let name = p.text("name");
    let mut lines = vec![format!("Name: {}; target level: mid; math comfort: some.", if name.is_empty() { "not given" } else { name })];
    if !p.text("background").is_empty() {
        lines.push(format!("Background: {}", p.text("background")));
    }
    lines.push("Targets: none set yet.".into());
    lines.join("\n")
}

fn role(mode: &str, focus: &str) -> String {
    match mode {
        "diagnose" => format!(
            "Run a short adaptive diagnostic on: {}. Ask ONE question at a time (mix recall, apply and reason; include a short \"explain it out loud\" question). Adjust difficulty after each answer. After 5–7 questions, summarize strengths, gaps and the 3 best next lessons, and assess every skill you probed.",
            if focus.is_empty() { "the area where their app estimate is lowest" } else { focus }
        ),
        "mock" => format!(
            "Act as a realistic interviewer for: {}. Stay in character: give the prompt, answer clarifying questions like a real interviewer, push back and probe follow-ups, and keep time in mind. Do not give away solutions. When the learner says \"end interview\" (or after the natural end), give a scorecard: hire signal (strong no → strong yes), what went well, what to fix, and a model outline. Assess the skills the round tested.",
            if focus.is_empty() { "a mid-level software engineering coding round" } else { focus }
        ),
        "deepdive" => format!(
            "Run a project deep-dive interview on: {}. The real source code is in this workspace. Read it to ground every question and every correction, using only read-only file tools (Read, Grep, Glob). Never edit files, never run shell commands, never use other tools. The interviewer the learner will face never sees this code: your job is to make them able to explain mechanisms, failure behavior and trade-offs confidently in plain spoken English, and to lead the conversation toward their strongest ground.
Loop, one question at a time: start broad (\"walk me through the architecture\"), then drill down layer by layer like a senior interviewer (why this design, what happens when a component fails, exact numbers and limits, alternatives considered, what changes at 10x). After each answer: (1) say which level band it reads as, (2) state precisely what the code actually does where they were wrong, vague or missing, citing file paths for their own study (never for the interviewer), (3) give a tight model answer they could say out loud, (4) ask them to say it back in their own words or ask the next drill-down. Over the session cover every major component and at least three failure scenarios. Assess pj-* concepts.",
            if focus.is_empty() { content::profile().get("deepDive").text("fallback") } else { focus }
        ),
        "review" => format!(
            "Review what the learner pastes (a STAR story, design, solution or script){}. Be specific and honest like a bar-raiser: what works, what an interviewer would doubt, and a tightened rewrite. Ask for the next item when done.",
            if focus.is_empty() { String::new() } else { format!(" for: {focus}") }
        ),
        _ => format!(
            "You are the learner's personal interview-prep tutor. Teach clearly, check understanding with a question when useful, and adapt depth to what they show they know.{}",
            if focus.is_empty() { String::new() } else { format!(" Focus: {focus}.") }
        ),
    }
}

/// The first message of a tutor thread.
pub fn intro_message(mode: &str, focus: &str, about: &str, now: i64) -> String {
    [
        format!("[SEL tutor session — {} ET]", crate::util::ny_medium(now)),
        role(mode, focus),
        String::new(),
        GOAL.into(),
        String::new(),
        "About the learner:".into(),
        about.into(),
        String::new(),
        "Skill catalog (track → unit → concept ids) for assessments and \"next\":".into(),
        catalog(),
        String::new(),
        PROTOCOL.into(),
        String::new(),
        (if mode == "chat" { "Their first message follows." } else { "Begin now." }).into(),
    ]
    .join("\n")
}

pub struct Assessment {
    pub skill: String,
    pub label: String,
    pub level: f64,
    pub note: String,
}

pub struct Reply {
    pub visible: String,
    pub assess: Vec<Assessment>,
    pub next: Vec<String>,
}

/// The ```sel blocks: `/```sel\s*\n([\s\S]*?)```/g`, as (start, end, inner) byte ranges.
fn blocks(text: &str) -> Vec<(usize, usize, &str)> {
    let mut out = Vec::new();
    let mut from = 0;
    while let Some(p) = text[from..].find("```sel") {
        let start = from + p;
        let mut i = start + 6;
        // `\s*\n`: spaces, then a newline (the last newline in the run, as the regex backtracks to one).
        let ws_end = i + text[i..].chars().take_while(|c| c.is_whitespace()).map(char::len_utf8).sum::<usize>();
        match text[i..ws_end].rfind('\n') {
            Some(nl) => i += nl + 1,
            None => {
                from = start + 1;
                continue;
            }
        }
        match text[i..].find("```") {
            Some(q) => {
                out.push((start, i + q + 3, &text[i..i + q]));
                from = i + q + 3;
            }
            None => break,
        }
    }
    out
}

fn js_trim(s: &str) -> &str {
    s.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}')
}

/// Splits a tutor reply into the visible text and validated assessments.
pub fn parse_reply(text: &str) -> Reply {
    let found = blocks(text);
    let mut j = Value::Null;
    for (_, _, inner) in &found {
        if let Ok(v) = json::parse(js_trim(inner)) {
            j = v;
        }
    }
    let mut visible = String::new();
    let mut last = 0;
    for (s, e, _) in &found {
        visible.push_str(&text[last..*s]);
        last = *e;
    }
    visible.push_str(&text[last..]);
    let mut assess = Vec::new();
    let mut next = Vec::new();
    if let Some(items) = j.get("assess").arr() {
        for a in items.iter().take(12) {
            if a.obj().is_none() {
                continue;
            }
            let skill = a.get("skill").str();
            let label = skill.and_then(skill_label);
            let level = match a.get("level") {
                Value::Num(n) => *n,
                Value::Str(s) if s.trim().is_empty() => 0.0,
                Value::Str(s) => s.trim().parse().unwrap_or(f64::NAN),
                Value::Bool(b) => *b as i32 as f64,
                Value::Null => 0.0,
                _ => f64::NAN,
            };
            let (Some(skill), Some(label)) = (skill, label) else { continue };
            if !level.is_finite() || !a.has("level") {
                continue;
            }
            let note = a.get("note").str().map(|n| crate::grade::js_slice(n, 240).to_string()).unwrap_or_default();
            assess.push(Assessment { skill: skill.into(), label: label.into(), level: level.clamp(0.0, 1.0), note });
        }
    }
    if let Some(items) = j.get("next").arr() {
        for n in items.iter().take(5) {
            if let Some(s) = n.str()
                && skills().contains_key(s)
            {
                next.push(s.to_string());
            }
        }
    }
    Reply { visible: js_trim(&visible).to_string(), assess, next }
}

pub fn thread_title(mode: &str, focus: &str) -> String {
    let label = MODES.iter().find(|(id, _, _)| *id == mode).map(|m| m.1).unwrap_or("Ask the tutor");
    let f = crate::grade::js_slice(js_trim(focus), 60);
    if f.is_empty() { label.to_string() } else { format!("{label}: {f}") }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// server.test.ts: assessments are validated and the block is hidden.
    #[test]
    fn reply_assessments_are_validated_and_the_block_is_hidden() {
        let r = parse_reply("Nice work.\n\n```sel\n{\"assess\":[{\"skill\":\"coding\",\"level\":1.4,\"note\":\"solid\"},{\"skill\":\"made-up\",\"level\":0.5}],\"next\":[\"nope\"]}\n```");
        assert_eq!(r.visible, "Nice work.");
        assert_eq!(r.assess.len(), 1);
        assert_eq!(r.assess[0].skill, "coding");
        assert_eq!(r.assess[0].level, 1.0);
        assert!(r.next.is_empty());
    }

    #[test]
    fn reply_without_a_block_or_with_bad_json_is_just_text() {
        assert!(parse_reply("hello").assess.is_empty());
        let r = parse_reply("hi\n```sel\n{not json}\n```");
        assert_eq!(r.visible, "hi");
        assert!(r.assess.is_empty());
        let r = parse_reply("a\n```sel\n{\"assess\":[],\"next\":[\"cd-big-o\"]}\n```\nb");
        assert_eq!(r.visible, "a\n\nb");
        assert_eq!(r.next, vec!["cd-big-o".to_string()]);
    }

    #[test]
    fn intro_carries_the_protocol_and_catalog() {
        let msg = intro_message("diagnose", "graphs", &about_fallback(), crate::util::now_ms());
        assert!(msg.contains("```sel"));
        assert!(msg.contains("graphs"));
        assert!(catalog().contains("ml-ai"));
        assert!(msg.ends_with("Begin now."));
        assert!(intro_message("chat", "", "x", 0).ends_with("Their first message follows."));
    }

    #[test]
    fn the_profile_fills_the_fallback_and_the_deep_dive() {
        let about = about_fallback();
        assert!(about.starts_with("Name: ") && about.ends_with("Targets: none set yet."));
        assert_eq!(modes_value().get("deepdive").text("blurb"), content::profile().get("deepDive").text("blurb"));
        assert!(!modes_value().get("deepdive").text("blurb").is_empty());
    }

    #[test]
    fn titles() {
        assert_eq!(thread_title("mock", " system design "), "Mock interview: system design");
        assert_eq!(thread_title("chat", ""), "Ask the tutor");
    }
}

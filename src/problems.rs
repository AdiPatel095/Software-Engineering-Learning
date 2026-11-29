//! New problems for "rebuild the code" (spec docs/specs/rebuild-problems.md §4.2 to §4.6): a writer that asks
//! Claude for a problem on an idea and has a second, blind pass check it, and a stock of one problem per idea
//! that jobs hand out. Nothing written is ever executed. The ask, the store and the clock are passed in.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};

use crate::claude::{Ask, AskInput};
use crate::content;
use crate::db::Kv;
use crate::json::{self, Value};
use crate::obj;
use crate::rebuild::{check_problem, rebuild_source, reference_body, writes};
use crate::util;

pub const WRITE_SYSTEM: &str = "You write one short coding exercise for a learner preparing for software engineering interviews. The app shows the problem, then the solution with some lines taken out, and the learner puts the lines back in order.

Write a NEW problem that exercises the same idea as the reference below but is a different problem: a different task, different names, different data. It must be solvable with the same technique in about the same amount of code.

Rules for the solution code:
- The same language and the same kind of code as the reference: one method, or one small class when the reference is a class. One short helper method is allowed. 8 to 16 lines, at most 72 characters a line, indented with 2 spaces, no tabs, no blank lines, no comments.
- At least 6 lines that are real statements, not only brackets. No two lines identical.
- Deterministic: what it gives follows from its input alone. No randomness, clocks, threads, files or network.
- Correct, idiomatic, and what a strong candidate would write on a whiteboard. Standard library only.

Rules for the words:
- title: the problem's short name, at most 40 characters.
- problem: what the code must do, in one or two plain sentences, at most 220 characters. Say what goes in and what comes out. Do not describe the technique.
- given: one small concrete input, written as the call's arguments (for a class, the calls made on it, in order), at most 90 characters.
- result: exactly what the code gives for that input, at most 90 characters. Work it out by tracing your code line by line; it must be exactly right.
Sentence case, no emoji, no exclamation marks.";

pub const CHECK_SYSTEM: &str = "You check one coding exercise before a learner sees it. You are given a solution and one input. Trace the code on that input line by line, exactly as the language would run it, and decide two things.
compiles: true when the code would compile and run as written inside a class or file with the usual standard-library imports, false when it has a syntax error, a type error or an undefined name.
result: exactly what the code returns or leaves for that input, written the way a programmer would write the value. Work it out from the code alone.
Do not fix the code and do not guess what was intended.";

fn str_schema() -> Value {
    obj![("type", "string")]
}

fn write_schema() -> Value {
    obj![
        ("type", "object"),
        ("additionalProperties", false),
        ("required", ["title", "problem", "given", "result", "code"].iter().map(|s| Value::from(*s)).collect::<Vec<_>>()),
        ("properties", obj![("title", str_schema()), ("problem", str_schema()), ("given", str_schema()), ("result", str_schema()), ("code", str_schema())]),
    ]
}

fn check_schema() -> Value {
    obj![
        ("type", "object"),
        ("additionalProperties", false),
        ("required", vec![Value::from("compiles"), Value::from("result")]),
        ("properties", obj![("compiles", obj![("type", "boolean")]), ("result", str_schema())]),
    ]
}

pub fn write_request(concept: &Value, used: &[String]) -> AskInput {
    let source = rebuild_source(concept).unwrap_or("");
    let user = [
        format!("Idea: {}\nWhat the learner should come away with: {}", concept.text("title"), concept.text("hook")),
        format!("Reference problem (do not reuse it):\n{}", reference_body(concept, source).join("\n")),
        format!("Reference solution:\n{source}"),
        format!("Problems already used (write none of these): {}", if used.is_empty() { "none".to_string() } else { used.join("; ") }),
    ]
    .join("\n\n");
    AskInput { system: WRITE_SYSTEM.into(), user, schema: write_schema() }
}

pub fn check_request(p: &Value) -> AskInput {
    AskInput { system: CHECK_SYSTEM.into(), user: format!("Solution:\n{}\n\nInput:\n{}", p.text("code"), p.text("given")), schema: check_schema() }
}

fn squash(s: &str) -> String {
    s.chars().filter(|c| !c.is_whitespace() && !"\"'`“”‘’".contains(*c)).collect::<String>().to_lowercase()
}

/// Same value, however it is spaced, quoted or cased.
pub fn same_result(a: &str, b: &str) -> bool {
    let x = squash(a);
    !x.is_empty() && x == squash(b)
}

/// Writes one problem and has it checked; two attempts at most.
pub fn write_problem(ask: &Ask, concept: &Value, used: &[String]) -> Result<Value, String> {
    let mut titles: Vec<String> = used.to_vec();
    let mut first_title: Option<String> = None;
    let mut last_error: Option<String> = None;
    for attempt in 1..=2 {
        if attempt == 2
            && let Some(t) = &first_title
        {
            titles.push(t.clone());
        }
        last_error = None;
        let written = match ask(&write_request(concept, &titles)) {
            Ok(v) => v,
            Err(e) => {
                last_error = Some(e);
                continue;
            }
        };
        if attempt == 1
            && let Some(t) = written.get("title").str()
            && !t.trim().is_empty()
        {
            first_title = Some(t.trim().to_string());
        }
        let Some(problem) = check_problem(&written) else { continue };
        let lower = problem.text("title").to_lowercase();
        if titles.iter().any(|t| t.trim().to_lowercase() == lower) {
            continue;
        }
        let check = match ask(&check_request(&problem)) {
            Ok(v) => v,
            Err(e) => {
                last_error = Some(e);
                continue;
            }
        };
        if check.get("compiles").bool() != Some(true) {
            continue;
        }
        match check.get("result").str() {
            Some(r) if same_result(problem.text("result"), r) => return Ok(problem),
            _ => continue,
        }
    }
    Err(last_error.unwrap_or_else(|| "No problem passed its check".into()))
}

// ---------- the stock and the jobs ----------

const JOB_LIFE_MS: i64 = 10 * 60_000;
const JOB_MAX: usize = 100;
const IN_FLIGHT_MAX: usize = 2;
const RETRY_AFTER_MS: i64 = 6 * 60 * 60_000;
const USED_MAX: usize = 12;

#[derive(Clone, Debug, PartialEq)]
pub enum JobView {
    Pending,
    Done(Value),
    Failed(String),
}

impl JobView {
    pub fn to_value(&self) -> Value {
        match self {
            JobView::Pending => obj![("status", "pending")],
            JobView::Done(p) => obj![("status", "done"), ("problem", p.clone())],
            JobView::Failed(e) => obj![("status", "failed"), ("error", e.as_str())],
        }
    }
}

/// Called once with the written problem or what failed.
pub type Done = Box<dyn FnOnce(Result<Value, String>) + Send>;
/// Starts writing a problem for an idea (given the titles already used); reports through `Done`.
pub type Write = Arc<dyn Fn(Value, Vec<String>, Done) + Send + Sync>;

/// A writer that runs `write_problem` on its own thread.
pub fn threaded(ask: Ask) -> Write {
    Arc::new(move |concept, used, done| {
        let ask = ask.clone();
        std::thread::spawn(move || done(write_problem(&ask, &concept, &used)));
    })
}

struct State {
    in_flight: HashSet<String>,
    jobs: HashMap<String, (i64, String, JobView)>,
}

struct Inner {
    write: Write,
    kv: Arc<dyn Kv>,
    now: Arc<dyn Fn() -> i64 + Send + Sync>,
    daily: i64,
    state: Mutex<State>,
}

#[derive(Clone)]
pub struct Problems(Arc<Inner>);

fn stock_key(id: &str) -> String {
    format!("problems.stock.{id}")
}
fn used_key(id: &str) -> String {
    format!("problems.used.{id}")
}
fn failed_key(id: &str) -> String {
    format!("problems.failed.{id}")
}

fn parse(text: Option<String>) -> Value {
    text.and_then(|t| json::parse(&t).ok()).unwrap_or(Value::Null)
}

impl Problems {
    pub fn new(write: Write, kv: Arc<dyn Kv>, now: Arc<dyn Fn() -> i64 + Send + Sync>, daily: i64) -> Problems {
        Problems(Arc::new(Inner { write, kv, now, daily, state: Mutex::new(State { in_flight: HashSet::new(), jobs: HashMap::new() }) }))
    }

    /// The idea when it may have new problems written; else the error to give.
    fn idea(&self, id: &str) -> Result<Value, String> {
        let c = content::get();
        let (Some(concept), Some(unit)) = (c.concept(id), c.unit_of(id)) else { return Err("Unknown idea".into()) };
        if !writes(concept, unit.text("track")) {
            return Err("This idea keeps its built-in problem".into());
        }
        Ok(concept.clone())
    }

    fn stock(&self, id: &str) -> Option<Value> {
        let text = self.0.kv.get(&stock_key(id))?;
        let p = json::parse(&text).ok().and_then(|v| check_problem(&v));
        if p.is_none() {
            self.0.kv.del(&stock_key(id));
        }
        p
    }

    fn used(&self, id: &str) -> Vec<String> {
        match parse(self.0.kv.get(&used_key(id))) {
            Value::Arr(a) => a.into_iter().filter_map(|t| t.str().map(String::from)).collect(),
            _ => vec![],
        }
    }

    /// Starts a write for the idea when every rule of §4.6 allows one; says whether one started.
    fn try_write(&self, concept: &Value) -> bool {
        let id = concept.text("id").to_string();
        if self.stock(&id).is_some() {
            return false;
        }
        let inner = &self.0;
        {
            let mut st = inner.state.lock().unwrap();
            if st.in_flight.contains(&id) || st.in_flight.len() >= IN_FLIGHT_MAX {
                return false;
            }
            let t = (inner.now)();
            if let Some(failed_at) = inner.kv.get(&failed_key(&id))
                && let Ok(at) = failed_at.trim().parse::<f64>()
                && t - at as i64 <= RETRY_AFTER_MS
            {
                return false;
            }
            let today = util::ny_day(t);
            let day = parse(inner.kv.get("problems.day"));
            let n = if day.text("day") == today { day.get("n").num().unwrap_or(0.0) as i64 } else { 0 };
            if n >= inner.daily {
                return false;
            }
            inner.kv.set("problems.day", &obj![("day", today), ("n", n + 1)].to_json());
            st.in_flight.insert(id.clone());
        }
        let me = self.clone();
        let done_id = id.clone();
        let done: Done = Box::new(move |r| {
            me.0.state.lock().unwrap().in_flight.remove(&done_id);
            match r {
                Ok(p) => {
                    me.0.kv.set(&stock_key(&done_id), &p.to_json());
                    me.0.kv.del(&failed_key(&done_id));
                }
                Err(e) => {
                    me.0.kv.set(&failed_key(&done_id), &json::number((me.0.now)() as f64));
                    eprintln!("problems: {done_id}: {e}");
                }
            }
        });
        (inner.write)(concept.clone(), self.used(&id), done);
        true
    }

    /// A job that ends with a new problem for the idea.
    pub fn start(&self, concept_id: &str) -> Result<String, String> {
        let concept = self.idea(concept_id)?;
        let t = (self.0.now)();
        let id = {
            let mut st = self.0.state.lock().unwrap();
            st.jobs.retain(|_, (at, _, _)| t - *at <= JOB_LIFE_MS);
            if st.jobs.len() >= JOB_MAX {
                return Err("Too many problems are being written".into());
            }
            let id = util::uuid();
            st.jobs.insert(id.clone(), (t, concept_id.to_string(), JobView::Pending));
            id
        };
        if self.stock(concept_id).is_none() {
            self.try_write(&concept);
        }
        Ok(id)
    }

    pub fn get(&self, id: &str) -> Option<JobView> {
        let t = (self.0.now)();
        let concept_id = {
            let mut st = self.0.state.lock().unwrap();
            let (at, concept_id, view) = st.jobs.get(id)?.clone();
            if t - at > JOB_LIFE_MS {
                st.jobs.remove(id);
                return None;
            }
            if view != JobView::Pending {
                return Some(view);
            }
            concept_id
        };
        let concept = content::get().concept(&concept_id)?.clone();
        let set = |v: JobView| {
            if let Some(j) = self.0.state.lock().unwrap().jobs.get_mut(id) {
                j.2 = v;
            }
        };
        if let Some(ready) = self.stock(&concept_id) {
            self.0.kv.del(&stock_key(&concept_id));
            let mut used = self.used(&concept_id);
            used.push(ready.text("title").to_string());
            let keep = used.len().saturating_sub(USED_MAX);
            let used: Vec<Value> = used.into_iter().skip(keep).map(Value::from).collect();
            self.0.kv.set(&used_key(&concept_id), &Value::Arr(used).to_json());
            set(JobView::Done(ready));
            self.try_write(&concept);
        } else if self.0.state.lock().unwrap().in_flight.contains(&concept_id) {
            // still being written
        } else if !self.try_write(&concept) {
            set(JobView::Failed("No new problem could be written".into()));
        }
        self.0.state.lock().unwrap().jobs.get(id).map(|j| j.2.clone())
    }

    /// Makes sure a problem is being kept ready for the idea: `(ok, stocked)`.
    pub fn warm(&self, concept_id: &str) -> Result<bool, String> {
        let concept = self.idea(concept_id)?;
        if self.stock(concept_id).is_none() {
            self.try_write(&concept);
        }
        Ok(self.stock(concept_id).is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicI64, Ordering};

    const IDEA: &str = "cd-two-pointers";
    const CODE: &str = "int countPairs(int[] xs, int target) {\n  int i = 0, j = xs.length - 1, n = 0;\n  while (i < j) {\n    int s = xs[i] + xs[j];\n    if (s == target) { n++; i++; j--; }\n    else if (s < target) i++;\n    else j--;\n  }\n  return n;\n}";

    fn problem_with(title: &str, result: &str) -> Value {
        obj![
            ("title", title),
            ("problem", "Given a sorted list and a target, count the pairs that add up to the target."),
            ("given", "xs = [1, 2, 3, 4, 5], target = 6"),
            ("result", result),
            ("code", CODE),
        ]
    }
    fn problem(title: &str) -> Value {
        problem_with(title, "2")
    }
    fn concept(id: &str) -> Value {
        content::get().concept(id).unwrap().clone()
    }

    /// An ask that answers from a queue and records each input; an Err in the queue is a failure.
    fn fake_ask(answers: Vec<Result<Value, String>>) -> (Ask, Arc<Mutex<Vec<(String, String, String)>>>) {
        let calls: Arc<Mutex<Vec<(String, String, String)>>> = Arc::default();
        let queue = Arc::new(Mutex::new(answers));
        let seen = calls.clone();
        let ask: Ask = Arc::new(move |input: &AskInput| {
            seen.lock().unwrap().push((input.system.clone(), input.user.clone(), input.schema.to_json()));
            let mut q = queue.lock().unwrap();
            if q.is_empty() { Ok(Value::Null) } else { q.remove(0) }
        });
        (ask, calls)
    }

    fn same(call: &(String, String, String), r: &AskInput) -> bool {
        call.0 == r.system && call.1 == r.user && call.2 == r.schema.to_json()
    }

    #[derive(Default)]
    struct MapKv(Mutex<HashMap<String, String>>);
    impl Kv for MapKv {
        fn get(&self, k: &str) -> Option<String> {
            self.0.lock().unwrap().get(k).cloned()
        }
        fn set(&self, k: &str, v: &str) {
            self.0.lock().unwrap().insert(k.into(), v.into());
        }
        fn del(&self, k: &str) {
            self.0.lock().unwrap().remove(k);
        }
    }

    type Call = (String, Vec<String>, Option<Done>);
    struct Setup {
        p: Problems,
        kv: Arc<MapKv>,
        calls: Arc<Mutex<Vec<Call>>>,
        clock: Arc<AtomicI64>,
    }
    impl Setup {
        fn writes(&self) -> usize {
            self.calls.lock().unwrap().len()
        }
        fn settle(&self, i: usize, r: Result<Value, String>) {
            let done = self.calls.lock().unwrap()[i].2.take().unwrap();
            done(r);
        }
        fn kv(&self, k: &str) -> Option<String> {
            self.kv.get(k)
        }
    }

    /// 2026-11-15 12:00 PM EST.
    fn noon() -> i64 {
        util::days_from_civil(2026, 11, 15) * 86_400_000 + 17 * 3_600_000
    }
    const HOUR: i64 = 3_600_000;

    fn setup(daily: i64) -> Setup {
        let kv = Arc::new(MapKv::default());
        let calls: Arc<Mutex<Vec<Call>>> = Arc::default();
        let clock = Arc::new(AtomicI64::new(noon()));
        let c2 = calls.clone();
        let write: Write = Arc::new(move |concept, used, done| c2.lock().unwrap().push((concept.text("id").to_string(), used, Some(done))));
        let c = clock.clone();
        let p = Problems::new(write, kv.clone(), Arc::new(move || c.load(Ordering::SeqCst)), daily);
        Setup { p, kv, calls, clock }
    }

    #[test]
    fn p1_write_request_sends_the_exact_instructions_the_five_parts_in_order_and_the_schema() {
        let tp = concept(IDEA);
        let used = vec!["Pair sum in a sorted list".to_string(), "Container with most water".to_string()];
        let r = write_request(&tp, &used);
        let source = rebuild_source(&tp).unwrap();
        let lens = if tp.get("explain").get("example").get("code").str() == Some(source) { tp.get("explain").get("example") } else { tp.get("explain").get("math") };
        let body: Vec<&str> = lens.get("body").arr().unwrap().iter().map(|b| b.str().unwrap()).collect();
        assert_eq!(
            r.user,
            [
                format!("Idea: {}", tp.text("title")),
                format!("What the learner should come away with: {}", tp.text("hook")),
                String::new(),
                "Reference problem (do not reuse it):".into(),
                body.join("\n"),
                String::new(),
                "Reference solution:".into(),
                source.into(),
                String::new(),
                "Problems already used (write none of these): Pair sum in a sorted list; Container with most water".into(),
            ]
            .join("\n")
        );
        assert!(write_request(&tp, &[]).user.ends_with("\n\nProblems already used (write none of these): none"));
        let trie = concept("cd-trie");
        assert_eq!(rebuild_source(&trie), trie.get("explain").get("math").get("code").str());
        let tbody: Vec<&str> = trie.get("explain").get("math").get("body").arr().unwrap().iter().map(|b| b.str().unwrap()).collect();
        assert!(write_request(&trie, &[]).user.contains(&format!("Reference problem (do not reuse it):\n{}\n\n", tbody.join("\n"))));
        assert_eq!(
            r.schema.to_json(),
            r#"{"type":"object","additionalProperties":false,"required":["title","problem","given","result","code"],"properties":{"title":{"type":"string"},"problem":{"type":"string"},"given":{"type":"string"},"result":{"type":"string"},"code":{"type":"string"}}}"#
        );
        assert_eq!(r.system, WRITE_SYSTEM);
    }

    #[test]
    fn p2_check_request_gives_nothing_away() {
        let p = problem_with("Count pairs to a target", "2 pairs");
        let r = check_request(&p);
        assert_eq!(r.system, CHECK_SYSTEM);
        assert_eq!(r.user, format!("Solution:\n{CODE}\n\nInput:\n{}", p.text("given")));
        assert!(!r.user.contains("2 pairs") && !r.user.contains("Count pairs to a target") && !r.user.contains(p.text("problem")));
        assert_eq!(r.schema.to_json(), r#"{"type":"object","additionalProperties":false,"required":["compiles","result"],"properties":{"compiles":{"type":"boolean"},"result":{"type":"string"}}}"#);
    }

    #[test]
    fn p3_same_result() {
        assert!(same_result("[1, 2]", "[1,2]"));
        assert!(same_result("\"abc\"", "abc"));
        assert!(same_result("True", "true"));
        assert!(same_result("“abc”", "'abc'"));
        assert!(!same_result("88", "82"));
        assert!(!same_result("", ""));
        assert!(!same_result(" \" ", ""));
    }

    #[test]
    fn p4_the_writer_returns_a_problem_the_blind_check_agrees_with_in_two_asks() {
        let p = problem("Count pairs to a target");
        let mut padded = p.clone();
        padded.set("title", Value::from("  Count pairs to a target "));
        let (ask, calls) = fake_ask(vec![Ok(padded), Ok(obj![("compiles", true), ("result", " 2 ")])]);
        let tp = concept(IDEA);
        assert_eq!(write_problem(&ask, &tp, &["Old one".into()]).unwrap(), p);
        let calls = calls.lock().unwrap();
        assert_eq!(calls.len(), 2);
        assert!(same(&calls[0], &write_request(&tp, &["Old one".into()])));
        assert!(same(&calls[1], &check_request(&p)));
    }

    #[test]
    fn p5_the_writer_tries_a_second_time() {
        let good = problem("Second try");
        let mut short = problem("Too short");
        short.set("code", Value::from("int f() {\n  return 1;\n}"));
        let cases: Vec<(&str, Vec<Value>, usize)> = vec![
            ("refused by checkProblem", vec![short], 3),
            ("a used title, in another case", vec![problem("OLD ONE")], 3),
            ("does not compile", vec![problem("First try"), obj![("compiles", false), ("result", "2")]], 4),
            ("traces to another result", vec![problem("First try"), obj![("compiles", true), ("result", "3")]], 4),
        ];
        let tp = concept(IDEA);
        for (name, first, asks) in cases {
            let title = first[0].text("title").to_string();
            let mut answers: Vec<Result<Value, String>> = first.into_iter().map(Ok).collect();
            answers.push(Ok(good.clone()));
            answers.push(Ok(obj![("compiles", true), ("result", "2")]));
            let (ask, calls) = fake_ask(answers);
            assert_eq!(write_problem(&ask, &tp, &["Old one".into()]).unwrap(), good, "{name}");
            let calls = calls.lock().unwrap();
            assert_eq!(calls.len(), asks, "{name}");
            assert!(same(&calls[asks - 2], &write_request(&tp, &["Old one".into(), title])), "{name}: the second attempt's used carries the first title");
        }
    }

    #[test]
    fn p5_the_writer_fails_when_neither_attempt_passes() {
        let tp = concept(IDEA);
        let (both, calls) = fake_ask(vec![Ok(problem("A")), Ok(obj![("compiles", true), ("result", "9")]), Ok(problem("B")), Ok(obj![("compiles", false), ("result", "2")])]);
        assert_eq!(write_problem(&both, &tp, &[]).unwrap_err(), "No problem passed its check");
        assert_eq!(calls.lock().unwrap().len(), 4);
        let (last, _) = fake_ask(vec![Ok(problem("A")), Ok(obj![("compiles", false), ("result", "2")]), Err("The writer did not answer".into())]);
        assert_eq!(write_problem(&last, &tp, &[]).unwrap_err(), "The writer did not answer");
        let (check, _) = fake_ask(vec![Ok(Value::Null), Ok(problem("B")), Err("The writer answered HTTP 529".into())]);
        assert_eq!(write_problem(&check, &tp, &[]).unwrap_err(), "The writer answered HTTP 529");
        let (first, _) = fake_ask(vec![Err("The writer declined".into()), Ok(Value::from("not an object"))]);
        assert_eq!(write_problem(&first, &tp, &[]).unwrap_err(), "No problem passed its check");
    }

    #[test]
    fn p6_start_refuses_unknown_ideas_built_in_ones_and_a_101st_job() {
        let s = setup(80);
        assert_eq!(s.p.start("nope").unwrap_err(), "Unknown idea");
        assert_eq!(s.p.start("fn-db-transactions").unwrap_err(), "This idea keeps its built-in problem");
        for _ in 0..100 {
            s.p.start(IDEA).unwrap();
        }
        assert_eq!(s.p.start(IDEA).unwrap_err(), "Too many problems are being written");
        assert_eq!(s.writes(), 1, "one write for the idea, however many jobs");
        s.clock.fetch_add(10 * 60_000 + 1, Ordering::SeqCst);
        s.p.start(IDEA).unwrap();
    }

    #[test]
    fn p6_a_job_is_pending_until_its_write_lands_then_done() {
        let s = setup(80);
        let id = s.p.start(IDEA).unwrap();
        assert_eq!(s.writes(), 1);
        assert_eq!(s.calls.lock().unwrap()[0].0, IDEA);
        assert!(s.calls.lock().unwrap()[0].1.is_empty());
        assert_eq!(s.p.get(&id), Some(JobView::Pending));
        assert_eq!(s.p.get("no-such-job"), None);
        s.settle(0, Ok(problem("Count pairs to a target")));
        assert_eq!(s.p.get(&id), Some(JobView::Done(problem("Count pairs to a target"))));
        assert_eq!(s.kv(&used_key(IDEA)).as_deref(), Some(r#"["Count pairs to a target"]"#));
        assert_eq!(s.kv(&stock_key(IDEA)), None);
        assert_eq!(s.writes(), 2, "a refill started");
        assert_eq!(s.calls.lock().unwrap()[1].1, vec!["Count pairs to a target".to_string()]);
        assert_eq!(s.p.get(&id), Some(JobView::Done(problem("Count pairs to a target"))), "a done job stays done");
    }

    #[test]
    fn p6_a_job_expires_after_10_minutes() {
        let s = setup(80);
        let id = s.p.start(IDEA).unwrap();
        s.clock.fetch_add(10 * 60_000 + 1, Ordering::SeqCst);
        assert_eq!(s.p.get(&id), None);
    }

    #[test]
    fn p7_with_stock_a_job_is_done_at_once_and_a_second_waits_for_the_refill() {
        let s = setup(80);
        s.kv.set(&stock_key(IDEA), &problem("In stock").to_json());
        let a = s.p.start(IDEA).unwrap();
        let b = s.p.start(IDEA).unwrap();
        assert_eq!(s.writes(), 0, "nothing written while there is stock");
        assert_eq!(s.p.get(&a), Some(JobView::Done(problem("In stock"))));
        assert_eq!(s.writes(), 1, "a refill started");
        assert_eq!(s.p.get(&b), Some(JobView::Pending));
        s.settle(0, Ok(problem("The refill")));
        assert_eq!(s.p.get(&b), Some(JobView::Done(problem("The refill"))));
        assert_eq!(s.kv(&used_key(IDEA)).as_deref(), Some(r#"["In stock","The refill"]"#));
        assert_eq!(s.writes(), 2, "and a refill for that one");
    }

    #[test]
    fn p8_a_failed_write_fails_its_job_and_holds_the_idea_for_6_hours() {
        let s = setup(80);
        let first = s.p.start(IDEA).unwrap();
        s.settle(0, Err("No problem passed its check".into()));
        assert_eq!(s.p.get(&first), Some(JobView::Failed("No new problem could be written".into())));
        assert_eq!(s.kv(&failed_key(IDEA)), Some(noon().to_string()));
        s.clock.store(noon() + 6 * HOUR, Ordering::SeqCst);
        let second = s.p.start(IDEA).unwrap();
        assert_eq!(s.writes(), 1, "no write within 6 hours");
        assert_eq!(s.p.get(&second), Some(JobView::Failed("No new problem could be written".into())));
        s.clock.store(noon() + 6 * HOUR + 1, Ordering::SeqCst);
        let third = s.p.start(IDEA).unwrap();
        assert_eq!(s.writes(), 2, "a write after 6 hours");
        assert_eq!(s.p.get(&third), Some(JobView::Pending));
        s.settle(1, Ok(problem("Count pairs to a target")));
        assert_eq!(s.kv(&failed_key(IDEA)), None, "a success clears the mark");
        assert_eq!(s.p.get(&third), Some(JobView::Done(problem("Count pairs to a target"))));
    }

    #[test]
    fn p8_no_more_writes_than_daily_on_one_new_york_day() {
        let s = setup(2);
        s.p.warm("cd-two-pointers").unwrap();
        s.p.warm("cd-heap").unwrap();
        s.settle(0, Ok(problem("A")));
        s.settle(1, Ok(problem("B")));
        assert_eq!(s.kv("problems.day").as_deref(), Some(r#"{"day":"2026-11-15","n":2}"#));
        assert_eq!(s.p.warm("cd-stack"), Ok(false));
        assert_eq!(s.writes(), 2, "the third write of the day does not start");
        s.clock.store(util::days_from_civil(2026, 11, 16) * 86_400_000 + 4 * HOUR + 59 * 60_000, Ordering::SeqCst);
        s.p.warm("cd-stack").unwrap();
        assert_eq!(s.writes(), 2);
        s.clock.store(util::days_from_civil(2026, 11, 16) * 86_400_000 + 5 * HOUR + 60_000, Ordering::SeqCst);
        s.p.warm("cd-stack").unwrap();
        assert_eq!(s.writes(), 3, "one does on the next day");
        assert_eq!(s.kv("problems.day").as_deref(), Some(r#"{"day":"2026-11-16","n":1}"#));
    }

    #[test]
    fn p9_warm_keeps_a_problem_ready_and_gives_the_two_errors() {
        let s = setup(80);
        assert_eq!(s.p.warm("nope").unwrap_err(), "Unknown idea");
        assert_eq!(s.p.warm("fn-db-transactions").unwrap_err(), "This idea keeps its built-in problem");
        assert_eq!(s.p.warm(IDEA), Ok(false));
        assert_eq!(s.writes(), 1);
        assert_eq!(s.p.warm(IDEA), Ok(false));
        assert_eq!(s.writes(), 1, "none while one is in flight");
        s.settle(0, Ok(problem("Count pairs to a target")));
        assert_eq!(s.p.warm(IDEA), Ok(true));
        assert_eq!(s.writes(), 1, "none while there is stock");
    }

    #[test]
    fn p9_at_most_2_writes_in_flight() {
        let s = setup(80);
        s.p.warm("cd-two-pointers").unwrap();
        s.p.warm("cd-heap").unwrap();
        s.p.warm("cd-stack").unwrap();
        let job = s.p.start("cd-trie").unwrap();
        assert_eq!(s.writes(), 2);
        assert_eq!(s.p.get(&job), Some(JobView::Failed("No new problem could be written".into())));
        s.settle(0, Ok(problem("Count pairs to a target")));
        s.p.warm("cd-stack").unwrap();
        assert_eq!(s.writes(), 3);
        assert_eq!(s.calls.lock().unwrap()[2].0, "cd-stack");
    }

    #[test]
    fn p9_a_refused_stocked_problem_is_deleted() {
        let mut short = problem("Count pairs to a target");
        short.set("code", Value::from("int f() {\n}"));
        for bad in ["not json".to_string(), short.to_json(), "null".to_string()] {
            let s = setup(80);
            s.kv.set(&stock_key(IDEA), &bad);
            assert_eq!(s.p.warm(IDEA), Ok(false));
            assert_eq!(s.kv(&stock_key(IDEA)), None);
            assert_eq!(s.writes(), 1);
        }
        let s = setup(80);
        s.kv.set(&stock_key(IDEA), "not json");
        let id = s.p.start(IDEA).unwrap();
        assert_eq!(s.p.get(&id), Some(JobView::Pending), "a job is not handed a refused problem");
    }

    #[test]
    fn p9_the_used_titles_are_kept_to_the_newest_12() {
        let s = setup(80);
        let old: Vec<String> = (1..=12).map(|i| format!("Old {i}")).collect();
        s.kv.set(&used_key(IDEA), &Value::Arr(old.iter().map(|t| Value::from(t.as_str())).collect()).to_json());
        s.kv.set(&stock_key(IDEA), &problem("Newest").to_json());
        let id = s.p.start(IDEA).unwrap();
        assert!(matches!(s.p.get(&id), Some(JobView::Done(_))));
        let mut want: Vec<Value> = old[1..].iter().map(|t| Value::from(t.as_str())).collect();
        want.push(Value::from("Newest"));
        assert_eq!(s.kv(&used_key(IDEA)).unwrap(), Value::Arr(want).to_json());
    }
}

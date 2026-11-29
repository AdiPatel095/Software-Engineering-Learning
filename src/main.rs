//! The SEL server: serves the web app, stores the shared event log, relays tutor chats to T3 Code, grades typed
//! answers and writes new problems through the model proxy. Run: `cargo run --release` (env PORT, SEL_DATA,
//! SEL_WEB, SEL_ROOT and the rest in config.rs and APPLICATION_MAP.md).

mod claude;
mod confidential;
mod config;
mod content;
mod db;
mod events;
mod grade;
mod http;
mod json;
mod ota;
mod problems;
mod rebuild;
mod t3;
mod tutor;
mod util;

use std::collections::HashSet;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use db::{Db, Envelope, Kv, ThreadPatch};
use http::{Request, Response};
use json::Value;
use t3::{Code, T3, T3Error};

const DEVICE: &str = "sel-server";

struct App {
    db: Arc<Db>,
    t3: T3,
    grades: grade::Jobs,
    problems: problems::Problems,
    token: String,
    port: u16,
    web: PathBuf,
    running: Mutex<HashSet<String>>,
    hostname: String,
    addresses: Mutex<(i64, Vec<String>)>,
    default_model: (String, String),
}

/// `dir/rel` when it stays inside `dir` (`..` resolved first); None when it would leave it.
pub fn safe_join(dir: &Path, rel: &str) -> Option<PathBuf> {
    let mut parts: Vec<&str> = Vec::new();
    for seg in rel.split(['/', '\\']) {
        match seg {
            "" | "." => {}
            ".." => {
                parts.pop()?;
            }
            s => parts.push(s),
        }
    }
    let mut p = dir.to_path_buf();
    for s in parts {
        p.push(s);
    }
    Some(p)
}

// ---------- where this machine answers ----------

/// The machine's name on the local network: a Mac's Bonjour name, the hostname elsewhere.
fn local_host_name() -> String {
    if cfg!(target_os = "macos")
        && let Ok(out) = Command::new("scutil").args(["--get", "LocalHostName"]).output()
        && out.status.success()
    {
        return String::from_utf8_lossy(&out.stdout).trim().to_string();
    }
    let name = std::fs::read_to_string("/proc/sys/kernel/hostname")
        .ok()
        .or_else(|| Command::new("hostname").output().ok().map(|o| String::from_utf8_lossy(&o.stdout).into_owned()))
        .unwrap_or_default();
    name.trim().split('.').next().unwrap_or("").to_string()
}

/// This machine's own addresses (IPv4 and IPv6): `hostname -I` on Linux, `ifconfig` on a Mac.
fn read_addresses() -> Vec<String> {
    let mut out = Vec::new();
    if let Ok(o) = Command::new("hostname").arg("-I").output()
        && o.status.success()
    {
        out.extend(String::from_utf8_lossy(&o.stdout).split_whitespace().map(String::from));
    }
    if out.is_empty()
        && let Ok(o) = Command::new("ifconfig").output()
    {
        for line in String::from_utf8_lossy(&o.stdout).lines() {
            let mut w = line.split_whitespace();
            if let (Some("inet" | "inet6"), Some(a)) = (w.next(), w.next()) {
                out.push(a.split('%').next().unwrap_or(a).to_string());
            }
        }
    }
    out.retain(|a| a != "127.0.0.1" && a != "::1");
    out
}

impl App {
    fn addresses(&self) -> Vec<String> {
        let mut a = self.addresses.lock().unwrap();
        if util::now_ms() - a.0 > 60_000 {
            *a = (util::now_ms(), read_addresses());
        }
        a.1.clone()
    }

    /// Hosts this server answers to. Blocks DNS rebinding: a hostile page cannot borrow loopback trust.
    fn allowed_host(&self, h: Option<&str>) -> bool {
        let Some(h) = h else { return false };
        let mut host = h.to_lowercase();
        if let Some(i) = host.rfind(':')
            && host[i + 1..].chars().all(|c| c.is_ascii_digit())
            && !host[i + 1..].is_empty()
        {
            host.truncate(i);
        }
        let host = host.trim_start_matches('[').trim_end_matches(']').to_string();
        if host == "localhost" || host == "127.0.0.1" || host == "::1" {
            return true;
        }
        if host == format!("{}.local", self.hostname.to_lowercase()) || host.ends_with(".ts.net") {
            return true;
        }
        self.addresses().iter().any(|a| a.eq_ignore_ascii_case(&host))
    }

    /// Browsers send Origin on cross-site requests; only SEL's own pages may write.
    fn same_origin(&self, req: &Request) -> bool {
        let Some(o) = req.header("origin") else { return true };
        let Some(rest) = o.split_once("://").map(|(_, r)| r) else { return false };
        let host = rest.split('/').next().unwrap_or("");
        self.allowed_host(Some(host))
    }

    fn authorized(&self, req: &Request) -> bool {
        if req.loopback() {
            return true;
        }
        let header = req.header("authorization").map(|a| {
            let lower = a.to_lowercase();
            if lower.starts_with("bearer") { a[6..].trim_start().to_string() } else { a.to_string() }
        });
        let cookie = req.header("cookie").and_then(|c| c.split(';').map(str::trim).find_map(|p| p.strip_prefix("sel_token="))).map(util::url_decode).unwrap_or_default();
        let given = header.filter(|h| !h.is_empty()).unwrap_or(cookie);
        util::same_secret(given.as_bytes(), self.token.as_bytes())
    }

    fn lan_urls(&self) -> Vec<String> {
        let mut out = vec![format!("http://{}.local:{}", self.hostname, self.port)];
        for a in self.addresses() {
            if !a.contains(':') {
                out.push(format!("http://{a}:{}", self.port));
            }
        }
        out
    }

    /// Stores events the server itself makes (a tutor's assessments).
    fn append_server_events(&self, events: Vec<Value>) {
        let now = util::now_ms();
        let envs: Vec<Envelope> = events
            .into_iter()
            .enumerate()
            .map(|(i, e)| Envelope { seq: None, id: format!("{DEVICE}-{}-{i}-{}", base36(now), util::hex(&util::random_bytes(3))), device: DEVICE.into(), at: (now + i as i64) as f64, e })
            .collect();
        if let Err(e) = self.db.put_events(&envs) {
            eprintln!("could not store the tutor's assessments: {e}");
        }
    }

    fn about(&self) -> String {
        self.db.get("tutor.about").unwrap_or_else(tutor::about_fallback)
    }
}

fn base36(mut n: i64) -> String {
    const D: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    if n == 0 {
        return "0".into();
    }
    let mut out = Vec::new();
    while n > 0 {
        out.push(D[(n % 36) as usize]);
        n /= 36;
    }
    out.reverse();
    String::from_utf8(out).unwrap()
}

// ---------- tutor turns ----------

fn run_turn(app: Arc<App>, thread_id: String, text: String) {
    let outcome = turn(&app, &thread_id, &text);
    if let Err(e) = outcome {
        let msg = match e.code {
            Code::Failed if e.message.starts_with("Tutor failed:") => e.message,
            _ => e.message,
        };
        let _ = app.db.update_thread(&thread_id, ThreadPatch { status: Some("error"), error: Some(Some(msg)), ..Default::default() }, util::now_ms());
    }
    app.running.lock().unwrap().remove(&thread_id);
}

fn record_reply(app: &App, thread_id: &str, reply: &str) -> Result<(), T3Error> {
    let parsed = tutor::parse_reply(reply);
    let assess: Vec<Value> = parsed.assess.iter().map(|a| obj![("skill", a.skill.as_str()), ("label", a.label.as_str()), ("level", a.level), ("note", a.note.as_str())]).collect();
    let extra = (!parsed.assess.is_empty() || !parsed.next.is_empty()).then(|| obj![("assess", assess.clone()), ("next", parsed.next.iter().map(|n| Value::from(n.as_str())).collect::<Vec<_>>())]);
    app.db.add_message(thread_id, "assistant", &parsed.visible, util::now_ms(), extra.as_ref()).map_err(|e| T3Error::new(Code::Failed, format!("Tutor failed: {e}")))?;
    if !parsed.assess.is_empty() {
        app.append_server_events(
            parsed.assess.iter().map(|a| obj![("type", "assess"), ("skill", a.skill.as_str()), ("label", a.label.as_str()), ("level", a.level), ("note", a.note.as_str()), ("source", "tutor")]).collect(),
        );
    }
    let _ = app.db.update_thread(thread_id, ThreadPatch { status: Some("idle"), run_id: Some(None), ..Default::default() }, util::now_ms());
    Ok(())
}

fn turn(app: &App, thread_id: &str, text: &str) -> Result<(), T3Error> {
    let fail = |e: rusqlite::Error| T3Error::new(Code::Failed, format!("Tutor failed: {e}"));
    let th = app.db.thread(thread_id).map_err(fail)?.ok_or_else(|| T3Error::new(Code::Failed, "Tutor failed: no such thread"))?;
    let now = util::now_ms();
    app.db.update_thread(thread_id, ThreadPatch { status: Some("thinking"), error: Some(None), ..Default::default() }, now).map_err(fail)?;
    let model_json = th.get("model").str().and_then(|m| json::parse(m).ok());
    let model: (String, String) = match &model_json {
        Some(m) => (m.text("instanceId").to_string(), m.text("model").to_string()),
        None => app.default_model.clone(),
    };
    let model_ref = Some((model.0.as_str(), model.1.as_str()));
    let mode = th.text("mode");
    let focus = th.text("focus");
    let title = format!("SEL · {}", th.text("title"));
    let deep = if mode == "deepdive" { deep_dive_project(focus) } else { None };
    let mut t3_thread = th.get("t3ThreadId").str().map(String::from);
    let intro = || tutor::intro_message(mode, focus, &app.about(), now);

    // No approved OAuth token: through T3's own CLI, which signs itself in.
    if !app.t3.has_oauth() {
        let project = match deep {
            Some(p) => {
                let dir = p.text("dir");
                let dir = match dir.strip_prefix("~/") {
                    Some(rest) => config::home().join(rest).to_string_lossy().into_owned(),
                    None => dir.to_string(),
                };
                match p.get("env").str() {
                    Some(var) if !var.is_empty() => config::var(var, &dir),
                    _ => dir,
                }
            }
            None => t3::scratch_dir().to_string_lossy().into_owned(),
        };
        let message = if t3_thread.is_some() {
            text.to_string()
        } else if mode == "chat" {
            format!("{}\n\n---\n{text}", intro())
        } else {
            intro()
        };
        let r = app.t3.cli_turn(t3_thread.as_deref(), &project, &title, &message, model_ref)?;
        if t3_thread.is_none() {
            let _ = app.db.update_thread(thread_id, ThreadPatch { t3_thread_id: Some(Some(r.thread_id.clone())), ..Default::default() }, util::now_ms());
        }
        let said = r.error.clone().or(r.status.clone()).unwrap_or_default().to_lowercase();
        if r.status.as_deref() == Some("waiting") || (r.reply.as_deref().unwrap_or("").is_empty() && (said.contains("approv") || said.contains("answer") || said.contains("wait"))) {
            let _ = app.t3.interrupt(&r.thread_id);
            return Err(T3Error::new(Code::Failed, "The tutor tried to use a tool that needs approval and was stopped. Ask again; tutors only read and chat."));
        }
        let reply = r.reply.unwrap_or_default();
        if reply.is_empty() {
            return Err(T3Error::new(
                Code::Failed,
                match r.error {
                    Some(e) if !e.is_empty() => format!("The tutor run failed: {e}"),
                    _ => "The tutor finished without replying. Open the thread in T3 Code to see why.".into(),
                },
            ));
        }
        return record_reply(app, thread_id, &reply);
    }

    let mut run: Option<String>;
    match &t3_thread {
        None => {
            let message = if mode == "chat" { format!("{}\n\n---\n{text}", intro()) } else { intro() };
            // Deep dives run inside the real project so the tutor can read the code; the rest are scratch threads.
            let project = match deep {
                Some(p) => app.t3.project_for(p.text("name"))?,
                None => None,
            };
            let (tid, rid) = app.t3.launch(&title, &message, model_ref, &util::uuid(), project.as_deref())?;
            t3_thread = Some(tid.clone());
            run = rid.clone();
            let _ = app.db.update_thread(thread_id, ThreadPatch { t3_thread_id: Some(Some(tid)), run_id: Some(rid), ..Default::default() }, util::now_ms());
        }
        Some(tid) => {
            run = app.t3.send(tid, text, &util::uuid())?;
            let _ = app.db.update_thread(thread_id, ThreadPatch { run_id: Some(run.clone()), ..Default::default() }, util::now_ms());
        }
    }
    let tid = t3_thread.unwrap();
    let deadline = util::now_ms() + 15 * 60_000;
    loop {
        let (r, timed_out) = app.t3.wait(&tid, run.as_deref(), 15_000)?;
        run = r.or(run);
        if !timed_out {
            break;
        }
        let (_, pending) = app.t3.reply(&tid, run.as_deref())?;
        if pending > 0 {
            let _ = app.t3.interrupt(&tid);
            return Err(T3Error::new(Code::Failed, "The tutor tried to use a tool and was stopped. Ask again; tutors only chat."));
        }
        if util::now_ms() > deadline {
            return Err(T3Error::new(Code::Failed, "The tutor took longer than 15 minutes. Try again."));
        }
    }
    let (reply, _) = app.t3.reply(&tid, run.as_deref())?;
    if reply.is_empty() {
        return Err(T3Error::new(Code::Failed, "The tutor finished without replying. Open the thread in T3 Code to see why."));
    }
    record_reply(app, thread_id, &reply)
}

/// The project a deep dive on `focus` runs inside (the profile's `deepDive.projects`): the first whose words the
/// focus names, else the first with no words, else none (a scratch thread).
fn deep_dive_project(focus: &str) -> Option<&'static Value> {
    deep_dive_pick(content::profile().get("deepDive").get("projects").arr()?, focus)
}

fn deep_dive_pick<'a>(projects: &'a [Value], focus: &str) -> Option<&'a Value> {
    let lower = focus.to_lowercase();
    let words = |p: &Value| -> Vec<String> { p.get("words").arr().into_iter().flatten().filter_map(|w| w.str()).map(str::to_lowercase).collect() };
    projects
        .iter()
        .find(|p| words(p).iter().any(|w| lower.split(|c: char| !c.is_alphanumeric() && c != '_').any(|x| x == w) || ends_word(focus, w)))
        .or_else(|| projects.iter().find(|p| words(p).is_empty()))
}

/// `/<word>\b/i`: the word followed by a word boundary anywhere in the text.
fn ends_word(text: &str, word: &str) -> bool {
    let lower = text.to_lowercase();
    let b = lower.as_bytes();
    let mut from = 0;
    while let Some(p) = lower[from..].find(word) {
        let end = from + p + word.len();
        if end == b.len() || !(b[end].is_ascii_alphanumeric() || b[end] == b'_') {
            return true;
        }
        from += p + 1;
    }
    false
}

// ---------- requests ----------

struct HttpError(u16, String);

fn read_json(req: &Request, limit: usize) -> Result<Value, HttpError> {
    // JSON only: forms and text/plain "simple" requests from other sites are refused before reading.
    let ct = req.header("content-type").unwrap_or("").to_ascii_lowercase();
    let ok = ct.strip_prefix("application/json").is_some_and(|rest| rest.is_empty() || !rest.starts_with(|c: char| c.is_ascii_alphanumeric() || c == '_'));
    if !ok {
        return Err(HttpError(415, "Expected application/json".into()));
    }
    if req.body.len() > limit {
        return Err(HttpError(413, "Body too large".into()));
    }
    let text = String::from_utf8_lossy(&req.body);
    if text.is_empty() {
        return Ok(obj![]);
    }
    json::parse(&text).map_err(|_| HttpError(400, "Invalid JSON".into()))
}

fn t3_response(e: T3Error) -> Response {
    let status = match e.code {
        Code::Offline => 503,
        Code::Unauthorized => 401,
        Code::Failed => 502,
    };
    Response::json(status, &obj![("error", e.message.as_str()), ("code", e.code_name())])
}

/// A number from the query as `Number(x) || fallback` reads it.
fn number_or(v: Option<&str>, fallback: f64) -> f64 {
    match v {
        None => fallback,
        Some(s) => {
            let t = s.trim();
            let n = if t.is_empty() { 0.0 } else { t.parse::<f64>().unwrap_or(f64::NAN) };
            if n == 0.0 || n.is_nan() { fallback } else { n }
        }
    }
}

fn concept_of(body: &Value) -> String {
    body.get("concept").str().unwrap_or("").to_string()
}

fn api(app: &Arc<App>, req: &Request) -> Result<Response, HttpError> {
    let path = req.path.as_str();
    let m = req.method.as_str();
    let seg: Vec<&str> = path.trim_start_matches('/').split('/').collect();
    let word = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
    let ok = |v: Value| Ok(Response::json(200, &v));
    let err = |s: u16, e: &str| Ok(Response::error(s, e));
    let fail = |e: rusqlite::Error| HttpError(500, e.to_string());

    match (m, seg.as_slice()) {
        ("GET", ["api", "health"]) => ok(obj![("ok", true), ("name", "SEL"), ("time", util::now_ms())]),

        ("GET", ["api", "events"]) => {
            let after = number_or(req.param("after"), 0.0);
            let limit = number_or(req.param("limit"), 2000.0).min(5000.0);
            let events = app.db.events_after(after as i64, limit as i64).map_err(fail)?;
            let cursor = events.last().and_then(|e| e.seq).map(|s| s as f64).unwrap_or(after.max(0.0));
            let more = events.len() as f64 == limit;
            ok(obj![("events", events.iter().map(Envelope::to_value).collect::<Vec<_>>()), ("cursor", cursor), ("more", more)])
        }

        ("POST", ["api", "events"]) => {
            let body = read_json(req, 5_000_000)?;
            let list: Vec<Envelope> = body
                .get("events")
                .arr()
                .into_iter()
                .flatten()
                .filter(|x| {
                    x.get("id").str().is_some_and(|id| id.encode_utf16().count() < 200) && x.get("device").str().is_some() && x.get("at").num().is_some_and(f64::is_finite) && events::is_valid(x.get("e"))
                })
                .map(|x| Envelope { seq: None, id: x.text("id").into(), device: x.text("device").into(), at: x.get("at").num().unwrap(), e: x.get("e").clone() })
                .collect();
            if list.len() > 1000 {
                return err(413, "Send at most 1000 events at a time");
            }
            let stored = app.db.put_events(&list).map_err(fail)?;
            ok(obj![("stored", stored), ("cursor", app.db.cursor().map_err(fail)?)])
        }

        ("GET", ["api", "pairing"]) => {
            if !req.loopback() {
                return err(403, "Open SEL on the server's own machine to see pairing details.");
            }
            ok(obj![("token", app.token.as_str()), ("urls", app.lan_urls().into_iter().map(Value::from).collect::<Vec<_>>())])
        }

        ("GET", ["api", "tutor", "status"]) => {
            let mut s = app.t3.status();
            s.set("modes", tutor::modes_value());
            ok(s)
        }

        ("GET", ["api", "tutor", "models"]) => {
            let models = if app.t3.has_oauth() { app.t3.models().unwrap_or_else(|_| app.t3.local_models()) } else { app.t3.local_models() };
            ok(obj![("models", models), ("default", obj![("instanceId", app.default_model.0.as_str()), ("model", app.default_model.1.as_str())])])
        }

        ("POST", ["api", "tutor", "connect"]) => {
            if !req.loopback() {
                return err(403, &format!("Connect T3 from a browser on the server's own machine (http://localhost:{}).", app.port));
            }
            match app.t3.authorize_url() {
                Ok(url) => ok(obj![("url", url)]),
                Err(e) => Ok(t3_response(e)),
            }
        }

        ("POST", ["api", "tutor", "disconnect"]) => {
            if !req.loopback() {
                return err(403, "Disconnect from the server's own machine.");
            }
            app.t3.disconnect();
            ok(obj![("ok", true)])
        }

        ("GET", ["api", "tutor", "threads"]) => ok(obj![("threads", app.db.threads().map_err(fail)?)]),

        ("POST", ["api", "tutor", "threads"]) => {
            let body = read_json(req, 20_000)?;
            remember_about(app, &body);
            let mode = body.get("mode").str().filter(|m| tutor::is_mode(m)).unwrap_or("chat").to_string();
            let focus = grade::js_slice(body.text("focus"), 300).to_string();
            let model = body.get("model").obj().map(|_| body.get("model").to_json());
            let id = util::uuid();
            app.db.create_thread(&id, &tutor::thread_title(&mode, &focus), &mode, &focus, model.as_deref(), util::now_ms()).map_err(fail)?;
            if mode != "chat" {
                app.running.lock().unwrap().insert(id.clone());
                let (a, t) = (app.clone(), id.clone());
                std::thread::spawn(move || run_turn(a, t, String::new()));
            }
            ok(obj![("thread", app.db.thread(&id).map_err(fail)?)])
        }

        ("GET", ["api", "tutor", "threads", id]) if word(id) => {
            let Some(thread) = app.db.thread(id).map_err(fail)? else { return err(404, "No such thread") };
            let after = number_or(req.param("after"), 0.0) as i64;
            ok(obj![("thread", thread), ("messages", app.db.messages(id, after).map_err(fail)?)])
        }

        ("POST", ["api", "tutor", "threads", id, "messages"]) if word(id) => {
            if app.db.thread(id).map_err(fail)?.is_none() {
                return err(404, "No such thread");
            }
            if app.running.lock().unwrap().contains(*id) {
                return err(409, "The tutor is still answering.");
            }
            let body = read_json(req, 100_000)?;
            remember_about(app, &body);
            let clean = body.text("text").trim().to_string();
            if clean.is_empty() {
                return err(400, "Empty message");
            }
            let st = app.t3.status();
            if st.get("running").bool() != Some(true) {
                return err(503, "T3 Code is not running on the server's machine.");
            }
            if st.get("connected").bool() != Some(true) {
                return err(401, "Connect SEL to T3 Code in Settings first.");
            }
            app.db.add_message(id, "user", &clean, util::now_ms(), None).map_err(fail)?;
            app.running.lock().unwrap().insert(id.to_string());
            let (a, t) = (app.clone(), id.to_string());
            std::thread::spawn(move || run_turn(a, t, clean));
            ok(obj![("ok", true)])
        }

        ("DELETE", ["api", "tutor", "threads", id]) if word(id) => {
            app.db.remove_thread(id).map_err(fail)?;
            ok(obj![("ok", true)])
        }

        ("POST", ["api", "grade"]) => {
            let body = read_json(req, 20_000)?;
            match grade::read_ask(&body) {
                Err(e) => err(400, &e),
                Ok(ask) => match app.grades.start(ask) {
                    Some(id) => ok(obj![("id", id)]),
                    None => err(429, "Too many answers are being checked"),
                },
            }
        }

        ("GET", ["api", "grade", id]) if word(id) => match app.grades.get(id) {
            Some(v) => ok(v.to_value()),
            None => err(404, "No such grade"),
        },

        ("POST", ["api", "problems", "warm"]) => {
            let body = read_json(req, 2_000)?;
            match app.problems.warm(&concept_of(&body)) {
                Ok(stocked) => ok(obj![("ok", true), ("stocked", stocked)]),
                Err(e) => err(400, &e),
            }
        }

        ("POST", ["api", "problems"]) => {
            let body = read_json(req, 2_000)?;
            match app.problems.start(&concept_of(&body)) {
                Ok(id) => ok(obj![("id", id)]),
                Err(e) => err(if e == "Too many problems are being written" { 429 } else { 400 }, &e),
            }
        }

        ("GET", ["api", "problems", id]) if word(id) => match app.problems.get(id) {
            Some(v) => ok(v.to_value()),
            None => err(404, "No such problem"),
        },

        _ => err(404, "Not found"),
    }
}

/// The learner summary the web app sends with tutor requests, kept for the next intro.
fn remember_about(app: &App, body: &Value) {
    if let Some(a) = body.get("about").str()
        && !a.trim().is_empty()
    {
        app.db.set("tutor.about", grade::js_slice(a.trim(), 4000));
    }
}

fn oauth_callback(app: &App, req: &Request) -> Response {
    if !req.loopback() {
        return Response::html(403, "<p>Sign-in must finish on this machine.</p>");
    }
    if let Some(e) = req.param("error") {
        let clean: String = e.chars().filter(|c| !"<>&".contains(*c)).collect();
        return Response::html(400, &format!("<p>T3 sign-in was not approved ({clean}). <a href=\"/\">Back to SEL</a></p>"));
    }
    match app.t3.finish_auth(req.param("code").unwrap_or(""), req.param("state").unwrap_or("")) {
        Ok(()) => Response::html(302, "").with("location", "/?connected=t3"),
        Err(e) => t3_response(e),
    }
}

fn pair(app: &App, req: &Request) -> Response {
    let token = req.param("token").unwrap_or("");
    if !util::same_secret(token.as_bytes(), app.token.as_bytes()) {
        return Response::html(403, "<p>Invalid pairing link.</p>");
    }
    Response::html(302, "").with("location", "/").with("set-cookie", &format!("sel_token={}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax", util::url_encode(token)))
}

// ---------- the web app ----------

fn content_type(ext: &str) -> &'static str {
    match ext {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "svg" => "image/svg+xml",
        "ttf" => "font/ttf",
        "woff2" => "font/woff2",
        "webmanifest" => "application/manifest+json",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn serve_static(app: &App, req: &Request) -> Response {
    if !app.web.join("index.html").exists() {
        return Response::html(503, "<p>The web app has not been built yet. Run <code>cargo build --release</code> in the checkout.</p>");
    }
    let path = util::url_decode(&req.path);
    let Some(mut file) = safe_join(&app.web, &path) else { return Response::html(403, "Forbidden") };
    let has_ext = |p: &Path| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.rfind('.').is_some_and(|i| i > 0));
    if !file.is_file() {
        // A missing part of the app is an error (an open page asking for a file an older build had); any other
        // address is a place inside the app, which the page itself resolves.
        if has_ext(&file) {
            return Response::html(404, "Not found");
        }
        file = app.web.join("index.html");
    }
    let Ok(meta) = std::fs::metadata(&file) else { return Response::html(404, "Not found") };
    let modified = meta.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_nanos()).unwrap_or(0);
    let etag = format!("\"{:x}-{:x}\"", meta.len(), modified);
    let ext = file.extension().and_then(|e| e.to_str()).unwrap_or("");
    // Files keep their names from build to build, so every one is checked again (a 304 when unchanged).
    if req.header("if-none-match") == Some(etag.as_str()) {
        return Response { status: 304, headers: vec![("etag".into(), etag), ("cache-control".into(), "no-cache".into())], body: vec![] };
    }
    match std::fs::read(&file) {
        Ok(body) => Response::new(200, content_type(ext), body).with("cache-control", "no-cache").with("etag", &etag),
        Err(_) => Response::html(404, "Not found"),
    }
}

fn handle(app: &Arc<App>, req: Request) -> Response {
    if !app.allowed_host(req.header("host")) {
        return Response::error(421, "Unknown host");
    }
    if req.method != "GET" && req.method != "HEAD" && !app.same_origin(&req) {
        return Response::error(403, "Cross-site request blocked");
    }
    let path = req.path.clone();
    if path.starts_with("/api/") || path == "/oauth/t3/callback" {
        if !path.starts_with("/api/health") && path != "/oauth/t3/callback" && !app.authorized(&req) {
            return Response::error(401, "Pair this device with the SEL server first.");
        }
        if path == "/oauth/t3/callback" {
            return if req.method == "GET" { oauth_callback(app, &req) } else { Response::error(404, "Not found") };
        }
        return match api(app, &req) {
            Ok(r) => r,
            Err(HttpError(s, m)) => Response::error(s, &m),
        };
    }
    if path == "/pair" {
        return pair(app, &req);
    }
    if req.method != "GET" && req.method != "HEAD" {
        return Response::error(405, "Method not allowed");
    }
    serve_static(app, &req)
}

fn main() {
    // Two maintenance commands; anything else starts the server.
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("confidential-check") => std::process::exit(confidential::run_check(&config::root())),
        Some("confidential-hash") => {
            for term in &args[1..] {
                println!("{}", confidential::term_line(term));
            }
            return;
        }
        _ => {}
    }
    let port = config::port();
    let data = config::data_dir();
    std::fs::create_dir_all(&data).unwrap_or_else(|e| panic!("cannot make the data folder {}: {e}", data.display()));
    let db = Arc::new(Db::open(&data.join("sel.db")).unwrap_or_else(|e| panic!("cannot open {}: {e}", data.join("sel.db").display())));
    // The curriculum is read now, so a broken content file stops the server at once rather than on a request.
    let c = content::get();

    let token = db.get("access.token").unwrap_or_else(|| {
        let t = util::base64url(&util::random_bytes(18));
        db.set("access.token", &t);
        t
    });

    let grader = grade::grader(
        grade::GraderConfig {
            url: config::var("SEL_GRADER_URL", "http://127.0.0.1:8317/v1/responses"),
            key_file: config::key_file("SEL_GRADER_KEY_FILE"),
            model: config::var("SEL_GRADER_MODEL", "gpt-6-luna"),
            effort: config::var("SEL_GRADER_EFFORT", "high"),
            timeout: Duration::from_secs(20),
        },
        grade::curl_post(),
    );
    let ask = claude::create(claude::ClaudeConfig {
        base_url: config::var("SEL_CLAUDE_URL", "http://127.0.0.1:8317"),
        key_file: config::key_file("SEL_CLAUDE_KEY_FILE"),
        model: config::var("SEL_PROBLEM_MODEL", "claude-fable-5-2"),
        effort: config::var("SEL_PROBLEM_EFFORT", "high"),
        timeout: Duration::from_secs(240),
    });
    let daily = config::var("SEL_PROBLEM_DAILY", "80").parse::<f64>().ok().filter(|n| n.fract() == 0.0 && *n >= 1.0).map(|n| n as i64).unwrap_or(80);
    let kv: Arc<dyn Kv> = db.clone();
    let problems = problems::Problems::new(problems::threaded(ask), kv, Arc::new(util::now_ms), daily);

    let app = Arc::new(App {
        t3: T3::new(db.clone(), port),
        db: db.clone(),
        grades: grade::Jobs::new(grader),
        problems,
        token,
        port,
        web: config::web_dir(),
        running: Mutex::default(),
        hostname: local_host_name(),
        addresses: Mutex::new((0, vec![])),
        default_model: (config::var("SEL_TUTOR_PROVIDER", "claudeProxy"), config::var("SEL_TUTOR_MODEL", "claude-opus-5-5")),
    });

    // Threads left "thinking" by an earlier run cannot be resumed reliably; mark them for a retry.
    for th in db.threads().unwrap_or_default() {
        if th.text("status") == "thinking" {
            let _ = db.update_thread(
                th.text("id"),
                ThreadPatch { status: Some("error"), error: Some(Some("The server restarted while the tutor was answering. Send your message again.".into())), ..Default::default() },
                util::now_ms(),
            );
        }
    }

    let ota = data.join("ota");
    let _ = std::fs::create_dir_all(&ota);
    ota::start(ota, config::ota_port());

    let listener = TcpListener::bind(("0.0.0.0", port)).unwrap_or_else(|e| panic!("cannot listen on port {port}: {e}"));
    println!("SEL server on http://localhost:{port}");
    println!("On your network: {}", app.lan_urls().join("  "));
    println!("Data: {}", data.display());
    println!("Web app: {}{}", app.web.display(), if app.web.join("index.html").exists() { "" } else { " (not built yet)" });
    println!("Curriculum: {} units", c.units.len());
    match config::personal_dir() {
        Some(d) => println!("Personal overlay: {}", d.display()),
        None => println!("Personal overlay: none (public sample content)"),
    }
    let handler = app.clone();
    http::serve(listener, Arc::new(move |req| handle(&handler, req)));
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A deep dive runs in the first project whose words the focus names, else the one with no words.
    #[test]
    fn deep_dive_picks_the_named_project_else_the_default() {
        let projects = json::parse(r#"[{"name":"APP","words":["app"],"dir":"~/APP"},{"name":"MAIN","words":[],"dir":"/srv/main"}]"#).unwrap();
        let p = projects.arr().unwrap();
        let pick = |f: &str| deep_dive_pick(p, f).map(|v| v.text("name").to_string());
        assert_eq!(pick("the APP sync layer").as_deref(), Some("APP"));
        assert_eq!(pick("app"), Some("APP".into()));
        assert_eq!(pick("the control plane"), Some("MAIN".into()));
        assert_eq!(pick(""), Some("MAIN".into()));
        assert_eq!(deep_dive_pick(&[], "app"), None);
    }
}

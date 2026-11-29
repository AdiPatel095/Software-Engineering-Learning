//! Bridge to T3 Code, so tutor chats run on the model providers configured there.
//!
//! - Discovery: T3 writes its local origin to ~/.t3/userdata/server-runtime.json.
//! - Without an OAuth token (the usual case) a turn goes through T3's own CLI, `~/.t3/bin/t3 thread start|send
//!   --wait --json`, with the message on standard input; it signs itself in, so nothing needs setting up.
//! - With one, through T3's MCP server (Streamable HTTP at {origin}/mcp, JSON-RPC over POST, through curl):
//!   standard MCP OAuth (dynamic client registration + PKCE S256), approved once on T3's connect page.
//!   Tools: t3_thread_launch / t3_thread_send / t3_thread_wait / t3_thread_read / t3_thread_interrupt /
//!   t3_project_list / orchestrator_capabilities. See docs/research/t3-bridge.md in the earlier app.

use std::collections::HashMap;
use std::io::Write as _;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::config;
use crate::db::{Db, Kv};
use crate::json::{self, Value};
use crate::obj;
use crate::util;

const SCOPES: &str = "orchestration:read orchestration:operate";

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Code {
    Offline,
    Unauthorized,
    Failed,
}

#[derive(Debug, Clone)]
pub struct T3Error {
    pub code: Code,
    pub message: String,
}

impl T3Error {
    pub fn new(code: Code, message: impl Into<String>) -> T3Error {
        T3Error { code, message: message.into() }
    }
    pub fn code_name(&self) -> &'static str {
        match self.code {
            Code::Offline => "offline",
            Code::Unauthorized => "unauthorized",
            Code::Failed => "failed",
        }
    }
}

type R<T> = Result<T, T3Error>;

fn t3_home() -> PathBuf {
    config::home().join(".t3")
}
fn cli() -> PathBuf {
    t3_home().join("bin").join("t3")
}
pub fn scratch_dir() -> PathBuf {
    t3_home().join("scratch")
}

fn pid_alive(pid: i64) -> bool {
    if PathBuf::from("/proc").exists() {
        return PathBuf::from(format!("/proc/{pid}")).exists();
    }
    Command::new("kill").args(["-0", &pid.to_string()]).stderr(Stdio::null()).status().is_ok_and(|s| s.success())
}

/// T3's origin when it is running here.
pub fn origin() -> Option<String> {
    let text = std::fs::read_to_string(t3_home().join("userdata").join("server-runtime.json")).ok()?;
    let rt = json::parse(&text).ok()?;
    if let Some(pid) = rt.get("pid").num()
        && pid != 0.0
        && !pid_alive(pid as i64)
    {
        return None;
    }
    rt.get("origin").str().map(String::from)
}

pub struct T3 {
    db: Arc<Db>,
    callback: String,
    pending_auth: Mutex<HashMap<String, (String, i64)>>,
    /// The MCP session: (origin, token, session id).
    session: Mutex<Option<(String, String, Option<String>)>>,
    next_id: Mutex<i64>,
}

/// One tutor turn's answer from the CLI.
pub struct CliReply {
    pub thread_id: String,
    pub status: Option<String>,
    pub reply: Option<String>,
    pub error: Option<String>,
}

impl T3 {
    pub fn new(db: Arc<Db>, port: u16) -> T3 {
        T3 { db, callback: format!("http://127.0.0.1:{port}/oauth/t3/callback"), pending_auth: Mutex::default(), session: Mutex::default(), next_id: Mutex::new(0) }
    }

    /// The stored token, when it has not expired: (access token, expiry, origin).
    fn token(&self) -> Option<(String, i64, String)> {
        let t = json::parse(&self.db.get("t3.token")?).ok()?;
        let exp = t.get("expires_at").num()? as i64;
        (exp > util::now_ms()).then(|| (t.text("access_token").to_string(), exp, t.text("origin").to_string()))
    }

    pub fn has_oauth(&self) -> bool {
        self.token().is_some_and(|(_, _, o)| Some(o) == origin())
    }

    pub fn status(&self) -> Value {
        let o = origin();
        let t = self.token();
        let oauth = t.as_ref().is_some_and(|(_, _, to)| Some(to) == o.as_ref());
        obj![
            ("running", o.is_some()),
            ("origin", o),
            ("connected", oauth || cli().exists()),
            ("oauth", oauth),
            ("expiresAt", t.map(|(_, e, _)| e)),
        ]
    }

    // ---------- the CLI ----------

    fn run_cli(&self, args: &[String], stdin: &str, timeout: Duration) -> R<Value> {
        let mut child = Command::new(cli()).args(args).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(|e| T3Error::new(Code::Failed, format!("t3 {}: {e}", args[1])))?;
        if let Some(mut s) = child.stdin.take() {
            let _ = s.write_all(stdin.as_bytes());
        }
        // A turn may take a long time; a watchdog stops it at the timeout.
        let pid = child.id();
        let done = Arc::new(Mutex::new(false));
        let flag = done.clone();
        std::thread::spawn(move || {
            std::thread::sleep(timeout);
            if !*flag.lock().unwrap() {
                let _ = Command::new("kill").arg(pid.to_string()).status();
            }
        });
        let out = child.wait_with_output().map_err(|e| T3Error::new(Code::Failed, format!("t3 {}: {e}", args[1])))?;
        *done.lock().unwrap() = true;
        let stdout = String::from_utf8_lossy(&out.stdout);
        let stderr = String::from_utf8_lossy(&out.stderr);
        let parsed = if stdout.trim().is_empty() { None } else { json::parse(stdout.trim()).ok() };
        let code = out.status.code();
        if let Some(v) = parsed
            && matches!(code, Some(0 | 1 | 2))
        {
            return Ok(v);
        }
        let lower = stderr.to_lowercase();
        let why = if stderr.trim().is_empty() { "no output".to_string() } else { stderr.trim().to_string() };
        Err(T3Error::new(if lower.contains("not running") || lower.contains("unreachable") { Code::Offline } else { Code::Failed }, format!("t3 {}: {}", args[1], crate::grade::js_slice(&why, 300))))
    }

    /// One tutor turn through the CLI: start (a new thread) or send, waiting for the reply.
    pub fn cli_turn(&self, thread_id: Option<&str>, project: &str, title: &str, message: &str, model: Option<(&str, &str)>) -> R<CliReply> {
        let timeout = Duration::from_secs(20 * 60);
        let mut args: Vec<String> = vec!["thread".into()];
        match thread_id {
            Some(id) => args.extend(["send", "--wait", "--json", id, "-"].map(String::from)),
            None => {
                args.extend(["start", "--wait", "--json", "--title", title].map(String::from));
                if let Some((provider, m)) = model {
                    args.extend(["--provider", provider, "--model", m].map(String::from));
                }
                args.extend([project, "-"].map(String::from));
            }
        }
        let r = self.run_cli(&args, message, timeout)?;
        let opt = |k: &str| r.get(k).str().map(String::from);
        Ok(CliReply { thread_id: opt("threadId").unwrap_or_default(), status: opt("status"), reply: opt("reply"), error: opt("error") })
    }

    // ---------- OAuth ----------

    fn metadata(&self, origin: &str) -> R<Value> {
        let r = util::curl("GET", &format!("{origin}/.well-known/oauth-authorization-server"), &[("accept", "application/json")], None, Duration::from_secs(15)).map_err(|_| T3Error::new(Code::Failed, "T3 OAuth metadata: no answer"))?;
        if !(200..300).contains(&r.status) {
            return Err(T3Error::new(Code::Failed, format!("T3 OAuth metadata: HTTP {}", r.status)));
        }
        json::parse(&r.text()).map_err(|_| T3Error::new(Code::Failed, "T3 OAuth metadata: unreadable"))
    }

    fn registration(&self, origin: &str) -> R<(String, String)> {
        if let Some(raw) = self.db.get("t3.client")
            && let Ok(r) = json::parse(&raw)
            && r.text("origin") == origin
            && r.text("redirect_uri") == self.callback
        {
            return Ok((r.text("client_id").to_string(), r.text("redirect_uri").to_string()));
        }
        let meta = self.metadata(origin)?;
        let body = obj![
            ("client_name", "SEL — interview prep tutor"),
            ("redirect_uris", vec![Value::from(self.callback.as_str())]),
            ("grant_types", vec![Value::from("authorization_code")]),
            ("response_types", vec![Value::from("code")]),
            ("token_endpoint_auth_method", "none"),
            ("scope", SCOPES),
        ];
        let r = util::curl("POST", meta.text("registration_endpoint"), &[("content-type", "application/json")], Some(body.to_json().as_bytes()), Duration::from_secs(15))
            .map_err(|_| T3Error::new(Code::Failed, "T3 client registration: no answer"))?;
        if !(200..300).contains(&r.status) {
            return Err(T3Error::new(Code::Failed, format!("T3 client registration: HTTP {} {}", r.status, r.text())));
        }
        let id = json::parse(&r.text()).ok().and_then(|v| v.get("client_id").str().map(String::from)).ok_or_else(|| T3Error::new(Code::Failed, "T3 client registration: no client id"))?;
        self.db.set("t3.client", &obj![("client_id", id.as_str()), ("redirect_uri", self.callback.as_str()), ("origin", origin)].to_json());
        Ok((id, self.callback.clone()))
    }

    /// Starts the OAuth flow; the T3 approval address to open in a browser on this machine.
    pub fn authorize_url(&self) -> R<String> {
        let origin = origin().ok_or_else(|| T3Error::new(Code::Offline, "T3 Code is not running on this machine."))?;
        let (client_id, redirect) = self.registration(&origin)?;
        let meta = self.metadata(&origin)?;
        let verifier = util::base64url(&util::random_bytes(32));
        let state = util::base64url(&util::random_bytes(16));
        let now = util::now_ms();
        {
            let mut p = self.pending_auth.lock().unwrap();
            p.insert(state.clone(), (verifier.clone(), now));
            p.retain(|_, (_, at)| now - *at <= 15 * 60_000);
        }
        let challenge = util::base64url(&util::sha256(verifier.as_bytes()));
        let resource = format!("{origin}/mcp");
        let q = util::form_encode(&[
            ("response_type", "code"),
            ("client_id", &client_id),
            ("redirect_uri", &redirect),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
            ("state", &state),
            ("scope", SCOPES),
            ("resource", &resource),
        ]);
        let base = meta.text("authorization_endpoint");
        Ok(format!("{base}{}{q}", if base.contains('?') { "&" } else { "?" }))
    }

    /// The OAuth redirect: trades the code for a token.
    pub fn finish_auth(&self, code: &str, state: &str) -> R<()> {
        let (verifier, _) = self.pending_auth.lock().unwrap().remove(state).ok_or_else(|| T3Error::new(Code::Failed, "Unknown or expired sign-in attempt. Start again from SEL settings."))?;
        let origin = origin().ok_or_else(|| T3Error::new(Code::Offline, "T3 Code stopped running during sign-in."))?;
        let (client_id, redirect) = self.registration(&origin)?;
        let meta = self.metadata(&origin)?;
        let resource = format!("{origin}/mcp");
        let body = util::form_encode(&[("grant_type", "authorization_code"), ("code", code), ("redirect_uri", &redirect), ("client_id", &client_id), ("code_verifier", &verifier), ("resource", &resource)]);
        let r = util::curl("POST", meta.text("token_endpoint"), &[("content-type", "application/x-www-form-urlencoded")], Some(body.as_bytes()), Duration::from_secs(15))
            .map_err(|_| T3Error::new(Code::Failed, "T3 token exchange: no answer"))?;
        if !(200..300).contains(&r.status) {
            return Err(T3Error::new(Code::Failed, format!("T3 token exchange: HTTP {} {}", r.status, r.text())));
        }
        let b = json::parse(&r.text()).map_err(|_| T3Error::new(Code::Failed, "T3 token exchange: unreadable"))?;
        let expires = util::now_ms() + (b.get("expires_in").num().unwrap_or(30.0 * 86400.0) * 1000.0) as i64;
        self.db.set("t3.token", &obj![("access_token", b.text("access_token")), ("expires_at", expires), ("origin", origin.as_str())].to_json());
        *self.session.lock().unwrap() = None;
        Ok(())
    }

    pub fn disconnect(&self) {
        self.db.del("t3.token");
        *self.session.lock().unwrap() = None;
    }

    /// Models from T3's local settings and model manifest (no sign-in needed).
    pub fn local_models(&self) -> Value {
        let read = |f: &str| std::fs::read_to_string(t3_home().join("userdata").join(f)).ok().and_then(|t| json::parse(&t).ok());
        let (Some(settings), Some(manifest)) = (read("settings.json"), read("model-manifest.json")) else { return Value::Arr(vec![]) };
        let mut out = Vec::new();
        for (id, inst) in settings.get("providerInstances").obj().into_iter().flatten() {
            let (true, Some(driver)) = (inst.get("enabled").bool() == Some(true), inst.get("driver").str()) else { continue };
            let m = manifest.get("manifest");
            let names: HashMap<&str, &str> =
                m.get("providers").get(driver).get("models").arr().into_iter().flatten().map(|x| (x.text("slug"), x.get("name").str().unwrap_or(x.text("slug")))).collect();
            for slug in m.get("currentModels").get(driver).arr().into_iter().flatten().filter_map(Value::str) {
                out.push(obj![("instanceId", id.as_str()), ("provider", inst.get("displayName").str().unwrap_or(id)), ("model", slug), ("label", *names.get(slug).unwrap_or(&slug))]);
            }
        }
        Value::Arr(out)
    }

    // ---------- MCP ----------

    fn rpc_id(&self) -> i64 {
        let mut n = self.next_id.lock().unwrap();
        *n += 1;
        *n
    }

    /// One JSON-RPC POST to {origin}/mcp; the answer's result (JSON or an SSE stream of messages).
    fn post(&self, origin: &str, token: &str, session: Option<&str>, body: &Value, timeout: Duration) -> Result<(Option<String>, Option<Value>), String> {
        let auth = format!("Bearer {token}");
        let mut headers = vec![("content-type", "application/json"), ("accept", "application/json, text/event-stream"), ("authorization", auth.as_str()), ("mcp-protocol-version", "2025-06-18")];
        if let Some(s) = session {
            headers.push(("mcp-session-id", s));
        }
        let r = util::curl("POST", &format!("{origin}/mcp"), &headers, Some(body.to_json().as_bytes()), timeout).map_err(|e| match e {
            util::NoReply::Failed(m) | util::NoReply::Spawn(m) => m,
        })?;
        if r.status == 401 || r.status == 403 {
            return Err(format!("HTTP {} unauthorized", r.status));
        }
        if r.status == 404 && session.is_some() {
            return Err("session expired".into());
        }
        if !(200..300).contains(&r.status) {
            return Err(format!("HTTP {} {}", r.status, crate::grade::js_slice(&r.text(), 200)));
        }
        let sid = r.header("mcp-session-id").map(String::from);
        let text = r.text();
        let want = body.get("id").num();
        let mut found = None;
        if r.header("content-type").is_some_and(|c| c.contains("text/event-stream")) {
            for chunk in text.split("\n\n") {
                let data: Vec<&str> = chunk.lines().filter_map(|l| l.strip_prefix("data:")).map(|d| d.strip_prefix(' ').unwrap_or(d)).collect();
                if let Ok(v) = json::parse(&data.join("\n"))
                    && v.get("id").num() == want
                {
                    found = Some(v);
                }
            }
        } else if !text.trim().is_empty() {
            found = json::parse(&text).ok();
        }
        if let Some(e) = found.as_ref().map(|f| f.get("error")).filter(|e| !e.is_null()) {
            return Err(e.get("message").str().unwrap_or("MCP error").to_string());
        }
        Ok((sid, found.map(|f| f.get("result").clone())))
    }

    fn connect(&self) -> R<(String, String, Option<String>)> {
        let origin = origin().ok_or_else(|| T3Error::new(Code::Offline, "T3 Code is not running on this machine."))?;
        let (token, _, token_origin) = self.token().filter(|t| t.2 == origin).ok_or_else(|| T3Error::new(Code::Unauthorized, "SEL is not connected to T3 Code yet."))?;
        let _ = token_origin;
        if let Some(s) = self.session.lock().unwrap().as_ref()
            && s.0 == origin
            && s.1 == token
        {
            return Ok(s.clone());
        }
        let init = obj![
            ("jsonrpc", "2.0"),
            ("id", self.rpc_id()),
            ("method", "initialize"),
            ("params", obj![("protocolVersion", "2025-06-18"), ("capabilities", obj![]), ("clientInfo", obj![("name", "sel-tutor"), ("version", "1.0.0")])]),
        ];
        let (sid, _) = self.post(&origin, &token, None, &init, Duration::from_secs(30)).map_err(|m| self.failure("initialize", m, true))?;
        let note = obj![("jsonrpc", "2.0"), ("method", "notifications/initialized")];
        let _ = self.post(&origin, &token, sid.as_deref(), &note, Duration::from_secs(30));
        let s = (origin, token, sid);
        *self.session.lock().unwrap() = Some(s.clone());
        Ok(s)
    }

    fn failure(&self, name: &str, msg: String, connecting: bool) -> T3Error {
        *self.session.lock().unwrap() = None;
        let lower = msg.to_lowercase();
        if lower.contains("401") || lower.contains("unauthor") {
            self.db.del("t3.token");
            return T3Error::new(Code::Unauthorized, "T3 rejected the SEL connection. Connect again.");
        }
        if connecting {
            return T3Error::new(Code::Offline, format!("Cannot reach T3 Code: {msg}"));
        }
        T3Error::new(Code::Failed, format!("{name}: {msg}"))
    }

    /// Calls a T3 tool; its structured content.
    pub fn call(&self, name: &str, args: Value, timeout: Duration) -> R<Value> {
        let mut tries = 0;
        loop {
            tries += 1;
            let (origin, token, sid) = self.connect()?;
            let body = obj![("jsonrpc", "2.0"), ("id", self.rpc_id()), ("method", "tools/call"), ("params", obj![("name", name), ("arguments", args.clone())])];
            match self.post(&origin, &token, sid.as_deref(), &body, timeout) {
                Ok((_, Some(res))) => {
                    if res.get("isError").bool() == Some(true) {
                        let text: Vec<&str> = res.get("content").arr().into_iter().flatten().map(|c| c.text("text")).collect();
                        let text = text.join(" ");
                        return Err(T3Error::new(Code::Failed, format!("{name}: {}", if text.is_empty() { "T3 tool error" } else { &text })));
                    }
                    let sc = res.get("structuredContent");
                    return Ok(if sc.is_null() { obj![] } else { sc.clone() });
                }
                Ok((_, None)) => return Ok(obj![]),
                Err(m) if m == "session expired" && tries < 2 => {
                    *self.session.lock().unwrap() = None;
                }
                Err(m) => return Err(self.failure(name, m, false)),
            }
        }
    }

    pub fn models(&self) -> R<Value> {
        let caps = self.call("orchestrator_capabilities", obj![], Duration::from_secs(60))?;
        let mut out = Vec::new();
        for p in caps.get("providers").arr().into_iter().flatten() {
            let id = p.text("providerInstanceId");
            for m in p.get("models").arr().into_iter().flatten() {
                out.push(obj![("instanceId", id), ("provider", p.get("displayName").str().unwrap_or(id)), ("model", m.text("id")), ("label", m.get("label").str().unwrap_or(m.text("id")))]);
            }
        }
        Ok(Value::Arr(out))
    }

    /// The T3 project whose workspace root ends with `/<dir>` (CIT, SEL), for code-grounded deep dives.
    pub fn project_for(&self, dir: &str) -> R<Option<String>> {
        let r = self.call("t3_project_list", obj![("limit", 100i64)], Duration::from_secs(60))?;
        let suffix = format!("/{dir}");
        Ok(r.get("projects").arr().into_iter().flatten().find(|p| p.text("workspaceRoot").trim_end_matches('/').ends_with(&suffix)).map(|p| p.text("id").to_string()))
    }

    pub fn launch(&self, title: &str, message: &str, model: Option<(&str, &str)>, request_id: &str, project: Option<&str>) -> R<(String, Option<String>)> {
        let mut args = obj![("title", title), ("message", message)];
        match project {
            Some(p) => args.set("projectId", Value::from(p)),
            None => args.set("scratch", Value::Bool(true)),
        }
        args.set("runtimeMode", Value::from("approval-required"));
        args.set("clientRequestId", Value::from(request_id));
        if let Some((i, m)) = model {
            args.set("modelSelection", obj![("instanceId", i), ("model", m)]);
        }
        let r = self.call("t3_thread_launch", args, Duration::from_secs(120))?;
        Ok((r.text("threadId").to_string(), r.get("runId").str().map(String::from)))
    }

    pub fn send(&self, thread: &str, message: &str, request_id: &str) -> R<Option<String>> {
        let r = self.call("t3_thread_send", obj![("threadId", thread), ("message", message), ("mode", "queue"), ("clientRequestId", request_id)], Duration::from_secs(120))?;
        Ok(r.get("runId").str().map(String::from))
    }

    /// Waits for a run: (its run id, whether it timed out).
    pub fn wait(&self, thread: &str, run: Option<&str>, timeout_ms: i64) -> R<(Option<String>, bool)> {
        let mut args = obj![("threadId", thread)];
        if let Some(r) = run {
            args.set("runId", Value::from(r));
        }
        args.set("timeoutMs", Value::from(timeout_ms));
        let r = self.call("t3_thread_wait", args, Duration::from_millis(timeout_ms as u64 + 60_000))?;
        Ok((r.get("runId").str().map(String::from), r.get("timedOut").bool() == Some(true)))
    }

    /// The full text of the newest assistant message for a run (following truncation), and how many requests
    /// wait for an answer.
    pub fn reply(&self, thread: &str, run: Option<&str>) -> R<(String, i64)> {
        let r = self.call("t3_thread_read", obj![("threadId", thread), ("view", "messages"), ("limit", 30i64)], Duration::from_secs(60))?;
        let pending = r.get("thread").get("pendingRequestCount").num().unwrap_or(0.0) as i64;
        let items: Vec<&Value> = r.get("items").arr().into_iter().flatten().filter(|i| i.text("type") == "assistant_message" && run.is_none_or(|run| i.text("runId") == run)).collect();
        let Some(last) = items.last() else { return Ok((String::new(), pending)) };
        let mut text = last.text("text").to_string();
        let mut offset = last.get("nextTextOffset").num();
        let mut guard = 0;
        while last.get("textTruncated").bool() == Some(true) && offset.is_some() && guard < 20 {
            guard += 1;
            let more = self.call("t3_thread_read", obj![("threadId", thread), ("view", "messages"), ("itemId", last.text("itemId")), ("textOffset", offset.unwrap())], Duration::from_secs(60))?;
            let Some(it) = more.get("items").arr().and_then(|a| a.first()) else { break };
            let Some(t) = it.get("text").str().filter(|t| !t.is_empty()) else { break };
            text.push_str(t);
            offset = if it.get("textTruncated").bool() == Some(true) { it.get("nextTextOffset").num() } else { None };
        }
        Ok((text, pending))
    }

    pub fn interrupt(&self, thread: &str) -> R<()> {
        self.call("t3_thread_interrupt", obj![("threadId", thread)], Duration::from_secs(30)).map(|_| ())
    }
}

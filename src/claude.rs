//! The one place the server talks to Claude (spec docs/specs/rebuild-problems.md §4.1): one request through the
//! model proxy on this machine, answered as JSON in a given schema. It sends what the official SDK (1.8) sent
//! for `client.beta.messages.create`: `POST {base}/v1/messages`, the bearer key, `anthropic-version`, and the
//! server-side fallback beta. Through curl (util::curl): the key is read on each call and never appears in an
//! argument, a message, a log line or a response.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use crate::json::{self, Value};
use crate::obj;
use crate::util;

pub struct AskInput {
    pub system: String,
    pub user: String,
    pub schema: Value,
}

/// Parsed JSON from the model, or what failed.
pub type Ask = Arc<dyn Fn(&AskInput) -> Result<Value, String> + Send + Sync>;

pub struct ClaudeConfig {
    pub base_url: String,
    pub key_file: PathBuf,
    pub model: String,
    pub effort: String,
    pub timeout: Duration,
}

pub fn request_body(cfg: &ClaudeConfig, input: &AskInput) -> Value {
    obj![
        ("model", cfg.model.as_str()),
        ("max_tokens", 16000i64),
        ("system", input.system.as_str()),
        ("messages", vec![obj![("role", "user"), ("content", input.user.as_str())]]),
        ("output_config", obj![("effort", cfg.effort.as_str()), ("format", obj![("type", "json_schema"), ("schema", input.schema.clone())])]),
        ("fallbacks", "default"),
    ]
}

pub fn create(cfg: ClaudeConfig) -> Ask {
    Arc::new(move |input| {
        let key = std::fs::read_to_string(&cfg.key_file).map(|k| k.trim().to_string()).unwrap_or_default();
        if key.is_empty() {
            return Err("The writer's key is missing".into());
        }
        let auth = format!("Bearer {key}");
        let url = format!("{}/v1/messages", cfg.base_url.trim_end_matches('/'));
        let body = request_body(&cfg, input).to_json();
        let headers = [
            ("accept", "application/json"),
            ("content-type", "application/json"),
            ("anthropic-version", "2026-10-21"),
            ("anthropic-beta", "server-side-fallback-2026-07-01"),
            ("authorization", auth.as_str()),
        ];
        let reply = util::curl("POST", &url, &headers, Some(body.as_bytes()), cfg.timeout).map_err(|_| "The writer did not answer".to_string())?;
        if !(200..300).contains(&reply.status) {
            return Err(format!("The writer answered HTTP {}", reply.status));
        }
        let msg = json::parse(&reply.text()).map_err(|_| "The writer's answer could not be read".to_string())?;
        read_message(&msg)
    })
}

/// The JSON in a message's first text block.
pub fn read_message(msg: &Value) -> Result<Value, String> {
    match msg.text("stop_reason") {
        "refusal" => return Err("The writer declined".into()),
        "max_tokens" => return Err("The writer ran out of room".into()),
        _ => {}
    }
    let text = msg.get("content").arr().and_then(|c| c.iter().find(|b| b.text("type") == "text")).and_then(|b| b.get("text").str()).ok_or("The writer's answer could not be read")?;
    json::parse(text).map_err(|_| "The writer's answer could not be read".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_message() {
        let ok = obj![("stop_reason", "end_turn"), ("content", vec![obj![("type", "thinking")], obj![("type", "text"), ("text", "{\"a\":1}")]])];
        assert_eq!(read_message(&ok).unwrap().to_json(), "{\"a\":1}");
        assert_eq!(read_message(&obj![("stop_reason", "refusal")]).unwrap_err(), "The writer declined");
        assert_eq!(read_message(&obj![("stop_reason", "max_tokens")]).unwrap_err(), "The writer ran out of room");
        assert_eq!(read_message(&obj![("content", Value::Arr(vec![]))]).unwrap_err(), "The writer's answer could not be read");
    }

    #[test]
    fn body_is_what_the_sdk_sent() {
        let cfg = ClaudeConfig { base_url: "http://x".into(), key_file: "k".into(), model: "claude-fable-5-2".into(), effort: "high".into(), timeout: Duration::from_secs(1) };
        let b = request_body(&cfg, &AskInput { system: "s".into(), user: "u".into(), schema: obj![("type", "object")] });
        assert_eq!(
            b.to_json(),
            r#"{"model":"claude-fable-5-2","max_tokens":16000,"system":"s","messages":[{"role":"user","content":"u"}],"output_config":{"effort":"high","format":{"type":"json_schema","schema":{"type":"object"}}},"fallbacks":"default"}"#
        );
    }
}

//! JSON with std only: a value type that keeps the order of an object's keys, a strict parser, and output that
//! matches JavaScript's `JSON.stringify` (the web app and the stored events were written by it).
//!
//! `parse_literal` also reads the curriculum's TypeScript object literals (`engine/content/**/*.ts`): unquoted
//! keys, single, double and backtick quotes, comments and trailing commas. See `content.rs`.

use std::fmt::Write as _;

#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<Value>),
    Obj(Vec<(String, Value)>),
}

pub static NULL: Value = Value::Null;

impl Value {
    pub fn get(&self, key: &str) -> &Value {
        match self {
            Value::Obj(fields) => fields.iter().find(|(k, _)| k == key).map(|(_, v)| v).unwrap_or(&NULL),
            _ => &NULL,
        }
    }
    pub fn has(&self, key: &str) -> bool {
        matches!(self, Value::Obj(fields) if fields.iter().any(|(k, _)| k == key))
    }
    pub fn str(&self) -> Option<&str> {
        match self {
            Value::Str(s) => Some(s),
            _ => None,
        }
    }
    pub fn num(&self) -> Option<f64> {
        match self {
            Value::Num(n) => Some(*n),
            _ => None,
        }
    }
    pub fn bool(&self) -> Option<bool> {
        match self {
            Value::Bool(b) => Some(*b),
            _ => None,
        }
    }
    pub fn arr(&self) -> Option<&Vec<Value>> {
        match self {
            Value::Arr(a) => Some(a),
            _ => None,
        }
    }
    pub fn obj(&self) -> Option<&Vec<(String, Value)>> {
        match self {
            Value::Obj(o) => Some(o),
            _ => None,
        }
    }
    pub fn is_null(&self) -> bool {
        matches!(self, Value::Null)
    }
    /// `x.field ?? ''` for a string field.
    pub fn text(&self, key: &str) -> &str {
        self.get(key).str().unwrap_or("")
    }
    /// Sets a key, keeping its place when it exists.
    pub fn set(&mut self, key: &str, v: Value) {
        if let Value::Obj(fields) = self {
            if let Some(f) = fields.iter_mut().find(|(k, _)| k == key) {
                f.1 = v;
            } else {
                fields.push((key.to_string(), v));
            }
        }
    }
    pub fn to_json(&self) -> String {
        let mut out = String::new();
        write_value(self, &mut out);
        out
    }
}

impl From<&str> for Value {
    fn from(s: &str) -> Self {
        Value::Str(s.to_string())
    }
}
impl From<String> for Value {
    fn from(s: String) -> Self {
        Value::Str(s)
    }
}
impl From<f64> for Value {
    fn from(n: f64) -> Self {
        Value::Num(n)
    }
}
impl From<i64> for Value {
    fn from(n: i64) -> Self {
        Value::Num(n as f64)
    }
}
impl From<usize> for Value {
    fn from(n: usize) -> Self {
        Value::Num(n as f64)
    }
}
impl From<bool> for Value {
    fn from(b: bool) -> Self {
        Value::Bool(b)
    }
}
impl<T: Into<Value>> From<Option<T>> for Value {
    fn from(o: Option<T>) -> Self {
        o.map(Into::into).unwrap_or(Value::Null)
    }
}
impl From<Vec<Value>> for Value {
    fn from(v: Vec<Value>) -> Self {
        Value::Arr(v)
    }
}

/// `obj![("a", 1.0), ("b", "x")]`: an object with keys in this order.
#[macro_export]
macro_rules! obj {
    ($(($k:expr, $v:expr)),* $(,)?) => {
        $crate::json::Value::Obj(vec![$(($k.to_string(), $crate::json::Value::from($v))),*])
    };
}

// ---------- output, as JSON.stringify writes it ----------

fn write_value(v: &Value, out: &mut String) {
    match v {
        Value::Null => out.push_str("null"),
        Value::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Value::Num(n) => out.push_str(&number(*n)),
        Value::Str(s) => write_str(s, out),
        Value::Arr(a) => {
            out.push('[');
            for (i, x) in a.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_value(x, out);
            }
            out.push(']');
        }
        Value::Obj(o) => {
            out.push('{');
            for (i, (k, x)) in o.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_str(k, out);
                out.push(':');
                write_value(x, out);
            }
            out.push('}');
        }
    }
}

/// A number the way JavaScript prints it: integers without a point, the shortest digits that read back the
/// same, exponents past 1e21 and under 1e-6. NaN and infinities are `null`, as in JSON.stringify.
pub fn number(n: f64) -> String {
    if !n.is_finite() {
        return "null".into();
    }
    if n == 0.0 {
        return "0".into();
    }
    let a = n.abs();
    if (1e-6..1e21).contains(&a) {
        return format!("{n}");
    }
    let s = format!("{n:e}");
    // Rust writes 1e21 and 1.5e-7; JavaScript writes 1e+21 and 1.5e-7.
    match s.split_once('e') {
        Some((m, e)) if !e.starts_with('-') => format!("{m}e+{e}"),
        _ => s,
    }
}

pub fn write_str(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{8}' => out.push_str("\\b"),
            '\u{c}' => out.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

#[cfg(test)]
pub fn quote(s: &str) -> String {
    let mut out = String::new();
    write_str(s, &mut out);
    out
}

// ---------- reading ----------

/// Strict JSON, as JSON.parse reads it.
pub fn parse(text: &str) -> Result<Value, String> {
    let mut p = Parser { s: text.as_bytes(), i: 0, loose: false, consts: None };
    p.ws()?;
    let v = p.value()?;
    p.ws()?;
    if p.i != p.s.len() {
        return Err(format!("unexpected text at {}", p.i));
    }
    Ok(v)
}

/// A JavaScript object or array literal starting at `text[at]` (no expressions, no `${}`); returns it and
/// where it ended. A bare name as a value is looked up in `consts` (a file's own `const NAME = ...`).
pub fn parse_literal(text: &str, at: usize, consts: Option<&std::collections::HashMap<String, Value>>) -> Result<(Value, usize), String> {
    let mut p = Parser { s: text.as_bytes(), i: at, loose: true, consts };
    p.ws()?;
    let v = p.value()?;
    Ok((v, p.i))
}

struct Parser<'a> {
    s: &'a [u8],
    i: usize,
    loose: bool,
    consts: Option<&'a std::collections::HashMap<String, Value>>,
}

impl Parser<'_> {
    fn err<T>(&self, what: &str) -> Result<T, String> {
        let line = self.s[..self.i.min(self.s.len())].iter().filter(|&&b| b == b'\n').count() + 1;
        Err(format!("{what} at line {line}"))
    }

    fn peek(&self) -> Option<u8> {
        self.s.get(self.i).copied()
    }

    fn ws(&mut self) -> Result<(), String> {
        loop {
            match self.peek() {
                Some(b' ' | b'\t' | b'\n' | b'\r') => self.i += 1,
                Some(b'/') if self.loose => match self.s.get(self.i + 1) {
                    Some(b'/') => {
                        while let Some(c) = self.peek() {
                            if c == b'\n' {
                                break;
                            }
                            self.i += 1;
                        }
                    }
                    Some(b'*') => {
                        self.i += 2;
                        while self.i + 1 < self.s.len() && !(self.s[self.i] == b'*' && self.s[self.i + 1] == b'/') {
                            self.i += 1;
                        }
                        self.i += 2;
                    }
                    _ => return Ok(()),
                },
                _ => return Ok(()),
            }
        }
    }

    fn value(&mut self) -> Result<Value, String> {
        match self.peek() {
            Some(b'{') => self.object(),
            Some(b'[') => self.array(),
            Some(b'"') => Ok(Value::Str(self.string(b'"')?)),
            Some(q @ (b'\'' | b'`')) if self.loose => Ok(Value::Str(self.string(q)?)),
            Some(b't') if self.s[self.i..].starts_with(b"true") => {
                self.i += 4;
                Ok(Value::Bool(true))
            }
            Some(b'f') if self.s[self.i..].starts_with(b"false") => {
                self.i += 5;
                Ok(Value::Bool(false))
            }
            Some(b'n') if self.s[self.i..].starts_with(b"null") => {
                self.i += 4;
                Ok(Value::Null)
            }
            Some(c) if c == b'-' || c.is_ascii_digit() || (self.loose && c == b'.') => self.number(),
            Some(c) if self.loose && (c.is_ascii_alphabetic() || c == b'_' || c == b'$') => {
                let start = self.i;
                while self.peek().is_some_and(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'$') {
                    self.i += 1;
                }
                let name = String::from_utf8_lossy(&self.s[start..self.i]).into_owned();
                match self.consts.and_then(|c| c.get(&name)) {
                    Some(v) => Ok(v.clone()),
                    None => self.err(&format!("unknown name {name}")),
                }
            }
            _ => self.err("expected a value"),
        }
    }

    fn object(&mut self) -> Result<Value, String> {
        self.i += 1;
        let mut fields = Vec::new();
        loop {
            self.ws()?;
            if self.peek() == Some(b'}') {
                if !fields.is_empty() && !self.loose {
                    return self.err("trailing comma");
                }
                self.i += 1;
                return Ok(Value::Obj(fields));
            }
            let key = match self.peek() {
                Some(b'"') => self.string(b'"')?,
                Some(q @ b'\'') if self.loose => self.string(q)?,
                Some(c) if self.loose && (c.is_ascii_alphanumeric() || c == b'_' || c == b'$') => {
                    let start = self.i;
                    while self.peek().is_some_and(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'$') {
                        self.i += 1;
                    }
                    String::from_utf8_lossy(&self.s[start..self.i]).into_owned()
                }
                _ => return self.err("expected a key"),
            };
            self.ws()?;
            if self.peek() != Some(b':') {
                return self.err("expected ':'");
            }
            self.i += 1;
            self.ws()?;
            let v = self.value()?;
            // A later duplicate key wins, in the first one's place, as in JavaScript.
            if let Some(f) = fields.iter_mut().find(|(k, _): &&mut (String, Value)| *k == key) {
                f.1 = v;
            } else {
                fields.push((key, v));
            }
            self.ws()?;
            match self.peek() {
                Some(b',') => self.i += 1,
                Some(b'}') => {
                    self.i += 1;
                    return Ok(Value::Obj(fields));
                }
                _ => return self.err("expected ',' or '}'"),
            }
        }
    }

    fn array(&mut self) -> Result<Value, String> {
        self.i += 1;
        let mut items = Vec::new();
        loop {
            self.ws()?;
            if self.peek() == Some(b']') {
                self.i += 1;
                return Ok(Value::Arr(items));
            }
            items.push(self.value()?);
            self.ws()?;
            match self.peek() {
                Some(b',') => {
                    self.i += 1;
                    if !self.loose {
                        self.ws()?;
                        if self.peek() == Some(b']') {
                            return self.err("trailing comma");
                        }
                    }
                }
                Some(b']') => {}
                _ => return self.err("expected ',' or ']'"),
            }
        }
    }

    fn number(&mut self) -> Result<Value, String> {
        let start = self.i;
        while self.peek().is_some_and(|c| c.is_ascii_digit() || matches!(c, b'-' | b'+' | b'.' | b'e' | b'E' | b'_')) {
            self.i += 1;
        }
        let text: String = String::from_utf8_lossy(&self.s[start..self.i]).replace('_', "");
        match text.parse::<f64>() {
            Ok(n) => Ok(Value::Num(n)),
            Err(_) => self.err("bad number"),
        }
    }

    fn string(&mut self, q: u8) -> Result<String, String> {
        self.i += 1;
        let mut out: Vec<u8> = Vec::new();
        loop {
            let Some(c) = self.peek() else { return self.err("unterminated string") };
            self.i += 1;
            if c == q {
                return String::from_utf8(out).map_err(|_| "bad UTF-8".to_string());
            }
            if c == b'\\' {
                let Some(e) = self.peek() else { return self.err("bad escape") };
                self.i += 1;
                match e {
                    b'"' => out.push(b'"'),
                    b'\\' => out.push(b'\\'),
                    b'/' => out.push(b'/'),
                    b'b' => out.push(8),
                    b'f' => out.push(12),
                    b'n' => out.push(b'\n'),
                    b'r' => out.push(b'\r'),
                    b't' => out.push(b'\t'),
                    b'u' => {
                        let cp = self.hex4()?;
                        let ch = if (0xD800..0xDC00).contains(&cp) && self.s[self.i..].starts_with(b"\\u") {
                            self.i += 2;
                            let lo = self.hex4()?;
                            char::from_u32(0x10000 + ((cp - 0xD800) << 10) + (lo.wrapping_sub(0xDC00) & 0x3FF)).unwrap_or('\u{FFFD}')
                        } else {
                            char::from_u32(cp).unwrap_or('\u{FFFD}')
                        };
                        let mut buf = [0u8; 4];
                        out.extend_from_slice(ch.encode_utf8(&mut buf).as_bytes());
                    }
                    b'\'' | b'`' | b'$' if self.loose => out.push(e),
                    b'\n' if self.loose => {}
                    _ if self.loose => out.push(e),
                    _ => return self.err("bad escape"),
                }
                continue;
            }
            if !self.loose && c < 0x20 {
                return self.err("control character in string");
            }
            if self.loose && q == b'`' && c == b'$' && self.peek() == Some(b'{') {
                return self.err("template expressions are not data");
            }
            out.push(c);
        }
    }

    fn hex4(&mut self) -> Result<u32, String> {
        let Some(h) = self.s.get(self.i..self.i + 4) else { return self.err("bad \\u escape") };
        let n = u32::from_str_radix(std::str::from_utf8(h).unwrap_or("x"), 16).or_else(|_| self.err("bad \\u escape"))?;
        self.i += 4;
        Ok(n)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_as_javascript_writes() {
        let text = r#"{"b":1,"a":[true,false,null,"x\n\"y\"",0.1,-2.5,1795964521630],"c":{}}"#;
        assert_eq!(parse(text).unwrap().to_json(), text);
        assert_eq!(number(1e21), "1e+21");
        assert_eq!(number(1.5e-7), "1.5e-7");
        assert_eq!(number(0.000001), "0.000001");
        assert_eq!(number(3.0), "3");
        assert_eq!(quote("é\u{1}"), "\"é\\u0001\"");
    }

    #[test]
    fn refuses_what_json_parse_refuses() {
        for bad in ["{a:1}", "[1,]", "{\"a\":1,}", "'x'", "01x", "\"\t\""] {
            assert!(parse(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn reads_typescript_literals() {
        let src = "export const X: T = {\n  id: 'a', // note\n  n: 2,\n  code: `line \\`one\\`\nline two`,\n  list: [\"q\", 'r',],\n};";
        let at = src.find("= {").unwrap() + 2;
        let (v, _) = parse_literal(src, at, None).unwrap();
        assert_eq!(v.text("id"), "a");
        assert_eq!(v.text("code"), "line `one`\nline two");
        assert_eq!(v.get("list").arr().unwrap().len(), 2);
    }
}

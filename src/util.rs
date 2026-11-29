//! Small things std does not have: random ids, SHA-256 and base64url (OAuth PKCE), New York local time,
//! URL encoding, a constant-time compare, and HTTP requests through `curl` (std has no TLS and no HTTP client).

use std::io::{Read, Write};
use std::process::{Command, Stdio};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

pub fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

/// Bytes from the system's random source.
pub fn random_bytes(n: usize) -> Vec<u8> {
    let mut buf = vec![0u8; n];
    if let Ok(mut f) = std::fs::File::open("/dev/urandom")
        && f.read_exact(&mut buf).is_ok()
    {
        return buf;
    }
    // No /dev/urandom: mix the clock and a counter through SHA-256. Never reached on Linux or macOS.
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let mut out = Vec::new();
    while out.len() < n {
        let seed = format!("{:?}{}{}", SystemTime::now(), COUNTER.fetch_add(1, Ordering::Relaxed), std::process::id());
        out.extend_from_slice(&sha256(seed.as_bytes()));
    }
    out.truncate(n);
    out
}

/// A version 4 UUID, as crypto.randomUUID() makes.
pub fn uuid() -> String {
    let mut b = random_bytes(16);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    let h: String = b.iter().map(|x| format!("{x:02x}")).collect();
    format!("{}-{}-{}-{}-{}", &h[0..8], &h[8..12], &h[12..16], &h[16..20], &h[20..32])
}

pub fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

pub fn base64url(data: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    for chunk in data.chunks(3) {
        let n = (chunk[0] as u32) << 16 | (*chunk.get(1).unwrap_or(&0) as u32) << 8 | *chunk.get(2).unwrap_or(&0) as u32;
        out.push(T[(n >> 18 & 63) as usize] as char);
        out.push(T[(n >> 12 & 63) as usize] as char);
        if chunk.len() > 1 {
            out.push(T[(n >> 6 & 63) as usize] as char);
        }
        if chunk.len() > 2 {
            out.push(T[(n & 63) as usize] as char);
        }
    }
    out
}

pub fn sha256(data: &[u8]) -> [u8; 32] {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    let mut msg = data.to_vec();
    let bits = (data.len() as u64).wrapping_mul(8);
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bits.to_be_bytes());
    for block in msg.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([block[4 * i], block[4 * i + 1], block[4 * i + 2], block[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ (!e & g);
            let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        for (x, y) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
            *x = x.wrapping_add(y);
        }
    }
    let mut out = [0u8; 32];
    for (i, x) in h.iter().enumerate() {
        out[4 * i..4 * i + 4].copy_from_slice(&x.to_be_bytes());
    }
    out
}

/// Equal without telling, by how long it takes, how much of the start matched.
pub fn same_secret(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

// ---------- URLs ----------

pub fn url_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Some(Ok(v)) = b.get(i + 1..i + 3).map(|h| u8::from_str_radix(std::str::from_utf8(h).unwrap_or("x"), 16)) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Query values: `+` is a space, as URLSearchParams reads them.
pub fn query_decode(s: &str) -> String {
    url_decode(&s.replace('+', " "))
}

/// Encodes everything but unreserved characters, as encodeURIComponent does (plus `!'()*`, which it keeps).
pub fn url_encode(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

/// `application/x-www-form-urlencoded`, as URLSearchParams writes it.
pub fn form_encode(pairs: &[(&str, &str)]) -> String {
    let enc = |s: &str| {
        let mut out = String::new();
        for b in s.bytes() {
            if b.is_ascii_alphanumeric() || b"-_.*".contains(&b) {
                out.push(b as char);
            } else if b == b' ' {
                out.push('+');
            } else {
                out.push_str(&format!("%{b:02X}"));
            }
        }
        out
    };
    pairs.iter().map(|(k, v)| format!("{}={}", enc(k), enc(v))).collect::<Vec<_>>().join("&")
}

// ---------- New York time ----------

/// Days since 1970-01-01 for a civil date (proleptic Gregorian).
pub fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

pub fn civil_from_days(z: i64) -> (i64, i64, i64) {
    let z = z + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m, d)
}

/// The offset of New York from UTC at `ms`, in hours: -4 in daylight time (second Sunday of March, 2 AM, to the
/// first Sunday of November, 2 AM), -5 otherwise. The US rules since 2007.
pub fn ny_offset_hours(ms: i64) -> i64 {
    let days = ms.div_euclid(86_400_000);
    let (y, _, _) = civil_from_days(days);
    // Sunday on or after a date: 1970-01-01 was a Thursday (weekday 4, Sunday 0).
    let sunday_on_or_after = |m: i64, d: i64| {
        let z = days_from_civil(y, m, d);
        let wd = (z + 4).rem_euclid(7);
        z + (7 - wd) % 7
    };
    let start = sunday_on_or_after(3, 8) * 86_400_000 + 7 * 3_600_000; // 2 AM EST is 7:00 UTC
    let end = sunday_on_or_after(11, 1) * 86_400_000 + 6 * 3_600_000; // 2 AM EDT is 6:00 UTC
    if ms >= start && ms < end { -4 } else { -5 }
}

/// The New York local date and time at `ms`: (year, month, day, hour, minute).
pub fn ny_parts(ms: i64) -> (i64, i64, i64, i64, i64) {
    let local = ms + ny_offset_hours(ms) * 3_600_000;
    let days = local.div_euclid(86_400_000);
    let (y, m, d) = civil_from_days(days);
    let rest = local.rem_euclid(86_400_000);
    (y, m, d, rest / 3_600_000, rest % 3_600_000 / 60_000)
}

/// `2026-11-29`, the New York day.
pub fn ny_day(ms: i64) -> String {
    let (y, m, d, _, _) = ny_parts(ms);
    format!("{y:04}-{m:02}-{d:02}")
}

/// `Nov 29, 2026, 9:05 AM`, as toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) writes it.
pub fn ny_medium(ms: i64) -> String {
    const MONTHS: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let (y, m, d, h, min) = ny_parts(ms);
    let (h12, ampm) = match h {
        0 => (12, "AM"),
        1..=11 => (h, "AM"),
        12 => (12, "PM"),
        _ => (h - 12, "PM"),
    };
    format!("{} {d}, {y}, {h12}:{min:02}\u{202f}{ampm}", MONTHS[(m - 1) as usize])
}

// ---------- HTTP through curl ----------

/// What a request through curl came back with.
pub struct Reply {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Reply {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.as_str())
    }
    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }
}

/// Why a request through curl got no reply at all.
#[derive(Debug)]
pub enum NoReply {
    /// curl could not be started.
    Spawn(String),
    /// No connection, a timeout or a broken reply (curl's message).
    Failed(String),
}

fn config_string(s: &str) -> String {
    let mut out = String::from("\"");
    for c in s.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// One request with the system's `curl`. Everything is passed on its standard input as a config file, so no
/// header (a bearer key), body or address ever appears in a process list.
pub fn curl(method: &str, url: &str, headers: &[(&str, &str)], body: Option<&[u8]>, timeout: Duration) -> Result<Reply, NoReply> {
    let mut config = String::new();
    config.push_str(&format!("url = {}\n", config_string(url)));
    config.push_str(&format!("request = {}\n", config_string(method)));
    for (k, v) in headers {
        config.push_str(&format!("header = {}\n", config_string(&format!("{k}: {v}"))));
    }
    if let Some(b) = body {
        config.push_str(&format!("data-binary = {}\n", config_string(&String::from_utf8_lossy(b))));
    }
    config.push_str("include\nsilent\nshow-error\n");
    config.push_str(&format!("max-time = {}\n", timeout.as_secs_f64().max(1.0)));
    let mut child = Command::new("curl")
        .args(["--config", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| NoReply::Spawn(e.to_string()))?;
    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(config.as_bytes());
    }
    let out = child.wait_with_output().map_err(|e| NoReply::Spawn(e.to_string()))?;
    if !out.status.success() {
        return Err(NoReply::Failed(String::from_utf8_lossy(&out.stderr).trim().to_string()));
    }
    parse_reply(&out.stdout).ok_or_else(|| NoReply::Failed("unreadable reply".into()))
}

/// Splits curl's `--include` output into the final status, its headers and the body.
fn parse_reply(raw: &[u8]) -> Option<Reply> {
    let mut rest = raw;
    loop {
        let end = rest.windows(4).position(|w| w == b"\r\n\r\n").map(|p| (p, 4)).or_else(|| rest.windows(2).position(|w| w == b"\n\n").map(|p| (p, 2)))?;
        let head = String::from_utf8_lossy(&rest[..end.0]).into_owned();
        let body = &rest[end.0 + end.1..];
        let mut lines = head.lines();
        let status_line = lines.next()?;
        let status: u16 = status_line.split_whitespace().nth(1)?.parse().ok()?;
        // Interim answers (100 Continue) come first; a proxy's "Connection established" too.
        if (100..200).contains(&status) || (status == 200 && status_line.to_ascii_lowercase().contains("connection established")) {
            rest = body;
            continue;
        }
        let headers = lines.filter_map(|l| l.split_once(':')).map(|(k, v)| (k.trim().to_string(), v.trim().to_string())).collect();
        return Some(Reply { status, headers, body: body.to_vec() });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_and_base64url() {
        assert_eq!(hex(&sha256(b"abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(hex(&sha256(b"")), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
        // RFC 7636 appendix B.
        assert_eq!(base64url(&sha256(b"dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
        assert_eq!(base64url(b"f"), "Zg");
        assert_eq!(base64url(b"fo"), "Zm8");
    }

    #[test]
    fn new_york_time() {
        // 2026-11-29 15:28 UTC is 10:28 AM EST; 2026-07-01 16:00 UTC is 12:00 PM EDT.
        let nov = days_from_civil(2026, 11, 29) * 86_400_000 + (15 * 60 + 28) * 60_000;
        assert_eq!(ny_parts(nov), (2026, 11, 29, 10, 28));
        assert_eq!(ny_medium(nov), "Nov 29, 2026, 10:28\u{202f}AM");
        let jul = days_from_civil(2026, 7, 1) * 86_400_000 + 16 * 3_600_000;
        assert_eq!(ny_parts(jul).3, 12);
        // The changes: 2026-03-08 7:00 UTC and 2026-11-01 6:00 UTC.
        let spring = days_from_civil(2026, 3, 8) * 86_400_000 + 7 * 3_600_000;
        assert_eq!(ny_offset_hours(spring - 1), -5);
        assert_eq!(ny_offset_hours(spring), -4);
        let fall = days_from_civil(2026, 11, 1) * 86_400_000 + 6 * 3_600_000;
        assert_eq!(ny_offset_hours(fall - 1), -4);
        assert_eq!(ny_offset_hours(fall), -5);
        // Just after midnight UTC is still the day before in New York.
        assert_eq!(ny_day(days_from_civil(2026, 11, 30) * 86_400_000 + 60_000), "2026-11-29");
    }

    #[test]
    fn url_coding() {
        assert_eq!(url_decode("a%20b%2Fc"), "a b/c");
        assert_eq!(query_decode("a+b"), "a b");
        assert_eq!(url_encode("a b/c"), "a%20b%2Fc");
        assert_eq!(form_encode(&[("a", "x y"), ("b", "/")]), "a=x+y&b=%2F");
        let id = uuid();
        assert_eq!(id.len(), 36);
        assert_eq!(&id[14..15], "4");
    }

    #[test]
    fn curl_replies_are_split() {
        let r = parse_reply(b"HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 502 Bad Gateway\r\nContent-Type: text/plain\r\nMcp-Session-Id: s1\r\n\r\nno").unwrap();
        assert_eq!(r.status, 502);
        assert_eq!(r.header("mcp-session-id"), Some("s1"));
        assert_eq!(r.text(), "no");
    }
}

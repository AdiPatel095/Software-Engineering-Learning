//! HTTP/1.1 on std::net: one thread per connection, keep-alive, bodies by Content-Length or chunked, and a
//! size limit on everything read. Enough for a browser and the iPhone talking to this one server.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{IpAddr, TcpListener, TcpStream};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use crate::json::Value;

/// The most a request body may be. Routes set lower limits of their own.
pub const BODY_MAX: usize = 6_000_000;
const HEAD_MAX: usize = 64 * 1024;

pub struct Request {
    pub method: String,
    pub path: String,
    pub query: Vec<(String, String)>,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
    pub remote: IpAddr,
}

impl Request {
    pub fn header(&self, name: &str) -> Option<&str> {
        self.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.as_str())
    }
    pub fn param(&self, name: &str) -> Option<&str> {
        self.query.iter().find(|(k, _)| k == name).map(|(_, v)| v.as_str())
    }
    pub fn loopback(&self) -> bool {
        match self.remote {
            IpAddr::V4(a) => a.is_loopback(),
            IpAddr::V6(a) => a.is_loopback() || a.to_ipv4_mapped().is_some_and(|v| v.is_loopback()),
        }
    }
}

pub struct Response {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: Vec<u8>,
}

impl Response {
    pub fn new(status: u16, content_type: &str, body: impl Into<Vec<u8>>) -> Response {
        Response { status, headers: vec![("content-type".into(), content_type.into())], body: body.into() }
    }
    /// JSON, never cached: what every API answer is.
    pub fn json(status: u16, v: &Value) -> Response {
        Response::new(status, "application/json", v.to_json()).with("cache-control", "no-store")
    }
    pub fn html(status: u16, body: &str) -> Response {
        Response::new(status, "text/html; charset=utf-8", body).with("cache-control", "no-store")
    }
    pub fn error(status: u16, message: &str) -> Response {
        Response::json(status, &crate::obj![("error", message)])
    }
    pub fn with(mut self, k: &str, v: &str) -> Response {
        self.headers.push((k.into(), v.into()));
        self
    }
}

fn reason(status: u16) -> &'static str {
    match status {
        200 => "OK",
        204 => "No Content",
        302 => "Found",
        304 => "Not Modified",
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        409 => "Conflict",
        413 => "Payload Too Large",
        415 => "Unsupported Media Type",
        421 => "Misdirected Request",
        429 => "Too Many Requests",
        500 => "Internal Server Error",
        502 => "Bad Gateway",
        503 => "Service Unavailable",
        _ => "",
    }
}

/// Serves on `addr` until the process ends; each request is answered by `handle`.
pub fn serve(listener: TcpListener, handle: Arc<dyn Fn(Request) -> Response + Send + Sync>) {
    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        let handle = handle.clone();
        thread::spawn(move || {
            let _ = connection(stream, &*handle);
        });
    }
}

enum Read_ {
    Request(Request),
    Closed,
    Bad(u16, &'static str),
}

fn connection(stream: TcpStream, handle: &dyn Fn(Request) -> Response) -> std::io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(75)))?;
    stream.set_nodelay(true)?;
    let remote = stream.peer_addr()?.ip();
    let mut reader = BufReader::new(stream.try_clone()?);
    let mut out = stream;
    loop {
        match read_request(&mut reader, remote) {
            Ok(Read_::Request(req)) => {
                let head_only = req.method == "HEAD";
                let close = req.header("connection").is_some_and(|c| c.eq_ignore_ascii_case("close"));
                let res = handle(req);
                write_response(&mut out, &res, head_only, close)?;
                if close {
                    return Ok(());
                }
            }
            Ok(Read_::Closed) => return Ok(()),
            Ok(Read_::Bad(status, message)) => {
                write_response(&mut out, &Response::error(status, message), false, true)?;
                return Ok(());
            }
            Err(_) => return Ok(()),
        }
    }
}

fn read_line(r: &mut impl BufRead, budget: &mut usize) -> std::io::Result<Option<String>> {
    let mut buf = Vec::new();
    let n = r.by_ref().take(*budget as u64 + 1).read_until(b'\n', &mut buf)?;
    if n == 0 {
        return Ok(None);
    }
    if n > *budget {
        return Err(std::io::Error::other("head too large"));
    }
    *budget -= n;
    while buf.last().is_some_and(|b| *b == b'\n' || *b == b'\r') {
        buf.pop();
    }
    Ok(Some(String::from_utf8_lossy(&buf).into_owned()))
}

fn read_request(r: &mut impl BufRead, remote: IpAddr) -> std::io::Result<Read_> {
    let mut budget = HEAD_MAX;
    let line = loop {
        match read_line(r, &mut budget)? {
            None => return Ok(Read_::Closed),
            Some(l) if l.is_empty() => continue,
            Some(l) => break l,
        }
    };
    let mut parts = line.split_whitespace();
    let (Some(method), Some(target)) = (parts.next(), parts.next()) else { return Ok(Read_::Bad(400, "Bad request")) };
    let mut headers = Vec::new();
    loop {
        let Some(l) = read_line(r, &mut budget)? else { return Ok(Read_::Closed) };
        if l.is_empty() {
            break;
        }
        if let Some((k, v)) = l.split_once(':') {
            headers.push((k.trim().to_ascii_lowercase(), v.trim().to_string()));
        }
    }
    let get = |name: &str| headers.iter().find(|(k, _)| k == name).map(|(_, v)| v.as_str());
    let mut body = Vec::new();
    if get("transfer-encoding").is_some_and(|t| t.to_ascii_lowercase().contains("chunked")) {
        loop {
            let Some(size) = read_line(r, &mut budget)? else { return Ok(Read_::Closed) };
            let size = usize::from_str_radix(size.split(';').next().unwrap_or("").trim(), 16).unwrap_or(0);
            if size == 0 {
                // Trailers, then the blank line.
                while read_line(r, &mut budget)?.is_some_and(|l| !l.is_empty()) {}
                break;
            }
            if body.len() + size > BODY_MAX {
                return Ok(Read_::Bad(413, "Body too large"));
            }
            let start = body.len();
            body.resize(start + size, 0);
            r.read_exact(&mut body[start..])?;
            let mut crlf = [0u8; 2];
            r.read_exact(&mut crlf)?;
        }
    } else if let Some(len) = get("content-length") {
        let Ok(len) = len.parse::<usize>() else { return Ok(Read_::Bad(400, "Bad length")) };
        if len > BODY_MAX {
            return Ok(Read_::Bad(413, "Body too large"));
        }
        body.resize(len, 0);
        r.read_exact(&mut body)?;
    }
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let path = &dot_segments(path);
    let query = query
        .split('&')
        .filter(|p| !p.is_empty())
        .map(|p| {
            let (k, v) = p.split_once('=').unwrap_or((p, ""));
            (crate::util::query_decode(k), crate::util::query_decode(v))
        })
        .collect();
    Ok(Read_::Request(Request { method: method.to_string(), path: path.to_string(), query, headers, body, remote }))
}

/// Resolves `.` and `..` segments (also written `%2e`) the way a URL parser does, never above the root.
fn dot_segments(path: &str) -> String {
    let mut out: Vec<&str> = Vec::new();
    let segs: Vec<&str> = path.split('/').skip(1).collect();
    for (i, seg) in segs.iter().enumerate() {
        let lower = seg.to_ascii_lowercase();
        let last = i == segs.len() - 1;
        match lower.as_str() {
            "." | "%2e" => {
                if last {
                    out.push("");
                }
            }
            ".." | ".%2e" | "%2e." | "%2e%2e" => {
                out.pop();
                if last {
                    out.push("");
                }
            }
            _ => out.push(seg),
        }
    }
    format!("/{}", out.join("/"))
}

fn write_response(out: &mut TcpStream, res: &Response, head_only: bool, close: bool) -> std::io::Result<()> {
    let mut head = format!("HTTP/1.1 {} {}\r\n", res.status, reason(res.status));
    for (k, v) in &res.headers {
        head.push_str(&format!("{k}: {v}\r\n"));
    }
    head.push_str(&format!("content-length: {}\r\n", res.body.len()));
    head.push_str(if close { "connection: close\r\n\r\n" } else { "connection: keep-alive\r\n\r\n" });
    out.write_all(head.as_bytes())?;
    if !head_only {
        out.write_all(&res.body)?;
    }
    out.flush()
}

#[cfg(test)]
mod tests {
    #[test]
    fn dot_segments_as_a_url_parser_resolves_them() {
        use super::dot_segments;
        assert_eq!(dot_segments("/%2e%2e/etc/passwd"), "/etc/passwd");
        assert_eq!(dot_segments("/a/./b/../c"), "/a/c");
        assert_eq!(dot_segments("/a/.."), "/");
        assert_eq!(dot_segments("/play/coding"), "/play/coding");
        assert_eq!(dot_segments("/"), "/");
        assert_eq!(dot_segments("/..%2Fetc"), "/..%2Fetc");
    }
}

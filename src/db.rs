//! SQLite storage through rusqlite: the same file (`<data>/sel.db`), tables and columns the Node server made, so
//! an existing data folder is used as it is. One connection behind a mutex; SQLite in WAL mode does the rest.

use std::path::Path;
use std::sync::{Mutex, MutexGuard};

use rusqlite::{Connection, OptionalExtension, params};

use crate::json::{self, Value};
use crate::obj;

const SCHEMA: &str = "
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;
  CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    device TEXT NOT NULL,
    at INTEGER NOT NULL,
    body TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS events_at ON events(at, id);
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS tutor_threads (
    id TEXT PRIMARY KEY,
    t3_thread_id TEXT,
    title TEXT NOT NULL,
    mode TEXT NOT NULL,
    focus TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'idle',
    error TEXT,
    run_id TEXT,
    model TEXT
  );
  CREATE TABLE IF NOT EXISTS tutor_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id TEXT NOT NULL REFERENCES tutor_threads(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    text TEXT NOT NULL,
    at INTEGER NOT NULL,
    assessments TEXT
  );
  CREATE INDEX IF NOT EXISTS tutor_messages_thread ON tutor_messages(thread_id, id);
";

/// An event as stored and sent: `{seq, id, device, at, e}`.
#[derive(Clone, Debug)]
pub struct Envelope {
    pub seq: Option<i64>,
    pub id: String,
    pub device: String,
    /// Milliseconds since 1970; may have a fraction (the earlier Swift app wrote some that way).
    pub at: f64,
    pub e: Value,
}

impl Envelope {
    pub fn to_value(&self) -> Value {
        let mut v = Value::Obj(vec![]);
        if let Some(s) = self.seq {
            v.set("seq", Value::from(s));
        }
        v.set("id", Value::from(self.id.as_str()));
        v.set("device", Value::from(self.device.as_str()));
        v.set("at", Value::from(self.at));
        v.set("e", self.e.clone());
        v
    }
}

/// What the store can do with key-value pairs; the problems' stock uses it and its tests fake it.
pub trait Kv: Send + Sync {
    fn get(&self, key: &str) -> Option<String>;
    fn set(&self, key: &str, value: &str);
    fn del(&self, key: &str);
}

pub struct Db {
    conn: Mutex<Connection>,
}

/// Thread fields a turn may change.
#[derive(Default)]
pub struct ThreadPatch {
    pub t3_thread_id: Option<Option<String>>,
    pub status: Option<&'static str>,
    pub error: Option<Option<String>>,
    pub run_id: Option<Option<String>>,
}

impl Db {
    pub fn open(path: &Path) -> rusqlite::Result<Db> {
        let conn = Connection::open(path)?;
        conn.execute_batch(SCHEMA)?;
        Ok(Db { conn: Mutex::new(conn) })
    }

    #[cfg(test)]
    pub fn memory() -> Db {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(SCHEMA).unwrap();
        Db { conn: Mutex::new(conn) }
    }

    fn c(&self) -> MutexGuard<'_, Connection> {
        self.conn.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// Stores envelopes not seen before; returns how many were new.
    pub fn put_events(&self, events: &[Envelope]) -> rusqlite::Result<usize> {
        let mut c = self.c();
        let tx = c.transaction()?;
        let mut stored = 0;
        {
            let mut st = tx.prepare_cached("INSERT OR IGNORE INTO events (id, device, at, body) VALUES (?, ?, ?, ?)")?;
            for x in events {
                // Whole numbers are stored as integers, others as reals, as node:sqlite stored them.
                let at: rusqlite::types::Value = if x.at.fract() == 0.0 && x.at.abs() < 9e15 { (x.at as i64).into() } else { x.at.into() };
                stored += st.execute(params![x.id, x.device, at, x.e.to_json()])?;
            }
        }
        tx.commit()?;
        Ok(stored)
    }

    fn envelopes(&self, sql: &str, args: &[&dyn rusqlite::ToSql]) -> rusqlite::Result<Vec<Envelope>> {
        let c = self.c();
        let mut st = c.prepare_cached(sql)?;
        let rows = st.query_map(args, |r| {
            let body: String = r.get(4)?;
            // `at` was written by JavaScript and may be stored as a real; read either.
            let at: f64 = r.get::<_, rusqlite::types::Value>(3).map(|v| match v {
                rusqlite::types::Value::Integer(i) => i as f64,
                rusqlite::types::Value::Real(f) => f,
                _ => 0.0,
            })?;
            Ok(Envelope { seq: Some(r.get(0)?), id: r.get(1)?, device: r.get(2)?, at, e: json::parse(&body).unwrap_or(Value::Null) })
        })?;
        rows.collect()
    }

    pub fn events_after(&self, after: i64, limit: i64) -> rusqlite::Result<Vec<Envelope>> {
        self.envelopes("SELECT seq, id, device, at, body FROM events WHERE seq > ? ORDER BY seq LIMIT ?", &[&after, &limit])
    }

    #[cfg(test)]
    pub fn all_events(&self) -> rusqlite::Result<Vec<Envelope>> {
        self.envelopes("SELECT seq, id, device, at, body FROM events ORDER BY at, id", &[])
    }

    pub fn cursor(&self) -> rusqlite::Result<i64> {
        self.c().query_row("SELECT COALESCE(MAX(seq), 0) FROM events", [], |r| r.get(0))
    }

    // ---------- tutor threads ----------

    fn thread_of(r: &rusqlite::Row) -> rusqlite::Result<Value> {
        let opt = |i: usize| -> rusqlite::Result<Value> { Ok(r.get::<_, Option<String>>(i)?.map(Value::from).unwrap_or(Value::Null)) };
        Ok(obj![
            ("id", r.get::<_, String>(0)?),
            ("t3ThreadId", opt(1)?),
            ("title", r.get::<_, String>(2)?),
            ("mode", r.get::<_, String>(3)?),
            ("focus", r.get::<_, String>(4)?),
            ("createdAt", r.get::<_, i64>(5)?),
            ("updatedAt", r.get::<_, i64>(6)?),
            ("status", r.get::<_, String>(7)?),
            ("error", opt(8)?),
            ("runId", opt(9)?),
            ("model", opt(10)?),
        ])
    }

    const THREAD_COLS: &str = "id, t3_thread_id, title, mode, focus, created_at, updated_at, status, error, run_id, model";

    pub fn threads(&self) -> rusqlite::Result<Vec<Value>> {
        let c = self.c();
        let mut st = c.prepare_cached(&format!("SELECT {} FROM tutor_threads ORDER BY updated_at DESC", Self::THREAD_COLS))?;
        let rows = st.query_map([], Self::thread_of)?;
        rows.collect()
    }

    pub fn thread(&self, id: &str) -> rusqlite::Result<Option<Value>> {
        let c = self.c();
        c.query_row(&format!("SELECT {} FROM tutor_threads WHERE id = ?", Self::THREAD_COLS), [id], Self::thread_of).optional()
    }

    pub fn create_thread(&self, id: &str, title: &str, mode: &str, focus: &str, model: Option<&str>, now: i64) -> rusqlite::Result<()> {
        self.c().execute(
            "INSERT INTO tutor_threads (id, title, mode, focus, created_at, updated_at, status, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            params![id, title, mode, focus, now, now, "idle", model],
        )?;
        Ok(())
    }

    pub fn update_thread(&self, id: &str, patch: ThreadPatch, now: i64) -> rusqlite::Result<()> {
        let mut sets: Vec<&str> = Vec::new();
        let mut vals: Vec<Option<String>> = Vec::new();
        if let Some(v) = patch.t3_thread_id {
            sets.push("t3_thread_id = ?");
            vals.push(v);
        }
        if let Some(v) = patch.status {
            sets.push("status = ?");
            vals.push(Some(v.to_string()));
        }
        if let Some(v) = patch.error {
            sets.push("error = ?");
            vals.push(v);
        }
        if let Some(v) = patch.run_id {
            sets.push("run_id = ?");
            vals.push(v);
        }
        sets.push("updated_at = ?");
        let sql = format!("UPDATE tutor_threads SET {} WHERE id = ?", sets.join(", "));
        let c = self.c();
        let mut args: Vec<&dyn rusqlite::ToSql> = vals.iter().map(|v| v as &dyn rusqlite::ToSql).collect();
        args.push(&now);
        args.push(&id);
        c.execute(&sql, args.as_slice())?;
        Ok(())
    }

    pub fn remove_thread(&self, id: &str) -> rusqlite::Result<()> {
        let c = self.c();
        c.execute("DELETE FROM tutor_messages WHERE thread_id = ?", [id])?;
        c.execute("DELETE FROM tutor_threads WHERE id = ?", [id])?;
        Ok(())
    }

    pub fn add_message(&self, thread: &str, role: &str, text: &str, now: i64, assessments: Option<&Value>) -> rusqlite::Result<i64> {
        let c = self.c();
        c.execute(
            "INSERT INTO tutor_messages (thread_id, role, text, at, assessments) VALUES (?, ?, ?, ?, ?)",
            params![thread, role, text, now, assessments.map(Value::to_json)],
        )?;
        Ok(c.last_insert_rowid())
    }

    pub fn messages(&self, thread: &str, after: i64) -> rusqlite::Result<Vec<Value>> {
        let c = self.c();
        let mut st = c.prepare_cached("SELECT id, thread_id, role, text, at, assessments FROM tutor_messages WHERE thread_id = ? AND id > ? ORDER BY id")?;
        let rows = st.query_map(params![thread, after], |r| {
            Ok(obj![
                ("id", r.get::<_, i64>(0)?),
                ("threadId", r.get::<_, String>(1)?),
                ("role", r.get::<_, String>(2)?),
                ("text", r.get::<_, String>(3)?),
                ("at", r.get::<_, i64>(4)?),
                ("assessments", r.get::<_, Option<String>>(5)?),
            ])
        })?;
        rows.collect()
    }
}

impl Kv for Db {
    fn get(&self, key: &str) -> Option<String> {
        self.c().query_row("SELECT value FROM kv WHERE key = ?", [key], |r| r.get(0)).optional().ok().flatten()
    }
    fn set(&self, key: &str, value: &str) {
        let _ = self.c().execute("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [key, value]);
    }
    fn del(&self, key: &str) {
        let _ = self.c().execute("DELETE FROM kv WHERE key = ?", [key]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn env(id: &str, device: &str, at: f64, lens: &str) -> Envelope {
        Envelope { seq: None, id: id.into(), device: device.into(), at, e: obj![("type", "lensShown"), ("lens", lens)] }
    }

    /// server.test.ts: events are stored once and paged by seq; replay order is by time.
    #[test]
    fn events_are_stored_once_and_paged_by_seq() {
        let db = Db::memory();
        let a = env("a", "phone", 1000.0, "story");
        let b = env("b", "web", 900.5, "math");
        assert_eq!(db.put_events(&[a.clone(), b.clone()]).unwrap(), 2);
        assert_eq!(db.put_events(&[a.clone()]).unwrap(), 0, "a duplicate push is ignored");
        let page = db.events_after(0, 1).unwrap();
        assert_eq!(page.len(), 1);
        assert_eq!(page[0].id, "a");
        let rest = db.events_after(page[0].seq.unwrap(), 10).unwrap();
        assert_eq!(rest.iter().map(|x| x.id.as_str()).collect::<Vec<_>>(), ["b"]);
        assert_eq!(db.all_events().unwrap().iter().map(|x| x.id.as_str()).collect::<Vec<_>>(), ["b", "a"], "replay order is by time");
        assert_eq!(db.cursor().unwrap(), 2);
        assert_eq!(rest[0].e.to_json(), r#"{"type":"lensShown","lens":"math"}"#);
    }

    /// server.test.ts: the kv round trip.
    #[test]
    fn kv_round_trip() {
        let db = Db::memory();
        db.set("x", "1");
        assert_eq!(db.get("x").as_deref(), Some("1"));
        db.del("x");
        assert_eq!(db.get("x"), None);
    }

    #[test]
    fn threads_and_messages() {
        let db = Db::memory();
        db.create_thread("t1", "Ask the tutor", "chat", "", None, 10).unwrap();
        db.update_thread("t1", ThreadPatch { status: Some("thinking"), error: Some(None), ..Default::default() }, 20).unwrap();
        let t = db.thread("t1").unwrap().unwrap();
        assert_eq!(t.text("status"), "thinking");
        assert_eq!(t.get("updatedAt").num(), Some(20.0));
        assert!(t.get("t3ThreadId").is_null());
        let id = db.add_message("t1", "user", "hi", 30, None).unwrap();
        assert_eq!(db.messages("t1", 0).unwrap().len(), 1);
        assert_eq!(db.messages("t1", id).unwrap().len(), 0);
        db.remove_thread("t1").unwrap();
        assert!(db.thread("t1").unwrap().is_none());
    }

    /// The live data folder's file opens as it is: a copy of it, when one is given (SEL_TEST_DB).
    #[test]
    fn reads_an_existing_database() {
        let Ok(path) = std::env::var("SEL_TEST_DB") else { return };
        let db = Db::open(Path::new(&path)).unwrap();
        let all = db.all_events().unwrap();
        assert!(!all.is_empty());
        assert!(all.iter().all(|e| !e.e.is_null()));
    }
}

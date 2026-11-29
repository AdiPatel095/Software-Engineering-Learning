//! The rules of "rebuild the code" the server needs, as `engine/content/rebuild.ts` states them: which code an
//! idea is rebuilt from, which ideas get new problems, and whether a written problem can be dealt. The regular
//! expressions there are matched by hand here (std has none); tests/fixtures/rebuild.json holds what the
//! TypeScript gives for every idea in the curriculum and for a set of written problems, and both sides check it.

use crate::json::Value;

const fn is_word(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_'
}

/// JavaScript's `\s`.
fn is_space(c: char) -> bool {
    c.is_whitespace() || c == '\u{feff}'
}

fn js_trim(s: &str) -> &str {
    s.trim_matches(is_space)
}

/// String length as JavaScript counts it (UTF-16 code units).
pub fn js_len(s: &str) -> usize {
    s.encode_utf16().count()
}

/// A line worth placing: not blank and not just closing brackets or punctuation.
pub fn movable(line: &str) -> bool {
    let t = js_trim(line);
    !t.is_empty() && !t.chars().all(|c| matches!(c, ']' | '}' | ')' | ';' | ',') || is_space(c))
}

/// A line that is only a comment.
pub fn comment_only(line: &str) -> bool {
    starts_after_space(line, &["//", "#", "--", "/*", "*"])
}

fn starts_after_space(line: &str, tokens: &[&str]) -> bool {
    let t = line.trim_start_matches(is_space);
    tokens.iter().any(|tok| t.starts_with(tok))
}

/// `s.replace(/\s*(TOKENS).*$/, '')`: everything from the first token on, with the spaces before it, removed.
fn cut_comment<'a>(s: &'a str, tokens: &[&str]) -> &'a str {
    let first = tokens.iter().filter_map(|t| s.find(t)).min();
    match first {
        Some(p) => s[..p].trim_end_matches(is_space),
        None => s,
    }
}

fn statement_like(line: &str) -> bool {
    let code = cut_comment(line, &["//", "#", "--"]).trim_end_matches(is_space);
    code.ends_with([';', '{', '}', ')']) || starts_after_space(line, &["//", "#", "--", "/*", "*", "@"])
}

/// Code worth rebuilding: lines to move, and it reads as code rather than as a diagram or a table.
fn qualifies(code: &str) -> bool {
    let lines: Vec<&str> = code.split('\n').filter(|l| !js_trim(l).is_empty()).collect();
    if lines.is_empty() {
        return false;
    }
    let placed = lines.iter().filter(|l| movable(l) && !comment_only(l)).count();
    let statements = lines.iter().filter(|l| statement_like(l)).count();
    placed >= 5 && statements as f64 >= 0.6 * lines.len() as f64
}

/// The lens whose code is rebuilt: the worked example's, else the precise lens's.
fn rebuild_lens(concept: &Value) -> Option<&Value> {
    let explain = concept.get("explain");
    for lens in ["example", "math"] {
        let l = explain.get(lens);
        if l.get("code").str().is_some_and(|c| !c.is_empty() && qualifies(c)) {
            return Some(l);
        }
    }
    None
}

pub fn rebuild_source(concept: &Value) -> Option<&str> {
    rebuild_lens(concept).and_then(|l| l.get("code").str())
}

/// The paragraphs of the lens the rebuild code came from.
pub fn reference_body(concept: &Value, source: &str) -> Vec<String> {
    let explain = concept.get("explain");
    let lens = if explain.get("example").get("code").str() == Some(source) { explain.get("example") } else { explain.get("math") };
    lens.get("body").arr().map(|a| a.iter().filter_map(|x| x.str().map(String::from)).collect()).unwrap_or_default()
}

// ---------- the task ----------

const LIMITS: [(&str, usize); 4] = [("title", 40), ("problem", 240), ("given", 100), ("result", 100)];

/// None when the task is well formed; else what is wrong.
pub fn check_task(t: &Value) -> Option<String> {
    if t.obj().is_none() {
        return Some("not an object".into());
    }
    for (field, max) in LIMITS {
        let v = t.get(field);
        if field == "given" {
            if !t.has("given") {
                continue;
            }
            match v.str() {
                Some(s) if !js_trim(s).is_empty() => {}
                _ => return Some("given is empty".into()),
            }
        } else {
            match v.str() {
                Some(s) if !js_trim(s).is_empty() => {}
                _ => return Some(format!("{field} is missing")),
            }
        }
        if js_len(js_trim(v.str().unwrap())) > max {
            return Some(format!("{field} is too long"));
        }
    }
    None
}

// ---------- which ideas get new problems ----------

const METHOD_MODS: [&str; 6] = ["public", "private", "protected", "static", "final", "synchronized"];
const CLASS_MODS: [&str; 3] = ["public", "final", "abstract"];

/// `^(?:(?:MODS)\s+)*REST$` for a test of the rest: every way the leading modifiers can be taken off.
fn after_mods(s: &str, mods: &[&str], rest: &dyn Fn(&str) -> bool) -> bool {
    if rest(s) {
        return true;
    }
    for m in mods {
        if let Some(after) = s.strip_prefix(m) {
            let ws: usize = after.chars().take_while(|&c| is_space(c)).map(char::len_utf8).sum();
            let mut k = 0;
            for c in after[..ws].chars() {
                k += c.len_utf8();
                if after_mods(&after[k..], mods, rest) {
                    return true;
                }
            }
        }
    }
    false
}

fn type_class(c: char) -> bool {
    is_word(c) || "<>[],.? ".contains(c)
}

/// `^(?:(?:public|private|protected|static|final|synchronized)\s+)*[\w<>\[\],.? ]+\s+\w+\s*\([^)]*\)\s*(?:throws [\w., ]+)?\s*\{$`
fn method_line(s: &str) -> bool {
    if !s.ends_with('{') {
        return false;
    }
    for (i, _) in s.match_indices('(') {
        let Some(j) = s[i..].find(')').map(|j| j + i) else { continue };
        if !after_paren(&s[j + 1..]) {
            continue;
        }
        let before = s[..i].trim_end_matches(is_space);
        let name_len: usize = before.chars().rev().take_while(|&c| is_word(c)).map(char::len_utf8).sum();
        if name_len == 0 {
            continue;
        }
        let head = &before[..before.len() - name_len];
        // `\s+` then the type: every split of the trailing spaces that leaves at least one to `\s+`.
        let ws: Vec<(usize, char)> = head.char_indices().rev().take_while(|&(_, c)| is_space(c)).collect();
        for &(k, _) in &ws {
            let ty = &head[..k];
            if after_mods(ty, &METHOD_MODS, &|t: &str| !t.is_empty() && t.chars().all(type_class)) {
                return true;
            }
        }
    }
    false
}

/// What may follow the parameters: `\s*(?:throws [\w., ]+)?\s*\{$`.
fn after_paren(rest: &str) -> bool {
    let t = rest.trim_start_matches(is_space);
    if t == "{" {
        return true;
    }
    let Some(list) = t.strip_prefix("throws ") else { return false };
    let middle = &list[..list.len() - 1];
    let taken: usize = middle.chars().take_while(|&c| is_word(c) || ".,  ".contains(c)).map(char::len_utf8).sum();
    taken > 0 && middle[taken..].chars().all(is_space)
}

/// `^(?:(?:public|final|abstract)\s+)*class\s+\w+[^{]*\{$`
fn class_line(s: &str) -> bool {
    after_mods(s, &CLASS_MODS, &|t: &str| {
        let Some(after) = t.strip_prefix("class") else { return false };
        let ws = after.chars().take_while(|&c| is_space(c)).count();
        if ws == 0 {
            return false;
        }
        let rest: &str = after.trim_start_matches(is_space);
        if !rest.chars().next().is_some_and(is_word) || !rest.ends_with('{') {
            return false;
        }
        !rest[..rest.len() - 1].contains('{')
    })
}

/// A line without its trailing `// ...` comment, trimmed.
fn bare(line: &str) -> &str {
    js_trim(cut_comment(line, &["//"]))
}

fn opens_code(line: &str) -> bool {
    let b = bare(line);
    method_line(b) || class_line(b)
}

/// New problems can be written for this idea: coding track, and its code opens with a method or a class.
pub fn writes(concept: &Value, track: &str) -> bool {
    if track != "coding" {
        return false;
    }
    let Some(source) = rebuild_source(concept) else { return false };
    source.split('\n').find(|l| !js_trim(l).is_empty() && !comment_only(l)).is_some_and(opens_code)
}

// ---------- a written problem ----------

/// Curly brackets balance outside string and character literals, never going below zero.
fn balanced(code: &str) -> bool {
    let units: Vec<u16> = code.encode_utf16().collect();
    let mut depth = 0i64;
    let mut quote: Option<u16> = None;
    let mut i = 0;
    while i < units.len() {
        let ch = units[i];
        if let Some(q) = quote {
            if ch == b'\\' as u16 {
                i += 1;
            } else if ch == q || ch == b'\n' as u16 {
                quote = None;
            }
            i += 1;
            continue;
        }
        if ch == b'"' as u16 || ch == b'\'' as u16 {
            quote = Some(ch);
        } else if ch == b'{' as u16 {
            depth += 1;
        } else if ch == b'}' as u16 {
            depth -= 1;
            if depth < 0 {
                return false;
            }
        }
        i += 1;
    }
    depth == 0
}

/// The problem, cleaned, when it is well formed and its code can be dealt as a puzzle.
pub fn check_problem(p: &Value) -> Option<Value> {
    if check_task(p).is_some() {
        return None;
    }
    let given = p.get("given").str()?;
    let code = p.get("code").str()?;
    if code.contains('\t') {
        return None;
    }
    let mut lines: Vec<&str> = code.split('\n').map(|l| l.trim_end_matches(is_space)).collect();
    while lines.first() == Some(&"") {
        lines.remove(0);
    }
    while lines.last() == Some(&"") {
        lines.pop();
    }
    if lines.len() < 6 || lines.len() > 20 {
        return None;
    }
    if lines.iter().any(|l| js_trim(l).is_empty() || js_len(l) > 80 || comment_only(l)) {
        return None;
    }
    if !opens_code(lines[0]) {
        return None;
    }
    if lines.iter().filter(|l| movable(l)).count() < 6 {
        return None;
    }
    let code = lines.join("\n");
    if !balanced(&code) {
        return None;
    }
    Some(crate::obj![
        ("title", js_trim(p.text("title"))),
        ("problem", js_trim(p.text("problem"))),
        ("given", js_trim(given)),
        ("result", js_trim(p.text("result"))),
        ("code", code),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::json;

    #[test]
    fn lines() {
        assert!(movable("  x = 1;"));
        assert!(!movable("  });"));
        assert!(comment_only("   // hi"));
        assert!(statement_like("x = 1; // set"));
        assert!(!statement_like("x = 1 // set"));
        assert!(method_line("public static int[] twoSum(int[] nums, int target) {"));
        assert!(method_line("List<List<Integer>> groups(String[] words) throws IOException {"));
        assert!(!method_line("if (x > 0) {"));
        assert!(!method_line("for (int i = 0; i < n; i++) {"));
        assert!(class_line("public class LRUCache<K, V> extends Base {"));
        assert!(!class_line("classy Foo {"));
        assert!(balanced("void f() { s = \"}\"; }"));
        assert!(!balanced("}{"));
    }

    /// What the TypeScript rules give for every idea and for each written problem in the fixture.
    #[test]
    fn agrees_with_the_typescript_rules() {
        let text = std::fs::read_to_string(crate::config::source("tests/fixtures/rebuild.json")).unwrap();
        let f = json::parse(&text).unwrap();
        let content = crate::content::for_tests();
        let ideas = f.get("ideas").arr().unwrap();
        assert!(ideas.len() > 100);
        for i in ideas {
            let c = content.concept(i.text("id")).unwrap();
            let unit = content.unit_of(i.text("id")).unwrap();
            assert_eq!(rebuild_source(c), i.get("source").str(), "source of {}", i.text("id"));
            assert_eq!(writes(c, unit.text("track")), i.get("writes").bool().unwrap(), "writes for {}", i.text("id"));
        }
        for p in f.get("problems").arr().unwrap() {
            assert_eq!(check_problem(p.get("input")).map(|v| v.to_json()), p.get("output").obj().map(|_| p.get("output").to_json()), "{}", p.get("input").to_json());
        }
        for t in f.get("tasks").arr().unwrap() {
            assert_eq!(check_task(t.get("input")), t.get("output").str().map(String::from), "{}", t.get("input").to_json());
        }
    }
}

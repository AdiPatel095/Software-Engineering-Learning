# Spec: four games on writing Java by hand (`wraparound`, `starts`, `rollback`, `probe`)

Builds on `docs/specs/games-base.md` (read it first; its §2 to §7 apply to each game here). Written
2026-11-13 (EST).

## 1. Goal and scope

The learner's starting assessment says: "Hand-written coding and DSA: no evidence in your history" and "Go and
Java at the code level". They ship software by directing coding agents, so what is missing is what happens
inside the code. In each of these four games the learner is the machine: they say what Java does before it
does it, grow a prefix tree by hand, keep an undo log, and trace a failing method.

None of the four exists yet. Each is a new folder `web/src/games/<id>/` with `logic.ts`, `index.ts`,
`Board.tsx`, `<id>.css`, and a test `web/tests/games/<id>.test.ts`. All four: `track: 'coding'`. Facts were
checked against `mobile/src/content/tracks/coding/01-foundations.ts` (`cd-java-pitfalls`), `04-trees-graphs.ts`
(`cd-trie`) and `06-practical-rounds.ts` (`cd-in-memory-db`, `cd-debugging-round`); the implementer reads those
concepts and reports any statement here that disagrees with them.

Shared conventions in this file: "the count" is what the runner shows against par (`run.spend`). Code shown on
a board uses `<Code>` only where stated; code lines that are controls are long beads (base §4) in the `t-code`
face. Placeholders in braces, such as `{par}`, are filled as base §3.4 says.

---

## 2. `wraparound`: Wrap around

### 2.1 Definition (exact strings)

- `id` `wraparound`; `title` "Wrap around"; `pitch` "Say what each line of Java does before the machine does it.";
  `unit` `cd-foundations`; `concepts` `['cd-java-pitfalls']`; `minutes` 8; `counts` `['wrong call', 'wrong calls']`.
- Every level: `par` 0, `fair` 1,
  `goal` "Before each marked line runs, say what it gives. Then run the line.",
  `hint` "Work the line out on paper first, then ask: can this number leave its range, and are these two names one object?"
- `lesson.name` "Java's quiet traps".
- `lesson.principle` "An int is a ring: one past the largest value is the smallest, and nothing warns you. == on objects asks whether two names point at one object, and boxing shares small Integers, so the bug hides until the numbers get big. Division cuts toward zero, and % keeps the sign of its left side."
- `lesson.interview` "Say three checks aloud in your test step. Can a sum or a product pass 2.1 billion: use long. Am I comparing objects with ==: use equals. Can anything be negative: use floorMod. Catching your own overflow before the interviewer does is a strong signal."
- `lesson.code`:

```
// A midpoint that cannot overflow
int mid = lo + (hi - lo) / 2;

// Sums and products: widen first
long total = 0;
for (int x : a) total += x;
long area = (long) w * h;

// Objects: equals, not ==
if (!countA.get(c).equals(countB.get(c)))
  return false;

// An index that is never negative
int i = Math.floorMod(k, n);
```

### 2.2 Rules

A level is a list of Java lines run top to bottom. A line is either **plain** (the machine just runs it) or
**asked** (the player must first say its result). An asked line is of kind `value` (a number, chosen among the
level's ticks) or `truth` (true or false).

- One line is current. For a plain line the press "Run the line" is enabled at once. For an asked line it is
  enabled only once the player has set an answer.
- "Run the line" on an asked line: if the answer equals the line's true result, nothing is spent and
  `feel.clack()`; otherwise `run.spend(1)` and `feel.thud()`. Either way the machine then shows the true
  result, the line is marked right or wrong, and the next line becomes current. There is no second try.
- When the last line has run, the board calls `run.solve()` 700 ms later.
- The true result of every asked line is produced in `logic.ts` by functions that implement Java's rules, not
  typed in as data: `wrapByte(n)`, `wrapInt(n)` (two's-complement wrap to 8 and 32 bits),
  `truncDiv(a, b)` (division cut toward zero), `rem(a, b)` (sign of the left side),
  `floorMod(a, b)`, `sameBoxed(a, b)` (true exactly when `a === b` and both are from -128 to 127),
  `unsignedShiftRight1(n)` is not used. Level data calls these functions.

### 2.3 Levels (in this order)

Ticks are listed smallest to largest as `label = value`. "→" gives the true result.

1. `byte` · name "A byte" · control: ring · ticks `-128`, `-100`, `-28`, `0`, `28`, `100`, `127` (labels are the
   numbers, with a real minus sign "−").
   - `byte b = 100;` plain. The value bead starts on 100.
   - `b += 27;` asked value → 127.
   - `b += 1;` asked value → −128.
   - `b += 100;` asked value → −28.
   - `insight` "127 + 1 came out as −128, and nothing warned you. A byte is a ring of 256 values. An int is the same ring with about 4.3 billion."
2. `mid` · name "The midpoint" · control: ring · ticks `min = -2147483648`, `−0.79 bn = -794967296`,
   `−0.40 bn = -397483648`, `0 = 0`, `1.5 bn = 1500000000`, `1.75 bn = 1750000000`, `max = 2147483647`.
   - `int lo = 1_500_000_000, hi = 2_000_000_000;` plain. The value bead starts on 1.5 bn.
   - `int sum = lo + hi;` asked value → −794967296.
   - `int mid = sum / 2;` asked value → −397483648.
   - `int safe = lo + (hi - lo) / 2;` asked value → 1750000000.
   - `insight` "lo + hi went past the top of the ring and came back negative, so the midpoint was negative too. lo + (hi − lo) / 2 never leaves the range. Write the midpoint that way every time."
3. `small` · name "Small print" · control: rod · ticks `-4` to `3`, every whole number (8 ticks).
   - `int q = 7 / 2;` asked value → 3.
   - `int r = -7 / 2;` asked value → −3.
   - `int m = -7 % 3;` asked value → −1.
   - `int f = Math.floorMod(-7, 3);` asked value → 2.
   - `insight` "Division cuts toward zero, and % keeps the sign of its left side, so −7 % 3 is −1. Math.floorMod gives the 2 you wanted for an index."
4. `strings` · name "Strings" · control: truth.
   - `String s = "go", t = "go";` plain. Heap after it: one object "go" with the names s and t.
   - `s == t` asked truth → true.
   - `String u = new String("go");` plain. Heap: a second object "go" with the name u.
   - `s == u` asked truth → false.
   - `s.equals(u)` asked truth → true.
   - `insight` "== asks whether two names point at one object. equals asks whether what is inside matches. For Strings you nearly always mean equals."
5. `boxes` · name "Boxes" · control: truth.
   - `Integer a = 127, b = 127;` plain. Heap: one object "127" with the names a and b.
   - `a == b` asked truth → true.
   - `Integer c = 128, d = 128;` plain. Heap: two more objects "128", one named c, one named d.
   - `c == d` asked truth → false.
   - `c.equals(d)` asked truth → true.
   - `insight` "Boxing hands out one shared object for each value from −128 to 127 and a new one above that. So == on Integers passes your small example and fails the big test."

### 2.4 Board

No `Readout` (the runner's count is this game's figure). Root grid rows: `auto minmax(0, 1fr) auto`.

- **Row 1, the lines** (`wraparound__lines`): a column, `gap: 0.125rem`. Each line is a `div.wraparound__line`:
  `display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; min-block-size: 1.875rem;
  padding: 0 0.625rem; border-radius: 0.5rem`, the code in `t-code` at 0.8125rem, and at the right end the
  result once the line has run (`t-figure`, 0.875rem): the tick's label for a value, `true` or `false` for a
  truth. States by `data-state`: `current` → `background: var(--lift)`; `right` → `color: var(--hue)`;
  `wrong` → `color: var(--hot)`; `plain-done` and `waiting` → `color: var(--ink-2)`. An asked line that has
  not run shows a small ring (0.625rem, `box-shadow: inset 0 0 0 2px var(--rod-2)`) at its right end.
- **Row 2, the control** (`wraparound__stage`), by level kind:
  - **Ring.** A square `wraparound__ring`, side `min(72cqw, 100%, 20rem)`, holding a circle drawn as a 3 px
    line in `var(--rod)` at 78% of the square. Ticks sit evenly round the circle in value order, clockwise,
    with the gap between the largest and the smallest centred at the top (the seam); a 0.75rem break in the
    circle marks the seam. Each tick is a `<button>` `wraparound__tick`: a 44 x 44 px touch area whose
    visible part is a 0.75rem dot in `var(--rod-2)` on the circle and its label (`t-label`) just outside the
    circle on the same radius. The tick holding the player's answer shows a bone bead (`Bead`,
    `state="unknown"`, 1.75rem, `held`) over its dot and has `aria-pressed="true"`. The machine's current
    value is a second bead (`Bead` with the level's ramp `t` by tick rank, 1.25rem) sitting just inside the
    circle at its tick. When a line runs, that bead travels along the inside of the circle to the true
    result's tick over 700 ms `var(--settle)`: clockwise when the line adds, counter-clockwise when it
    subtracts, crossing the seam when the true sum is outside the range. Under `still()` it jumps.
  - **Rod.** The same ticks and beads on a straight 3 px rod across `min(100%, 26rem)`; no seam.
  - **Truth.** Above: the heap, `wraparound__heap`, a row of object beads (`Bead` 3rem, `state="unknown"`,
    showing the object's text) on a rod, each with its names under it as `t-label` joined by ", ". An object
    appears with `var(--clack)` when its line runs. Below, `gap: 0.5rem`, two long beads side by side, each
    `flex: 1`: "true" and "false" (base §4 long bead; the chosen one in the chosen style).
- **Row 3, actions:** one `Press kind="hue"` "Run the line".
- **Keys:** Left and Right arrows move the answer one tick; T and F choose true and false; Enter runs the line.
- **Labels for assistive use:** a tick: its label; the true and false beads: "true", "false"; the value bead:
  "The machine's value".

### 2.5 Test and acceptance

`tests/games/wraparound.test.ts` proves: `wrapByte` and `wrapInt` against known cases (127 + 1, −128 − 1,
2147483647 + 1, 1500000000 + 2000000000); `truncDiv`, `rem`, `floorMod` for (7, 2), (−7, 2), (−7, 3);
`sameBoxed` for (127, 127), (128, 128), (−128, −128), (−129, −129); every asked line's result equals the
arrows in §2.3; every result is one of its level's ticks; answering every line right costs 0 and one wrong
answer costs exactly 1.

- **W1** Levels, lines, ticks, results and strings are exactly §2.1 and §2.3.
- **W2** A wrong answer spends exactly 1, shows the true result, and cannot be retried.
- **W3** On "A byte" line 3 and "The midpoint" line 2 the value bead crosses the seam (driven with motion on).
- **W4** The optimal line (every answer right) ends "At par." on all five levels.

---

## 3. `starts`: Shared starts

### 3.1 Definition (exact strings)

- `id` `starts`; `title` "Shared starts"; `pitch` "Keep words so that a shared beginning is stored once.";
  `unit` `cd-trees-graphs`; `concepts` `['cd-trie']`; `minutes` 8; `counts` `['step', 'steps']`.
- `lesson.name` "Trie (prefix tree)".
- `lesson.principle` "A trie keeps every shared beginning once. Each bead is a letter, each path from the top is a prefix, and a mark says where a word ends. Finding a word or a prefix costs its length, however many words are stored."
- `lesson.interview` "Reach for it when the question says prefix, autocomplete, or word search on a board. Say the node first: its children, as an array of 26 or a map, and an end-of-word flag. Insert and search are O(length). A wildcard turns search into a depth-first walk over the children."
- `lesson.code`:

```
class Trie {
  private final Node root = new Node();
  private static class Node {
    Node[] next = new Node[26];
    boolean end;
  }
  void insert(String w) {
    Node n = root;
    for (char c : w.toCharArray()) {
      int i = c - 'a';
      if (n.next[i] == null)
        n.next[i] = new Node();
      n = n.next[i];
    }
    n.end = true;
  }
  boolean startsWith(String p) {
    Node n = root;
    for (char c : p.toCharArray()) {
      n = n.next[c - 'a'];
      if (n == null) return false;
    }
    return true;
  }
}
```

### 3.2 Rules common to the levels

The tree: a root (drawn as a small ring) and letter beads; a bead's children hang under it; a bead with an
end mark ends a word. A **cursor** is on one bead or on the root. Words are in capital letters on the board.

### 3.3 Levels

1. `grow` · name "Grow it" · words to add, in order: `CAT`, `CAR`, `CARD`, `DOG`. The tree starts empty.
   - For each word the cursor starts on the root and the word's next letter is shown. The player taps either
     a child of the cursor (**follow**) or the seat "new" that hangs under the cursor (**grow**).
   - Follow a child whose letter is the next letter: free, the cursor moves there, `feel.bead`.
     Follow any other child: refused, `run.spend(1)`, `feel.thud()`.
   - Grow when no child has the next letter: `run.spend(1)`, a bead with that letter appears under the cursor
     and the cursor moves to it, `feel.clack()`. Grow when a child already has it: refused, `run.spend(1)`,
     `feel.thud()`.
   - After a word's last letter its bead gets the end mark by itself and the next word begins. After the last
     word: `run.solve()`.
   - `par` 8 (the number of beads in the finished tree: C, A, T, R, D, D, O, G), `fair` 10.
   - `goal` "Add each word a letter at a time. Follow a bead that is already there, or grow a new one."
   - `hint` "Look under the bead you are on before you grow. If the letter is already there, following it is free."
   - `insight` "Four words, twelve letters, eight beads. CAT, CAR and CARD share C and A, and CARD is CAR plus one bead."
   - Readout: value = beads in the tree, label "beads in the tree".
2. `prefix` · name "Starts with" · the tree is given, built from `CAT`, `CAR`, `CARD`, `CARE`, `CART`, `DO`, `DOG`,
   `DOT`, with end marks. Beside it the same eight words as a list. Three questions, one at a time:
   "How many words start with CA?", "How many words start with DO?", "How many words start with CAR?".
   - Tree route: the cursor starts on the root; tapping a child of the cursor moves there and `run.spend(1)`.
     When the cursor's path spells the question's prefix, the press "Count below" is enabled; it is free,
     shows the number of end marks at or under the cursor (5, 3 and 4), and the next question begins with
     the cursor back on the root.
   - List route: tapping a word in the list tests it against the prefix letter by letter and spends 1 per
     letter compared (it stops at the first letter that differs, or when the prefix is matched). A tested
     word shows a check or stays dim. When all eight words have been tested the answer shows and the next
     question begins.
   - Tapping a tree bead that is not a child of the cursor: refused, free, `feel.thud()`.
   - After the third answer: `run.solve()`.
   - `par` 7 (2 + 2 + 3), `fair` 10.
   - `goal` "Answer each question. Walk the tree, or test the words in the list one by one."
   - `hint` "Walk down the letters of the prefix. Every word that starts with it hangs below where you stop."
   - `insight` "Seven steps for three questions. The list would have cost a comparison for every word, every time. In the tree a prefix costs its own length."
   - Readout: value = letters compared so far (equal to the count), label "letters compared".
3. `ends` · name "Where words end" · the tree is given, built from `DO`, `DOG`, `DOT`, `CAR`, `CARD`, with **no**
   end marks. The five words are listed above it.
   - Phase one, marking: tapping a bead toggles its end mark, free. The press "Marks are set" ends the phase.
   - Phase two, three questions one at a time: "Is CAR a word?", "Is CA a word?", "Is DO a word?". The cursor
     starts on the root; tapping a child of the cursor moves there and `run.spend(1)`. When the path spells
     the question's letters the answer is read from the player's own marks: marked → "yes", unmarked → "no".
     If that differs from the truth (yes, no, yes): `run.spend(2)`, `feel.thud()`, and the status line says
     "The tree says {yes or no}. It is wrong." Then the next question. After the third: `run.solve()`.
   - `par` 7 (3 + 2 + 2), `fair` 9.
   - `goal` "First mark the beads where a word ends. Then the tree answers three questions from your marks."
   - `hint` "A word can end in the middle of a longer one. DO ends inside DOG."
   - `insight` "Without the marks the tree could not tell CAR from CA. The end-of-word flag is half of the structure."
   - Readout: value = marks set, label "end marks".
4. `wild` · name "Any letter" · the tree is given, built from `CAR`, `CAT`, `COT`, `CUR`, `BAR`, `DOT`, with end
   marks. The pattern is `C.T`, where the dot stands for any one letter.
   - Tapping a bead **visits** it: `run.spend(1)`, the bead takes the hue. Only the root's children and the
     children of a visited bead can be visited; anything else is refused, free, `feel.thud()`. A visited bead
     cannot be visited again.
   - The press "That is every match" is accepted when the end beads of both matches (the T of CAT and the T of
     COT) are visited: `run.solve()`. Otherwise `run.spend(2)`, `feel.thud()`, status "There is another match."
   - `par` 5 (C, A, T, O, T), `fair` 7.
   - `goal` "Find every word that fits C.T, where the dot is any letter. Visit as few beads as you can."
   - `hint` "At the dot you cannot choose: every child could fit. After it, only T will do."
   - `insight` "At the dot the search had to open every branch under C, and only then could it drop the ones without a T. A wildcard makes the lookup a depth-first walk."
   - Readout: value = beads visited, label "beads visited".

Par rules for the test: level 1 by breadth-first search over follow and grow actions; level 2 by the sum of
the prefix lengths, checked against a search over both routes; level 3 by the sum of the question lengths
with correct marks; level 4 by a search over visiting orders.

### 3.4 Board

- **Row 1:** `Readout` as each level states. Under it the status line (base §4), which shows: level 1 the
  word being added with the letters already placed in the hue, as "Adding CARD"; levels 2 to 4 the current
  question or pattern, exactly as written in §3.3.
- **Row 2, the stage:** the tree (`starts__tree`), drawn top down with the root at the top centre.
  - Layout: every bead gets a column by the order of the leaves under it and a row by its depth; a parent is
    centred over its children. Column width `min(3.5rem, (100cqw - 2rem) / leaves)`; row height
    `max(3.5rem, 9cqh)`. Links are 3 px lines in `var(--rod)` from the bottom of a parent to the top of a
    child, drawn in one absolutely positioned SVG under the beads.
  - A letter bead is a `<button>` `Bead`, size `min(2.75rem, column width - 0.375rem)` but never under
    2.75rem of touch area (pad the button), `state="unknown"`, showing its letter. The bead under the cursor
    has `held`. An end mark is a second ring: `box-shadow: 0 0 0 3px var(--well), 0 0 0 5px var(--hue)`.
    A visited bead (level 4) has `background: var(--hue)`.
  - The root is a 1.25rem ring (`box-shadow: inset 0 0 0 3px var(--rod-2)`), with `held` styling when the
    cursor is on it.
  - Level 1 only: the seat "new" is a `Bead state="seat"` of the same size showing a plus (`Icon name="plus"`),
    hanging as the last child of the cursor, label "Grow a new bead".
  - Level 2 only: the word list (`starts__list`) is a row of long beads under the tree, wrapping, each word in
    `t-code`; a tested word that fits shows `Icon name="check"` after it; a tested word that does not is at
    `opacity: 0.4`.
  - Level 3 only: the five words sit above the tree as one `t-label` line: "DO, DOG, DOT, CAR, CARD".
- **Row 3, actions:** level 1 none; level 2 `Press kind="hue"` "Count below" (disabled until the prefix is
  reached); level 3 phase one `Press kind="hue"` "Marks are set", phase two none; level 4 `Press kind="hue"`
  "That is every match".
- **Keys:** none beyond Tab, Enter and Space.
- **Labels:** a bead: "Letter {letter}", plus ", a word ends here" when marked; the root: "The top of the tree".

### 3.5 Acceptance

- **S1** Words, questions, costs and strings are exactly §3.1 and §3.3.
- **S2** The tree's layout never overlaps two beads at 440 x 956 on the widest level (level 2, six leaves).
- **S3** In level 3 a wrong mark is what makes an answer wrong: with DO unmarked the third question spends 2.
- **S4** The optimal lines end "At par.": level 1 following wherever possible; level 2 the tree route only;
  level 3 marking O (of DO), G, T, R, D and walking; level 4 visiting C, A, T, O, T.

---

## 4. `rollback`: Roll back

### 4.1 Definition (exact strings)

- `id` `rollback`; `title` "Roll back"; `pitch` "Be the database: keep only what you need to undo a transaction.";
  `unit` `cd-practical`; `concepts` `['cd-in-memory-db']`; `minutes` 8; `counts` `['copy', 'copies']`.
- Every level: `goal` "Run the commands. Before a SET changes a key, save what you would need to put the store back. Nothing says how a transaction will end.",
  `hint` "A rollback puts back the value a key had before the transaction first touched it. Save that once, before the first SET, and nothing else."
- `lesson.name` "Transactions with an undo log".
- `lesson.principle` "To roll a transaction back you need only the value each key had before the transaction first touched it. Keep those in an undo log and write new values straight into the store. Commit throws the log away; rollback plays it back. A transaction inside another keeps its own log and hands it to the outer one when it commits."
- `lesson.interview` "This is the in-memory database round: get, set and delete first, then BEGIN, COMMIT and ROLLBACK, then nesting. Say the design before you code: a map for the store and a stack of undo maps. Name the edge cases yourself: a key that did not exist, the same key set twice, a rollback with no transaction open."
- `lesson.code`:

```
Map<String, Integer> store = new HashMap<>();
Deque<Map<String, Integer>> undo =
    new ArrayDeque<>();
void begin() { undo.push(new HashMap<>()); }

void set(String k, int v) {
  Map<String, Integer> log = undo.peek();
  if (log != null && !log.containsKey(k))
    log.put(k, store.get(k)); // null = absent
  store.put(k, v);
}

void rollback() {
  undo.pop().forEach((k, old) -> {
    if (old == null) store.remove(k);
    else store.put(k, old);
  });
}
void commit() {
  Map<String, Integer> log = undo.pop();
  Map<String, Integer> out = undo.peek();
  if (out != null) log.forEach((k, old) -> {
    if (!out.containsKey(k)) out.put(k, old);
  });
}
```

### 4.2 Rules

- **Store:** named keys, each holding a whole number or nothing.
- **Script:** a list of commands: `BEGIN`, `SET <key> <value>`, `END`. Only the commands already run and the
  current one are shown; the next appears when the current one has run. An `END` is shown as
  "the transaction ends" until it runs.
- **Transactions** nest. Each open transaction has an **undo row**: at most one saved value per key.
- **Save a key** (allowed only while a transaction is open): copies the key's value as it is now (a number or
  "nothing") into the innermost open transaction's undo row. `run.spend(1)`. If that row already has a value
  for the key, the copy is still paid for and discarded (the first saved value stays).
- **Copy the whole store** (allowed only when the current command is the first one after a `BEGIN`): saves every
  key that the innermost row does not have yet. `run.spend(n)` where n is the number of keys in the store,
  including empty ones.
- **Run the command:**
  - `BEGIN` opens a transaction with an empty undo row.
  - `SET k v` writes v into the store.
  - `END` ends the innermost transaction. It is a **rollback** when some key that this transaction changed
    has no saved value in its row, and otherwise whatever the level says for that `END`
    (`commit` or `rollback`).
    - Rollback: every key in the row is put back to its saved value ("nothing" empties the key); keys changed
      without a saved value stay as they are; the row is discarded.
    - Commit: if another transaction is still open, each saved value in the row whose key the outer row does
      not have moves to the outer row; the row is discarded.
  - After a rollback the store is compared with the true state (what a correct database would hold). If it
    differs: `run.fail('A value could not be put back.')`.
- "A key this transaction changed" counts SETs run while it was the innermost open transaction, plus the
  changed keys of an inner transaction that committed into it.
- After the last command: `run.solve()`.
- **Par** is the number of pairs (transaction, key) in which the transaction itself runs at least one SET of
  the key: one save each, made before that transaction's first SET of the key. The test proves it by a search
  over every sequence of saves (bounded to two saves per key per command) that reaches the end without
  failing, and proves that skipping any one of those saves fails.
- **Fair** is what copying the whole store at every `BEGIN` spends.

### 4.3 Levels

Stores are listed as `key=value`; an empty key as `key=nothing`. Ends are `END(default)`.

1. `one` · name "One transaction" · store `a=1, b=2, c=3, d=4` · script `BEGIN`, `SET a 5`, `SET c 7`,
   `END(rollback)` · `par` 2, `fair` 4 ·
   `insight` "Two values saved, a and c, and the rollback was exact. b and d were never touched, so there was nothing to keep for them."
2. `same` · name "The same key" · store `a=1, b=2` · script `BEGIN`, `SET a 5`, `SET a 6`, `SET a 7`,
   `END(rollback)` · `par` 1, `fair` 2 ·
   `insight` "a changed three times and one saved value was enough: the one from before the transaction began."
3. `inside` · name "A transaction inside" · store `a=1, b=2, c=3` · script `BEGIN`, `SET a 5`, `BEGIN`, `SET a 6`,
   `SET b 9`, `END(rollback)`, `SET c 8`, `END(rollback)` · `par` 4, `fair` 6 ·
   `insight` "The inner transaction kept its own row. Rolling it back put a at 5, where the outer one had left it, and not at 1."
   (Amended 2026-11-14, 12:55 AM EST: the outer transaction now ends in a rollback. With a commit there, the
   outer saves were never needed and the true par was 2, so the level did not show its own insight.)
4. `hands` · name "The inner one commits" · store `a=1, b=2` · script `BEGIN`, `SET a 5`, `BEGIN`, `SET b 9`,
   `END(commit)`, `END(rollback)` · `par` 2, `fair` 4 ·
   `insight` "When the inner transaction committed, its saved b moved to the outer row. The outer rollback could then put b back as well as a."
5. `absent` · name "A key that was not there" · store `a=1, b=2, e=nothing` · script `BEGIN`, `SET e 4`, `SET a 3`,
   `END(rollback)` · `par` 2, `fair` 3 ·
   `insight` "The old value of e was nothing at all, and that had to be saved too. Rolling back emptied e again."

### 4.4 Board

- **Row 1:** `Readout`: value = the number of keys changed by an open transaction with no saved value in that
  transaction's row; label "changes you could not undo".
- **Row 2, the stage**, top to bottom, `gap: 1rem`:
  1. **The store** (`rollback__store`): a rod with one column per key, `gap: 0.5rem`. A column is a `<button>`
     (`rollback__key`): the key's letter above (`t-label`), and under it a `Bead` (default size, N = number
     of keys, capped at 3.5rem): `t` by the value's rank among the values 1 to 9 (`t = (value - 1) / 8`),
     showing the number; an empty key is `state="seat"`. Tapping a column saves that key (rule above). When no
     transaction is open the tap is refused: free, `feel.thud()`. Label: "Save the value of {key}".
  2. **Undo rows** (`rollback__undo`): one per open transaction, outermost first. A row is a `t-label`
     "transaction {n} keeps" followed by small beads (1.75rem) on a short rod, one per saved value, each
     showing "{key} {value}" or "{key} nothing" in `t-label` under it and the value on it (an empty one is
     `state="seat"`). A row with nothing saved shows only its label. Saved beads arrive with `var(--clack)`.
  3. **The script** (`rollback__script`): the commands run so far and the current one, one per line, in
     `t-code`. Past lines `color: var(--ink-3)`; the current line `color: var(--ink)` on
     `background: var(--lift)`, `border-radius: 0.5rem`, `padding: 0.125rem 0.5rem`. A run `END` reads
     `ROLLBACK` (in `var(--hot)`) or `COMMIT` (in `var(--hue)`). At most the last five lines are shown.
- **Row 3, actions:** `Press kind="hue"` "Run {command}", where {command} is the current command's text
  (`BEGIN`, `SET a 5`) and for an `END` the text "the end"; and, only when allowed, `Press kind="quiet"`
  "Copy the whole store".
- When a rollback runs, each restored value travels from its undo bead back to its key over 300 ms
  `var(--clack)`; the store check and `run.fail` follow 600 ms later.
- **Keys:** Enter runs the command.

### 4.5 Acceptance

- **R1** Stores, scripts, costs and strings are exactly §4.1 and §4.3; future commands are never visible.
- **R2** An `END` becomes a rollback whenever its transaction changed a key with no saved value, whatever the
  level's default; the run then fails with "A value could not be put back." unless the store happens to be
  right.
- **R3** A save made after the transaction's first SET of that key leads to failure at the rollback.
- **R4** Optimal lines end "At par.": save each key just before its transaction first sets it.
- **R5** Copying the whole store at every `BEGIN` reaches the end at exactly `fair`.

---

## 5. `probe`: Trace it

### 5.1 Definition (exact strings)

- `id` `probe`; `title` "Trace it"; `pitch` "Run a failing method by hand and point at the line that is wrong.";
  `unit` `cd-practical`; `concepts` `['cd-debugging-round']`; `minutes` 8; `counts` `['step', 'steps']`.
- Every level: `goal` "This test fails. Run the method until you can see it go wrong, then tap the line that is wrong.",
  `hint` "Say what each variable should be before you step. The bug is on the first line where one of them is not."
- `lesson.name` "Debugging by narrowing".
- `lesson.principle` "Make it fail with the smallest input, say what every variable should hold, and find the first line where one of them does not. Reading the whole method hoping to spot the bug is slower and looks worse than tracing it."
- `lesson.interview` "In a debugging round, talk through the trace: this is the input, this is what I expect here, this is what I see. Name the class of bug when you find it (off by one, a loop that does not shrink, overflow, comparing objects with ==), fix the one line, and run the failing case again."
- `lesson.code`:

```
// 1. Reproduce: the smallest failing input
// 2. Expect: what should each variable be?
// 3. Trace: step until one is not
// 4. Fix that line, then rerun the test

// The usual suspects
// i < n - 1        misses the last element
// lo = mid         a range that never shrinks
// int sum          wraps past 2.1 billion
// a.get(i) != b    compares objects, not values
```

### 5.2 Rules

- A level is a Java method, one call of it (the failing test), and the method's **trace** for that call: the
  list of states the machine passes through, one per source line executed. A state is the line about to run
  and the value of every variable. `logic.ts` builds each trace by running a small step function written to
  mirror the Java lines one for one (not typed in as data), capped at 60 states.
- The **failure** is on screen from the first state at which the level's failure condition holds (given per
  level). From then on the status line shows the level's failure text.
- **Step:** move to the next state. `run.spend(1)`. At the end of the trace: refused, free, `feel.thud()`.
- **Run to here** (a line must be selected): move forward to the next state whose line is the selected line; if
  there is none ahead, move to the state where the failure first shows, or to the end of the trace when the
  failure is already showing. `run.spend(1)`.
- **Selecting a line:** tapping a code line selects it (tapping it again clears the selection). Free.
- **This line is wrong** (enabled only when a line is selected and the failure is on screen): if the selected
  line is one of the level's wrong lines: `run.solve()`. Otherwise `run.spend(3)`, `feel.thud()`, status
  "That line does what it should." for 1500 ms.
- **Par** is the fewest Step and Run-to-here actions that bring the failure on screen, by breadth-first search
  in the test. **Fair** is par + 3.

### 5.3 Levels

Line numbers count the lines of the method as printed here, from 1.

1. `last` · name "One short" · test line "sum([2, 4, 6]) should be 12" · failure condition: the state's line
   is 5 · failure text "It returned 6." · wrong lines: 3 · expected par 1.

```
int sum(int[] a) {
  int s = 0;
  for (int i = 0; i < a.length - 1; i++)
    s += a[i];
  return s;
}
```
   Variables shown: `i`, `s`. `insight` "i stopped at 1, so a[2] was never added. The bound a.length − 1 is right for the last index and wrong as a loop limit with <."
2. `round` · name "Round and round" · test line "find([1, 3, 5, 7], 7) should be 3" · failure condition: the
   state's line is 3 and its pair (lo, hi) equals the pair of an earlier state at line 3 · failure text
   "It is going round with the same values." · wrong lines: 5 · expected par 1.

```
int find(int[] a, int t) {
  int lo = 0, hi = a.length - 1;
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] < t) lo = mid;
    else hi = mid;
  }
  return lo;
}
```
   Variables shown: `lo`, `hi`, `mid`. `insight` "With lo at 2 and hi at 3 the midpoint is 2 again, so lo = mid changes nothing. The range has to shrink every time: lo = mid + 1."
3. `big` · name "Too big" · test line "total([2000000000, 2000000000]) should be 4000000000" · failure
   condition: `s` is below 0 · failure text "s went negative." · wrong lines: 1 and 2 · expected par 1.

```
int total(int[] a) {
  int s = 0;
  for (int x : a) s += x;
  return s;
}
```
   Variables shown: `x`, `s`. `insight` "Four billion does not fit in an int, so s wrapped to −294,967,296. The sum and the return type have to be long."
4. `boxed` · name "The same, twice" · test line "same([5, 200], [5, 200]) should be true" · failure condition:
   the state's line is 5 · failure text "It returned false." · wrong lines: 4 · expected par 1.

```
boolean same(List<Integer> a,
             List<Integer> b) {
  for (int i = 0; i < a.size(); i++)
    if (a.get(i) != b.get(i))
      return false;
  return true;
}
```
   Variables shown: `i`, `a.get(i)`, `b.get(i)`. In this level each of the last two shows its number and,
   under it in `t-label`, "one object" when both are the same cached object (the value is from −128 to 127)
   and "its own object" otherwise. `insight` "Both lists held 200, in two different Integer objects, and != compared the objects. Above 127 that is always true. Use equals."

### 5.4 Board

- **Row 1:** `Readout`: value = the number of the line about to run, label "line about to run". Under it the
  status line: before the failure shows, the level's test line; from then on the failure text. Under that,
  the variables (item 2 below). (Amended 2026-11-14, 12:55 AM EST: the variables were in the stage, under
  the method, and on a phone a nine-line method pushed them out of view. They are what the player reads.)
- **Row 2, the stage**, `gap: 0.75rem`, holds the method only and scrolls when it must; the line about to
  run and the selected line are scrolled into view inside it whenever they change:
  1. **The method** (`probe__code`): one long bead per source line (base §4), `min-block-size: 2.75rem`,
     in `t-code` at 0.8125rem, `white-space: pre`, each with its line number at the left in `var(--ink-3)`,
     `inline-size: 1.25rem`. The line about to run has a 0.5rem bead in `var(--hue)` at its left edge and
     `background: var(--lift)`; the selected line is in the chosen style; a line wrongly accused flashes the
     refused style. The column is as wide as the stage, at most 30rem.
  2. **The variables** (`probe__vars`): a row, `gap: 0.75rem`, one group per variable: its name in `t-label`
     above a `Bead` (3rem, `state="unknown"`) showing its value, or a `state="seat"` bead while it has none.
     Values of more than four characters are shown under the bead in `t-figure` at 0.8125rem and the bead
     stays empty. A value that changed in the last action arrives with `var(--clack)`.
- **Row 3, actions:** `Press kind="quiet"` "Step"; `Press kind="quiet"` "Run to here" (disabled with no line
  selected); `Press kind="hue"` "This line is wrong" (disabled until a line is selected and the failure shows).
- **Keys:** S steps; R runs to the selected line; Up and Down move the selection; Enter accuses.
- **Labels:** a code line: "Line {n}: {code}".

### 5.5 Acceptance

- **P1** Methods, tests, wrong lines and strings are exactly §5.1 and §5.3; every code line is 46 characters
  or fewer.
- **P2** Each trace is generated by stepping, matches Java's result for that call (6; no return within 60
  states; −294967296; false), and the failure first shows at the state the failure condition names.
- **P3** "This line is wrong" cannot be pressed before the failure is on screen, on any level.
- **P4** A wrong accusation spends exactly 3 and leaves the trace where it was.
- **P5** Optimal lines end "At par.": on each level select the return line (levels 1, 3, 4: lines 5, 4, 6; level
  2: line 8), press "Run to here", then select the wrong line and press "This line is wrong".

---

## 6. Order of work and report

Build in this order, finishing each before the next: `wraparound`, `starts`, `rollback`, `probe`. Report per
game as base §7, with the acceptance criteria of this file (W, S, R, P) alongside G1 to G10.

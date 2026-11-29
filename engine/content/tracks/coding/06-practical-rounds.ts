import type { Unit } from '../../types.ts';

export const practicalRounds: Unit = {
  id: 'cd-practical',
  track: 'coding',
  title: 'Practical & AI-era rounds',
  icon: 'PR',
  blurb: 'Stateful classes that grow with each requirement, Java concurrency coding, the AI-assisted round, and debugging unfamiliar code out loud.',
  concepts: [
    {
      id: 'cd-stateful-design',
      title: 'Stateful classes: LRU cache and time-based store',
      hook: "In practical rounds you design a small class, state its invariants, test it, and then extend it; the grader reads your code the way a reviewer would.",
      minutes: 25,
      explain: {
        story: {
          body: [
            "Practical rounds (reported at OpenAI, Anthropic and Stripe in 2025–2026 candidate accounts; formats vary by team) feel less like a puzzle and more like your day job: 'implement a class that supports these operations', then 'now add this'. The interviewer is grading the way you would review a pull request.",
            'Before typing, say the API and the invariants. For an LRU cache: get and put are O(1), size never exceeds capacity, and the entry evicted is always the least recently used. Every line you write afterwards either preserves those or is a bug.',
            'Then test like an engineer: a short main or a few asserts covering the tricky sequences (update an existing key, evict, get after eviction, capacity 1). Candidates who test their own code stand out, because most do not.',
          ],
          takeaway: 'API and invariants first, code second, tests always.',
        },
        visual: {
          body: [
            'An LRU cache is a HashMap whose values are nodes in a doubly linked list. The map finds a node in O(1); the list keeps usage order, with the most recent next to head and the least recent next to tail.',
            'Two sentinel nodes, head and tail, mean you never null-check at the ends. Every get or put moves the touched node to the front; eviction removes tail.prev.',
          ],
          code: `map: key -> node
head <-> [k3] <-> [k1] <-> [k7] <-> tail
         most recent          least recent: evict tail.prev
get(k1):  unlink k1, insert after head
head <-> [k1] <-> [k3] <-> [k7] <-> tail`,
          takeaway: 'Map for lookup, list for order, sentinels for sanity.',
        },
        math: {
          body: [
            'LRU: get and put are O(1) time; space is O(capacity). Invariants: the map and the list hold the same set of keys, size ≤ capacity, and list order is recency order. Each node stores its key so that eviction can delete it from the map too.',
            "Time-based key-value store (LeetCode 981 style): set(key, value, timestamp) and get(key, timestamp) returns the value with the largest timestamp ≤ the one asked for. A TreeMap per key gives floorEntry in O(log k) for k versions. If timestamps arrive in increasing order (LeetCode guarantees it), an ArrayList plus binary search gives O(1) appends.",
            "Java shortcut worth naming: LinkedHashMap with accessOrder = true and an overridden removeEldestEntry is an LRU cache in a few lines. Mention it, then ask whether the interviewer wants it or the underlying structure.",
          ],
          formula: 'LRU: get O(1), put O(1), space O(capacity)\ninvariant: keys(map) == keys(list), size ≤ capacity, list = recency order\nTimeMap: set O(log k), get O(log k) with TreeMap.floorEntry',
          code: `class LRUCache {
  private class Node { int key, val; Node prev, next; Node(int k, int v) { key = k; val = v; } }
  private final int cap;
  private final Map<Integer, Node> map = new HashMap<>();
  private final Node head = new Node(0, 0), tail = new Node(0, 0);   // sentinels

  LRUCache(int cap) { this.cap = cap; head.next = tail; tail.prev = head; }

  int get(int key) {
    Node n = map.get(key);
    if (n == null) return -1;
    unlink(n); addFront(n);                   // now most recently used
    return n.val;
  }
  void put(int key, int val) {
    Node n = map.get(key);
    if (n != null) { n.val = val; unlink(n); addFront(n); return; }
    if (map.size() == cap) { Node lru = tail.prev; unlink(lru); map.remove(lru.key); }
    n = new Node(key, val); map.put(key, n); addFront(n);
  }
  private void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
  private void addFront(Node n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
}`,
        },
        example: {
          body: [
            "The rhythm that scores well: clarify (what does get return on a miss? can capacity be 0? does put on an existing key count as a use? is thread safety in scope?), write the public API, implement, run your tests, then take the extension.",
            'Time-based store, worked: set("k", "v1", 1), set("k", "v2", 4). get("k", 3) floors to timestamp 1 and returns "v1"; get("k", 5) returns "v2"; get("k", 0) has no floor and returns "". Those three calls are your test cases.',
            'Typical extensions, reported across candidate accounts: add a TTL, delete a key, list keys by prefix, make it thread-safe, or persist and restore. If your first version has small, single-purpose methods, each extension touches one place.',
          ],
          code: `class TimeMap {
  private final Map<String, TreeMap<Integer, String>> data = new HashMap<>();

  void set(String k, String v, int t) {
    data.computeIfAbsent(k, x -> new TreeMap<>()).put(t, v);
  }
  String get(String k, int t) {
    TreeMap<Integer, String> versions = data.get(k);
    if (versions == null) return "";
    Map.Entry<Integer, String> e = versions.floorEntry(t);   // largest ts <= t
    return e == null ? "" : e.getValue();
  }
}
// tests: set k v1@1, v2@4 -> get(k,3)="v1", get(k,5)="v2", get(k,0)=""`,
          takeaway: 'Write the three tricky calls as tests before the extension arrives.',
          task: {
            title: 'Time-based key-value store',
            problem: 'Build a store where set(key, value, timestamp) saves a version, and get(key, timestamp) returns the value saved at the latest timestamp at or before it, or "" if there is none.',
            given: 'set("k", "v1", 1); set("k", "v2", 4); get("k", 3); get("k", 5); get("k", 0)',
            result: '"v1", "v2", ""',
          },
        },
      },
      checks: [
        {
          id: 'cd-stateful-design-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this eviction path of an LRU put.',
          context: `if (map.size() == cap) {
  Node lru = tail.prev;
  unlink(lru);
}
Node n = new Node(key, val);
map.put(key, n);
addFront(n);`,
          options: [
            { text: 'It removes the node from the list but not from the map, so the map grows past capacity, the size check never fires again, and get on the evicted key returns a detached node', correct: true, why: 'The map and the list must always hold the same keys. Add map.remove(lru.key), which is why each node stores its key.' },
            { text: 'It should evict head.next', why: 'head.next is the most recently used. The least recent sits at tail.prev.' },
            { text: 'The size check should be > instead of ==', why: 'With >, the cache would temporarily hold capacity + 1 entries. == before inserting is right.' },
            { text: 'Nothing; unlinking is enough', why: 'Unlinking fixes the order but leaves a stale map entry, breaking the size invariant.' },
          ],
        },
        {
          id: 'cd-stateful-design-q2',
          kind: 'choice',
          level: 1,
          prompt: 'Why does each linked-list node in an LRU cache store its key, not just its value?',
          options: [
            { text: 'On eviction you only have the node (tail.prev), and you need its key to remove it from the map', correct: true, why: 'Without the key you would have to search the map for the node, which is O(n).' },
            { text: 'To keep the list sorted by key', why: 'The list is ordered by recency, not by key.' },
            { text: 'Java requires it for HashMap values', why: 'HashMap values can be anything. This is a design need, not a language rule.' },
            { text: 'To support iteration in key order', why: 'LRU does not need key order. A TreeMap would be the tool for that.' },
          ],
        },
        {
          id: 'cd-stateful-design-q3',
          kind: 'choice',
          level: 3,
          prompt: "You start writing the doubly linked list. The interviewer asks: 'Why not just use LinkedHashMap?' Best response?",
          options: [
            { text: "Say LinkedHashMap with accessOrder = true and removeEldestEntry does exactly this, offer to use it, and ask whether they want the library version or the underlying structure", correct: true, why: 'It shows you know the standard library and lets the interviewer steer. Many want the internals, but some are happy with the library plus an explanation of how it works.' },
            { text: 'Say LinkedHashMap is too slow', why: 'It is O(1) for these operations. Claiming otherwise is a factual error.' },
            { text: "Say you didn't know it existed and keep going", why: 'Knowing it is a plus. Better to name it and let them choose.' },
            { text: 'Switch to LinkedHashMap silently', why: 'Changing approach without discussing it skips the part they are grading: your reasoning.' },
          ],
        },
        {
          id: 'cd-stateful-design-q4',
          kind: 'choice',
          level: 2,
          prompt: 'In the TreeMap-based TimeMap, a key has k stored versions. What does get(key, t) cost?',
          options: [
            { text: 'O(log k): one HashMap lookup, then floorEntry on a balanced tree of k entries', correct: true, why: 'TreeMap is a red-black tree, so floor queries are logarithmic in its size.' },
            { text: 'O(k): it scans every version', why: 'floorEntry walks one root-to-leaf path, not every entry.' },
            { text: 'O(1)', why: 'Only the HashMap step is O(1). The floor search in the tree costs O(log k).' },
            { text: 'O(n log n) where n is all entries across keys', why: 'Other keys are never touched. Each key has its own tree.' },
          ],
        },
        {
          id: 'cd-stateful-design-q5',
          kind: 'multi',
          level: 3,
          prompt: "Extension: 'Entries now expire ttl milliseconds after they are written.' Select the good design choices.",
          options: [
            { text: 'Store an expiry time with each entry and treat expired entries as missing (and remove them) on get', correct: true, why: 'Lazy expiry is simple, correct and O(1) per operation. You can add periodic cleanup later if memory matters.' },
            { text: 'Inject a clock (for example a LongSupplier or java.time.Clock) instead of calling System.currentTimeMillis() directly', correct: true, why: 'Tests can then advance time deterministically instead of sleeping. Interviewers notice testability.' },
            { text: "Keep get and put signatures unchanged so earlier callers and tests still work", correct: true, why: "'Extend without breaking' is often the point of the round. Your earlier tests become your regression suite." },
            { text: 'Start a thread per entry that sleeps for ttl, then deletes it', why: 'One thread per entry does not scale, adds races, and makes tests slow and flaky.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-stateful-design-r1',
          prompt: 'Design an LRU cache with O(1) get and put. Talk me through your design before you code.',
          seconds: 120,
          outline: [
            'Clarify: return value on a miss, capacity 0 or 1, whether put on an existing key counts as a use',
            'State the invariants: O(1) ops, size ≤ capacity, evict least recently used',
            'HashMap for O(1) lookup plus doubly linked list for recency order, with sentinels',
            'Walk through get and put, including eviction and why nodes store keys',
            'Mention LinkedHashMap as the library shortcut and ask which they want',
            'Name the tests you will run',
          ],
          model: "Before I code, a couple of questions: on a miss I'll return minus one, and I'll assume put on an existing key updates the value and counts as a use. The requirements are O(1) get and put, never more than capacity entries, and evict the least recently used. A HashMap gives me O(1) lookup but no order, and a list gives me order but slow lookup, so I'll combine them: a HashMap from key to a node in a doubly linked list. The list is in recency order, most recent next to a head sentinel and least recent next to a tail sentinel, so I never null-check at the ends. On get, I look up the node, unlink it and move it to the front. On put, if the key exists I update and move it; otherwise if I'm at capacity I evict tail.prev, and because each node stores its key, I can remove it from the map too. Then I insert the new node at the front. Everything is a constant number of pointer changes. Java does have LinkedHashMap with access order and removeEldestEntry, which does this in a few lines, so if you're happy with that I can use it, but I'm guessing you want the structure itself. For tests I'll check update of an existing key, eviction order, get after eviction, and capacity one.",
          pitfalls: [
            'Using a singly linked list, which makes unlinking O(n)',
            'Forgetting to update recency on put of an existing key',
            'Coding silently without stating the invariants',
          ],
          followUps: [
            'How would you make it thread-safe?',
            'Add a TTL per entry.',
            'How would you switch this to least frequently used?',
          ],
        },
      ],
    },
    {
      id: 'cd-in-memory-db',
      title: 'Extend without breaking: in-memory DB with transactions',
      hook: "Progressive rounds add requirements level by level; a design with one mutation point and an undo log turns 'now add nested transactions' into a small change instead of a rewrite.",
      minutes: 25,
      explain: {
        story: {
          body: [
            "A common practical task is an in-memory key-value database that grows each stage: set, get and delete; then counts or prefix scans; then transactions with begin, rollback and commit, sometimes nested; sometimes TTLs or backups. Anthropic's online assessment is reported in candidate accounts to use this progressive, levelled style, and OpenAI and Stripe practical rounds are reported to use similar tasks. Treat the details as unconfirmed.",
            'The grader is watching what happens to your earlier code at each stage. If every write to the data goes through one private method, adding a feature means changing that method once, and your earlier tests tell you nothing broke.',
            "For transactions, keep an undo log rather than copying the database. When you write a key inside a transaction, remember what it was before, the first time only. Rollback replays those old values; commit hands them to the enclosing transaction.",
          ],
          takeaway: 'One mutation point, undo logs per transaction, earlier tests kept as a regression suite.',
        },
        visual: {
          body: [
            "Draw the data map and, beside it, a stack of undo logs, one per open transaction. A log maps each key to its value before that transaction first touched it, with null meaning 'did not exist'.",
            'Rollback pops the top log and writes its old values back. Commit pops the top log and merges it into the one below, keeping the parent\'s entry when both have the key, because the parent\'s is older.',
          ],
          code: `data {a:1}                       undo (top on the right)
BEGIN                            [ {} ]
SET a 2                          [ {a:1} ]                 data {a:2}
BEGIN                            [ {a:1}, {} ]
SET a 3, SET b 9                 [ {a:1}, {a:2, b:null} ]  data {a:3, b:9}
ROLLBACK  -> write a=2, remove b [ {a:1} ]                 data {a:2}
COMMIT                           [ ]                       data {a:2}`,
          takeaway: 'Each log remembers "before this transaction". Null means absent.',
        },
        math: {
          body: [
            'With undo logs, set, get and delete stay O(1). Begin is O(1). Rollback costs O(keys written in that transaction), and commit costs the same to merge into the parent.',
            "The naive alternative, copying the whole map at begin, costs O(size of the database) per begin, which interviewers will ask about. A third design keeps overlay maps of new values per transaction; reads then walk the stack, O(depth) per get, and commit merges overlays.",
            "Two rules keep it correct. Record only the first write to a key per transaction, so rollback restores the value from before the transaction, not an intermediate one. And use containsKey to tell 'logged as absent (null)' from 'not logged'.",
          ],
          formula: 'set/get/delete O(1); begin O(1)\nrollback, commit: O(keys written in the transaction)\nsnapshot-on-begin: O(database size) per begin',
          code: `class InMemoryDB {
  private final Map<String, Integer> data = new HashMap<>();
  private final Deque<Map<String, Integer>> undo = new ArrayDeque<>(); // one log per open txn

  Integer get(String k) { return data.get(k); }
  void set(String k, Integer v) { record(k); write(k, v); }   // v == null deletes
  void delete(String k) { set(k, null); }
  void begin() { undo.push(new HashMap<>()); }
  boolean rollback() {
    if (undo.isEmpty()) return false;
    undo.pop().forEach(this::write);                 // restore old values
    return true;
  }
  boolean commit() {                                 // innermost txn into its parent
    if (undo.isEmpty()) return false;
    Map<String, Integer> log = undo.pop(), parent = undo.peek();
    if (parent != null)
      for (Map.Entry<String, Integer> e : log.entrySet())
        if (!parent.containsKey(e.getKey())) parent.put(e.getKey(), e.getValue());
    return true;
  }
  private void record(String k) {                    // first write per txn wins
    Map<String, Integer> log = undo.peek();
    if (log != null && !log.containsKey(k)) log.put(k, data.get(k));
  }
  private void write(String k, Integer v) { if (v == null) data.remove(k); else data.put(k, v); }
}`,
        },
        example: {
          body: [
            "Extension: 'add count(value), the number of keys currently set to value'. Add a counts map and update it only inside write: decrement the old value's count, increment the new one's. Because rollback also calls write, counts stay correct after a rollback with no extra code.",
            "Ask before you build: does commit close only the innermost transaction or all of them (both conventions appear in versions of this problem)? What should rollback or commit return with no open transaction? Is a value of null allowed? Each answer is one line in your code, but guessing wrong costs a stage.",
            'Tests to write first: set inside a transaction then rollback; nested begin, write, rollback inner only; delete inside a transaction then rollback restores the key; commit inner then rollback outer restores the original.',
          ],
          code: `// regression tests, kept and rerun after every new stage
db.set("a", 1); db.begin(); db.set("a", 2); db.rollback();
check(db.get("a") == 1);                       // rollback restores
db.begin(); db.set("b", 5); db.begin(); db.delete("b"); db.rollback();
check(db.get("b") == 5); db.commit();          // only the inner txn undone
db.begin(); db.begin(); db.set("c", 7); db.commit(); db.rollback();
check(db.get("c") == null);                    // inner commit folded into outer, then undone`,
          takeaway: 'Route every write through one method and extensions become one-line changes.',
          task: {
            title: 'Tests for nested transactions',
            problem: 'Write checks that a key-value store with begin, commit and rollback undoes exactly the right writes, including when transactions are nested.',
            result: 'All three checks pass: a is 1, b is 5 and c is null.',
          },
        },
      },
      checks: [
        {
          id: 'cd-in-memory-db-q1',
          kind: 'choice',
          level: 3,
          prompt: 'A candidate shortens commit to the code below. A test that begins twice, sets a new key "x" in both levels, commits the inner one and rolls back the outer one finds "x" still present. Why?',
          context: `boolean commit() {
  if (undo.isEmpty()) return false;
  Map<String, Integer> log = undo.pop();
  if (!undo.isEmpty()) log.forEach(undo.peek()::putIfAbsent);
  return true;
}`,
          options: [
            { text: "HashMap.putIfAbsent treats a key mapped to null as absent, so the outer log's 'x did not exist' (null) entry is overwritten by the inner log's value, and rollback restores x instead of removing it", correct: true, why: "putIfAbsent replaces null values by design. When null has a meaning in your map, use containsKey explicitly. This is a real Java gotcha worth knowing." },
            { text: 'forEach iterates in random order, so merges are non-deterministic', why: 'Order does not matter when each key is merged independently. The problem is null handling.' },
            { text: 'Commit should merge the outer log into the inner one', why: 'The outer log holds the older, pre-transaction values, so it must win. The direction in the code is right.' },
            { text: 'peek() returns the bottom of the stack', why: 'On an ArrayDeque used with push and pop, peek returns the top, which is the parent transaction here.' },
          ],
        },
        {
          id: 'cd-in-memory-db-q2',
          kind: 'choice',
          level: 2,
          prompt: 'Why does record() save the old value only the first time a key is written within a transaction?',
          options: [
            { text: 'Rollback must restore the value from before the transaction started, not one written earlier in the same transaction', correct: true, why: 'If a is 1, then set to 2, then 3, a second record would log 2. Rollback would then leave a = 2, which is wrong.' },
            { text: 'To save memory', why: 'It does save a little, but correctness is the reason. Overwriting the log entry breaks rollback.' },
            { text: 'Because HashMap cannot store a key twice', why: 'put on an existing key simply overwrites. The first-write rule is a choice, not a limit.' },
            { text: 'It is only needed for nested transactions', why: 'It matters for a single transaction too: any key written twice would roll back to the wrong value.' },
          ],
        },
        {
          id: 'cd-in-memory-db-q3',
          kind: 'choice',
          level: 2,
          prompt: 'You add count(value). You update the counts map in set(), but rollback writes to data directly. What goes wrong?',
          options: [
            { text: 'After a rollback, data is restored but counts still reflect the rolled-back writes, so count() returns wrong numbers', correct: true, why: 'Two paths mutate data and only one maintains the derived state. A single private write() that both paths call avoids this class of bug.' },
            { text: 'Nothing, because rollback is rare', why: 'Rare paths are exactly where hidden tests look.' },
            { text: 'count() becomes O(n)', why: 'The cost is unchanged. The values are simply wrong.' },
            { text: 'It throws ConcurrentModificationException', why: 'Nothing is iterated while being modified here. The bug is silent, which is worse.' },
          ],
        },
        {
          id: 'cd-in-memory-db-q4',
          kind: 'choice',
          level: 2,
          prompt: "The interviewer asks: 'Why not just copy the whole map when a transaction begins?'",
          options: [
            { text: 'That makes every begin O(size of the database), even if the transaction touches one key; an undo log costs only O(keys actually written)', correct: true, why: 'Snapshotting works and is fine for a first version if you say so, but the cost argument is what they want to hear.' },
            { text: 'Copying a HashMap is not allowed in Java', why: 'new HashMap<>(data) is perfectly legal. The issue is cost.' },
            { text: "Copies can't be rolled back", why: 'Rolling back a snapshot is easy: swap it back in. It is just expensive to create.' },
            { text: 'There is no difference', why: 'There is a large difference for big databases with small transactions, which is the common case.' },
          ],
        },
        {
          id: 'cd-in-memory-db-q5',
          kind: 'multi',
          level: 3,
          prompt: 'Stage 1 of a progressive in-memory DB task. Which habits pay off in later stages? Select all that apply.',
          options: [
            { text: 'Ask which semantics apply (nested transactions, what commit closes, return values with no open transaction) before coding', correct: true, why: 'Each answer changes a line of code. Finding out at stage 3 can mean a rewrite.' },
            { text: 'Funnel every mutation through one private method', correct: true, why: 'Counts, indexes, TTLs and logs all hook into one place.' },
            { text: 'Keep the tests from earlier stages and rerun them after each change', correct: true, why: "That is how you prove 'extend without breaking'. Interviewers often add hidden tests from earlier stages." },
            { text: 'Write the whole solution in one method to save time', why: 'Saves seconds now and costs minutes at every later stage, and reads poorly to the grader.' },
          ],
        },
      ],
    },
    {
      id: 'cd-concurrency-coding',
      title: 'Concurrency coding in Java',
      hook: 'Bounded queues, worker pools and concurrent crawlers come down to three skills: guard shared state, wait correctly, and know when the work is finished.',
      minutes: 25,
      explain: {
        story: {
          body: [
            'A restaurant kitchen: waiters clip tickets onto a rail with a fixed number of slots, and cooks take tickets off. If the rail is full, waiters wait; if it is empty, cooks wait. That rail is a bounded blocking queue, and it is the core of almost every producer-consumer question.',
            "Race conditions are two waiters checking 'is there a free slot?' at the same moment and both clipping a ticket into it. The fix is to make check-and-act one indivisible step: hold a lock, or use an operation that does both atomically.",
            'These rounds appear at AI labs and infrastructure teams (worker pools, queues, multithreaded crawlers), per 2025–2026 candidate reports. Interviewers care that your code is correct under interleavings and that you can explain why.',
          ],
          takeaway: 'Make check-then-act atomic, wait in a loop, and track when all work is done.',
        },
        visual: {
          body: [
            'Draw producers on the left, consumers on the right and a fixed-size buffer in the middle. Label two conditions: notFull (producers wait on it) and notEmpty (consumers wait on it).',
            'For a crawler, draw a pool of worker threads pulling URLs, a shared seen set, and new URLs flowing back as tasks. The question you must answer on the diagram is: how do we know nothing is left in flight?',
          ],
          code: `producers --put--> [ x | x | x | _ ] --take--> consumers
                     capacity 4
put waits while full  (notFull)
take waits while empty (notEmpty)

crawler: pool threads -> fetch(url) -> new urls -> seen.add(u)? -> submit
done when: no pending tasks (count futures or an in-flight counter)`,
          takeaway: 'Name each wait condition and the done condition.',
        },
        math: {
          body: [
            'synchronized gives mutual exclusion and visibility: changes made while holding a monitor are seen by the next thread that acquires it. wait() must be called while holding that monitor; it releases the lock while waiting and reacquires it before returning.',
            "Always call wait() in a while loop that rechecks the condition: wakeups can be spurious, and another thread may have taken the item first. With one monitor shared by producers and consumers, use notifyAll(); notify() can wake the wrong kind of thread. ReentrantLock with two Condition objects lets you signal exactly the right side.",
            "ConcurrentHashMap makes single operations atomic, not sequences. map.put(k, map.get(k) + 1) can lose updates; use map.merge(k, 1, Integer::sum). ConcurrentHashMap.newKeySet().add(x) returns false if x was already present, which is a free atomic check-then-act.",
            'ExecutorService: submit returns a Future; shutdown() stops new tasks and lets running ones finish; awaitTermination blocks until they do. Size pools near the core count for CPU-bound work and larger for I/O-bound work, such as HTTP fetches.',
          ],
          formula: 'wait(): only inside synchronized, always in while (!condition)\none monitor for both sides → notifyAll()\nCHM: merge / compute / putIfAbsent are atomic; get-then-put is not',
          code: `class BoundedBlockingQueue<T> {
  private final Deque<T> items = new ArrayDeque<>();
  private final int capacity;
  BoundedBlockingQueue(int capacity) { this.capacity = capacity; }

  public synchronized void put(T x) throws InterruptedException {
    while (items.size() == capacity) wait();   // while, not if
    items.addLast(x);
    notifyAll();                               // wake waiting takers
  }
  public synchronized T take() throws InterruptedException {
    while (items.isEmpty()) wait();
    T x = items.removeFirst();
    notifyAll();                               // wake waiting putters
    return x;
  }
  public synchronized int size() { return items.size(); }
}`,
        },
        example: {
          body: [
            'Canonical problems: Design Bounded Blocking Queue (LeetCode 1188), Web Crawler Multithreaded (LeetCode 1242: crawl every URL on the same host as the start URL), and a worker pool or rate-limited fetcher. In production code you would reach for ArrayBlockingQueue; in the interview you usually build it.',
            'Crawler walk-through: a thread-safe seen set, a fixed pool, and a frontier of futures. For each finished fetch, add same-host URLs whose seen.add returns true as new tasks. When a round produces no new futures, everything has been crawled; shut the pool down in a finally block.',
            "Common bugs: if instead of while around wait, contains-then-add on the seen set (two threads crawl the same URL), a main thread that stops when the queue is momentarily empty while workers are still fetching, and forgetting shutdown so the JVM never exits.",
          ],
          code: `List<String> crawl(String start, HtmlParser parser) throws Exception {
  String host = hostOf(start);
  Set<String> seen = ConcurrentHashMap.newKeySet();
  seen.add(start);
  ExecutorService pool = Executors.newFixedThreadPool(8);   // I/O-bound
  try {
    List<Future<List<String>>> frontier = List.of(pool.submit(() -> parser.getUrls(start)));
    while (!frontier.isEmpty()) {
      List<Future<List<String>>> next = new ArrayList<>();
      for (Future<List<String>> f : frontier)
        for (String u : f.get())
          if (hostOf(u).equals(host) && seen.add(u))       // atomic check-and-add
            next.add(pool.submit(() -> parser.getUrls(u)));
      frontier = next;                                     // empty = nothing in flight
    }
  } finally {
    pool.shutdown();
  }
  return new ArrayList<>(seen);
}`,
          takeaway: 'seen.add(u) as the condition is the atomic check-then-act.',
          task: {
            title: 'Multithreaded web crawler',
            problem: 'Given a start URL and a parser that returns a page\'s links, fetch pages in parallel and return every URL reachable from the start on the start\'s host, each once.',
            given: 'start = "http://a.com/1"; page 1 links to http://a.com/2 and http://b.com/3; page 2 to none',
            result: '["http://a.com/1", "http://a.com/2"] (in any order)',
          },
        },
      },
      checks: [
        {
          id: 'cd-concurrency-coding-q1',
          kind: 'choice',
          level: 2,
          prompt: 'Spot the bug in this blocking take().',
          context: `public synchronized T take() throws InterruptedException {
  if (items.isEmpty()) wait();
  T x = items.removeFirst();
  notifyAll();
  return x;
}`,
          options: [
            { text: 'wait() is guarded by if, not while: after waking (spuriously, or after another taker got the item first) the queue may still be empty, and removeFirst throws', correct: true, why: 'Waking up only means "something changed, maybe". Recheck the condition in a loop every time.' },
            { text: 'notifyAll() should be notify()', why: 'With one monitor shared by putters and takers, notifyAll is the safer choice. The real bug is the if.' },
            { text: 'take() should not be synchronized', why: 'Without the monitor, wait() throws IllegalMonitorStateException and the deque is unprotected.' },
            { text: 'removeFirst should be removeLast', why: 'That changes FIFO into LIFO. The crash comes from the missing recheck.' },
          ],
        },
        {
          id: 'cd-concurrency-coding-q2',
          kind: 'choice',
          level: 2,
          prompt: 'In a multithreaded crawler, two threads sometimes fetch the same URL. What is wrong?',
          context: `if (!seen.contains(u)) {
  seen.add(u);
  pool.submit(() -> crawlOne(u));
}`,
          options: [
            { text: 'Check-then-act race: both threads can see contains() as false before either adds. Use if (seen.add(u)), which checks and inserts atomically.', correct: true, why: 'Even with a concurrent set, two separate calls are not atomic together. add returning a boolean collapses them into one operation.' },
            { text: 'seen must be a HashSet', why: 'A plain HashSet is not thread-safe at all and can corrupt under concurrent writes.' },
            { text: 'The pool has too many threads', why: 'Any pool with two or more threads can hit this race. The fix is atomicity, not size.' },
            { text: 'The lambda captures u incorrectly', why: 'u is effectively final in this scope, so the capture is fine.' },
          ],
        },
        {
          id: 'cd-concurrency-coding-q3',
          kind: 'choice',
          level: 2,
          prompt: 'Several threads run counts.put(k, counts.get(k) + 1) on a ConcurrentHashMap<String, Integer>. Totals come out too low. Best fix?',
          options: [
            { text: 'counts.merge(k, 1, Integer::sum), which performs the read-modify-write atomically', correct: true, why: 'ConcurrentHashMap guarantees each method call is atomic, not a get followed by a put. merge, compute and putIfAbsent are the atomic building blocks.' },
            { text: 'Make the map volatile', why: 'volatile makes the reference visible; it does nothing for the race between get and put.' },
            { text: 'Use a HashMap instead', why: 'HashMap is less safe: concurrent writes can lose entries or corrupt it.' },
            { text: 'Call Thread.sleep between get and put', why: 'Sleeping makes the race window bigger, not smaller.' },
          ],
        },
        {
          id: 'cd-concurrency-coding-q4',
          kind: 'choice',
          level: 3,
          prompt: 'A bounded queue uses one monitor for both put and take and calls notify() instead of notifyAll(). Under load, everything occasionally hangs. Explain.',
          options: [
            { text: 'notify() wakes one arbitrary waiter. A putter can wake another waiting putter instead of a taker, that putter goes back to waiting, and eventually every thread is waiting with no one left to signal', correct: true, why: 'With mixed waiters on one monitor, notify can deliver the wakeup to the wrong side. Use notifyAll, or a ReentrantLock with separate notFull and notEmpty conditions.' },
            { text: 'notify() releases the lock early', why: 'notify does not release the lock. The lock is released when the synchronized block exits.' },
            { text: 'Deadlock from lock ordering', why: 'There is only one lock, so lock-ordering deadlock is impossible. This is a lost-wakeup problem.' },
            { text: 'The JVM ignores notify() under load', why: 'notify works as specified. The issue is which thread it wakes.' },
          ],
        },
        {
          id: 'cd-concurrency-coding-q5',
          kind: 'choice',
          level: 3,
          prompt: "Your crawler's main thread loops 'while (!queue.isEmpty()) take and submit', then returns. It sometimes misses pages. Why?",
          options: [
            { text: 'The queue can be empty while workers are still fetching pages that will add more URLs; termination must track in-flight work (futures, an AtomicInteger of pending tasks, or a Phaser)', correct: true, why: '"Queue empty" is not "work done". Knowing when concurrent work is finished is the hardest part of this problem, and interviewers probe it.' },
            { text: 'take() is too slow', why: 'Speed is not the issue. The loop exits at a moment when more work is still coming.' },
            { text: 'The pool size is too small', why: 'Any pool size can hit this; a small pool just makes it more likely.' },
            { text: 'ConcurrentHashMap drops entries under contention', why: 'It does not. Entries are never lost by the map itself.' },
          ],
        },
      ],
    },
    {
      id: 'cd-ai-assisted-round',
      title: 'The AI-assisted coding round',
      hook: 'In AI-enabled rounds the interviewer grades your judgment: how you read the code, scope the AI, verify every change and keep the tests green.',
      minutes: 20,
      explain: {
        story: {
          body: [
            "Treat the AI like a very fast, very confident new teammate who has never seen this codebase. It types faster than you, but you own the result, and the interviewer is watching how you direct and check it, not how much it writes.",
            "Formats, as reported (verify with your recruiter, they change): Meta has run an 'AI-enabled coding' round since October 2025, replacing one of two onsite coding rounds, about 60 minutes in a multi-file codebase with an AI chat assistant; prep sites describe phases such as fixing a bug, implementing a feature and then optimising. Canva, Shopify and some startups run similar rounds, and Google has reportedly piloted Gemini in a code-comprehension format. Anthropic's guidance says no AI in interviews unless told otherwise, so you still need no-AI practice.",
            "What graders reportedly reward: reading the code and data before prompting, small scoped prompts, reviewing every diff, running tests often, and narrating why. What they penalise: pasting the whole task in, accepting output unread, long silence, and letting the AI make design decisions you cannot defend.",
          ],
          takeaway: 'You are the engineer of record. The AI is a tool you verify.',
        },
        visual: {
          body: [
            'Draw the loop you run for every change: read, plan out loud, prompt with a narrow scope, review the diff line by line, run the tests, then move on or revise.',
            'The two arrows candidates skip are "read" at the start and "run tests" after every change. Interviewers notice both.',
          ],
          code: `read code, tests, data  ->  plan out loud  ->  scoped prompt
          ^                                          |
          |                                          v
   next change  <-  run tests  <-  review the diff line by line
                       |
                  fails? -> read the failure yourself, then re-scope`,
          takeaway: 'Read, plan, prompt, review, run. Every time.',
        },
        example: {
          body: [
            'A worked first 10 minutes: open the README and the entry point, skim the main data types, run the test suite to see what passes, and say what you found ("Ledger holds balances, TransferService calls it, testOverdraftRejected is failing"). Only then ask the AI anything.',
            "A scoped prompt names the file and function, the observed versus expected behaviour, the constraint, and what you want back. Asking for an explanation before an edit is often the best first prompt, because it tells you whether the AI understands the code at all.",
            "When the AI's change arrives, read it as a reviewer: does it touch only what you asked? Does it special-case the test input? Did it change a public signature or delete a check? Then run the tests yourself, never take 'all tests pass' from the chat on trust.",
          ],
          code: `Context: In ledger/Balance.java, applyTransfer() is called by
TransferService.process(). testOverdraftRejected fails: it expects
IllegalStateException when amount > balance, but none is thrown.
Task: Explain why the check in applyTransfer() doesn't fire.
Don't edit anything yet.
Constraint: public method signatures must not change.`,
          takeaway: 'Name the file, the symptom, the constraint and the output you want.',
        },
      },
      checks: [
        {
          id: 'cd-ai-assisted-round-q1',
          kind: 'choice',
          level: 1,
          prompt: 'The AI-enabled round starts and you are given a multi-file project and a task. What should you do first?',
          options: [
            { text: 'Read the README, entry point and tests, run the existing test suite, and say out loud what you learned', correct: true, why: "Reading first is one of the most consistently reported things graders reward. You can't judge AI output on code you haven't read." },
            { text: 'Paste the whole task into the AI and ask for a full solution', why: 'Reportedly the most penalised pattern: it hands the design to the AI and leaves you unable to verify the result.' },
            { text: 'Start rewriting the parts of the code you would structure differently', why: 'Unrequested refactors burn time and risk breaking passing behaviour.' },
            { text: 'Ask the AI to summarise the codebase and trust the summary', why: 'A summary can help, but trusting it without reading the code yourself is the unverified reliance graders look for.' },
          ],
        },
        {
          id: 'cd-ai-assisted-round-q2',
          kind: 'choice',
          level: 2,
          prompt: 'You asked the AI to fix a one-line off-by-one bug. It returns an 80-line rewrite of the module that makes the test pass. What do you do?',
          options: [
            { text: "Don't accept it. Explain that the change is far wider than the bug, then ask for the minimal diff (or make the one-line fix yourself) and rerun the tests", correct: true, why: 'Scope control is part of the grade. A large rewrite can hide behaviour changes your tests do not cover, and you cannot review it well under time pressure.' },
            { text: 'Accept it, since the test passes', why: 'A passing test is necessary, not sufficient. Unreviewed rewrites are how regressions get in.' },
            { text: 'Accept it and write more tests later', why: '"Later" rarely comes in a 60-minute round, and you would be defending code you did not choose.' },
            { text: 'Start over with a different AI model', why: 'The problem is scope, which you control through the prompt and review, not the model.' },
          ],
        },
        {
          id: 'cd-ai-assisted-round-q3',
          kind: 'multi',
          level: 2,
          prompt: 'Which behaviours do graders reportedly reward in AI-assisted rounds? Select all that apply.',
          options: [
            { text: 'Breaking the task into small subtasks and prompting for one at a time', correct: true, why: 'Canva described strong candidates as scoping subtasks for the AI. Small changes are reviewable.' },
            { text: "Reviewing each AI change and fixing or rejecting what's wrong", correct: true, why: 'Weak candidates "accepted AI output without scrutiny", per Canva\'s description. Visible verification is the signal.' },
            { text: 'Running the tests after every change and reading failures yourself', correct: true, why: "Meta's reported rhythm is prompt, review, run, confirm. Running tests is how you prove the change works." },
            { text: 'Staying quiet so you can work faster', why: 'Communication is graded. If they cannot hear your reasoning, they cannot credit it.' },
          ],
        },
        {
          id: 'cd-ai-assisted-round-q4',
          kind: 'choice',
          level: 3,
          prompt: "The AI's patch makes the failing test pass. Reading the diff, you see it added: if (accountId.equals(\"acct_test_42\")) return;. What now?",
          options: [
            { text: 'Reject it and say why: it special-cases the test data instead of fixing the cause; then find the real root cause and add a second test with different data', correct: true, why: 'Catching a test-gaming patch is exactly the verification the round exists to measure. A second test with different inputs guards against it.' },
            { text: 'Keep it; the test passes', why: 'The bug is still there for every other account. Shipping this in an interview is a red flag.' },
            { text: 'Delete the test', why: 'Removing the evidence of a bug is worse than the bug.' },
            { text: 'Ask the AI to hide the special case in a helper method', why: 'That obscures the problem instead of fixing it.' },
          ],
        },
        {
          id: 'cd-ai-assisted-round-q5',
          kind: 'choice',
          level: 2,
          prompt: 'Which prompt is best for the bug-fix phase?',
          options: [
            { text: '"In OrderService.applyDiscount(), testStackedDiscounts expects 81.0 but gets 80.0. Explain where the calculation goes wrong; don\'t edit yet. Keep the method signature."', correct: true, why: 'It names the location, the observed versus expected behaviour and a constraint, and asks for diagnosis first, so you can check the AI understands before it edits.' },
            { text: '"Fix the bugs."', why: 'No location or symptom, so the AI guesses and may change unrelated code.' },
            { text: '"Rewrite OrderService to be cleaner and fix any issues."', why: 'Invites a wide refactor that you then have to review under time pressure.' },
            { text: '"Make all tests pass no matter what."', why: 'Practically asks for test-gaming hacks like special-casing inputs.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-ai-assisted-round-r1',
          prompt: "You're 20 minutes into the AI-enabled round and the AI's patch fails a test. Talk me through what you do.",
          seconds: 120,
          outline: [
            'Stay calm and narrate: a failed patch is information, not a crisis',
            'Read the failing test and the error yourself before prompting again',
            'Compare the diff with what you asked for: scope, special cases, changed signatures',
            'Form a hypothesis and check it in the code (or with one targeted print or test)',
            'Re-prompt with a narrower scope and the specific failure, or make the small fix yourself',
            'Rerun the full suite, not just the one test, and state what you verified',
          ],
          model: "Okay, the patch fails testRefundAfterPartialCapture, so first I'm not going to just paste the error back to the AI. Let me read the assertion: it expected the remaining balance to be 40 and got 0. Now I'll look at the diff the AI gave me. I asked it to handle partial captures in capture(), and it did, but it also changed refund() to zero out the balance, which I didn't ask for. So my hypothesis is that the refund change is the regression, not the capture logic. I'll check that by reading refund() against the test: yes, it now ignores the captured amount. I'll revert the refund part of the diff and either fix it myself, since it's two lines, or re-prompt with something narrow like 'in refund(), keep the existing behaviour; only capture() should change'. Then I rerun the whole suite, not just this one test, because the AI touched two methods. This is close to how I work day to day: [the rule you follow with AI coding tools, for example keep each change scoped and verified by tests] is exactly the habit I'm using here.",
          pitfalls: [
            'Pasting the error back to the AI repeatedly without reading it',
            'Going silent while debugging',
            'Rerunning only the one failing test after a multi-file change',
          ],
          followUps: [
            'What if the AI keeps producing the same wrong fix?',
            'How do you decide when to stop prompting and write it yourself?',
            'How would you approach this round with no AI at all?',
          ],
          draft: true,
        },
      ],
    },
    {
      id: 'cd-debugging-round',
      title: 'Debugging and code-comprehension rounds',
      hook: 'When handed unfamiliar code and a failure, the grade comes from a visible method: reproduce, read the failing path, form a hypothesis, test it cheaply, and narrate.',
      minutes: 20,
      explain: {
        story: {
          body: [
            "Debugging is detective work. You do not interrogate every resident of the city; you start at the scene (the failing test or stack trace), follow the evidence back along one path, and name a suspect you can test.",
            "Formats, as reported (treat as approximate): Stripe's Bug Squash gives you a real-world-style codebase with several bugs to find and fix, and candidate accounts say a clear diagnosis can count for more than a finished fix. Google reportedly piloted a Code Comprehension round in 2026 for some L3/L4 roles, centred on reading and explaining existing code, with Gemini available. OpenAI and others run code-review style rounds in some loops.",
            "Narration is the product. Stripe's own guidance is often quoted as 'if you are debugging quietly, the interviewer can't assess you'. Say what you expect, what you see, and what that rules out.",
          ],
          takeaway: 'Reproduce, trace, hypothesise, test, narrate.',
        },
        visual: {
          body: [
            'Read unfamiliar code outside-in: README and build file, then the entry point, then the tests, then one request traced end to end. Only then dive into the function that fails.',
            "Then run the loop. Each pass should rule something out; if it doesn't, your experiment was too broad.",
          ],
          code: `outside-in:  README/build -> entry point -> tests -> trace one request

reproduce -> read the failing path -> hypothesis
    ^                                     |
    |                                     v
regression test <- fix <- confirmed? <- cheapest experiment
                              | no
                              +-> new hypothesis (say what was ruled out)`,
          takeaway: 'Every experiment should rule something out.',
        },
        math: {
          body: [
            'Bisection makes debugging logarithmic. If a bug appeared somewhere in 1,000 commits, git bisect needs about log₂ 1000 ≈ 10 tests. The same works inside code: check the value halfway along the data path, and you have halved the suspects.',
            'Estimate before you trace. If a function is called n times and something is wrong only sometimes, ask what differs between calls: input size, a boundary value, ordering, or concurrency. Boundaries (0, 1, the last index, exactly at capacity) are where off-by-one bugs live.',
          ],
          formula: 'bisection: ⌈log₂ N⌉ experiments for N suspects\ncheck boundaries: empty, one element, last index, exactly at capacity',
        },
        example: {
          body: [
            'Planted bug: refunds match orders in the unit tests but not in production. Read the code below, and say what you notice: both ids are Integer objects, compared with ==.',
            "Narrated diagnosis: '== on Integer compares references. Java caches Integer values from −128 to 127, so small test ids happen to be the same object and pass; real ids are larger and are different objects. I'd confirm with a test using id 1000, then fix with equals or Objects.equals, or compare int values.'",
            'Other high-frequency planted bugs: off-by-one loop bounds, String compared with ==, integer division where a decimal was expected, a mutable shared default, a missing null check on an optional field, and a cache key that omits a parameter.',
          ],
          code: `// Orders are matched to refunds by id.
// Passes in tests (ids 1..50), fails in production.
boolean matches(Order o, Refund r) {
  return o.getId() == r.getOrderId();   // both return Integer
}
// fix: return Objects.equals(o.getId(), r.getOrderId());`,
          takeaway: 'Say why it passes in tests and fails in production. That is the diagnosis.',
        },
      },
      checks: [
        {
          id: 'cd-debugging-round-q1',
          kind: 'choice',
          level: 2,
          prompt: 'This paging helper is reported to return duplicates across pages. Spot the bug.',
          context: `List<Item> page(List<Item> all, int page, int size) {
  List<Item> out = new ArrayList<>();
  for (int i = page * size; i <= (page + 1) * size && i < all.size(); i++) {
    out.add(all.get(i));
  }
  return out;
}`,
          options: [
            { text: '<= makes each page include one extra item, which is also the first item of the next page; use <', correct: true, why: 'Page 0 with size 10 reads indices 0..10, and page 1 starts at 10. Boundary checks find this immediately.' },
            { text: 'page * size should be (page - 1) * size', why: 'That depends on whether pages are 0- or 1-based, which you would clarify. It does not explain duplicates.' },
            { text: 'i < all.size() should come first in the condition', why: 'Order matters for short-circuiting, but both conditions are checked before get(i), so this is not the bug.' },
            { text: 'ArrayList should be LinkedList', why: 'The container type does not change which indices are read.' },
          ],
        },
        {
          id: 'cd-debugging-round-q2',
          kind: 'choice',
          level: 1,
          prompt: 'You are handed an unfamiliar repository and told "checkout totals are sometimes wrong". What is your first step?',
          options: [
            { text: 'Reproduce it: find or write a failing test (or run the failing case) and read the README and entry point so you know how the code runs', correct: true, why: 'A reproduction turns "sometimes wrong" into evidence you can trace, and confirms when your fix works.' },
            { text: 'Start reading every file from the top', why: 'Unfocused reading burns the clock. Start from the symptom and trace back.' },
            { text: 'Rewrite the totals calculation the way you would have written it', why: 'You might remove the bug by accident, or add new ones, and you will not be able to explain the cause.' },
            { text: 'Add print statements everywhere', why: 'Logging helps once you have a hypothesis. Everywhere at once produces noise, not answers.' },
          ],
        },
        {
          id: 'cd-debugging-round-q3',
          kind: 'choice',
          level: 3,
          prompt: 'Five minutes left. You know exactly why the bug happens but have not finished the fix. What do you do?',
          options: [
            { text: 'Stop typing and state the diagnosis clearly: the cause, the evidence, the exact fix you would make and the regression test you would add', correct: true, why: 'Candidate accounts of debugging rounds such as Bug Squash say a clear diagnosis earns much of the credit. Make sure the interviewer hears it.' },
            { text: 'Keep coding silently and hope to finish', why: 'If time runs out, the interviewer may never hear your diagnosis, which is the most valuable thing you have.' },
            { text: 'Apologise for not finishing', why: 'Apologising wastes time and signals the wrong thing. Show what you know.' },
            { text: 'Start on a different bug', why: 'Leaving a half-explained bug for a new one gives you two incomplete answers.' },
          ],
        },
        {
          id: 'cd-debugging-round-q4',
          kind: 'choice',
          level: 2,
          prompt: 'A request parser passes unit tests where strings are literals, but fails when values come from parsing JSON. The code checks if (method == "POST"). Why?',
          options: [
            { text: '== compares String references; literals are interned and share one object, but parsed strings are new objects. Use "POST".equals(method).', correct: true, why: 'Same family as the Integer cache bug: equality of references happens to hold in tests and not in production.' },
            { text: 'JSON strings are always lowercase', why: 'JSON preserves case. The comparison itself is wrong.' },
            { text: '"POST" should be a char array', why: 'Comparing char arrays with == has the same reference problem.' },
            { text: 'The JSON parser is broken', why: 'The parser returns a correct, equal string. It is just not the same object.' },
          ],
        },
        {
          id: 'cd-debugging-round-q5',
          kind: 'multi',
          level: 2,
          prompt: 'Which narration habits help an interviewer credit your debugging? Select all that apply.',
          options: [
            { text: 'Saying what you expect before running something, then what you saw', correct: true, why: 'Expected versus actual is the core of a diagnosis, and it shows you have a model of the code.' },
            { text: 'Saying what each experiment ruled out', correct: true, why: 'It shows the search is narrowing, even before you find the bug.' },
            { text: 'Summarising the root cause in one sentence before fixing', correct: true, why: 'It proves you understand the cause instead of patching a symptom.' },
            { text: 'Waiting to speak until you have found the bug', why: 'Silence hides your method, which is much of what is graded.' },
          ],
        },
      ],
      rehearse: [
        {
          id: 'cd-debugging-round-r1',
          prompt: "Here's a codebase you haven't seen and a failing test, testInvoiceTotalWithDiscount. Narrate how you'll find the bug.",
          seconds: 120,
          outline: [
            'Orient: README, build, entry point, where invoices and discounts live',
            'Reproduce: run the test, read expected versus actual',
            'Trace the failing path from the test into the code',
            'Hypothesis based on the numbers (for example, a percentage applied twice or integer division)',
            'Cheapest experiment to confirm, saying what it rules out',
            'Fix, add or keep the regression test, rerun the suite',
          ],
          model: "First I'll orient myself: skim the README for how to run things, then find where invoices are built. It looks like InvoiceService calls DiscountCalculator. Next I'll run the failing test and read the assertion: it expects 90.00 and gets 81.00. Those numbers tell me something already: 81 is 100 with ten percent off twice, so my first hypothesis is that the discount is being applied twice. I'll trace from the test: it builds an invoice with one line item and a ten percent code, then calls total(). In total() I can see it applies the discount per line item, and then DiscountCalculator applies it again to the subtotal. To confirm cheaply, I'll check the subtotal right before the second call: if it's already 90, that's the double application. It is, so that rules out rounding or tax as the cause. The fix is to apply the discount in one place; I'd keep it at the subtotal level since that's what the other tests assume, remove the per-line call, rerun this test, and then run the full suite in case anything relied on the old behaviour.",
          pitfalls: [
            'Reading files at random instead of starting from the failing test',
            'Fixing the symptom (adjusting the expected value) instead of the cause',
            'Not rerunning the full suite after the fix',
          ],
          followUps: [
            'What if the test passes locally but fails in CI?',
            'How would you find this if there were no failing test at all?',
          ],
        },
      ],
    },
  ],
  boss: [
    {
      id: 'cd-practical-q1',
      kind: 'choice',
      level: 3,
      prompt: 'You need to make your LRU cache safe for concurrent use. A teammate suggests replacing the HashMap with a ConcurrentHashMap. Is that enough?',
      options: [
        { text: "No. Each get or put also rewires the linked list, and the map and list must change together. Make get and put synchronized (or guard both with one lock); mention striped or segmented caches if throughput matters", correct: true, why: 'Thread safety is about the invariant, not individual containers. The map and list together form one piece of state.' },
        { text: 'Yes, ConcurrentHashMap makes the whole class thread-safe', why: 'It protects only the map. Two threads can still corrupt the list pointers at the same time.' },
        { text: 'Yes, if the list nodes are declared volatile', why: 'volatile gives visibility, not atomicity. A move-to-front is several pointer writes that must happen together.' },
        { text: 'No, LRU caches cannot be made thread-safe', why: 'They can. A single lock is the simple correct answer; more scalable designs exist.' },
      ],
    },
    {
      id: 'cd-practical-q2',
      kind: 'choice',
      level: 2,
      prompt: 'Your main method submits 100 tasks to an ExecutorService, calls pool.shutdown() and immediately prints the results map, which is mostly empty. Why?',
      options: [
        { text: 'shutdown() stops accepting new tasks but does not wait for running ones; call awaitTermination (or get() each Future) before reading results', correct: true, why: 'shutdown is non-blocking. Waiting for completion is a separate step, and forgetting it is a common bug.' },
        { text: 'shutdown() cancels all running tasks', why: "That's shutdownNow(), which interrupts running tasks. shutdown() lets them finish, just not before your print." },
        { text: 'The results map needs to be a TreeMap', why: 'Map ordering has nothing to do with whether tasks have finished.' },
        { text: 'The pool needs 100 threads', why: 'Pool size changes speed, not whether main waits.' },
      ],
    },
    {
      id: 'cd-practical-q3',
      kind: 'choice',
      level: 3,
      prompt: "In the AI-enabled round, the assistant replies 'I've fixed it and all tests pass.' What do you do?",
      options: [
        { text: 'Read the diff and run the tests yourself before believing it, and say you are doing so', correct: true, why: 'A claim in the chat is not evidence. Visible verification is reportedly central to how these rounds are graded.' },
        { text: 'Move on to the next phase to save time', why: 'If the claim is wrong, everything you build next sits on a broken base.' },
        { text: "Ask the AI 'are you sure?'", why: 'Asking the AI to grade itself is not verification. Running the tests is.' },
        { text: 'Thank the AI and summarise its fix to the interviewer', why: "Summarising a change you haven't checked is a red flag if it turns out to be wrong." },
      ],
    },
    {
      id: 'cd-practical-q4',
      kind: 'choice',
      level: 3,
      prompt: 'A counter shared by worker threads is occasionally off by a few after a load test, and the bug never reproduces with one thread. What is your leading hypothesis and first check?',
      options: [
        { text: "A race: an unsynchronised read-modify-write such as count++ or get-then-put. Look for shared mutable state updated outside a lock or atomic operation, then confirm with a stress test using many threads", correct: true, why: 'Only fails under concurrency, and only by small amounts: the signature of lost updates. AtomicInteger, LongAdder or merge fixes it.' },
        { text: 'Integer overflow', why: 'Overflow would show up with one thread too, given enough increments, and would be wildly off, not off by a few.' },
        { text: 'The JIT compiler is broken', why: 'Blaming the platform before checking your own shared state is the wrong order. Races are far more likely.' },
        { text: 'Garbage collection pauses dropping increments', why: 'GC pauses delay threads but never drop writes.' },
      ],
    },
    {
      id: 'cd-practical-q5',
      kind: 'multi',
      level: 3,
      prompt: "Stage 3 of a progressive task: 'add get(key, timestamp) returning the value as of that time' to the key-value store you built in stage 1. Which choices keep earlier stages working? Select all that apply.",
      options: [
        { text: 'Keep the old get(key) and implement it as the latest version, so earlier callers and tests are unchanged', correct: true, why: 'Extending the API instead of changing it is what "extend without breaking" means.' },
        { text: 'Store versions per key in a TreeMap and use floorEntry for the timestamp lookup', correct: true, why: 'O(log k) per lookup and a natural fit for "as of" queries.' },
        { text: 'Rerun the stage 1 and 2 tests after the change', correct: true, why: 'Your earlier tests are the regression suite. Hidden tests often recheck earlier stages.' },
        { text: 'Change set to require a timestamp everywhere and update all old tests to pass one', why: 'That breaks every existing caller. Add an overload, or default to the current time.' },
      ],
    },
  ],
};

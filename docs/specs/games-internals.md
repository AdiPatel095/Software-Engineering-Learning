# Spec: three games on Java and Go internals

Builds on `docs/specs/games-base.md` (read it first; its §3 to §7 apply and are not repeated). Written
2026-11-14 (EST). The fourth game of this batch, `staleflag`, is in `games-finish-two.md`.

## 1. Goal and scope

The learner's stated gap: "Explaining internals in your own words: concurrency primitives, database
transactions and isolation, Go and Java at the code level". Their history shows these only at the level of
design decisions. Each game makes one mechanism something the player operates and can then say aloud.

| Game | Idea, unit | The mechanism |
| --- | --- | --- |
| `futures` "Futures" | `fn-java-async`, `fn-java` | a thread blocked on a result does nothing; compose, or use threads that are cheap to block |
| `proxy` "Through the proxy" | `fn-java-transactional`, `fn-java` | a transaction exists only where a call passes the proxy, and ends by what the proxy sees |
| `wrapped` "Wrapped" | `fn-go-errors`, `fn-go` | what survives of an error as it is passed up, and the nil that is not nil |

All three are in track `fundamentals`. Included: the three game folders and their three test files. Facts
come from `mobile/src/content/tracks/fundamentals/` (the units `fn-java` and `fn-go`); a statement in a game
that disagrees with it is a defect.

All three are "set it, then run it" games: the player sets one or two things, presses once, and the game
plays out what the code would do. Shared rules:

- A setting is a row of two to four `button.<id>__way` (base long bead, text in `t-code` at 0.8125rem,
  centered, equal widths, wrapping to two rows on a phone when four), under a `t-label` naming what is
  being set. The chosen one has the chosen look; `data-set="{setting}"`, `data-way="{value}"`,
  `aria-pressed`. Settings are live until the press that runs.
- Where the spec says "one run", the press that runs ends the level: nothing is live afterwards.
- A level's cost and result sentence come from `logic.ts`; the board only shows them.

## 2. `futures`: Futures

### 2.1 Definition (exact strings)

- `id` `futures`; `title` "Futures"; `pitch` "Finish a set of calls as early as the threads allow.";
  `concepts` `['fn-java-async']`; `minutes` 5; `counts` `['turn late', 'turns late']`.
- `lesson.name` "Compose, do not block; virtual threads"
- `lesson.principle` "Asynchronous code is a graph of work, and it can finish no earlier than its longest path. A thread waiting on get() is a thread doing nothing, and in a small pool the waiting tasks can hold every thread the awaited task needs. Compose instead, so a task takes a thread only when it can run. Blocking I/O belongs on its own executor, not on the common pool. A virtual thread that blocks gives its carrier back."
- `lesson.interview` "Say thenApply maps a result and thenCompose chains another async call. Say supplyAsync without an executor uses the common pool, about one thread a core less one, shared with parallel streams, so blocking calls there starve everything. Virtual threads make blocking cheap: one per task, never pooled. They do not add database connections, so cap concurrency at the real bottleneck."
- `lesson.code`:

```
var io = Executors
    .newVirtualThreadPerTaskExecutor();

var p = supplyAsync(
    () -> profiles.get(id), io);
var o = supplyAsync(
    () -> orders.recent(id), io);
var r = p
    .thenCompose(pr -> risk.scoreAsync(pr))
    .completeOnTimeout(Risk.UNKNOWN, 500, MS)
    .exceptionally(ex -> Risk.UNKNOWN);

allOf(p, o, r).orTimeout(2, SECONDS).join();
var d = new Dashboard(
    p.join(), o.join(), r.join());
// thenApply here would give a future
// of a future: compose async with async.
```

### 2.2 Rules (`logic.ts`)

- A task has a name, a length in turns, the tasks it needs, a pool, and how it waits: `get` or `compose`.
- A pool has a number of threads, or is `virtual` (no limit, and a waiting task holds nothing).
- Time moves in turns from 0. At each turn, in task order:
  - a `compose` task that has not started and whose needs are all done takes a free thread of its pool and
    runs for its length;
  - a `get` task that has not started takes a free thread of its pool at once. While its needs are not all
    done it waits, holding the thread (in a `virtual` pool it holds none). When they are done it runs for
    its length.
- The finish is the turn the last task ends. If at some turn nothing is running, nothing can start and
  tasks remain, the run is starved.
- A level's cost is its finish minus the earliest finish over every setting it offers (so par is 0), or
  the level fails when starved, with "Nothing finished: every thread was waiting."

### 2.3 Levels

Tasks are `name(length)`. Every level: `par` 0, `fair` 0, one run.

1. `apart` · name "Three calls" · pool of 3 · `A(3)`, `B(2)`, `C(4)`, none needing another ·
   setting "the calls": `join each, then start the next` (start; adds: B needs A, C needs B) /
   `start all three, then join` · finishes 9 and 4 ·
   `goal` "Three calls that do not need each other. Choose how they are started, then run."
   · `hint` "Nothing here waits for anything else." ·
   `insight` "Side by side the three took as long as the longest, 4 turns. One after another they took the sum, 9."
2. `common` · name "The common pool" · a common pool of 2 · blocking calls `I1(4)`, `I2(4)`, `I3(4)` and
   stream work `P1(1)`, `P2(1)`, the stream work always on the common pool ·
   setting "the blocking calls run on": `the common pool` (start) / `their own executor` (a pool of 3) ·
   finishes 8 and 4 ·
   `goal` "Three blocking calls and some parallel stream work. Choose where the blocking calls run."
   · `hint` "The common pool has two threads, and the stream work can only run there." ·
   `insight` "On the common pool the blocking calls held both threads and the stream work waited behind them: 8 turns. On their own executor everything ran at once: 4."
3. `combine` · name "Two, then one" · pool of 2 · `A(3)`, `B(2)`, `C(2)` needing A and B, all `compose` ·
   setting "A and B": `one after the other` (start; adds: B needs A) / `together, then thenCombine` ·
   finishes 7 and 5 ·
   `goal` "C needs the results of A and B. Choose how A and B are run."
   · `hint` "A and B do not need each other." ·
   `insight` "A and B ran together and C began when the slower one ended: 5 turns, the longest path through the graph."
4. `starve` · name "A pool of two" · pool of 2 · in this order `X(2)` needing Z, `Y(2)` needing Z, `Z(3)`,
   `W(3)` · two settings, "X waits with" and "Y waits with": `get()` (start) / `thenApply` ·
   both `get()`: starved; one of each: 8; both `thenApply`: 5 ·
   `goal` "X and Y each need Z, and the pool has two threads. Choose how each one waits."
   · `hint` "Count the threads that are left for Z when X and Y are both waiting." ·
   `insight` "With get(), X and Y held both threads while they waited for Z, and Z had no thread to run on: nothing could ever finish. Composed, they took a thread only once Z was done."
5. `virtual` · name "Cheap to block" · the tasks of level 4, X and Y fixed on `get()` ·
   setting "the pool": `2 platform threads` (start) / `virtual threads` · starved, and 5 ·
   `goal` "The same blocking code, unchanged. Choose what it runs on."
   · `hint` "A virtual thread that waits gives its carrier back." ·
   `insight` "The code still blocks, but a waiting virtual thread holds no carrier, so Z ran. Blocking became cheap. The limit that remains is whatever the calls share downstream."

### 2.4 Board

- **Row 1:** `Readout`: value = the turn the run has reached (0 before it), label "turns". Status line:
  empty before the run; after it "Finished at turn {n}" or the failure sentence.
- **Row 2, the stage:**
  1. The tasks as a row of `Bead d={2.5}` with the task's name, a `t-label` under each: `{length} turns`
     and, when it needs others, a second line `needs {names}`.
  2. The chart (`futures__chart`), drawn empty before the run: one lane per thread of each pool (for a
     `virtual` pool one lane per task), each a 3px rod with a `t-label` at its start (`thread 1`,
     `common 1`, `own 1`, `virtual`). Columns are turns, `repeat(var(--turns), minmax(0, 1fr))`, `--turns`
     the level's longest finish plus 1. A task is a `span.futures__task` over its turns:
     `block-size: 1.75rem; border-radius: 0.875rem; background: var(--hue); color: var(--well)`, its name
     inside in `t-label` weight 820; the stretch a `get` task spends waiting on a thread is drawn hollow
     (`background: none; box-shadow: inset 0 0 0 2px var(--rod-2); color: var(--ink-2)`) and labelled
     `{name} waits`.
  3. The level's settings (§1), under the chart.
- **Row 3:** `Press kind="hue"` "Run" (`data-act="run"`).
- **The run:** the chart fills turn by turn, 250 ms a turn (all at once under `still()`), `feel.bead` per
  task that starts and `feel.clack()` per task that ends. Then, after 800 ms: `run.solve(cost)`; starved:
  the waiting stretches turn hot, `feel.thud()`, and `run.fail(...)`.

### 2.5 Acceptance

- **FU1** Strings, tasks, pools and settings are exactly §2.1 and §2.3.
- **FU2** The test simulates every setting of every level and gets the finishes of §2.3 (9, 4; 8, 4; 7, 5;
  starved, 8, 8, 5; starved, 5), proves par 0 by taking the least, and proves the rule: a `get` task holds
  its thread while waiting, a `compose` task holds none, a `virtual` pool is never starved by waiting.
- **FU3** Driven: the second way on levels 1, 2, 3 and 5, and `thenApply` for both X and Y on level 4, each
  end "At par."; level 1 as dealt ends "Solved, 5 over par."; level 4 as dealt fails with "Nothing
  finished: every thread was waiting." and shows X and Y waiting hollow on both threads.

## 3. `proxy`: Through the proxy

### 3.1 Definition (exact strings)

- `id` `proxy`; `title` "Through the proxy"; `pitch` "Make a failed call leave the table as it should be.";
  `concepts` `['fn-java-transactional']`; `minutes` 6; `counts` `['call', 'calls']`.
- Every level: `hint` "A transaction begins when a call passes the proxy, and ends by what the proxy sees come back out."
- `lesson.name` "@Transactional lives in the proxy"
- `lesson.principle` "Spring does not change your method. It wraps the bean in a proxy that begins a transaction when a call passes through and commits or rolls back on the way out. A call from inside the same class never meets the proxy, and a private method is never wrapped. By default only an unchecked exception rolls back, and an exception caught inside the method is one the proxy never sees. REQUIRES_NEW gives a method its own transaction only when it is called through its own bean's proxy."
- `lesson.interview` "Draw controller, proxy, service, with begin and commit or rollback on the proxy. Then give the traps in one breath: self-invocation, private methods, checked exceptions without rollbackFor, swallowed exceptions. For REQUIRES_NEW add its cost: a second connection, which can drain the pool under load."
- `lesson.code`:

```
@Service
class ReportService {
  private final AuditService audit; // a bean

  @Transactional(
      rollbackFor = ValidationException.class)
  public void submit(Report r)
      throws ValidationException {
    repo.save(r);
    audit.record(r.id(), "SUBMITTED");
    validate(r);   // checked: now rolls back
  }
}

@Service
class AuditService {
  @Transactional(
      propagation = Propagation.REQUIRES_NEW)
  public void record(long id, String e) {
    auditRepo.save(new Audit(id, e));
  }                // survives the rollback
}
```

### 3.2 Rules (`logic.ts`)

A scene is: `via` (`proxy` | `self`), `visibility` (`public` | `private`), `throws` (`unchecked` |
`checked`), `rollbackFor` (boolean), `caught` (boolean), `audit` (`none` | `self` | `bean`). A call runs
`submit`, which writes the report row, writes the audit row when `audit` is not `none`, then throws.

- A transaction exists when `via` is `proxy` and `visibility` is `public`.
- The proxy sees the exception unless `caught`.
- With a transaction: it rolls back when the proxy sees an unchecked exception, or a checked one with
  `rollbackFor`; otherwise it commits.
- With no transaction every write stays.
- The report row is there unless the transaction rolled back.
- The audit row: with `audit` `self` it shares the report row's fate; with `bean` it is always there.
- `outcome(scene)` gives `{ tx, rolledBack, report, audit, says }`, where `says` is the first of these that
  applies:
  1. `via` `self`: "The call never met the proxy, so there was no transaction. The row stays."
  2. `visibility` `private`: "The proxy does not wrap a private method. No transaction: the row stays."
  3. `caught`: "The proxy saw no exception, so it committed. The row stays."
  4. checked without `rollbackFor`: "A checked exception: by default the proxy commits. The row stays."
  5. rolled back, `audit` `self`: "The audit joined the same transaction and was rolled back with it."
  6. rolled back, `audit` `bean`: "The report was rolled back. The audit ran in its own transaction and stays."
  7. rolled back: "The proxy saw the exception and rolled back. No row."
- Every press of `Call` spends 1. When the table then equals the level's target: `run.solve()` after
  1000 ms; otherwise the settings stay live. Par is 1 on every level; `fair` is 2.

### 3.3 Levels

Each level fixes the scene except one setting, and starts on its first way.

1. `self` · name "Called from inside" · fixed: public, unchecked, not caught, no audit ·
   setting "submit() is called as": `this.submit()` (`via` self) / `reports.submit()` (`via` proxy) ·
   target: no report row ·
   `goal` "submit() saves a report and then fails. After the failure the table must hold no report row. Set the scene, then call."
   · `insight` "Called with this, the method was never wrapped, so each write was final. Called through the bean, the proxy began a transaction and rolled it back."
2. `checked` · name "A checked exception" · fixed: proxy, public, checked, not caught, no audit ·
   setting "the annotation": `@Transactional` / `@Transactional(rollbackFor = ...)` · target: no report row ·
   `goal` "submit() now fails with a checked exception. The table must hold no report row afterwards."
   · `insight` "By default only unchecked exceptions roll back, so the checked one committed the work. rollbackFor names it as a reason to roll back."
3. `private` · name "A private method" · fixed: proxy, unchecked, not caught, no audit ·
   setting "the method is": `private` / `public` · target: no report row ·
   `goal` "The annotation sits on a private method. The table must hold no report row after the failure."
   · `insight` "A proxy can only wrap what a caller outside can reach. On a private method the annotation did nothing."
4. `audit` · name "The audit row" · fixed: proxy, public, unchecked, not caught ·
   setting "the audit is written by": `this.audit()` (`audit` self) / `audit.record()` (`audit` bean) ·
   target: no report row, and the audit row there ·
   `goal` "The audit row must survive even when the report is rolled back. It is marked REQUIRES_NEW."
   · `insight` "REQUIRES_NEW on a method called with this did nothing: the audit joined the outer transaction. Called through its own bean, it got its own transaction and stayed."
5. `swallowed` · name "Caught inside" · fixed: proxy, public, unchecked, no audit ·
   setting "the exception is": `caught and logged` (`caught` true) / `left to leave the method` · target:
   no report row ·
   `goal` "submit() catches its own exception and logs it. The table must hold no report row after the failure."
   · `insight` "The method swallowed the exception, so the proxy saw a normal return and committed. An exception rolls back only if it gets out."

### 3.4 Board

- **Row 1:** `Readout`: value = rows in the table, label "rows in the table". Status line: `says` of the
  last call.
- **Row 2, the stage:**
  1. The path (`proxy__path`): four stops on one rod, left to right, each a `Bead d={2.75}` over a
     `t-label`: "caller", "proxy", "submit()", "table". The proxy's bead is `state="seat"`; it fills with
     the track's color while a transaction is open and turns `state="hot"` at a rollback. On a call a
     1.25rem bead travels from the caller to `submit()` (300 ms a stop, `var(--clack)`; at once under
     `still()`): through the proxy when `via` is `proxy`, and on a line drawn under the proxy, missing it,
     when `via` is `self`.
  2. The table (`proxy__table`), under the path: a `t-label` "report" and a `t-label` "audit" (the audit
     only on level 4), each beside a seat that holds a `Bead d={2}` when the row is there. A row a rollback
     removes is shown for 400 ms and then leaves.
  3. The level's setting (§1).
- **Row 3:** `Press kind="hue"` "Call" (`data-act="call"`). A call whose table is not the target:
  `feel.thud()` when it has played out. A call that solves: `feel.clack()`.

### 3.5 Acceptance

- **PX1** Strings, scenes, settings and targets are exactly §3.1 to §3.3.
- **PX2** The test proves `outcome` for all 96 scenes against the rules of §3.2 written a second,
  independent way, and that each level's first way misses its target and its second way meets it.
- **PX3** Driven: on each level, the second way then `Call` ends "At par."; `Call` as dealt, then the
  second way, then `Call` ends "1 over par." and shows the first call's sentence in between.
- **PX4** On level 1 as dealt the travelling bead passes under the proxy and the proxy stays empty; on
  level 4 fixed, the audit row stays and the report row leaves.

## 4. `wrapped`: Wrapped

### 4.1 Definition (exact strings)

- `id` `wrapped`; `title` "Wrapped"; `pitch` "Pass an error up three layers and keep what the top needs.";
  `concepts` `['fn-go-errors']`; `minutes` 6; `counts` `['thing lost', 'things lost']`.
- `lesson.name` "Wrap with %w, test with errors.Is and errors.As"
- `lesson.principle` "Passing an error up, each layer can add a few words and keep the original attached: fmt.Errorf with %w. Formatting with %v keeps the words and throws the original away, so the top can no longer ask what it was. errors.Is walks the chain for a value and errors.As for a type; comparing with == stops at the outside. And an error is a pair, a type and a value: a nil pointer of a real type is not a nil error."
- `lesson.interview` "Say what each layer adds and what the edge does: wrap with context at every layer, turn the error into a status once, in the handler. Sentinel errors with errors.Is for simple conditions, a custom type with errors.As when the error carries data. Then the typed-nil trap, and its fix: return a literal nil."
- `lesson.code`:

```
var ErrNotFound = errors.New("not found")

func (r *Repo) Store(id int) (Store, error) {
  err := r.db.QueryRow(q, id).Scan(&s.ID)
  if errors.Is(err, sql.ErrNoRows) {
    return Store{}, fmt.Errorf(
      "store %d: %w", id, ErrNotFound)
  }
  return s, err
}

// the handler turns it into a status, once
switch {
case errors.Is(err, ErrNotFound):
  c.JSON(404, gin.H{"error": "not found"})
case err != nil:
  c.JSON(500, gin.H{"error": "internal"})
}

// a nil *MyErr returned as error is not nil
func check() error { return nil } // literal
```

### 4.2 Rules (`logic.ts`)

- **Passing up** (levels 1 and 2). The error is born in the store. Two layers handle it on the way to the
  handler: the store's return, then the service's return. Each chooses one way:
  - `asis` "return err": the chain is kept; this layer adds no words.
  - `wrap` `fmt.Errorf("...: %w", err)`: the chain is kept; this layer's words are added.
  - `remake` `fmt.Errorf("...: %v", err)`: this layer's words are added and the chain under it is cut:
    the cause can no longer be seen. Words a lower layer already added stay in the message as text.
  - `drop` "return nil": nothing goes up.
- What the top can see, three things: the cause (the original is still on the chain), the store's words,
  the service's words. `seen(storeWay, serviceWay)` gives the three.
- Cost: 5 when either layer drops (nothing else is counted); otherwise 3 when the cause is not seen, plus
  1 for each layer's words not seen. Par 0 (`wrap` at both); `fair` 1. Both layers start on `asis`.
- The message the top logs is built from the ways: with `wrap` at both, on level 1,
  `service: load store: store 42: not found`.

### 4.3 Levels

1. `plain` · name "A plain not-found" · passing up · the top asks `errors.Is(err, ErrNotFound)` ·
   `par` 0, `fair` 1, one run ·
   `goal` "The store did not find store 42. Choose what each layer does with the error, then send it up. The handler needs to know it was a not-found, and the log needs to say where."
   · `hint` "One verb keeps the original attached and adds your words. The other keeps only the words." ·
   `insight` "With %w at both layers the handler still finds ErrNotFound on the chain and answers 404, and the log reads service: load store: store 42: not found."
2. `typed` · name "An error that carries data" · passing up; the cause is `*NotFoundError{ID: 42}` and the
   top asks `errors.As(err, &nf)` · `par` 0, `fair` 1, one run ·
   `goal` "This time the error is a type that carries the id. The handler wants that id back out."
   · same hint ·
   `insight` "With %w all the way up, errors.As walks the chain and finds the *NotFoundError with its id. One %v anywhere below leaves only text."
3. `joined` · name "Two errors" · choice, `par` 0, `fair` 1 ·
   `goal` "The service has two errors at once: the store was not found, and a second call timed out. Choose what it returns."
   · `hint` "The handler will ask about each of them." ·
   `insight` "errors.Join kept both, so errors.Is found the not-found and the timeout alike. Returning only the first left the timeout out of the log."
   - Ways: `return errA` (costs 1, status "the timeout is not in the log"); `fmt.Errorf("%v; %v", errA, errB)`
     (costs 3, status "the handler cannot recognise either"); `errors.Join(errA, errB)` (right).
4. `typednil` · name "The nil that is not nil" · two steps, `par` 0, `fair` 1 ·
   `goal` "check() declares var p *MyErr, finds nothing wrong, and ends with return p. Build what the caller receives, then return it."
   · `hint` "An error value is a pair: a type and a value. It is nil only when both are empty." ·
   `insight` "The pointer was nil, but it went up inside an error that still named its type, so err != nil was true and the caller handled a failure that never happened. Return a literal nil."
   - Step 1: two boxes, "type" and "value". The value box is empty and fixed. The type box is pressed to
     switch between empty and `*MyErr`, and starts empty. `Return it` (hue): with `*MyErr` the status reads
     "err != nil is true: the pair has a type"; with the box empty it costs 1, the status reads "Go fills
     in the type: the caller sees *MyErr", and the box is set to `*MyErr`.
   - Step 2: "Fix check()": `return (*MyErr)(nil)` (costs 1, status "still a pair with a type") and
     `return nil` (right).
5. `equals` · name "Compared after wrapping" · choice, `par` 0, `fair` 0 ·
   `goal` "The store wrapped ErrNotFound with %w. Choose how the handler tests for it."
   · `hint` "One of these looks only at the outside of the chain." ·
   `insight` "After wrapping, err is a new value that holds ErrNotFound inside, so == was false and the handler answered 500. errors.Is walks the chain."
   - Ways: `err == ErrNotFound` (costs 3, status "false: the handler answers 500"); `errors.Is(err, ErrNotFound)`
     (right, status "true: the handler answers 404").

A right way: `feel.clack()`, marked right, `run.solve()` after 1000 ms. A wrong way: `run.spend(cost)`,
`feel.thud()`, marked wrong (kept, disabled), and the others stay live.

### 4.4 Board

- **Row 1:** `Readout`: levels 1 and 2: value = how many of the three things the top can see (3 before the
  run), label "of 3 things the top can see"; levels 3 to 5: value = things lost so far, label "things lost".
  Status line under it.
- **Row 2, the stage:**
  - Levels 1 and 2: three layers stacked, the handler at the top, each a `div.wrapped__layer` with a
    `t-head` ("handler", "service", "store") on a 3px rod. Under "store" a `Bead d={2.5}` `state="hot"`
    labelled with the cause (`ErrNotFound`, or `*NotFoundError`). Under the store and the service: that
    layer's setting (§1), with the four ways `return err`, `%w`, `%v`, `return nil`. After the press the
    error bead rises layer by layer (350 ms each): wrapped, it gains a ring per layer that added words;
    re-made, it turns `state="unknown"` (the original is gone); dropped, it leaves. The handler then shows
    two lines in `t-code`: what it asked and the answer (`errors.Is(err, ErrNotFound)  true`), and the
    logged message.
  - Level 3: the two errors as two hot beads labelled `errA not found` and `errB timeout`.
  - Level 4: the pair as two seats side by side under `t-label`s "type" and "value"; the type seat is a
    `button` (`data-box="type"`, `aria-label="type: {empty | *MyErr}"`) that holds a filled bead reading
    `*MyErr` when set.
  - Level 5: one hot bead with one ring, labelled `store 42: not found`.
- **Row 3:** levels 1 and 2: `Press kind="hue"` "Send it up" (`data-act="send"`), one run:
  `run.solve(cost)` 800 ms after the handler's lines show. Levels 3 and 5 and step 2 of level 4: the ways as
  `button.wrapped__way` (§1), stacked, `data-way="{n}"` counted from 1. Level 4 step 1: `Press kind="hue"`
  "Return it" (`data-act="return"`).

### 4.5 Acceptance

- **WR1** Strings, ways and costs are exactly §4.1 to §4.3; the lesson code's lines are 46 characters or
  fewer.
- **WR2** The test proves `seen` and the cost for all 16 pairs of ways (`wrap`, `wrap` is the only pair
  at 0; `asis` at one layer costs 1 and at both 2; any `remake` costs at least 3; any `drop` costs 5), the
  logged message for each pair on level 1, and the costs of the ways of levels 3 to 5.
- **WR3** Driven: `%w` at both layers then `Send it up` ends "At par." on levels 1 and 2 and shows
  `service: load store: store 42: not found` on level 1; `%v` at the store with `%w` at the service ends
  "Solved, 3 over par." with the answer `false`; `%w` at the store with `return nil` at the service ends
  "Solved, 5 over par."; the level as dealt (`return err` at both) ends "Solved, 2 over par."; levels 3 and 5 end "At par."
  on the right way; level 4 with the type box set, `Return it`, then `return nil` ends "At par.", and
  with the box left empty costs 1.

## 5. Order of work and report

Build in this order, finishing one before starting the next: `proxy`, `wrapped`, `futures`. Report as base
spec §7, per game. Every time written for a person is America/New_York, labelled EST or EDT.

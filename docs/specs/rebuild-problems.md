# Rebuild the code: say the problem, and deal a new one each time

Changes `docs/specs/ways-2-screens.md` §3.5 and §5.4 (the rebuild screen) and adds to `ways-1-engine.md`'s
`rebuildSource`. Everything else there stands.

## 1. Goal and scope

**Problem.** The learner, 2026-11-14 (6:32 PM EST screenshot of `/learn/cd-java-collections/rebuild`): "this
lesson doesnt explain what we are trying to solve or what the final outcome needs to be. And also i want
this to be dynamic not static." The screen says only `Put the lines back in order.` above a method called
`groupAnagrams`, and every session of an idea deals the same code. Asked what dynamic should mean, the
learner chose: a new problem each time, written by Claude Fable 5.2 at effort high.

**Outcome.**
1. The rebuild screen says what the code must do, shows a sample input and the result it must give, and
   only then asks for the lines.
2. For ideas whose code is a method or a class in the coding track, each session deals a different problem
   on the same idea, written by Fable 5.2 (effort high) on the Mac and checked by a second, blind pass
   before it is shown. When no new problem can be had, the built-in code is used, now with its own
   statement.

**Included.** A shared rules module and a `task` field in the curriculum; a problem writer, a stock and two
routes in the server; the rebuild screen; a statement for the built-in code of all 73 ideas that have one;
tests.

**Excluded.** Running any generated code (nothing is ever executed); the other session screens; the engine's
events (the `learn` event is unchanged and does not record which problem was dealt); games; `apple/`;
releasing (`npm run build`, `build-web.sh`, restarting the server on port 4777). No commits.

## 2. Verified facts and assumptions

Verified on 2026-11-14 and 11-15:
- `POST http://127.0.0.1:8317/v1/messages` with `authorization: Bearer <~/.config/cliproxyapi/client-key>`,
  `anthropic-version: 2023-06-01` and a body of `model: "claude-fable-5-2"`, `max_tokens: 16000`, `system`,
  `messages`, `output_config: { effort: "high", format: { type: "json_schema", schema } }` answers HTTP 200
  in 20.6 s and 32.4 s with `content` blocks `thinking, text`; the `text` block is the JSON. The same with
  the header `anthropic-beta: server-side-fallback-2026-07-01` and `fallbacks: "default"` also answers 200.
- With the prompts of §4.3 and §4.4 it wrote "Kth highest score" (a `PriorityQueue` method, result `88`) and
  "Closest pair sum to a budget" (two pointers, result `21`); both are correct. The blind check answered in
  4.4 s and 4.9 s, and returned `88` when the stated result was deliberately given as `82`.
- No Java runtime is installed on this Mac (`/usr/libexec/java_home` finds none), so a generated method
  cannot be compiled or run here. The check is therefore a second model pass, not an execution.
- `@anthropic-ai/sdk` is not installed in `server/`; its current version is 1.8.0. Node is 25.9.
- 73 ideas have a rebuild source (`rebuildSource`): 68 from `explain.example.code`, 5 from
  `explain.math.code`. With the rule of §3.3, 23 of them (all in the coding track) can have new problems
  written; the other 50 keep their built-in code.
- `db.kv` (`server/src/db.ts`) has `get(key)`, `set(key, value)`, `del(key)`, strings only.
- `api()` (`web/src/data/api.ts`) refuses a POST in a dry run unless it is marked `safe`.
- Before this change: `cd web && npm test` 575 pass; `cd server && npm test` 13 pass; `cd mobile && npm
  test` 113 pass; `npx tsc --noEmit` is clean in `web/` and `server/`.

Assumptions, to be settled by the compiler against the installed SDK, not by guessing:
- The SDK client takes `baseURL`, `authToken`, `timeout` (milliseconds) and `maxRetries`, and
  `client.beta.messages.create` accepts `betas`, `fallbacks: 'default'` and `output_config`. If a name
  differs, use what the installed types say and report it.

## 3. Shared rules: `mobile/src/content/rebuild.ts` (new, pure)

No React, no Node APIs, explicit `.ts` imports: the web app, the server and the tests all import it.

### 3.1 Moved here, unchanged

`movable`, `commentOnly`, `rebuildSource` (with their private helpers) move from `web/src/core/forms.ts`.
`forms.ts` re-exports the three by name, so every existing import keeps working. It also re-exports
`writes`, `taskOf` and the types `Task` and `Problem`: screens under `web/src/areas/` take them from
`core/forms.ts`, never from `mobile/src` directly (review 1).

### 3.2 The task

In `mobile/src/content/types.ts`:

```ts
/** What a piece of code to rebuild is for: shown above it on the rebuild screen. */
export type Task = {
  /** The problem's short name: "Group anagrams". */
  title: string;
  /** What the code must do, in one or two plain sentences: what goes in, what comes out. Never the technique. */
  problem: string;
  /** One small concrete input, written as the call's arguments. Omitted when the code takes no single input. */
  given?: string;
  /** Exactly what the code gives for `given`; without one, the outcome the code must leave. */
  result: string;
};
```

and `Explanation` gains `/** What this lens's code is for, when it is the code the learner rebuilds. */
task?: Task;`.

In `rebuild.ts`:

```ts
export const TASK_LIMITS = { title: 40, problem: 240, given: 100, result: 100 } as const;
/** Null when the task is well formed; else what is wrong, in a few words. */
export function checkTask(t: unknown): string | null;
/** The task of the code `rebuildSource` returns: the example lens's, else the precise lens's. Null when there is none. */
export function taskOf(concept: Concept): Task | null;
```

`checkTask`: an object; `title`, `problem`, `result` are strings, not empty after trimming, within their
limits; `given`, when present, likewise. No other field is required. Messages: `not an object`,
`title is missing`, `title is too long`, and the same two for `problem`, `given` (`given is empty` when
present but blank) and `result`. The first failure in the order title, problem, given, result decides.

`taskOf`: the `task` of the lens whose `code` `rebuildSource` returned.

### 3.3 Which ideas get new problems

```ts
/** New problems can be written for this idea: coding track, and its code opens with a method or a class. */
export function writes(concept: Concept, track: string): boolean;
```

True when `track === 'coding'`, `rebuildSource(concept)` is not null, and the first line of that source
that is neither blank nor comment-only, with any trailing `// ...` comment and surrounding spaces removed,
matches one of:

```
method  ^(?:(?:public|private|protected|static|final|synchronized)\s+)*[\w<>\[\],.? ]+\s+\w+\s*\([^)]*\)\s*(?:throws [\w., ]+)?\s*\{$
class   ^(?:(?:public|final|abstract)\s+)*class\s+\w+[^{]*\{$
```

Over the real curriculum that is exactly 23 ideas: `cd-big-o`, `cd-amortized-recursion`,
`cd-java-collections`, `cd-hashing`, `cd-two-pointers`, `cd-sliding-window`, `cd-prefix-sums`, `cd-stack`,
`cd-binary-search`, `cd-linked-list`, `cd-heap`, `cd-intervals`, `cd-tree-traversal`, `cd-trie`,
`cd-topo-sort`, `cd-dijkstra`, `cd-backtracking`, `cd-dp-1d`, `cd-dp-2d`, `cd-dp-knapsack`, `cd-greedy`,
`cd-stateful-design`, `cd-concurrency-coding`.

### 3.4 A written problem

```ts
export type Problem = { title: string; problem: string; given: string; result: string; code: string };
/** The problem when it is well formed and its code can be dealt as a puzzle; else null. Never throws. */
export function checkProblem(p: unknown): Problem | null;
```

`checkProblem` returns a new object with exactly those five fields (strings trimmed; `code` with trailing
spaces removed from every line and no leading or trailing blank line) when all of these hold, else null:
- `checkTask` passes and `given` is present;
- `code` has 6 to 20 lines, none blank, none longer than 80 characters, no tab, none comment-only;
- its first line matches the method or the class pattern of §3.3;
- at least 6 of its lines are `movable`;
- curly brackets balance, ignoring those inside string and character literals, and the count never goes
  below zero.

## 4. The server

### 4.1 `server/src/claude.ts` (new)

The one place the server talks to Claude. Uses the official SDK (`@anthropic-ai/sdk`, added to
`server/package.json` dependencies with `npm install @anthropic-ai/sdk` run in `server/`).

```ts
export type AskInput = { system: string; user: string; schema: object };
export type Ask = (input: AskInput) => Promise<unknown>;
export type ClaudeConfig = { baseURL: string; keyFile: string; model: string; effort: string; timeoutMs: number };
/** Resolves with the parsed JSON the model returned; rejects with an Error whose message says what failed. */
export function createClaude(cfg: ClaudeConfig): Ask;
```

Each call: read the key file (trimmed); build a client with `baseURL`, `authToken` (the key), `apiKey: null`
(so an `ANTHROPIC_API_KEY` in the server's environment is never sent; review 1), `timeout` and
`maxRetries: 0`; call `client.beta.messages.create` with `model`, `max_tokens: 16000`, `system`,
`messages: [{ role: 'user', content: user }]`, `output_config: { effort, format: { type: 'json_schema',
schema } }`, `betas: ['server-side-fallback-2026-07-01']`, `fallbacks: 'default'`. No `thinking`
parameter, no sampling parameters. Then:

| Case | Rejects with |
| --- | --- |
| the key file cannot be read or is empty | `The writer's key is missing` |
| `stop_reason` is `refusal` | `The writer declined` |
| `stop_reason` is `max_tokens` | `The writer ran out of room` |
| no `text` block, or its text is not JSON | `The writer's answer could not be read` |
| an SDK `APIConnectionError` (which includes a timeout) | `The writer did not answer` |
| any other SDK `APIError` | `The writer answered HTTP <status>` |

Errors are told apart with the SDK's typed classes, most specific first, never by matching message text.
The key never appears in a message, a log line or a response.

### 4.2 `server/src/problems.ts` (new)

No `node:http`, no SDK, no file access: the `ask`, the store and the clock are passed in.

```ts
export type Kv = { get(key: string): string | null; set(key: string, value: string): void; del(key: string): void };
export type JobView = { status: 'pending' } | { status: 'done'; problem: Problem } | { status: 'failed'; error: string };

export function writeRequest(concept: Concept, used: string[]): AskInput;
export function checkRequest(p: Problem): AskInput;
/** Same value, however it is spaced, quoted or cased. */
export function sameResult(a: string, b: string): boolean;
/** Writes one problem and has it checked; two attempts at most. Rejects when neither passes. */
export function createWriter(ask: Ask): (concept: Concept, used: string[]) => Promise<Problem>;

export function createProblems(opts: {
  write: (concept: Concept, used: string[]) => Promise<Problem>;
  kv: Kv;
  now?: () => number;
  /** The most writes a New York day may start. Default 80. */
  daily?: number;
}): {
  /** A job that ends with a new problem for the idea. */
  start(conceptId: string): { id: string } | { error: string };
  get(id: string): JobView | undefined;
  /** Makes sure a problem is being kept ready for the idea. */
  warm(conceptId: string): { ok: true; stocked: boolean } | { error: string };
};
```

### 4.3 `writeRequest`

`system`, exactly (lines joined with `\n`):

```
You write one short coding exercise for a learner preparing for software engineering interviews. The app shows the problem, then the solution with some lines taken out, and the learner puts the lines back in order.

Write a NEW problem that exercises the same idea as the reference below but is a different problem: a different task, different names, different data. It must be solvable with the same technique in about the same amount of code.

Rules for the solution code:
- The same language and the same kind of code as the reference: one method, or one small class when the reference is a class. One short helper method is allowed. 8 to 16 lines, at most 72 characters a line, indented with 2 spaces, no tabs, no blank lines, no comments.
- At least 6 lines that are real statements, not only brackets. No two lines identical.
- Deterministic: what it gives follows from its input alone. No randomness, clocks, threads, files or network.
- Correct, idiomatic, and what a strong candidate would write on a whiteboard. Standard library only.

Rules for the words:
- title: the problem's short name, at most 40 characters.
- problem: what the code must do, in one or two plain sentences, at most 220 characters. Say what goes in and what comes out. Do not describe the technique.
- given: one small concrete input, written as the call's arguments (for a class, the calls made on it, in order), at most 90 characters.
- result: exactly what the code gives for that input, at most 90 characters. Work it out by tracing your code line by line; it must be exactly right.
Sentence case, no emoji, no exclamation marks.
```

`user`: these sections, separated by one blank line:

```
Idea: <concept.title>
What the learner should come away with: <concept.hook>

Reference problem (do not reuse it):
<the body paragraphs of the lens rebuildSource came from, joined with \n>

Reference solution:
<rebuildSource(concept)>

Problems already used (write none of these): <used titles joined with "; ", or "none">
```

`schema`: an object, `additionalProperties: false`, `required` and `properties` both exactly `title`,
`problem`, `given`, `result`, `code`, each `{ type: 'string' }`.

### 4.4 `checkRequest` and `sameResult`

`system`, exactly:

```
You check one coding exercise before a learner sees it. You are given a solution and one input. Trace the code on that input line by line, exactly as the language would run it, and decide two things.
compiles: true when the code would compile and run as written inside a class or file with the usual standard-library imports, false when it has a syntax error, a type error or an undefined name.
result: exactly what the code returns or leaves for that input, written the way a programmer would write the value. Work it out from the code alone.
Do not fix the code and do not guess what was intended.
```

`user`: `Solution:\n<code>\n\nInput:\n<given>`. The stated result and the problem's words are never sent:
the check is blind. `schema`: an object, `additionalProperties: false`, required `compiles` (boolean) and
`result` (string).

`sameResult(a, b)`: both with every whitespace character and every one of `"`, `'`, `` ` ``, `“`, `”`, `‘`,
`’` removed, lowercased, then equal and not empty.

### 4.5 `createWriter`

For attempt 1, then attempt 2:
1. `ask(writeRequest(concept, used))`, then `checkProblem`. Null ends the attempt.
2. The title, compared without regard to case, must not be in `used`. Else the attempt ends.
3. `ask(checkRequest(problem))`. The answer must be an object with `compiles === true` and a string
   `result` for which `sameResult(problem.result, result)`. Else the attempt ends.
4. The problem is returned.

Attempt 2 adds attempt 1's title (when it had one) to `used`. An `ask` that rejects ends the attempt; when
both attempts end without a problem, the writer rejects with `No problem passed its check`, or with the
last `ask` error's message when the last attempt ended that way.

### 4.6 `createProblems`: a stock of one problem per idea

State in `kv` (JSON strings): `problems.stock.<conceptId>` (one `Problem`), `problems.used.<conceptId>`
(titles handed out, newest last, at most 12), `problems.failed.<conceptId>` (the time, in ms, a write last
failed), `problems.day` (`{ day: 'YYYY-MM-DD' in America/New_York, n }`). In memory: the writes in flight
(at most one per idea, at most 2 in all) and the jobs (kept 10 minutes, at most 100).

- **A write** for an idea: started only when the idea has no stock, no write in flight, fewer than 2 writes
  are in flight in all, its last failure (if any) is more than 6 hours old, and the day's count is under
  `daily`. Starting one adds 1 to the day's count. It calls `write(concept, used titles)`. On success the
  problem goes into stock and the failure mark is removed. On failure the failure mark is set to `now()`.
- **`start(conceptId)`**: `{ error: 'Unknown idea' }` when no such concept; `{ error: 'This idea keeps its
  built-in problem' }` when `writes(concept, its unit's track)` is false; `{ error: 'Too many problems are
  being written' }` when 100 jobs are held. Otherwise it creates a pending job, tries to start a write for
  the idea when it has no stock, and returns the job's id.
- **`get(id)`**: undefined for an unknown or expired job. A `done` or `failed` job returns its view. A
  pending job:
  - when the idea has stock: the problem is taken out of stock, its title is appended to the used titles
    (trimmed to the newest 12), the job becomes `done` with it, and a write is tried, to refill the stock;
  - else when a write for the idea is in flight: `pending`;
  - else: a write is tried once more; if one started, `pending`; otherwise the job becomes `failed` with
    `No new problem could be written`.
- **`warm(conceptId)`**: the same two errors as `start` for an unknown idea or one that keeps its built-in
  problem; otherwise tries to start a write when there is no stock, and returns `{ ok: true, stocked }`
  where `stocked` says whether a problem is in stock now.
- A problem read back from `kv` that `checkProblem` refuses is treated as no stock and deleted.
- Nothing about the learner is stored or logged. A failed write logs one line: `problems: <conceptId>:
  <message>`.

### 4.7 Routes, in `server/src/main.ts`

| Variable | Default |
| --- | --- |
| `SEL_CLAUDE_URL` | `http://127.0.0.1:8317` |
| `SEL_CLAUDE_KEY_FILE` | `~/.config/cliproxyapi/client-key` |
| `SEL_PROBLEM_MODEL` | `claude-fable-5-2` |
| `SEL_PROBLEM_EFFORT` | `high` |
| `SEL_PROBLEM_DAILY` | `80` |

The writer's `timeoutMs` is 240000 (review 2: a class-shaped idea, `cd-trie`, took 96 s to write, so 90 s
failed it; the page still waits 90 s at most and then deals the built-in, while the server finishes the
write and keeps it in stock for the next session). The store is `db.kv`. A `SEL_PROBLEM_DAILY` that is not a whole number of
1 or more counts as 80 (review 1).

- `POST /api/problems` with `{ concept }` (`readJson(req, 2_000)`): `200 { id }`, or `400 { error }` with
  the error `start` gave (`429` for `Too many problems are being written`).
- `GET /api/problems/([\w-]+)`: `200` with the job's view, or `404 { error: 'No such problem' }`.
- `POST /api/problems/warm` with `{ concept }`: `200 { ok: true, stocked }`, or `400 { error }`. This route
  is registered before the `GET` pattern can shadow anything; `warm` is not a job id.

Same authorization as every `/api` route. Nothing else in `main.ts` changes.

## 5. The web app

### 5.1 `web/src/core/sessions.ts`

```ts
/** A puzzle from any code: the same rules as rebuildPuzzle, which now calls this. */
export function puzzleFrom(source: string, seed: number): RebuildPuzzle;
```

`rebuildPuzzle(s, concept)` keeps its signature and its results (the existing tests pass untouched).

### 5.2 `web/src/core/problems.ts` (new, pure) and `web/src/data/problems.ts` (new)

```ts
// core/problems.ts
/** A new problem for the idea, or null when none could be had in time. Never throws. */
export function problemWith(call: Call, conceptId: string, opts?: { everyMs?: number; forMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number; alive?: () => boolean }): Promise<Problem | null>;
```

`Call` is the type `core/grading.ts` exports. `call('/api/problems', { body: { concept: conceptId },
timeoutMs: 8000 })` gives `{ id }` (not marked `safe`: a dry run gets null at once and nothing is asked of
the server). Then until `forMs` (default 90000) has passed: wait `everyMs` (default 1500), then
`call('/api/problems/' + id, { timeoutMs: 8000 })`. `done` resolves with `checkProblem(problem)` (null when
refused); `failed` resolves with null; `pending` goes round again. A call that throws resolves with null;
so does running out of time. Before each call, `alive` returning false resolves with null without calling.

```ts
// data/problems.ts
export const newProblem = (conceptId: string, alive?: () => boolean) => problemWith(api, conceptId, { alive });
/** Asks the server to keep a problem ready for the idea. Never throws; says nothing. */
export function warm(conceptId: string): void;   // POST /api/problems/warm, timeoutMs 8000, errors dropped
```

### 5.3 The rebuild screen (`Rebuild.tsx`)

A session starts in one of two states:

| State | When | Shows |
| --- | --- | --- |
| `asking` | `writes(concept, unit.track)` is true | the waiting line and the key of §6.2 |
| `ready` | otherwise, at once | the task and the puzzle of §6.1 |

- In `asking` the screen calls `newProblem(concept.id, alive)` once. A problem → `ready` with that problem
  as the task and `puzzleFrom(problem.code, seedOf(problem.title, n))`, where `n` is the idea's count of
  sessions so far (`state.ideas?.[concept.id]?.n ?? 0`). Null → `ready` with the built-in.
- `Use the built-in problem` → `ready` with the built-in at once; an answer that arrives later is dropped
  (the server keeps that problem in stock for the next session).
- The built-in: `taskOf(concept)` and `rebuildPuzzle(state, concept)`.
- From `ready` on, placing lines, refusals, scoring, the result and the `learn` event are exactly as today.
  The timer of the session's `seconds` is unchanged (it includes the wait).
- `Again` starts a new session, which asks for another new problem.
- Leaving while `asking` records nothing.

### 5.4 Keeping a problem ready

`warm(concept.id)` is called once per mount, in an effect, when `writes(concept, unit.track)`:
- by the idea's sheet (`areas/play/Concept.tsx`), when `rebuild` is among the ways it offers;
- by Today (`areas/today/Today.tsx`), for the idea of the thing to do next, when `rebuild` is among the
  ways its plan offers.

In a dry run `api()` refuses the call and nothing happens.

## 6. UI

Breakpoint 900 px. Sentence case, no emoji. Only the classes named here are new.

### 6.1 `ready`, in `div.checks__body`, in order

1. `p.t-label.learn__title`: the task's `title`.
2. `p.checks__prompt.selectable`: the task's `problem`.
3. `dl.learn__task`: one `div` per row, each `dt.t-label` + `dd.t-code.selectable`:
   - `Given` and the task's `given` (the row is left out when there is none);
   - `Result` and the task's `result`.
4. `p.t-label` with `aria-live="polite"`: `Put the lines back in order. {placed} of {slots} placed`,
   followed by `, {plural(misses, 'wrong try', 'wrong tries')}` once there is one.
5. `ol.learn__code.t-code` and 6. `ul.learn__pool`: unchanged.

When an idea has no task (none should, after §8), items 1 to 3 are left out.

`learn.css` gains exactly:

```css
.learn__title { color: var(--ink-2); }
.learn__task { display: grid; gap: 0.375rem; inline-size: 100%; max-inline-size: 64ch; margin: 0; }
.learn__task > div { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr); column-gap: 0.75rem; align-items: baseline; }
.learn__task dt { color: var(--ink-2); }
.learn__task dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
```

and, inside the existing `@media (min-width: 900px)` block, next to the rule that makes `> p` span both
columns: `.learn[data-way='rebuild'] .checks__body:has(> .learn__code) > .learn__task { grid-column: 1 / -1; }`.

### 6.2 `asking`, in `div.checks__body`, in order

1. `p.learn__wait.t-label` with `role="status"`: `<Bead d={0.875} state="unknown" />` then
   `Writing a new problem` (the waiting line the grading screens use; no new style).
2. `div.checks__keys`: `Press kind="quiet" data-act="builtin"`: `Use the built-in problem`.

The rod has no beads until the puzzle is known. Focus is not moved.

### 6.3 States

| State | What is shown |
| --- | --- |
| waiting for a problem | §6.2 |
| a new problem arrived | §6.1 with its words and code |
| none could be had (failed, 90 s passed, the Mac unreachable, a dry run) | §6.1 with the built-in, nothing said about why |
| an idea that keeps its built-in problem | §6.1 at once |

## 7. Implementation boundaries

**Part A (first, one implementer).**

| File | Change |
| --- | --- |
| `mobile/src/content/types.ts` | §3.2: `Task`, `Explanation.task` |
| `mobile/src/content/rebuild.ts` (new) | §3 |
| `web/src/core/forms.ts` | the three functions leave; re-exported |
| `mobile/tests/rebuild.test.ts` (new) | criteria R1 to R5 |
| `mobile/tests/content.test.ts` | criterion T1 (fails until part T is done: expected) |
| `server/package.json`, `server/package-lock.json` | `@anthropic-ai/sdk` |
| `server/src/claude.ts`, `problems.ts` (new), `main.ts` | §4 |
| `server/tests/problems.test.ts` (new) | criteria P1 to P9 |

**Part B (after A, one implementer).** `web/src/core/sessions.ts`, `core/problems.ts`, `data/problems.ts`,
`areas/learn/Rebuild.tsx`, `learn.css`, `areas/play/Concept.tsx`, `areas/today/Today.tsx`,
`web/tests/problems.test.ts` (new), `web/tests/sessions.test.ts` (one added test): §5, §6, criteria W1 to W5.

**Part T (after A, three implementers, each a list of unit files under `mobile/src/content/tracks/`).** §8.
Only `task` objects are added; nothing else in a unit file changes.

Preserved: every existing export and test of `forms.ts` and `sessions.ts`; the recall and find-the-fault
screens; grading; the `learn` event. The working tree holds much uncommitted work by others: change only the
files named, and nothing under `web/src/games/` or `apple/`.

## 8. A statement for every built-in code (part T)

For each of the 73 ideas with a rebuild source, add `task` to the lens that holds it (`example`, or `math`
for `cd-trie`, `cd-topo-sort`, `cd-union-find`, `cd-dijkstra` and one projects-track idea; check with
`rebuildSource`). Read the lens's code and paragraphs first.

- `title` (40 characters at most): the problem's name as an interviewer would say it: `Group anagrams`.
- `problem` (240 at most): what the code must do, in one or two plain sentences: what goes in and what
  comes out, or for code with no input what it has to make true. Never the technique: the lesson's own
  paragraphs keep that.
- `given` (100 at most): one small concrete input, written as the call's arguments, for a class the calls
  made on it in order. Required for the 23 ideas of §3.3. Left out only when the code takes no single input
  (a handler, a configuration, a query, a fragment).
- `result` (100 at most): with a `given`, exactly what the code returns or leaves for it, traced line by
  line through the code as written, never guessed. Without one, the outcome the code must leave, stated so
  that it could be checked: `Both balances change or neither does.`
- The code is not edited, even when it could be better. A fault found in it is reported, not fixed.

Example, for `cd-java-collections`:

```ts
task: {
  title: 'Group anagrams',
  problem: 'Given a list of words, group the ones that are rearrangements of each other and return the groups.',
  given: 'words = ["eat", "tea", "tan", "ate", "nat", "bat"]',
  result: '[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]] (groups in any order)',
},
```

## 9. Acceptance criteria

Shared rules (`mobile/tests/rebuild.test.ts`):
- **R1** `rebuildSource`, `movable` and `commentOnly` give the same results imported from `rebuild.ts` and
  from `web/src/core/forms.ts`; 73 ideas have a source.
- **R2** `checkTask` gives each message of §3.2 in its case, in the stated order, and null for a good task
  with and without `given`.
- **R3** `writes` is true for exactly the 23 ideas listed in §3.3 over the real curriculum, false for an
  idea of another track whose code is a method, and false for code that opens with a field or a statement.
- **R4** `checkProblem` accepts a good problem and returns it trimmed with exactly five fields; refuses a
  missing `given`, 5 lines, 21 lines, a blank line, a tab, a comment-only line, a line of 81 characters,
  fewer than 6 movable lines, a first line that is not a method or a class, and unbalanced brackets; a
  bracket inside a string literal does not count; it never throws on `null`, a string or a number.
- **R5** `taskOf` returns the task of the lens the source came from, and null when that lens has none.

Server (`server/tests/problems.test.ts`, a fake `ask`, a `Map`-backed store, an injected clock; no network):
- **P1** `writeRequest`: `system` is the text of §4.3; `user` holds the five parts in order with the idea's
  title, hook, the lens's paragraphs, the source, and the used titles (`none` when empty); the schema is as
  stated.
- **P2** `checkRequest`: `system` is the text of §4.4; `user` holds the code and the input and neither the
  stated result nor the title; the schema is as stated.
- **P3** `sameResult`: `[1, 2]` and `[1,2]`; `"abc"` and `abc`; `True` and `true` are the same; `88` and
  `82` are not; two empty strings are not.
- **P4** `createWriter` returns the problem when the write is well formed and the check agrees, with
  exactly two `ask` calls.
- **P5** `createWriter` makes a second attempt when the first is refused by `checkProblem`, repeats a used
  title, fails to compile, or has a different traced result; the second attempt's `used` carries the first
  title; when both fail it rejects with `No problem passed its check`; when the last `ask` rejected, with
  that message.
- **P6** `start` gives the three errors of §4.6 in their cases; for a good idea it returns an id, starts one
  write, and `get` is `pending` until the write resolves, then `done` with the problem; the title is then
  in `problems.used.<id>`, the stock is empty, and a second write has started to refill it.
- **P7** With a problem in stock, `start` then `get` is `done` at once with it, and a refill starts. Two
  jobs for one idea: the first `get` takes the stock, the second stays `pending` until the refill lands.
- **P8** A failed write: the job becomes `failed` with `No new problem could be written`; a `start` within
  6 hours starts no write and its job fails the same way; after 6 hours a write starts again. With `daily`
  at 2, a third write on the same New York day does not start, and one does on the next day.
- **P9** `warm` starts a write only when there is no stock and none in flight, reports `stocked`, and gives
  the two errors; at most 2 writes are in flight in all; a stocked problem that `checkProblem` refuses is
  deleted and treated as no stock; used titles are kept to the newest 12.

Web (`web/tests/problems.test.ts`, `web/tests/sessions.test.ts`):
- **W1** `problemWith` posts `{ concept }` to `/api/problems` without `safe`, polls `/api/problems/<id>`
  and resolves with the checked problem.
- **W2** It resolves with null on `failed`, when the POST throws, when a poll throws, when `forMs` passes,
  when `alive` is false, and when the problem that arrives is refused by `checkProblem`.
- **W3** `puzzleFrom(source, seed)` equals what `rebuildPuzzle` gave for the same source and seed; every
  existing test of `sessions.test.ts` and `ways.test.ts` passes untouched.
- **W4** `cd web && npx tsc --noEmit` and `cd server && npx tsc --noEmit` report nothing; `cd web && npm
  test`, `cd server && npm test` and `cd mobile && npm test` pass (the last once part T is done).
- **W5** No file outside §7 is changed by this work.

Content (`mobile/tests/content.test.ts`):
- **T1** Every idea with a rebuild source has a task on that lens that `checkTask` accepts; each of the 23
  ideas of §3.3 has a `given`; no task's `problem` or `title` ends with an exclamation mark.
- **T2** (review) For every task with a `given`, a blind trace of the code on it gives the stated result.
- **T3** (review) No `problem` names the technique, and every `result` without a `given` is a checkable
  outcome.

Screens (driven by the reviewer at 440 x 956 and `--laptop`, against a scratch server, with `--live`):
- **U1** `/learn/cd-java-collections/rebuild` first shows `Writing a new problem` with a moving bead and the
  key `Use the built-in problem`, and no code.
- **U2** Within 90 s it shows a title, a problem statement, `Given`, `Result`, the count line beginning
  `Put the lines back in order.`, then code and pool; the problem is not Group anagrams, its code is
  Java on the same idea, and its stated result is right.
- **U3** A second session of the same idea deals a different problem, at once when the stock was refilled.
- **U4** `Use the built-in problem` shows Group anagrams with its title, statement, `Given` and `Result`.
- **U5** In a dry run (no `--live`), and against a server whose writer cannot be reached, the built-in is
  shown with its statement, with no error on the page.
- **U6** `/learn/fn-db-transactions/rebuild` (an idea that keeps its built-in) shows its task at once, with
  no `Given` row when the task has none.
- **U7** Filling every place ends on the result screen as before; one `learn` event with `way: 'rebuild'`.
- **U8** Nothing is clipped or scrolls sideways at 440 px; with `--laptop` the title, statement, task and
  count span both columns above the code and the pool.
- **U9** Opening the sheet of `cd-two-pointers` on the scratch server leaves a problem in stock for it
  (`problems.stock.cd-two-pointers` in its `kv`) without any session being started.

## 10. Validation plan

| Criteria | Check |
| --- | --- |
| R1 to R5, P1 to P9, W1 to W4, T1 | the test commands of W4; the reviewer reads each test against its criterion |
| W5 | the reviewer lists changed files |
| T2 | the reviewer runs the blind check of §4.4 over every task with a `given` and compares |
| T3 | the reviewer reads all 73 tasks |
| U1 to U9 | a build into `/tmp/sel-build-check`, a scratch server (`PORT=4791 SEL_OTA_PORT=4792 SEL_DATA=<a copy> SEL_WEB=/tmp/sel-build-check`), `node scripts/drive.mjs <name> <path> --base=http://127.0.0.1:4791 --live ...`; U5 also with `SEL_CLAUDE_URL=http://127.0.0.1:9`; the scratch `kv` read with `sqlite3` |

Never run `npm run build` in `web/` and never restart the server on port 4777 for this work.

## 11. Report

Files changed; the result lines of the commands; any SDK name that differed from §2's assumptions; anything
that could not be built as written (ask before choosing a different design).

# Spec: ways to learn an idea, part 1: the record, the evidence and the chooser

Written 2026-11-14 (EST). Part 1 of 3. Part 2 (`ways-2-screens.md`) builds the session screens, part 3
(`ways-3-surfaces.md`) shows the choice on Today, the idea sheet and Progress. This part has no new screen.

## 1. Goal and scope

**Problem.** SEL has one fixed path per idea: its game if one is built, else notes and option questions. The
learner asked that each idea can be learned in several ways and that the app decides which, from how they
reason (their chat history) and from how earlier sessions went.

**What the research allows** (`docs/research/thinking-profile.md`): a "learning style" cannot be read and
matching one does not help. What helps is (a) adapting to what is already known about the idea, and (b)
choosing between kinds of exercise by how the idea held up **later**, starting from a guess and shrinking
hard toward it while there is little data.

**Outcome of this part.** Pure logic, fully tested:

1. Seven kinds of exercise ("ways") are named, with a rule for which an idea can support.
2. The engine records every session on an idea by way, keeps an idea-level spaced schedule, and credits a way
   when an idea it taught is tested again 12 hours or more later.
3. The chat evidence (49 ideas) becomes data the app can read, and feeds how an idea stands.
4. An idea inside a stated gap counts as had only once it is shown in that gap's proof form.
5. A pure chooser returns, for one idea, the stage it is in, up to three ways in order, and the reasons.

**Included:** the files in §4. **Excluded:** every `.tsx` and `.css` file, the router, `core/next.ts`,
`server/`, `apple/`, `web/src/games/`, `docs/`, `APPLICATION_MAP.md`. No new dependency.

**Constraint.** The event log is replayed on every device and on the server. Every change to events is
additive and optional; replay of an existing log must not throw and must be deterministic (`apply` may use
only the event and its `at`).

## 2. Verified facts (2026-11-14, 12:15 AM EST) and assumptions

Verified by reading the code and by scripts over the curriculum:

- Engine: `mobile/src/learner/model.ts`. `apply` validates with `SHAPES` / `isValidEvent`, never throws.
  `BOX_MINUTES = [10, 1440, 4320, 10080, 20160, 43200]`. `XP`, `starsFor`, `clamp01`, `conceptState`,
  `milestone`, `gainXp` exist as used below. `play` carries `concepts: string[]`; `conceptDone` carries
  `conceptId`, `title`, `accuracy`; `rehearse` carries `id`, `hit`, `total` and no concept id.
- `mobile/src/content/types.ts` defines `Lens`, `LENSES`, `Concept` (`explain` by lens with optional `code`,
  `checks: Question[]`, `rehearse?: Rehearsal[]`), `Question` (`kind: 'choice' | 'multi'`, `options` with
  `correct?` and `why`). Every `choice` check in the curriculum has exactly one correct option.
- `web/src/core/need.ts` `standing(s, concept, unit)` returns `{ known, kind, basis, note, focus }`; callers:
  `core/next.ts`, `areas/today/Today.tsx`, `areas/play/Play.tsx`, `areas/play/Concept.tsx`,
  `areas/progress/Progress.tsx`, `tests/next.test.ts`. `web/src/core/because.ts` `evidence(st, gaps, full)`
  switches on `basis`.
- `mobile/src/content/focus.ts`: five gaps (`coding`, `internals`, `design-format`, `delivery`, `serving`),
  `focusOf(conceptId, unitId)`.
- `docs/research/thinking-profile.json`: `ideas` is an object keyed by concept id, 49 rows
  `{ level, anchor, gap, said }`; all 49 keys are concept ids of the curriculum; `gap` is null in 26 rows,
  `anchor` and `said` are never null.
- With the rules of §3.3, of 242 ideas: `fault` 242, `pick` 242, `recall` 220, `tell` 104, `rebuild` 73
  (coding 27, fundamentals 24, system design 11, companies 6, projects 4, ML 1). Every idea inside a gap has a
  proof form: coding 27 rebuild and 2 recall; internals 6 tell and 12 recall; design-format 8 tell and 1
  recall; delivery 25 tell and 2 recall; serving 6 recall.
- No test in `mobile/tests`, `web/tests` or `server/tests` pins an exact mastery number.

Assumptions: none that affect behavior. If a fact above turns out false, stop and report it.

## 3. Exact behavior

### 3.1 The ways (`mobile/src/content/types.ts`)

```ts
export type Way = 'play' | 'call' | 'rebuild' | 'fault' | 'recall' | 'pick' | 'tell';
export const WAYS: Way[] = ['play', 'call', 'rebuild', 'fault', 'recall', 'pick', 'tell'];
export const WAY_INFO: Record<Way, { label: string; noun: string; does: string }>;
```

| Way | `label` | `noun` | `does` |
| --- | --- | --- | --- |
| `play` | Play it | playing it | Work it by hand before it is explained. |
| `call` | Call it first | calling it first | Say the fewest it can take, then play it. |
| `rebuild` | Rebuild the code | rebuilding the code | Put the lines of the solution back in order. |
| `fault` | Find the fault | finding the fault | Judge an answer and say what is wrong with it. |
| `recall` | Say it from memory | saying it from memory | Answer with nothing to choose from, then compare. |
| `pick` | Answer questions | answering questions | Choose among options. |
| `tell` | Tell it back | telling it back | Explain it aloud against the beats of a strong answer. |

### 3.2 The chat evidence (`mobile/src/content/evidence.ts`, new)

Pure TypeScript, no imports except the `Way` type.

```ts
export type IdeaEvidence = { level: number; anchor: string; gap: string | null; said: string };
export const EVIDENCE_META = { messages: 3800, from: '2026-09-22', to: '2026-11-13', analysed: '2026-11-13' };
export const EVIDENCE: Record<string, IdeaEvidence>;
export const WAY_PRIOR: Record<Way, number>;
export const WAY_BASIS: Record<Way, string>;
```

- `EVIDENCE` holds exactly the 49 rows of `ideas` in `docs/research/thinking-profile.json`: same keys, same
  `level` numbers, strings copied character for character. A header comment says where it comes from and
  that it is regenerated when the profile is.
- `WAY_PRIOR`: `fault` 0.70, `play` 0.65, `tell` 0.60, `recall` 0.60, `call` 0.55, `rebuild` 0.45,
  `pick` 0.30.
- `WAY_BASIS`, exact strings:
  - `fault`: `A first guess from your messages: spotting what is wrong in someone else's work is what you do most.`
  - `play`: `A first guess from your messages: you put new things to use at once, 35 times in 60.`
  - `tell`: `A first guess from your messages: you often explain your own picture of a thing, and you asked for voice.`
  - `recall`: `A first guess from your messages: you asked for open answers instead of options.`
  - `call`: `A first guess from your messages: you reason with numbers, and guess before checking least of all.`
  - `rebuild`: `A first guess from your messages: writing is what you hand over most, so this is the hardest way for you.`
  - `pick`: `A first guess from your messages: you asked for fewer option questions.`

`web/src/core/engine.ts` re-exports `EVIDENCE`, `EVIDENCE_META`, `WAY_PRIOR`, `WAY_BASIS`, `IdeaEvidence`.

### 3.3 Which ways an idea supports (`web/src/core/forms.ts`, new, pure)

```ts
export function rebuildSource(concept: Concept): string | null;
export function recallChecks(concept: Concept): Question[];
export function faultChecks(concept: Concept): Question[];
export function available(concept: Concept, games: GameMeta[]): Way[];   // in WAYS order
export function proofWays(focus: Focus | null): Way[];
export function proofWay(concept: Concept, focus: Focus | null): Way | null;
export function proved(s: LearnerState, concept: Concept, focus: Focus | null): boolean;
export const PROVE = 0.8;
```

- `rebuildSource`: the `code` of the `example` lens if it qualifies, else of the `math` lens if it qualifies,
  else null. Never the `visual` lens (those are diagrams). A block qualifies when, over its non-blank lines,
  at least 5 are movable and not comment-only, and at least 60% are statement-like. (Amended 2026-11-14,
  12:25 AM EST: comment-only lines no longer count toward the 5, so every source gives the rebuild screen
  of part 2 at least 4 lines to place.)
  - movable: `line.trim() !== '' && !/^[\]})\s;,]*$/.test(line.trim())`
  - comment-only: `/^\s*(\/\/|#|--|\/\*|\*)/.test(line)`
  - statement-like: `/[;{})]$/.test(line.replace(/\s*(\/\/|#|--).*$/, '').trimEnd())` or
    `/^\s*(\/\/|#|--|\/\*|\*|@)/.test(line)`
  Export `movable(line)` and `commentOnly(line)` as well: part 2 builds its puzzle with them.
- `recallChecks`: checks of kind `choice` with exactly one correct option whose `prompt` does not match
  `/\b(which|following|select|pick|choose|these|options?|statements?|below)\b/i`, in their curriculum order.
- `faultChecks`: checks of kind `choice` with exactly one correct option and at least one other option.
- `available`:

| Way | Available when |
| --- | --- |
| `play` | some game in `games` lists the idea in `concepts` |
| `call` | some such game has a level with `par > 0` |
| `rebuild` | `rebuildSource(concept) !== null` |
| `fault` | `faultChecks(concept).length >= 2` |
| `recall` | `recallChecks(concept).length >= 2` |
| `pick` | `concept.checks.length >= 1` |
| `tell` | `(concept.rehearse?.length ?? 0) >= 1` |

- `proofWays(focus)`: `coding` → `['rebuild', 'recall']`; `internals`, `design-format`, `delivery` →
  `['tell', 'recall']`; `serving` → `['recall']`; null → `[]`.
- `proofWay`: the first of `proofWays(focus)` the idea supports (by the rules above; games are not needed),
  else null.
- `proved`: `proofWay` is not null and `(s.ideas[concept.id]?.by[proofWay] ?? 0) >= PROVE`. False when there
  is nothing to prove.

### 3.4 The engine (`mobile/src/learner/model.ts`)

New types and state (`version` stays 2; state is always rebuilt by replay):

```ts
export type WayStat = { n: number; sum: number; laterN: number; laterSum: number };
export type Session = { way: Way; at: number; score: number };
export type IdeaState = { box: number; due: number; n: number; last: number; at: number;
                          by: Partial<Record<Way, number>>; recent: Session[] };
// LearnerState gains:
ways: Record<Way, WayStat>;            // every way present, all zero at the start
ideas: Record<string, IdeaState>;      // by concept id
stats.sessions: number;                // 0 at the start
```

Constants, exported: `SESSION_PASS = 0.6`, `SESSION_FAIL = 0.5`, `LATER_MS = 12 * 3600 * 1000`,
`SESSIONS_KEPT = 6`, `PRIOR_WEIGHT = 4`, `EXPLORE = 0.15`; `XP.learn = 15`.

Events (all additions optional or new):

```ts
| { type: 'learn'; concept: string; title: string; way: Way; score: number; seconds: number }
// play gains      call?: number     the cost the learner called before playing
// rehearse gains  concept?: string  the idea the script belongs to
```

`EVENT_TYPES` gains `'learn'`. `SHAPES`: `learn: { concept: 'string', title: 'string', way: 'string',
score: 'number', seconds: 'number' }`, `play` gains `call: 'number?'`, `rehearse` gains
`concept: 'string?'`. `isValidEvent` also requires `WAYS.includes(way)` for `learn`.

**One internal step, `sessions(s, concepts, way, score, now)`**, used by four events:

1. `score = clamp01(score)`.
2. Later credit. Skipped when `way === 'pick'` (choosing among options is recognition, too weak a test).
   For each concept with a record whose `recent` is not empty: `lastAt` is the `at` of its newest session.
   When `now - lastAt >= LATER_MS`, the ways of the sessions in `recent` with `lastAt - at < LATER_MS` (the
   last sitting) are collected. Over all concepts of the event the collected ways form one set; each way in
   the set gets `laterN += 1` and `laterSum += score`, once per event.
3. Immediate: `ways[way].n += 1`, `ways[way].sum += score`, once per event. `stats.sessions += 1`, once.
4. For each concept, its record:
   - none before: `box = score >= SESSION_PASS ? 1 : 0`, `due = now + BOX_MINUTES[box] * 60_000`.
   - else: `box` is 0 when `score < SESSION_FAIL`; `min(box + 1, 5)` when `score >= SESSION_PASS` and
     `now >= due`; unchanged otherwise. `due = now + BOX_MINUTES[box] * 60_000` when the box changed or
     `now >= due`; unchanged otherwise.
   - `n + 1`, `last = score`, `at = now`, `by[way] = max(by[way] ?? 0, score)`,
     `recent = [...recent, { way, at: now, score }].slice(-SESSIONS_KEPT)`.

**Which events call it** (in `applyUnsafe`, in addition to what each case already does):

| Event | Call |
| --- | --- |
| `play` | `sessions(e.concepts, e.call !== undefined ? 'call' : 'play', stars / 3)` with the clamped `stars` |
| `conceptDone` | `sessions([e.conceptId], 'pick', e.accuracy)` |
| `rehearse` with `concept` | `sessions([e.concept], 'tell', e.total ? e.hit / e.total : 0)`; without it, nothing |
| `learn` | `sessions([e.concept], e.way, e.score)`, then below |

`learn`, after the sessions step: when `clamp01(e.score) >= SESSION_PASS` the concept is completed exactly as
`conceptDone` completes one (`completed: true`, `stars = max(stars, starsFor(score))`,
`accuracy = max(accuracy, score)`, `at = now`; the first time: `stats.lessons + 1` and a milestone
`{ kind: 'lesson', label: e.title }`). XP: `Math.round(XP.learn * (0.4 + 0.6 * score))`, plus `XP.lesson`
the first time the concept is completed.

**Mastery.** In `conceptMastery`, the idea's own record counts in retention like an answered check: `held`
becomes `[...qs, ...ps, ...(s.ideas?.[c.id] ? [s.ideas[c.id]] : [])]`. Nothing else in it changes.

**New exports.**

```ts
/** Ideas whose turn has come round: lowest last score first, then earliest due. */
export function dueIdeas(s: LearnerState, now: number): string[];
/** How a way is valued: its later results, shrunk toward the starting guess, plus a bonus while little tried. */
export function wayValue(s: LearnerState, way: Way, prior: number): number;
```

`wayValue = (prior * PRIOR_WEIGHT + laterSum) / (PRIOR_WEIGHT + laterN) + EXPLORE * Math.sqrt(Math.log(total + 1) / (n + 1))`,
where `total` is the sum of `n` over all ways.

### 3.5 How an idea stands (`web/src/core/need.ts`)

`Standing` gains:

- `anchor: string | null`, `gap: string | null`, `said: string | null`: from `EVIDENCE[concept.id]`
  whatever the basis; null when there is no row.
- `proof: { way: Way; done: boolean } | null`: `proofWay` and `proved`; null when there is nothing to prove.
- `slipped: boolean`: the idea's newest session scored under `SESSION_FAIL`.

`basis` gains `'chats'` and `'tried'`. New exported constant `NOT_YET = 0.58`: the most an idea can stand at
while it is not yet counted as had.

Let `own = s.assessments[concept.id]`, `said = own ?? s.assessments[unit.id]`, `chat = EVIDENCE[concept.id]`,
`idea = s.ideas[concept.id]`, `cap(x) = focus ? Math.min(x, focus.cap) : x`. First rule that applies:

1. The concept is completed: `known = conceptMastery(s, concept, unit.id)`; then `Math.min(known, NOT_YET)`
   when `slipped`, or when `proof` is not null and not done. Basis `played`, note `said?.note ?? null`.
2. Not completed and `slipped`: `known = Math.min(k, NOT_YET)` where `k` is what rules 3 to 8 give; basis
   `tried`; the note of the rule that gave `k`.
3. `said` exists and is not from the baseline: as today (`said.level`, its source, its note).
4. `own` is from the baseline and `chat` exists: `known = Math.min(cap(own.level), cap(chat.level))`, basis
   `baseline`, note `own.note`.
5. `chat` exists: `known = cap(chat.level)`, basis `chats`, note `chat.gap ?? chat.anchor`.
6. `said` exists (baseline): as today.
7. `focus`: as today (basis `gap`).
8. Else the track: as today.

`gameStanding`, `needByTrack`, `lacks`, `loopWeights` are unchanged.

### 3.6 The chooser (`web/src/core/ways.ts`, new, pure)

```ts
export type Stage = 'new' | 'down' | 'prove' | 'return';
export type WayOption = { way: Way; value: number; because: string; path: string };
export type WayPlan = { stage: Stage; why: string; options: WayOption[] };   // best first, 1 to 3
export function waysFor(s: LearnerState, concept: Concept, unit: Unit, games: GameMeta[], now: number): WayPlan;
export function wayPath(s: LearnerState, way: Way, concept: Concept, unit: Unit, games: GameMeta[], now: number): string;
```

`games` is given in curriculum order by the caller. With `st = standing(...)`, `idea = s.ideas[concept.id]`,
`last` = the newest session in `idea.recent`, `value(w) = wayValue(s, w, WAY_PRIOR[w])`:

**Stage.** `new` when there is no `idea`; else `down` when `idea.last < SESSION_FAIL`; else `prove` when
`st.proof` is not null and not done; else `return`.

**Candidates**, always intersected with `available(concept, games)`:

| Stage | Lead (first, when available) | Then, by `value` descending (ties in `WAYS` order) |
| --- | --- | --- |
| `new`, `st.kind` lacking | `play` | `call`, `fault`, `pick` |
| `new`, shaky | none | `fault`, `call`, `play`, `recall`, `pick` |
| `new`, have | `st.proof.way` when there is one | `tell`, `rebuild`, `recall` |
| `down` | none | `play`, `pick`, `fault` |
| `prove` | `st.proof.way` | `recall`, `rebuild`, `tell`, `call`, `fault` |
| `return` | none | every available way except `pick` |

Then, in this order:

1. No way twice in a row: when `last` exists and other candidates remain, `last.way` is removed from the
   candidates, except in `prove` where a lead equal to `last.way` moves to second place instead.
2. When no candidate is left, the candidates are every available way by `value`, without `last.way` if
   another remains. (`pick` is available for every idea, so there is always one.)
3. `options` are the first three.

**`why`**, exact strings (`%` is `Math.round(x * 100) + '%'`):

| Stage | `why` |
| --- | --- |
| `new`, lacking | `New to you, so it starts with doing.` |
| `new`, shaky | `Half known, so it starts with a test, not an explanation.` |
| `new`, have | `Your history says you have this. One unaided try settles it.` |
| `down` | `Last time it did not hold: {%last.score} when {WAY_INFO[last.way].noun}. A step down, with the notes first.` |
| `prove` | `{focus.title} is one of your stated gaps. It counts as yours once you {verb}.` |
| `return` | `Due to come back. Last time was {WAY_INFO[last.way].noun}, so this time is a different way.` |

`verb` by `st.proof.way`: `rebuild` → `rebuild its code without help`; `tell` → `tell it aloud and hit the
beats`; `recall` → `say it from memory`. Export these as `PROOF_VERB: Partial<Record<Way, string>>`.

**`because`** per option: when `s.ways[way].laterN >= 3`:
`After {noun}, ideas have come back at {%laterSum / laterN} on average, over {laterN} returns.`
Otherwise `WAY_BASIS[way]`.

**`wayPath`:**

| Way | Path |
| --- | --- |
| `play` | `/game/{g.id}`: `g` is the first game teaching the idea that `gameProgress(s, g)` does not call finished, else the first teaching it |
| `call` | `/game/{g.id}/call`: the same choice among games that have a level with `par > 0` |
| `rebuild`, `fault`, `recall` | `/learn/{concept.id}/{way}` |
| `pick` | `/play/{unit.track}/{unit.id}/{concept.id}/check` |
| `tell` | `/speak/{r.id}`: `r` is the idea's first script with `s.rehearsals[r.id]?.due <= now`, else its first never said, else its first |

For a way the idea does not support, `wayPath` returns the idea's sheet,
`/play/{unit.track}/{unit.id}/{concept.id}`.

## 4. Implementation boundaries

Files expected to change, and only these:

| File | Change |
| --- | --- |
| `mobile/src/content/types.ts` | `Way`, `WAYS`, `WAY_INFO` |
| `mobile/src/content/evidence.ts` (new) | §3.2 |
| `mobile/src/learner/model.ts` | §3.4 |
| `mobile/tests/learner.test.ts`, `mobile/tests/content.test.ts` | tests of §6 |
| `web/src/core/engine.ts` | re-exports |
| `web/src/core/forms.ts`, `web/src/core/ways.ts` (new) | §3.3, §3.6 |
| `web/src/core/need.ts`, `web/src/core/because.ts` | §3.5, §5 |
| `web/tests/ways.test.ts` (new) | tests of §6 |

Patterns to keep: pure modules with explicit `.ts` relative imports, no React, no TypeScript-only runtime
syntax (no enums, no parameter properties): Node runs these files as they are. `web/src/core/*` reaches
`mobile/src` by relative path as `need.ts` does. Comments in the house style: what and why, plain words.

Preserved: every existing export and its behavior other than stated; every existing test passes unchanged.
If an existing assertion can only pass by being changed, stop and report it instead of editing it.

Other agents are editing `web/src/games/` in this checkout. Do not touch it. Do not commit.

## 5. UI

No layout, component, style or screen changes. The sentence that says why an idea stands as it does gains
five forms, through `because.ts` `evidence(st, gaps, full)`, which Today (the line under the next piece),
Play (an idea's row) and the idea sheet (the standing line) already show:

| Standing | Sentence |
| --- | --- |
| basis `chats`, the row has a gap | `Missing in your messages: {S(gap)}` |
| basis `chats`, no gap | `In your own work: {S(anchor)}`, where the anchor is cut to its first sentence unless `full` |
| basis `tried` | `Tried here, and it did not hold yet.` |
| basis `played`, `slipped` | `Shown here before. The last try did not hold.` |
| basis `played`, not slipped, `proof` not done | `Worked here. It counts as yours once you {PROOF_VERB[proof.way]}.` |
| basis `played`, otherwise | `Shown here, in play and in answers.` (as today) |

`S(text)`: trimmed, first character upper-cased, and a `.` appended unless it ends in `.`, `?` or `"`.
Every other sentence of `evidence` is unchanged. `KIND_WORD` is unchanged.

## 6. Acceptance criteria

Engine (`mobile/tests/learner.test.ts`):

- **E1** `initialState()` has all seven ways at zero, `ideas` empty, `stats.sessions` 0; an event log with
  none of the new events replays to the same state as before apart from these fields and what E5 adds.
- **E2** `learn` with an unknown `way`, or missing `concept`, `title`, `score` or `seconds`, is not valid
  and leaves the state unchanged. `play` with `call` and `rehearse` with `concept` are valid, and so are
  both without.
- **E3** A first `learn` (`fault`, score 1) at `T`: `ideas[c]` is `{ box: 1, due: T + 1 day, n: 1, last: 1,
  at: T, by: { fault: 1 }, recent: [one] }`; `ways.fault` is `{ n: 1, sum: 1, laterN: 0, laterSum: 0 }`;
  the concept is completed with a `lesson` milestone carrying the title; XP rose by 15 + 25.
- **E4** Then `learn` (`recall`, 0.5) at `T + 13 h` on the same idea: `ways.fault.laterN` 1 and `laterSum`
  0.5; `ways.recall` `{ n: 1, sum: 0.5, laterN: 0, laterSum: 0 }`; the idea's `box` 1 and `due` unchanged,
  `n` 2, `last` 0.5, `by.recall` 0.5. `wayValue(s, 'fault', 0.7)` is 0.7712 within 0.0005.
- **E5** `play` on a game with three concepts: `ways.play.n` rises by exactly 1, all three ideas get a
  record with score `stars / 3`; with `call` set the way is `call`. `conceptDone` records `pick`.
  `rehearse` records `tell` only when `concept` is present.
- **E6** Sitting rule: `fault` at `T`, `recall` at `T + 5 min`, `tell` at `T + 2 days` on one idea: the
  second session credits nothing; the third credits `fault` and `recall` once each with its score.
- **E7** A later session by `pick` credits nothing. A session with `now` before the last one credits nothing
  and does not throw.
- **E8** Box: pass at `T` (box 1), pass at `T + 1 h` (still 1, `due` unchanged), pass at `T + 25 h` (box 2,
  due 3 days on), score 0.4 (box 0, due 10 minutes on), score 0.55 when due (box unchanged, due moved).
- **E9** `recent` never holds more than 6; `by` keeps the best score per way.
- **E10** `dueIdeas` returns due ideas only, lowest `last` first. `conceptMastery` of a completed concept
  with no checks answered rises when its idea record moves up a box.

Data (`mobile/tests/content.test.ts`):

- **D1** Every key of `EVIDENCE` is a concept id of the curriculum; there are 49; every `level` is within
  0 to 1; `anchor` and `said` are non-empty.
- **D2** `WAY_PRIOR`, `WAY_BASIS` and `WAY_INFO` have exactly the seven ways, and their strings hold the
  app's wording rules: no exclamation mark after a word, no middle dot, no arrow, no run of four capitals.
- **D3** `EVIDENCE` equals the JSON's `ideas` row for row (checked by the reviewer with a script).

Forms and standing (`web/tests/ways.test.ts`):

- **F1** `rebuildSource` returns the `example` code of a Java method fixture, the `math` code when the
  example does not qualify, null for a diagram, for a block with 4 movable lines, for a block whose fifth
  movable line is a comment, and for `visual` code only. Over the real curriculum it returns code for exactly
  73 ideas.
- **F2** `recallChecks` drops prompts with "Which …" and `multi` checks; `available` follows the table of
  §3.3 for fixtures with and without a game, a level with `par > 0`, scripts and code.
- **F3** `proofWay`: an idea in unit `cd-arrays` with qualifying code → `rebuild`; without code → `recall`;
  in unit `bh-craft` with a script → `tell`; outside every gap → null.
- **N1** Standing rules 1 to 8 of §3.5 each have a test, including: a chat row alone gives basis `chats`
  with the level capped inside a gap; baseline plus chat gives the lower level; a tutor assessment beats
  both; a failed session on an idea a tutor rated 0.9 gives basis `tried` at 0.58; a completed idea in
  `cd-arrays` is at most 0.58 until `by.rebuild >= 0.8`, then is not capped; `anchor`, `gap` and `said` are
  filled for an idea with a chat row whatever its basis.
- **N2** `evidence()` returns the six sentences of §5 exactly.

Chooser (`web/tests/ways.test.ts`):

- **C1** Fresh state, a lacking idea with a game whose level has `par > 0`: stage `new`, ways
  `play`, `fault`, `call`, `why` as the table.
- **C2** Fresh state, a shaky idea with no game, recallable checks: `fault`, `recall`, `pick`.
- **C3** After a failed `rebuild` (0.3): stage `down`; `rebuild` is not offered; `why` reads
  `Last time it did not hold: 30% when rebuilding the code. A step down, with the notes first.`
- **C4** A completed, unproved idea in `cd-arrays`: stage `prove`, first way `rebuild`, `why` reads
  `Writing code by hand is one of your stated gaps. It counts as yours once you rebuild its code without help.`
  When the last session was `rebuild` at 0.7, `rebuild` is second.
- **C5** A proved idea: stage `return`; the last way is not first; `pick` is absent while another way exists.
- **C6** With `ways.fault` at `laterN` 3 and `laterSum` 1.2, the `fault` option's `because` reads
  `After finding the fault, ideas have come back at 40% on average, over 3 returns.`, and `fault` then ranks
  below `play` on a fresh shaky idea that has a game.
- **C7** `wayPath` returns each row of its table, including the unfinished game first and the due script
  first.
- **C8** `waysFor` never returns an empty list and never a way that `available` does not list, for every
  idea of the real curriculum with the real game list empty and with a one-game fixture.

Whole change:

- **W1** `cd mobile && npx tsc --noEmit && npm test` passes. `cd server && npx tsc --noEmit && npm test`
  passes.
- **W2** `cd web && npx tsc --noEmit` reports nothing outside `src/games/`, and
  `node --disable-warning=ExperimentalWarning --test tests/ways.test.ts tests/next.test.ts` passes.
- **W3** `git status --short` shows no file outside §4 changed by this work.

## 7. Validation plan

| Criteria | Check |
| --- | --- |
| E1 to E10, D1, D2, W1 | the commands of W1; the reviewer reads each test against its criterion |
| D3 | reviewer's script comparing `EVIDENCE` with the JSON |
| F1 to F3, N1, N2, C1 to C8, W2 | the commands of W2; the reviewer reads the tests |
| §5 sentences on screen | reviewer: `cd web && node scripts/drive.mjs chats /play/system-design shot:` at 440 x 956 and with `--laptop`; an idea with chat evidence and no baseline row shows `Missing in your messages: …` in its row, clamped to two lines, nothing clipped |
| Replay of the real log | reviewer replays the server's stored events through the new engine: no throw, same completed concepts as before |
| W3 | `git status --short` |

## 8. Report

Files changed; the result lines of every command in W1 and W2; any criterion not met and why; anything in
this spec that could not be built as written (ask before building something else). Every time written for a
person is America/New_York, labelled EST or EDT.

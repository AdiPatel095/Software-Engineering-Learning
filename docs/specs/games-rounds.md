# Spec: two games on running the round itself (`whiteboard`, `fortyfive`)

Builds on `docs/specs/games-base.md` (read it first; its §2 to §7 apply). Written 2026-11-13 (EST).

## 1. Goal and scope

The learner's starting assessment says: "Interview-format system design: you reason well about real systems;
practice the 45-minute framework" and "Hand-written coding and DSA: no evidence in your history". They know
how to build systems; what is missing is the shape of a 45-minute round: what to do first, how long to stay,
what the interviewer is waiting to write down. These two games are that budget, played: the learner places
the minutes of a round on its steps, runs it, and sees which notes the interviewer made.

Neither game exists yet. Both use one engine, written once in `whiteboard/` and imported by `fortyfive/`
(the registry test allows a game to import from another game's folder).

- `web/src/games/whiteboard/`: `round.ts` (the engine, pure), `logic.ts` (re-exports the engine and holds this
  game's levels), `RoundBoard.tsx` (the board both games use), `round.css` (its styles, class prefix `round`),
  `index.ts`, `Board.tsx` (a default export that renders `RoundBoard`), `whiteboard.css` (may be empty apart
  from a comment; it exists because the base spec lists it); test `web/tests/games/whiteboard.test.ts`.
- `web/src/games/fortyfive/`: `logic.ts` (its levels, importing `../whiteboard/round.ts`), `index.ts`,
  `Board.tsx` (renders `RoundBoard` from `../whiteboard/RoundBoard.tsx`), `fortyfive.css` (as above); test
  `web/tests/games/fortyfive.test.ts`.

Facts (the steps, their order, their minutes, what each is for) come from
`mobile/src/content/tracks/system-design/01-framework.ts` (`sd-delivery-framework`, `sd-level-signals`) and
`mobile/src/content/tracks/coding/01-foundations.ts` (`cd-process`); the implementer reads them and reports
any statement here that disagrees.

## 2. The engine (`whiteboard/round.ts`)

### 2.1 Data

```ts
export type Phase = {
  id: string;
  name: string;
  /** earn[u] = notes this step earns with u units. Non-decreasing. More units than earn.length - 1 earn the last value. */
  earn: number[];
  /** The notes, in the order they are earned. Its length is the largest value in `earn`. */
  notes: string[];
};
export type Rule =
  /** If `of` has fewer than `units` effective units, `phase` loses `lose` notes (never below 0). */
  | { kind: 'needs'; phase: string; of: string; units: number; lose: number; says: string }
  /** If `unless.phase` has fewer than `unless.units` effective units, `from` loses `units` effective units (never below 0). */
  | { kind: 'rework'; unless: { phase: string; units: number }; from: string; units: number; says: string }
  /** The steps run in order, one unit after another, counted from 0. Units of `phase` at index `at` or later are lost. */
  | { kind: 'cut'; phase: string; at: number; says: string }
  /** The notes of `phase` count twice. */
  | { kind: 'double'; phase: string };
export type RoundLevel = {
  /** Units to place. A unit is five minutes. */
  units: number;
  phases: Phase[];
  rules: Rule[];
  /** An offer the player may take: `phase` earns as if it had `adds` more units, and `costs` notes are taken off the total. */
  offer?: { phase: string; adds: number; costs: number; label: string; says: string };
};
export type Plan = { units: number[]; offer: boolean };
export type Scored = { total: number; phases: { id: string; effective: number; earned: number; said: string[] }[]; offer: boolean };
export function score(level: RoundLevel, plan: Plan): Scored;
export function best(level: RoundLevel): { total: number; plans: Plan[] };
```

### 2.2 Scoring, in this order

1. Effective units of each step start as the plan's units for it.
2. Each `cut` rule: lay the steps end to end in order; the step occupies unit indexes from the sum of the
   units before it. Its effective units become the number of its indexes below `at`.
3. Each `rework` rule, in the order written: if the `unless` step's effective units are below `unless.units`,
   the `from` step's effective units drop by `units`, not below 0. The rule's `says` is recorded on `from`.
4. If the level has an `offer` and the plan takes it, the offer's step earns as if it had `adds` more
   effective units (its `effective` value in the result is not changed).
5. Each step earns `earn[min(u, earn.length - 1)]`, where `u` is its effective units after steps 2 and 3,
   plus the offer's `adds` when step 4 applies to it.
6. Each `needs` rule, in the order written: if the `of` step's effective units are below `units`, the
   `phase` step's earned notes drop by `lose`, not below 0, and the rule's `says` is recorded on `phase`.
   A `cut` rule that removed at least one unit records its `says` on its step.
7. Each `double` rule doubles its step's earned notes.
8. `total` is the sum of earned notes, less the offer's `costs` when it was taken.

`best(level)` tries every way of placing exactly `level.units` units on the steps (every composition,
zeros allowed), with and without the offer when there is one, and returns the highest total and every plan
that reaches it.

A kept plan's cost is `best(level).total - score(level, plan).total`. Every level of both games:
`par` 0, `fair` 2.

## 3. The board both games use (`whiteboard/RoundBoard.tsx`, `round.css`)

Props: `{ level: RoundLevel }`. Root class `round`; root grid rows `auto minmax(0, 1fr) auto`, gap 0.5rem.

### 3.1 Regions, in display order

1. **The pool** (`round__pool`), row 1: `display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
   align-items: center; gap: 0.75rem; min-block-size: 2.75rem`.
   - Left: `t-label` "to place".
   - Middle: a rod (3 px, `var(--rod)`) holding one `Bead` (1.25rem, `state="unknown"`) per unit not yet
     placed, `gap: 0.1875rem`.
   - Right: after a run, the total as `t-figure` at 1.5rem followed by `t-label` "notes"; before a run,
     nothing.
2. **The status** (`round__status`), under the pool inside row 1: two lines high
   (`min-block-size: 2.5rem`), `font-size: 0.8125rem; line-height: 1.25rem; color: var(--ink-2)`,
   `aria-live="polite"`. What it shows is in §3.3.
3. **The steps** (`round__steps`), row 2: a column, `gap: 0.125rem`, `overflow-y: auto`. One row per step
   (`round__step`): `display: grid; grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem; align-items:
   center; min-block-size: 2.75rem`.
   - Left: a `<button>` `round__key`, 2.75rem square, showing a minus sign (the character "−",
     `font-size: 1.375rem; font-weight: 800`); label "Take five minutes off {step name}".
   - Middle: a `<button>` `round__name` filling the cell, text-align start, two lines:
     line 1 the step's name (`font-weight: 700; font-size: 0.9375rem`) and, at its right end, one dot per
     note the step can earn (0.5rem, `gap: 0.1875rem`): filled `var(--hue)` for a note earned in the last
     run, a 1.5 px ring in `var(--rod-2)` otherwise, and `var(--hot)` for each note a rule took away;
     line 2 a rod holding one `Bead` (1rem, hue) per unit placed on the step, `gap: 0.125rem`.
     The selected step has `background: var(--lift); border-radius: 0.75rem`. Label: "{step name},
     {units x 5} minutes".
   - Right: a `<button>` `round__key` showing a plus sign ("+"); label "Give five minutes to {step name}".
   - On a wide well (container width 56rem and more) the steps column is at most 40rem wide, centred, and
     each row is 3.5rem tall.
4. **The offer** (only when the level has one), under the steps inside row 2: one long bead (base §4) whose
   text is the offer's `label`; chosen style when taken; `aria-pressed`.
5. **Actions**, row 3: `Press kind="quiet"` "Run the round" (disabled while the pool is not empty);
   `Press kind="hue"` "Keep this plan" (disabled until the plan as it stands has been run).

### 3.2 Behavior

- At the start every unit is in the pool and nothing is selected.
- Plus: moves one unit from the pool to the step, `feel.bead(i, n)` with the step's index. With the pool
  empty: refused, `feel.thud()`.
- Minus: moves one unit from the step to the pool, `feel.bead`. With none on the step: refused,
  `feel.thud()`.
- The offer bead toggles the offer.
- Any change to the plan after a run clears the dots, the total and the status, and disables "Keep this plan".
- "Run the round": scores the plan (§2.2). Then, step by step in order, 700 ms apart, the step is selected,
  its dots fill, and the status shows its line (§3.3); `feel.clack()` for a step that earned at least one
  note, `feel.thud()` for one that lost notes to a rule. After the last step the total appears in the pool
  row and the selection clears. Under `still()` everything appears at once. Pressing any control during the
  run finishes it at once.
- After a run, tapping a step's name selects it and the status shows its line; tapping it again clears.
- "Keep this plan": `run.solve(best(level).total - total)` at once. Nothing is spent before that:
  `run.spend` is never called.
- Keys: Up and Down move the selection between steps; Left and Right take and give a unit on the selected
  step; R runs the round; Enter keeps the plan when that is enabled.

### 3.3 The status line

- Nothing selected and no run yet: empty.
- A step selected after a run: "{step name}: " followed by the labels of the notes it earned, joined with
  "; ", then each `says` recorded on it, each as its own sentence. With no note earned and nothing said:
  "{step name}: nothing for the pad."
- When the offer was taken, its `says` is shown as the status once the run has finished, until a step is
  selected.

## 4. `whiteboard`: The board

### 4.1 Definition (exact strings)

- `id` `whiteboard`; `title` "The board"; `pitch` "Spend a design interview's 45 minutes where the notes are.";
  `track` `system-design`; `unit` `sd-framework`; `concepts` `['sd-delivery-framework', 'sd-level-signals']`;
  `minutes` 8; `counts` `['note missed', 'notes missed']`.
- Every level: `hint` "Run the round as often as you like: only the plan you keep is scored. Find the step whose last bead earned nothing and move that bead."
- `lesson.name` "The design round's time budget".
- `lesson.principle` "A design round is graded on evidence: you understood the problem, the design works end to end, you went deep on the hard part, you explained your choices. The framework is a time budget that gets each of those onto the board: about 5 minutes of requirements, 7 of entities and API, 15 of high-level design, 10 of deep dives."
- `lesson.interview` "Say the plan at the start and keep to it. Breadth first, then depth: a complete simple design beats a half-finished clever one. Name the hard part yourself during requirements and budget the time to go deep on it. That is what reads as senior."
- `lesson.code`:

```
Requirements        ~5 min
  3 things users do, 3-5 numbers
Entities and API    ~7 min
High-level design   ~15 min
  every endpoint has a path
Deep dives          ~10 min
  the hard part, numbers, failure
Wrap-up             what you would change
```

### 4.2 Steps (the same five on every level, in this order)

| id | name | earn | notes, in order |
| --- | --- | --- | --- |
| `req` | Requirements | `[0, 2, 2]` | "Confirmed what users must be able to do"; "Put numbers on scale, latency and consistency" |
| `api` | Entities and API | `[0, 1, 2, 2]` | "Named the entities"; "Wrote the endpoints" |
| `hld` | High-level design | `[0, 1, 2, 4, 4]` | "Drew the boxes"; "Followed a request through them"; "Every endpoint has a path"; "The design works end to end" |
| `deep` | Deep dives | `[0, 1, 3, 4, 4]` | "Named the hard part"; "Went deep on it with numbers"; "Covered what happens when it fails"; "Took a second deep dive" |
| `wrap` | Wrap-up | `[0, 1, 1]` | "Named the trade-offs and what to change" |

Rules on every level, in this order:
- `needs`: `hld` of `req`, 1 unit, lose 2: "The design answered requirements nobody confirmed."
- `needs`: `deep` of `hld`, 3 units, lose 2: "The deep dive was on a design that did not work yet."

### 4.3 Levels (in this order)

1. `plain` · name "A plain round" · 9 units · the rules above only · expected best total 12, reached by
   `[1, 1, 3, 3, 1]`, `[1, 2, 3, 2, 1]` and `[1, 2, 3, 3, 0]`.
   - `goal` "Design a link shortener in 45 minutes. Place the nine beads of five minutes on the steps, run the round, and keep your best plan."
   - `insight` "Twelve notes, and three plans reach them. What they share: one bead on requirements, three on a design that works end to end, and deep dives that start by minute 30."
2. `vague` · name "A vague prompt" · 9 units · `req` has earn `[0, 2, 3]` and a third note "Found the requirement
   nobody stated" · one more rule, before the two `needs`: `rework` unless `req` has 2 units, `deep` loses 2
   units: "A requirement surfaced at minute 30 and the design had to be redrawn." · expected best total 12
   (for example `[2, 1, 3, 3, 0]`); `[1, 1, 3, 3, 1]` scores 9.
   - `goal` "The prompt is one line: design a feed. Place the beads, run the round, and keep your best plan."
   - `insight` "The second bead on requirements found what nobody had said. Without it the surprise came at minute 30 and ate the deep dive."
3. `asked` · name "Go deeper, now" · 9 units · one more rule, before the two `needs`: `cut` `hld` at 5:
   "The interviewer asked to go deep at minute 25, with the design half drawn." · expected best total 12,
   reached only by `[1, 1, 3, 3, 1]`; `[1, 2, 3, 2, 1]` scores 8.
   - `goal` "This interviewer likes to cut in. Place the beads, run the round, and keep your best plan."
   - `insight` "Entities and API in five minutes left the whole design standing by minute 25. Twenty minutes on the schema makes even a senior candidate read as mid-level."
4. `late` · name "Ten minutes late" · 7 units · the two `needs` rules only · expected best total 10 (for example
   `[1, 1, 3, 2, 0]`).
   - `goal` "You joined ten minutes late: seven beads. Place them, run the round, and keep your best plan."
   - `insight` "With seven beads, requirements and a design that works end to end were not for cutting. The API, the wrap-up and the second deep dive were."
5. `senior` · name "The senior bar" · 9 units · one more rule, after the two `needs`: `double` `deep` · expected
   best total 16, reached by `[1, 1, 3, 3, 1]` and `[1, 2, 3, 3, 0]`; `[1, 2, 3, 2, 1]` scores 15.
   - `goal` "This loop is hiring at the senior bar. Place the beads, run the round, and keep your best plan."
   - `insight` "At the senior bar the deep dives counted double, so the third bead there was worth more than a second on the API or one on the wrap-up."

## 5. `fortyfive`: Forty-five minutes

### 5.1 Definition (exact strings)

- `id` `fortyfive`; `title` "Forty-five minutes"; `pitch` "Spend a coding interview's 45 minutes where the notes are.";
  `track` `coding`; `unit` `cd-foundations`; `concepts` `['cd-process']`; `minutes` 8;
  `counts` `['note missed', 'notes missed']`.
- Every level: the same `hint` as `whiteboard`.
- `lesson.name` "The coding round, step by step".
- `lesson.principle` "A coding round is scored at every step, not only on the final code: how you clarified, how you got from the brute force to a better idea, how clean the code is, whether you tested it. A fixed order means you never have to decide what to do next while you are nervous: clarify, examples, brute force, optimize, walk through, code, test."
- `lesson.interview` "Do not start coding until the idea is agreed and traced on an example. Say the brute force and its Big-O first: that is credit already earned. Leave five minutes to trace your code by hand. Silence gives the interviewer nothing to write down."
- `lesson.code`:

```
1 Clarify       inputs, sizes, edges   ~3 min
2 Examples      one normal, one edge
3 Brute force   say it and its Big-O   ~5 min
4 Optimize      bottleneck, pattern    ~5-10
5 Walk through  trace it on an example
6 Code          narrate as you write   ~15-20
7 Test          by hand, then edges    ~5 min
```

### 5.2 Steps (on every level unless the level says otherwise, in this order)

| id | name | earn | notes, in order |
| --- | --- | --- | --- |
| `clarify` | Clarify and examples | `[0, 2, 2]` | "Asked about inputs, sizes and edge cases"; "Solved an example by hand" |
| `brute` | Brute force | `[0, 1, 1]` | "Stated the brute force and its Big-O" |
| `opt` | Optimize | `[0, 1, 2, 2]` | "Named the bottleneck"; "Chose the pattern and the target Big-O" |
| `walk` | Walk through | `[0, 1, 1]` | "Traced the idea on the example" |
| `code` | Code | `[0, 0, 1, 3, 4, 4]` | "Code on the board"; "It runs on the example"; "It handles the edge cases"; "Clean names and helpers" |
| `test` | Test | `[0, 2, 2]` | "Traced the code by hand"; "Tried the edge cases and fixed a bug" |

Rules on every level unless the level says otherwise, in this order:
- `needs`: `code` of `walk`, 1 unit, lose 2: "Coded without a plan and rewrote it halfway."
- `needs`: `test` of `code`, 3 units, lose 2: "There was no working code to test."

### 5.3 Levels (in this order)

1. `fair` · name "A fair problem" · 9 units · expected best total 11, reached by `[1, 1, 1, 1, 4, 1]` and
   `[1, 1, 2, 1, 3, 1]`; `[1, 1, 1, 0, 5, 1]` scores 8.
   - `goal` "A medium problem, 45 minutes. Place the nine beads of five minutes on the steps, run the round, and keep your best plan."
   - `insight` "Eleven notes, and most of them came before or after the coding: clarifying, the brute force, the plan, the trace and the tests."
2. `twist` · name "The twist" · 9 units · `clarify` has earn `[0, 2, 3]` and a third note "Tried the awkward example" ·
   one more rule, first: `needs` `code` of `clarify`, 2 units, lose 2: "A hidden test failed on a case nobody
   asked about." · expected best total 11 (for example `[2, 1, 1, 1, 3, 1]`); `[1, 1, 1, 1, 4, 1]` scores 9.
   - `goal` "This problem has a case nobody mentions. Place the beads, run the round, and keep your best plan."
   - `insight` "The second bead on clarifying found the case the hidden test was waiting with. Five more minutes of questions were worth more than five more of code."
3. `easy` · name "An easy one" · 9 units · `code` has earn `[0, 1, 3, 3]` and the notes "Code on the board"; "It
   runs on the example"; "It handles the edge cases" · a seventh step after `test`: `follow`, name "Follow-up",
   earn `[0, 2, 3]`, notes "Answered the follow-up"; "Extended the solution for it"; "Said what it costs now"
   (the third note added 2026-11-14, 12:55 AM EST: the step earns up to 3) · rules: `needs` `code` of
   `walk`, 1 unit, lose 2 (same sentence); `needs` `test` of `code`, 2 units, lose 2 (same sentence) ·
   expected best total 13 (for example `[1, 1, 1, 1, 2, 1, 2]`).
   - `goal` "An easy problem, and the interviewer has a follow-up ready. Place the beads, run the round, and keep your best plan."
   - `insight` "The problem was easy, so the notes were in what came after it: the tests, then the follow-up. Finishing early is only worth something if you use the time."
4. `late` · name "Ten minutes late" · 7 units · steps and rules of §5.2 · expected best total 9 (for example
   `[1, 0, 1, 1, 3, 1]`).
   - `goal` "You joined ten minutes late: seven beads. Place them, run the round, and keep your best plan."
   - `insight` "With seven beads you kept the questions, the plan, working code and the tests. One of the middle steps had to go, and it cost a single note."
5. `hard` · name "A hard one" · 9 units · `opt` has earn `[0, 0, 1, 2, 3]` and the notes "Named the bottleneck";
   "Chose the pattern and the target Big-O"; "Proved it on a second example" · `offer`: `phase` `opt`, `adds` 2,
   `costs` 1, `label` "Ask for a hint", `says` "You asked for a hint: one note less, and ten minutes back." ·
   expected best total 11, reached only with the offer (for example `[1, 1, 1, 1, 4, 1]` with the offer);
   the best without it is 10.
   - `goal` "A hard problem. You may ask for a hint, and it costs a note. Place the beads, run the round, and keep your best plan."
   - `insight` "Asking for the hint cost one note and bought back ten minutes. Sitting silent on the hard step would have cost more."

## 6. Tests

Each game's test: `best()` equals the expected best total of every level by its own exhaustive search; every
plan this spec names as best is in `best().plans`; every plan this spec gives a score for scores exactly
that; a kept best plan costs 0 and a plan one note short costs 1; `earn` is non-decreasing and `notes.length`
equals the largest `earn` value for every step. `whiteboard.test.ts` also tests the engine's four rule kinds
one at a time on a made-up two-step level, and the order of §2.2.

If the test's search gives a best total different from an expected one, base §3.4 applies: the search is
right, the difference is reported, and where an insight states that number in words the implementer stops
on that level and reports it rather than rewording the insight.

## 7. Acceptance criteria (beside base G1 to G10)

- **RD1** Steps, earn tables, notes, rules, levels and strings are exactly §4 and §5.
- **RD2** `score` follows §2.2 in that order; `best` is exhaustive.
- **RD3** Nothing is spent during play; "Keep this plan" scores `best - total` and is disabled until the plan
  as it stands has been run.
- **RD4** At 440 x 956 all steps of a level are visible without scrolling on every level except `easy`, where
  the stage may scroll; every plus and minus key is at least 44 x 44 px.
- **RD5** After a run each step's dots match what it earned and lost, and selecting a step shows its line as
  §3.3 says.
- **RD6** The optimal line ends "At par." on every level of both games: place a best plan (taking the offer
  on `hard`), run the round, keep the plan.

## 8. Order of work and report

Build `whiteboard` (with the engine and the board) first, then `fortyfive`. Report as base §7, with RD1 to RD6.

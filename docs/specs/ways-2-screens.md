# Spec: ways to learn an idea, part 2: the session screens

Written 2026-11-14 (EST). Part 2 of 3. Builds on `docs/specs/ways-1-engine.md` (read it first: the ways, the
`learn` event, `forms.ts`, `ways.ts`). Part 3 puts the choice on Today, the idea sheet and Progress.

## 1. Goal and scope

**Problem.** Part 1 names seven ways and records sessions, but only three ways have a screen: `play` (a
game), `pick` (the questions) and `tell` (Speak). The four the learner needs most have none: saying an answer
from memory, judging an answer, rebuilding code, and calling a level's best cost before playing it.

**Outcome.** Three session screens at `/learn/<concept>/<way>` for `recall`, `fault` and `rebuild`; a call
step in the game runner at `/game/<id>/call`; Speak records which idea a script belongs to. Each ends in one
`learn` event (or a `play` event carrying `call`), so the engine of part 1 can schedule the idea and credit
the way.

**Included:** the files in §4. **Excluded:** Today, Play, the idea sheet and Progress (part 3); `core/next.ts`;
the engine and `forms.ts` / `ways.ts` / `need.ts` (part 1, already built: if one of them must change, stop
and report); every game folder; `server/`; `apple/`.

**Constraints.** The design is "Abacus" (`web/src/ui/theme.css`, `web/GAMES.md` "The design language"): one
indigo ground, beads on rods, no cards, shadows, glass or white. Words: sentence case, no all caps, no emoji,
no middle dots, no arrows, no exclamation marks. A question mark only on a real question.

## 2. Verified facts (2026-11-14, 12:30 AM EST)

- Router: `web/src/app/router.ts` (`Section`, `SECTIONS`, `useRoute` with `rest`, `go`, `back`).
  `web/src/app/Root.tsx` shows a game outside the frame (`section === 'game'`) and every other section
  inside `Frame`.
- Questions screen: `web/src/areas/play/Checks.tsx` with styles in `areas/play/play.css` under `.checks`:
  `checks__head` (a `.key` back button and a `t-head` title), `checks__rod` with `checks__bead` (states
  `here`, `right`, `wrong`), `checks__body`, `checks__prompt`, `checks__keys`. A check's `context` is shown
  with `<Code>`.
- Kit: `Bead`, `Press` (`kind` `hue | quiet | bare`, `icon`), `Marks`, `Code`, `Icon`, `.input`, `.field`,
  `.key`, `.failed`; `feel.bead(i, n)`, `feel.clack()`, `feel.thud()`, `feel.win()`, `still()`;
  `percent`, `plural` in `ui/format.ts`; `rng`, `shuffled` in `games/kit/rng.ts`; `useWide()` in
  `app/Frame.tsx`.
- Runner: `web/src/games/kit/run.tsx` (`Runner({ game, index, prove, onExit, onLevel })`; the count line
  `run__figure` with `run__par`; `Rail`; the board in `run__board`; result lines `At par.`,
  `N over par.`, `Solved, N over par.`). `web/src/core/play.ts` `playEvent(s, game, level, cost, seconds,
  solved, cap, proves)`. `web/src/areas/game/GamePage.tsx` reads `/game/<id>[/<n> | /prove]`.
- Speak: `web/src/areas/speak/Speak.tsx` `Say` dispatches `rehearse`; `findRehearsal(id)` returns
  `{ rehearsal, conceptId, unitId }`.
- Curriculum: an idea has 3 to 5 checks; 67 checks carry a `context`; 74 options are over 160 characters.
  The 73 rebuild sources give 4 to 9 lines to place (42 of them 9); 6 contain identical lines; one uses
  tabs; the widest code line is 105 characters.
- Driver: `cd web && node scripts/drive.mjs <name> <path> [--laptop] <steps>` (steps `shot:`, `tap:<css>`,
  `type:<text>` into the focused field, `key:Enter`, `wait:<ms>`, `text:<css>`, `eval:<js>`); phone
  440 x 956 by default, `--laptop` 1920 x 1110; always `?dry`.
- `cd-two-pointers` (unit `cd-arrays`, in the coding gap) has 5 checks, 3 of them recallable, a 10-line
  `example` method and no script: it supports `recall`, `fault` and `rebuild`, and its proof way is
  `rebuild`.

## 3. Exact behavior

### 3.1 What a session is made of (`web/src/core/sessions.ts`, new, pure)

```ts
export const seedOf = (conceptId: string, n: number): number;       // FNV-1a 32-bit of `${conceptId}:${n}`
export type RecallItem = { question: Question; answer: string; why: string };
export function recallItems(s: LearnerState, concept: Concept): RecallItem[];             // 2 or 3
export type FaultItem = { question: Question; shown: Option; sound: boolean; right: Option };
export function faultItems(s: LearnerState, concept: Concept): FaultItem[];               // 2 to 4
export type FaultResult = 'right' | 'caught' | 'spotted' | 'wrong';
export type RebuildLine = { text: string; indent: number; slot: number | null };
export type RebuildPuzzle = { lines: RebuildLine[]; pool: { id: number; text: string }[]; slots: number };
export function rebuildPuzzle(s: LearnerState, concept: Concept): RebuildPuzzle | null;
export function fits(p: RebuildPuzzle, slot: number, poolId: number): boolean;
export const recallScore = (marks: number[]) => number;              // mean; marks are 1, 0.5 or 0
export const faultScore = (results: FaultResult[]) => number;        // mean of right 1, caught 1, spotted 0.5, wrong 0
export const rebuildScore = (slots: number, misses: number) => number; // max(0, 1 - misses / slots)
export function callLevel(s: LearnerState, game: GameMeta): number;  // level index, or -1
```

`order(checks)`: by `s.questions[q.id]?.box ?? -1` ascending, then `level` ascending, then curriculum order.
`random = rng(seedOf(concept.id, s.ideas[concept.id]?.n ?? 0))`: a repeat of a session deals differently.

- `recallItems`: the first 3 of `order(recallChecks(concept))`. `answer` is the correct option's `text`,
  `why` its `why`.
- `faultItems`: the first 4 of `order(faultChecks(concept))`. One item is sound: the third, or the last
  when there are fewer than three; the others are flawed. (Corrected 2026-11-14, 1:25 AM EST: as first
  written, two checks gave no sound item, against S3.) A flawed item shows a wrong option chosen with `random`; a sound one shows the
  correct option. `right` is always the correct option. The items are then `shuffled` with `random`.
- `rebuildPuzzle`: null when `rebuildSource(concept)` is null. Otherwise its lines, trailing whitespace cut,
  in order; `indent` is the count of leading spaces (a tab counts 2); `text` is the line without its
  indent. Candidates are the lines that are `movable` and not `commentOnly`, except the first such line,
  which stays in place. With more than 9 candidates, only a run of 9 consecutive candidates is taken out,
  starting at candidate index `seedOf(...) % (candidates - 8)`. A line taken out has `slot` = its place
  among those taken (0 first); every other line has `slot: null`. `pool` holds the taken lines (`id` = its
  slot) shuffled with `random`; a pool left in solution order is rotated by one. `slots` is the count.
- `fits`: the pool line's text equals the text of the line at that slot. Identical lines are
  interchangeable.
- `callLevel`: among levels with `par > 0`, the first with no marks in `s.plays`; if all have marks, the
  one with the fewest (the first of equals); -1 when no level has `par > 0`.

### 3.2 The route

`/learn/<concept>/<way>` is a section of its own, shown outside the frame like a game. `Learn.tsx` finds the
idea's unit and concept in the curriculum and calls `setStudyArea(unit.track)`. When the concept is unknown,
the way is not `recall`, `fault` or `rebuild`, or `available(concept, GAMES)` does not list the way, it shows
the screen of §5.6. A session is keyed by concept, way and attempt; its items are built once when it starts.

Leaving (the back key) records nothing. Reaching the result dispatches, once:
`{ type: 'learn', concept: concept.id, title: concept.title, way, score, seconds }` with `seconds` from the
start of the session, at most 1800.

### 3.3 Recall

One item at a time. The learner answers in the field or aloud, then compares with the strong answer and
marks it: `Had it` 1, `Partly` 0.5, `Missed it` 0. Each mark also dispatches
`{ type: 'answer', questionId, correct: mark === 1, firstTry: true, lens: null, mode: 'lesson', combo: 0 }`
so the question's own schedule follows. Score: `recallScore`.

### 3.4 Find the fault

One item at a time: the question and one answer to it. The learner judges it `Sound` or `Flawed`.

| Item | Judged | Then | Result |
| --- | --- | --- | --- |
| sound | Sound | the reason is shown | `right` |
| sound | Flawed | the reason is shown | `wrong` |
| flawed | Sound | the flaw and a sound answer are shown | `wrong` |
| flawed | Flawed | the learner says what is wrong (field or aloud), compares, and marks `Caught it` or `Missed the reason` | `caught` or `spotted` |

Score: `faultScore`. No `answer` events.

### 3.5 Rebuild

The code is shown with the taken lines missing. The first empty place is the one being filled. Pressing a
line in the pool puts it there when `fits`; otherwise it is refused: the line stays in the pool, shows as
refused for 600 ms, and one wrong try is counted. When every place is filled the result follows after
600 ms. Score: `rebuildScore(slots, misses)`. There is no hint and no way to see the notes.

### 3.6 Call it first

`/game/<id>/call` runs the level `callLevel` gives (when it is -1 the address behaves as `/game/<id>`).
`Runner` gains the prop `call?: boolean`:

1. Until a number is called, the board is not shown: the call step of §5.7 stands in its place, the par and
   the rail are not shown, and there is no hint.
2. Calling `n` (an integer 0 to 9999) starts the run: the board mounts, the count line reads
   `called {n}` where the par was, and the rail is drawn against `n`.
3. `Start over` keeps the call. When the run ends, the event is
   `playEvent(..., cap 3, proves false, call n)`, which adds `call: n`; the count line then reads
   `called {n}, par {par}` and the rail is drawn against the par.
4. The result line is the ordinary line followed, when solved, by: `You called it.` when `n` equals the par;
   `You called {n}, and {par} is enough.` when `n` is more; `You called {n}. It cannot be done in under
   {par}.` when `n` is less.
5. After that run, `Again` and every other level are ordinary runs: no call step, no `call` on their events.

`playEvent` gains a last optional parameter `call?: number`; when given the event carries it. Nothing else
in `play.ts` changes. A run without the `call` prop behaves exactly as today.

### 3.7 Speak

`Say` receives the script's `conceptId` and its `rehearse` event carries `concept: conceptId`. Nothing else
in Speak changes.

## 4. Implementation boundaries

| File | Change |
| --- | --- |
| `web/src/core/sessions.ts` (new), `web/tests/sessions.test.ts` (new) | §3.1 |
| `web/src/app/router.ts` | `'learn'` in `Section` and `SECTIONS` |
| `web/src/app/Root.tsx` | `learn` shown outside the frame, lazily loaded, inside `Guard` and `Suspense` like a game |
| `web/src/areas/learn/Learn.tsx`, `Shell.tsx`, `Recall.tsx`, `Fault.tsx`, `Rebuild.tsx`, `learn.css` (new) | §3.2 to §3.5, §5 |
| `web/src/games/kit/run.tsx`, `run.css` | §3.6, §5.7 |
| `web/src/core/play.ts` | `playEvent` gains `call` |
| `web/src/areas/game/GamePage.tsx` | `/game/<id>/call` |
| `web/src/areas/speak/Speak.tsx` | §3.7 |

Reuse: `Learn` screens import `../play/play.css` and use its `.checks` classes for the head, the rod and
the body, so a session looks like the questions screen by construction; `learn.css` adds only the classes
named in §5. Everything else comes from the kit. No new dependency, no change to `ui/kit.tsx`,
`ui/kit.css` or `ui/theme.css`.

Preserved: every game run without `call`; `/game/<id>`, `/game/<id>/<n>`, `/game/<id>/prove`; the questions
screen; Speak's flow. Other agents are editing `web/src/games/<id>/` folders: do not touch them. Do not
commit.

## 5. UI

Breakpoint: 900 px, as everywhere (`useWide`). Below it is "phone", from it up "wide". Every control is at
least 2.75rem in both directions. Every press carries `data-act` with the name given below, for the driver.

### 5.1 The shell (all three screens), top to bottom

```
<div class="learn" data-way={way}>            100dvh, overflow-y auto, overscroll-behavior contain
  <div class="checks" data-track={unit.track}>  as play.css: one column, at most 48rem, centered
    <header class="checks__head">  key (back, aria-label "Leave", data-act "leave")
                                   <div class="learn__name"> h1.t-head {concept.title}
                                                             p.t-label {WAY_INFO[way].label}
    <div class="checks__rod">      one checks__bead per item (recall, fault) or per place (rebuild)
    <div class="checks__body">     the item, or the result
```

- `.learn__name`: `min-inline-size: 0`; both lines on one line each, cut with an ellipsis.
- Rod bead states: `here` for the current one, `right`, `wrong`, and a new `part` (recall `Partly`, fault
  `spotted`): `.checks__bead[data-state='part']` sits on the left like `right`, with
  `background: var(--ink-2)`. Rebuild: a place filled is `right`.
- `.learn[data-way='rebuild'] .checks` is at most 72rem wide.

### 5.2 Recall, an item

Before comparing, in order:
1. `p.checks__prompt.selectable`: the question's prompt. Then `<Code>` with its `context`, when it has one.
2. `label.field` with the caption `Your answer` and `textarea.input.learn__answer`: 4 rows,
   `min-block-size: 7rem`, placeholder `Say it in your own words`. On a wide window it has the focus when
   the item appears; on a phone it does not (the keyboard would cover the question).
3. `div.checks__keys` (wraps): `Compare` (`kind="hue"`, `data-act="compare"`, disabled while the field is
   empty or only spaces; Ctrl+Enter or Cmd+Enter in the field does the same) and `I said it aloud`
   (`kind="quiet"`, `data-act="aloud"`).

After comparing, the field and those keys are replaced, in order, by:
1. Only when something was typed: `section.learn__block` with `h2.t-label` `You said` and the text
   (`p.selectable`, `white-space: pre-wrap`).
2. `section.learn__block`: `h2.t-label` `A strong answer`; `p.learn__line.selectable` the answer;
   `p.t-quiet.selectable` the why.
3. `div.checks__keys`: `Had it` (`hue`, `data-act="had"`), `Partly` (`quiet`, `data-act="partly"`),
   `Missed it` (`quiet`, `data-act="missed"`).

Marking sets the rod bead (`right`, `part`, `wrong`), sounds `feel.bead(i, n)`, `feel.clack()` or
`feel.thud()` in that order of marks, and shows the next item, or the result after the last.

- `.learn__block`: `display: grid; gap: 0.375rem; max-inline-size: 64ch`.
- `.learn__line`: `font-size: 1.0625rem; line-height: 1.45; font-weight: 650; text-wrap: pretty`.

### 5.3 Find the fault, an item

1. The prompt and the context, as 5.2.
2. `section.learn__block`: `h2.t-label` `An answer`; `p.learn__line.selectable` the shown option's text.
3. `div.checks__keys`: `Sound` (`quiet`, `data-act="sound"`) and `Flawed` (`quiet`, `data-act="flawed"`),
   equal in size.

Then, by the table of §3.4, the keys are replaced by:

- **Judged, nothing to say** (three of the four rows): `p.learn__verdict` with `Sound.` (right),
  `It was sound.` or `It was flawed.` (wrong); `p.t-quiet.selectable` the shown option's why; for a flawed
  item a `section.learn__block` with `h2.t-label` `A sound answer` and `p.learn__line` the right option's
  text; then `Next` (`hue`, `data-act="next"`; on the last item it reads `See how it went`).
- **Flawed, judged flawed:** `label.field` captioned `What is wrong with it`, `textarea.input.learn__answer`
  (placeholder `Say the flaw in your own words`, focus as 5.2), keys `Compare` and `I said it aloud` as
  5.2. After comparing: `p.learn__verdict` `Flawed.`; `You said` block when typed; a block `What is wrong`
  with the shown option's why; a block `A sound answer`; keys `Caught it` (`hue`, `data-act="caught"`) and
  `Missed the reason` (`quiet`, `data-act="reason"`), which go on to the next item.

`.learn__verdict`: `font-size: 1.3125rem; font-weight: 830; --casl: 1`; `color: var(--hot)` when the
judgment was wrong, `var(--hue)` when right. Rod bead: `right` for `right` and `caught`, `part` for
`spotted`, `wrong` for `wrong`. Sounds: `feel.bead(i, n)` for right and caught, `feel.clack()` for spotted,
`feel.thud()` for wrong, at the moment the result of the item is known.

### 5.4 Rebuild

1. `p.checks__prompt`: `Put the lines back in order.`
2. `p.t-label` with `aria-live="polite"`: `{placed} of {slots} placed`, followed by
   `, {plural(misses, 'wrong try', 'wrong tries')}` once there is one.
3. `ol.learn__code.t-code`: one `li.learn__codeline` per line of the puzzle, with
   `padding-inline-start: calc(var(--indent) * 0.5ch)`, `white-space: pre-wrap`,
   `overflow-wrap: anywhere`, `min-block-size: 1.5rem`, `line-height: 1.5`.
   - a line that stays, `data-state="fixed"`: its text, `color: var(--ink-3)`;
   - a place filled, `data-state="placed"`: its text, `color: var(--ink)`;
   - a place still empty, `data-state="open"`: no text, `border-radius: 0.75rem`,
     `box-shadow: inset 0 0 0 2px var(--rod)`, `aria-label="Line {k}, empty"`;
   - the place being filled, `data-state="next"`: the same with `var(--ink)` in place of `var(--rod)`, and
     `aria-label="Line {k}, next"`. It is scrolled into view inside the list
     (`scrollIntoView({ block: 'nearest' })`, smooth unless `still()`).
   - the list: `background: var(--well); border-radius: 1rem; padding: 0.75rem; display: grid;
     gap: 0.125rem`; on a phone `max-block-size: 40dvh; overflow-y: auto`.
4. `ul.learn__pool` (`display: grid; gap: 0.5rem`): one `button.learn__row.t-code` per line left, in pool
   order, `data-line={id}`: `min-block-size: 2.75rem; padding: 0.375rem 1rem; border-radius: 1.375rem;
   background: var(--rod); color: var(--ink); text-align: start; white-space: pre-wrap;
   overflow-wrap: anywhere; line-height: 1.3; inline-size: 100%`; pressed: scale 0.98 over 160 ms
   `var(--clack)`. Refused, `data-state="no"` for 600 ms: `background: var(--hot); color: var(--well)`.
   A line placed leaves the pool. Sounds: `feel.clack()` placed, `feel.thud()` refused.

Wide: the list and the pool sit side by side, `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)`,
`gap: 2rem`, both starting at the top; the list has no height limit; the prompt and the count span both
columns.

### 5.5 The result (all three)

In `div.checks__body`, in order: `<Marks n={starsFor(score)} />`; `p.t-display` `{percent(score)}`;
`p.t-label` what it counts (`recall`: `said from memory`; `fault`: `judged right`; `rebuild`:
`placed at the first try`); `p.t-quiet` the line below; `div.checks__keys` with `Done` (`hue`,
`data-act="done"`: back, or to the idea's sheet `/play/{track}/{unit}/{concept}` when the app was opened on
this address) and `Again` (`quiet`, icon `again`, `data-act="again"`: a new session). `feel.win()` when the
result appears.

| Case | Line |
| --- | --- |
| the way is the idea's proof way (`standing(...).proof?.way`) and the score is 0.8 or more | `Proved. It counts as yours.` |
| the way is the proof way, score under 0.8 | `Not yet at the 80% that proves it.` |
| otherwise, score 0.6 or more | `It held.` |
| otherwise | `It did not hold yet.` |

The proof way is read before the event is dispatched.

### 5.6 Nothing to do

`div.failed`: `h1.t-title` `Nothing to do here`, then `Press` `See every idea` (to `/play`, replacing the
address).

### 5.7 The call step (in `run__board`, in place of the board)

`form.call`: `position: absolute; inset: 0; display: grid; align-content: center; justify-items: center;
gap: 1rem; padding: 1.5rem; text-align: center`. In order:

1. `p.t-label`: `Call it first`
2. `p.call__ask`: `What is the fewest {game.counts[1]} this can take?` (`font-size: 1.3125rem;
   font-weight: 760; --casl: 1; text-wrap: balance; max-inline-size: 24ch`)
3. `input.input.call__n`: `inputMode="numeric"`, digits only, at most 4, `aria-label="Fewest
   {game.counts[1]}"`; `inline-size: 8rem; min-block-size: 4rem; text-align: center; font-size: 2.25rem;
   font-weight: 860`. It has the focus on a wide window.
4. `Press` `Call it` (`kind="hue"`, `type="submit"`, `data-act="call"`), disabled while the field is empty.

Count line: before the call `run__par` is empty and no rail is drawn; during the run it reads
`called {n}`; after the run `called {n}, par {par}`. The foot shows no `Hint` in a call run.

## 6. Acceptance criteria

Logic (`web/tests/sessions.test.ts`):

- **S1** `seedOf` is stable and differs between `('a', 0)` and `('a', 1)`.
- **S2** `recallItems` returns at most 3, never a `multi` check or a prompt with "Which", the least-known
  question first; `answer` and `why` are the correct option's.
- **S3** `faultItems` on an idea with 4 fault checks returns 4 items, exactly one sound; a flawed item never
  shows the correct option; with 2 checks, one flawed and one sound; a second session (`n` one higher)
  deals a different order or option for at least one fixture.
- **S4** `rebuildPuzzle`: a 12-line method gives 9 or fewer slots; the first movable line, comment lines,
  blank lines and closing lines have `slot: null`; `pool` ids are 0 to `slots - 1` once each and not in
  solution order; `indent` counts a tab as 2; null for an idea with no source.
- **S5** `fits` accepts the right line and either of two identical lines, and refuses any other.
- **S6** Over the real curriculum: every one of the 73 ideas with a source gives a puzzle with 4 to 9
  slots; every idea `available` lists `recall` for gives 2 or 3 items; every idea gives 2 to 4 fault items.
- **S7** Scores: `recallScore([1, 0.5, 0])` 0.5; `faultScore(['right', 'caught', 'spotted', 'wrong'])`
  0.625; `rebuildScore(9, 1)` 0.889 within 0.001; `rebuildScore(4, 9)` 0.
- **S8** `callLevel`: the first unplayed level with `par > 0`; the weakest when all are played; -1 when
  every par is 0. `playEvent` with `call` carries it and without it has no `call` key.

Screens (driven by the reviewer at 440 x 956 and with `--laptop`):

- **R1** `/learn/cd-two-pointers/recall`: head, rod of 3 (or 2) beads, prompt, field, two keys as §5.2;
  `Compare` is disabled until text is typed; `I said it aloud` shows the strong answer with no `You said`
  block; typing then `Compare` shows it.
- **R2** Marking three items `Had it` shows `100%`, `said from memory` and, for an idea whose proof way is
  not recall, `It held.`; one `learn` event with `way: 'recall'`, `score: 1` and three `answer` events are
  in the device's log.
- **F1** `/learn/cd-two-pointers/fault`: each of the four rows of §3.4 shows the blocks and words of §5.3;
  a session ends with one `learn` event with `way: 'fault'` and the score `faultScore` gives.
- **B1** `/learn/cd-two-pointers/rebuild`: the list shows fixed lines and empty places with the first
  place marked next; a wrong line is refused, turns hot for 600 ms, and the count reads `1 wrong try`; a
  right line fills the place and leaves the pool; no line of code runs off the screen at 440 px.
- **B2** Filling every place shows the result; with the idea in the coding gap and at most one wrong try in
  nine the line is `Proved. It counts as yours.`, and with more `Not yet at the 80% that proves it.`
- **B3** With `--laptop` the list and the pool are side by side and nothing is clipped.
- **K1** `/game/weigh/call`: the call step stands where the board was, no par and no rail are shown, there
  is no `Hint`; `Call it` is disabled until a number is typed.
- **K2** After calling 9 on a level whose par is lower, the count line reads `called 9`; solving at par
  shows `At par. You called 9, and {par} is enough.` and `called 9, par {par}`; the `play` event has
  `call: 9`.
- **K3** `Again` after that run, and `/game/weigh/1`, run exactly as before this change: par shown, hint
  offered, result line `At par.` alone.
- **P1** Finishing a script in Speak writes a `rehearse` event with `concept` set to the script's idea.
- **N1** `/learn/nope/recall`, `/learn/cd-two-pointers/play` and a way the idea does not support show
  `Nothing to do here`.
- **A1** Every control on the three screens and the call step is at least 44 x 44 px; every press has its
  `data-act`; Tab reaches the controls in display order; the field's Ctrl+Enter compares.
- **W1** `cd web && npx tsc --noEmit` reports nothing outside `src/games/`;
  `node --disable-warning=ExperimentalWarning --test tests/sessions.test.ts tests/ways.test.ts tests/next.test.ts tests/games/weigh.test.ts`
  passes; `git status --short` shows no file outside §4 changed by this work.

## 7. Validation plan

| Criteria | Check |
| --- | --- |
| S1 to S8, W1 | the commands of W1; the reviewer reads each test against its criterion |
| R1, R2 | `node scripts/drive.mjs recall /learn/cd-two-pointers/recall shot: 'tap:[data-act=aloud]' shot: 'tap:[data-act=had]' …` to the result, `text:.t-display`, `text:.t-quiet`; the same with `--laptop`; the log read with `eval:` from the store |
| F1 | driven once per row of §3.4, choosing by `eval:` whether the item is sound from the page's own text after the verdict; screenshots of each row |
| B1 to B3 | driven by pressing pool lines in turn until every place is filled (refusals included), `text:` of the count line and the result; screenshots at the start, after a refusal, at the result, and with `--laptop` |
| K1 to K3 | `node scripts/drive.mjs call /game/weigh/call shot: 'tap:.call__n' type:9 'tap:[data-act=call]' shot: <the level's optimal steps> text:.result__line text:.run__par` and the plain run of the same level |
| P1 | driven through `/speak/<a script id>`: start, finish, keep; the event read with `eval:` |
| N1 | three addresses, `text:.failed h1` |
| A1 | the size check of `docs/specs/games-base.md` §6 run on `.learn` and on `.call`; Tab order by `eval:` |

## 8. Report

Files changed; the result lines of the commands in W1; for each of R1 to N1 the driver command you ran and
what it printed; screenshots you looked at; anything that could not be built as written (ask before
building something else). Every time written for a person is America/New_York, labelled EST or EDT.

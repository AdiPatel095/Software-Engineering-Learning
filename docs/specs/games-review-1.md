# Spec: fixes from the first review of sixteen games

Builds on `docs/specs/games-base.md`, `games-finish-interrupted.md`, `games-craft.md` and `games-rounds.md`.
Written 2026-11-14 (EST) by the reviewer, after re-running every level of the sixteen games on a production
build and reading the implementers' reports. Each item is a required change with its own acceptance check.

## 1. Goal and scope

Sixteen games came back from their implementers on 2026-11-13 (11:36 to 11:51 PM EST): `container`,
`anomalies`, `lossy`, `hops`, `pages`, `onetrip`, `cut`, `sixty`, `twominutes`, `hardones`, `wraparound`,
`starts`, `rollback`, `probe`, `whiteboard`, `fortyfive`. The review confirmed tests, type checks and "At
par." on every level, and found the items below. Three of them are errors in the specs themselves, now
corrected there; the code has to follow.

Included: only the files named per item. Excluded: any other change to these games; every other game; the
kit; `docs/`.

## 2. Decisions on what the implementers asked

- **Short class prefixes** (`ct`, `an`, `lo`, `hp`, `pg`, `ot`, `cut-`): accepted as built. The base spec
  now says so (§4, "Root").
- **Restyling the kit's choice rod inside the game's own wrapper** (`pages`, `onetrip`): accepted as built.
  The base spec now says so.
- **`starts`, "How many words start with CA?"**: the answer is 5; the spec said 4 and is corrected. The game
  is right as built. No change.
- **A stage that scrolls once the result panel shows** (`starts`, `probe`): accepted; base §4 allows it.

## 3. Required changes

### 3.1 `anomalies`: the isolation ladder's labels are 11 px

Files: `web/src/games/anomalies/anomalies.css` only.

The five names stay as they are (`read uncommitted`, `read committed`, `repeatable read`, `snapshot`,
`serializable`). Each is set on one line at 0.8125rem, centered under its stop. On a narrow well the names
alternate between two rows so that none meets its neighbor:

- `.an__ladder`: `grid-template-columns: repeat(5, minmax(0, 1fr))` (the columns stay equal whatever the
  text needs).
- `.an__rung`: `font-size: 0.8125rem; white-space: nowrap`. Its text may overflow its column; nothing clips
  it. The picked level (`data-on`) is `color: var(--ink)` and `--casl: 1` as now, and keeps
  `font-weight: 600` (a heavier weight would change its width).
- When the well is at most 34rem wide (`@container (max-width: 34rem)`): `.an__rung` has
  `min-block-size: 2.75rem` (amended 2026-11-14, 1:18 AM EST: it was 3.5rem, which pushed a press out of
  the well on level 6); the second and fourth rungs get `padding-block-start: 1.375rem`, which puts their
  names on the lower row; the first rung aligns its name to its own left edge (`align-items: flex-start`)
  and the last to its own right edge (`align-items: flex-end`).
- On a wider well all five names are on one row, as now.
- Nothing else about the ladder changes: the stops, the level bead over the picked stop, and a touch area
  for each rung at least 2.75rem tall and as wide as its column.

Checks:
- **A1** At 440 x 956, on levels 1 and 6, no text inside the board is under 13 px:
  `eval:[...document.querySelector(".run__board").querySelectorAll("*")].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<12.99&&e.getBoundingClientRect().width>0).length`
  prints `0`.
- **A2** The boxes of the five names (a `Range` over each rung's text) do not intersect each other, with
  each of the five levels picked in turn on level 6, and none crosses the well's left or right edge.
- **A3** Each rung's touch area is at least 44 x 44 px; the level bead is centered over the picked stop
  (within 1 px) for all five.
- **A4** With `--laptop` the names are on one row. Level 6 still ends `At par.` with the report's line.

### 3.2 `rollback`: the level "A transaction inside" did not need its outer saves

Files: `web/src/games/rollback/index.ts` (the level's script and numbers),
`web/tests/games/rollback.test.ts`; `logic.ts` only if the level data lives there.

The spec's script ended the outer transaction with a commit, so saving for the outer transaction was never
needed and the true par was 2: the level did not show what its insight says. The spec is corrected
(`games-craft.md` §4.3): the script is now

`BEGIN`, `SET a 5`, `BEGIN`, `SET a 6`, `SET b 9`, `END(rollback)`, `SET c 8`, `END(rollback)`

with store `a=1, b=2, c=3`, `par` 4, `fair` 6, the same name, goal, hint and insight.

Checks:
- **B1** The test's search gives par 4 and fair 6 for the level, the pair rule of `games-craft.md` §4.2
  agrees with the search on all five levels, and the exception the test made for this level is gone.
- **B2** R3, R4 and R5 of `games-craft.md` §4.5 hold on all five levels.
- **B3** Driven: run `BEGIN`; save a; run `SET a 5`; run `BEGIN`; save a; run `SET a 6`; save b; run
  `SET b 9`; run `END`; save c; run `SET c 8`; run `END`. The result line is `At par.` and the store ends
  `a=1, b=2, c=3`. With no save of c the run fails with `A value could not be put back.`

### 3.3 `fortyfive`: the follow-up step earns three notes and names two

Files: `web/src/games/fortyfive/logic.ts` (or wherever the level's steps are), `web/tests/games/fortyfive.test.ts`.

The spec is corrected (`games-rounds.md` §4, level `easy`): the `follow` step's notes are
`Answered the follow-up`; `Extended the solution for it`; `Said what it costs now`.

Checks:
- **C1** On `easy`, the `follow` step with 2 units shows three dots and, when selected after a run, the
  three labels; the test no longer pins an exception, and asserts for every step of every level of both
  games that the number of notes equals the largest value in `earn`.
- **C2** The best total of `easy` is still 13 and its driven line still ends `At par.`

### 3.4 `probe`: the variables are out of view on a phone

Files: `web/src/games/probe/Board.tsx`, `web/src/games/probe/probe.css`.

On level 2 at 440 x 956 the nine lines of the method fill the stage and the variables row sits below the
fold, in play and after the result panel. The variables are what the player reads to find the fault. The
spec is corrected (`games-craft.md` §5.4):

- The variables row (`probe__vars`) moves out of the stage into row 1, under the status line. Its look is
  unchanged, except that on a well at most 34rem wide its beads are 2.5rem.
- The stage holds the method only: `overflow-y: auto`. Whenever the line about to run or the selected line
  changes, that line is scrolled into view inside the stage (`scrollIntoView({ block: 'nearest' })`, smooth
  unless `still()`).
- Nothing else changes: rows, presses, keys, labels, costs.

Checks:
- **D1** At 440 x 956, on each of the four levels, in play and after the result panel shows: every
  variable's bead and name are fully inside the well with the stage scrolled to its top, and after every
  `Step` and every `Run to here` the line about to run is fully inside the stage's visible part.
- **D2** The four driven lines of `games-craft.md` P5 still end `At par.`; P3 and P4 still hold.
- **D3** With `--laptop`, level 2: nothing is clipped or overlaps.

## 4. Acceptance for the whole round

- **Z1** `cd web && GAMES=anomalies,rollback,fortyfive,probe node --test tests/games/anomalies.test.ts tests/games/rollback.test.ts tests/games/fortyfive.test.ts tests/games/whiteboard.test.ts tests/games/probe.test.ts tests/games/registry.test.ts`
  passes.
- **Z2** `cd web && npx tsc --noEmit 2>&1 | grep -E "games/(anomalies|rollback|fortyfive|whiteboard|probe)/"`
  prints nothing.
- **Z3** No file outside those named in §3 is changed.

## 5. Report

Per item: the files changed, the checks run with what they printed, the screenshots looked at (phone and
laptop for 3.1). Anything that could not be built as written: stop and say so. Every time written for a
person is America/New_York, labelled EST or EDT.

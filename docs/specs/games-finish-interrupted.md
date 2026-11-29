# Spec: finish the ten games whose builders stopped before reporting

Builds on `docs/specs/games-base.md` (read it first; its §3 to §7 apply). Written 2026-11-13 (EST).

## 1. Goal and scope

Two builders stopped on an API limit on 2026-11-13 (about 9:30 PM EST) after writing ten games and their
tests, and before reporting. The code exists, compiles and passes its tests, but nobody has confirmed that
each level can be played to par on screen, and a review found controls under the minimum size and lesson code
wider than a phone. The outcome wanted: each of the ten games meets every common criterion G1 to G10 of the
base spec, with the smallest change that gets it there.

Included: the folders `web/src/games/{lossy,hops,anomalies,pages,onetrip,cut,sixty,twominutes,hardones,container}/`
and their tests `web/tests/games/<id>.test.ts`.

Excluded: any redesign. The mechanic, the levels, the pars and the wording of each game stay as built. They
change only where a base criterion cannot be met otherwise, or where a statement of fact is wrong; then make
the smallest change, and list it in the report with the reason. Everything in the base spec's §1 "out of
scope" stays out of scope.

Constraint: `cut/` holds the engine that `sixty`, `twominutes` and `hardones` import. A change there is
re-checked in all four.

## 2. Current state (verified 2026-11-13, 11:20 PM EST)

All ten: `logic.ts` or its equivalent, `index.ts`, `Board.tsx`, a stylesheet and a test file exist;
`npx tsc --noEmit` reports nothing for them; each game's test and the registry test pass.

| Game | Title | Ideas it teaches | Levels as built (par / fair) | Lesson code |
| --- | --- | --- | --- | --- |
| `lossy` | Lossy line | fn-net-tcp-udp | A clean line 8/11; One lost 9/12; Three lost 11/14; Late or lost 9/12; A live call 8/11 | 20 lines, 3 over 46 characters |
| `hops` | Type a URL | fn-net-url, sd-networking, fn-net-http | First visit 11/13; A minute later 5/7; Six images, HTTP/1.1 3/4; Six images, HTTP/2 1/3; No page 7/9 | 20 lines, 1 over 46 |
| `anomalies` | Isolation | fn-db-transactions, fn-db-locking | Dirty read 3/8; Non-repeatable read 4/9; Phantom 4/9; Lost update 6/12; Write skew 6/12; The lowest level 0/2 | 22 lines, 1 over 46 |
| `pages` | Pages | fn-db-storage, sd-db-choice | Lookups 13/16; Inserts 15/18; Which one 19/27; When to compact 17/20 | 23 lines, 2 over 46 |
| `onetrip` | One trip | fn-db-app-side | 8 orders 13/26; 30 orders 35/70; With line items 21/47; The pool 0/8 | 18 lines, 2 over 46 |
| `cut` | Cut | bh-star, bh-pitfalls | Faster endpoints 0/5; False alarms 0/5; One framework 0/3; The dark cell 0/7 | 9 lines, 3 over 46 |
| `sixty` | Sixty seconds | bh-tmay, bh-resume-walk, bh-why-leaving, bh-nontraditional | Tell me about yourself 0/2; Walk me through your resume 0/2; Why now 0/3; No CS degree 0/1 | 10 lines, 7 over 46 |
| `twominutes` | Two minutes each | the nine `bh-story-*` ideas | nine levels, all par 0 | 11 lines, 4 over 46 |
| `hardones` | The hard ones | bh-failure, bh-conflict, bh-disagree-manager, bh-feedback, bh-deadline, bh-ai-tools | six levels, all par 0 | 14 lines, 10 over 46 |
| `container` | The right container | cd-java-collections | A queue 11/36; Seen before 17/29; Smallest first 33/66; Keys in order 41/47; Recently used 36/52; Four jobs 35/39 | 25 lines, none over 46 |

The designs these were built from, for reference only (the code as built is what counts): `docs/games/netdb.md`
(first five), `docs/games/stories.md` (next four), `docs/games/craft.md` (`container`).

Known defects, measured at 440 x 956:

| # | Game | Defect |
| --- | --- | --- |
| D1 | `sixty`, `hardones` (class `cut-chip`, from `cut/`) | The pool's numbered beads are 36 x 36 px: under the 44 px minimum. 17 and 16 of them. |
| D2 | `anomalies` (class `an__rung`) | The five isolation-level controls are 79 x 29 px: under 44 px tall. |
| D3 | `lossy` (class `lo__wait`) | One press is 108 x 36 px: under 44 px tall. |
| D4 | all but `container` | Lesson code has lines over 46 characters (counts in the table above), so it scrolls sideways on a phone. |

Unknown, and to be established by this work: whether every level's optimal line ends "At par." when driven;
whether anything is clipped or overlaps once the result panel has shrunk the well, or at 1920 x 1110; whether
each refused or wasted action costs what its game intends.

## 3. Exact behavior required

1. **D1.** In `cut/`'s stylesheet the pool bead is 2.75rem (44 px) in both directions on a phone. The pool
   wraps onto as many rows as it needs; the gap between beads is 0.25rem. If the pool then pushes the board
   past the well, the stage scrolls (base spec §4, "Stage"); the two presses at the foot stay in view.
2. **D2.** Each isolation-level control in `anomalies` has a touch area at least 2.75rem tall and as wide as
   its column. Its look does not change: the area is extended with padding or a pseudo-element.
3. **D3.** The `lo__wait` press in `lossy` is at least 2.75rem tall.
4. **D4.** Every lesson code line in the nine games is 46 characters or fewer, by breaking lines. The code
   stays correct and at most 25 lines; where breaking lines would exceed 25, shorten comments first.
5. **Play-through.** For every level of every game, the optimal line is driven on a 440 x 956 touch viewport
   to the result panel. Where the result line is not "At par.", the cause is found and fixed: a rule bug in
   `logic.ts`, a board that does not call `run.spend` / `run.solve` as its rules say, or a par that the test
   does not actually prove. A par changes only if the test's own search shows the stated par is not the
   optimum; then base spec §3.4 applies.
6. **Fit.** Each game meets base criterion G7 in play, after the run ends, and at 1920 x 1110.
7. **Facts.** For the five networking and database games, every statement in `index.ts` (goals, hints,
   insights, lesson) agrees with the curriculum text of the ideas it teaches, in
   `mobile/src/content/tracks/fundamentals/02-networking.ts`, `03-databases.ts` and
   `mobile/src/content/tracks/system-design/01-framework.ts` (`sd-networking`), `02-storage.ts`
   (`sd-db-choice`). For the four story games, every sentence shown as the learner's own comes from
   `mobile/src/content/tracks/behavioral/*.ts`; nothing about the learner's jobs, numbers or employers is
   invented, and bracketed placeholders stay as they are.

## 4. Implementation boundaries

Files expected to change: only inside the ten game folders and their ten test files. Reuse what each game
already has; do not introduce a new shared module. `cut/` stays the engine of the three games that import
it. No kit, theme, registry or `planned.ts` change. Tests are added only where a fix needs one (a rule bug),
never weakened.

## 5. Acceptance criteria

For each of the ten games, base criteria **G1 to G10**, and:

- **F1** No control inside the board is under 44 x 44 px at 440 x 956 (D1, D2, D3 gone). Measured with the
  `eval:` step in §6.
- **F2** No lesson code line is over 46 characters and no lesson code is over 25 lines.
- **F3** The report lists, for every level of every game, the exact driver command whose last step prints
  "At par." (or the game's own exact line for that level), and it does when the reviewer runs it.
- **F4** `sixty`, `twominutes` and `hardones` still pass their tests and play to par after any change in
  `cut/`.
- **F5** No mechanic, level, par or wording changed, other than the changes listed in the report with the
  base criterion or the fact that required each.

## 6. Validation plan

| Criterion | Check |
| --- | --- |
| G2, G4, F4 | `cd web && GAMES=<id> node --test tests/games/<id>.test.ts tests/games/registry.test.ts` for each id. |
| G3 | `cd web && npx tsc --noEmit 2>&1 \| grep -E "games/(lossy\|hops\|anomalies\|pages\|onetrip\|cut\|sixty\|twominutes\|hardones\|container)/"` prints nothing. |
| G6, F3 | One driver command per level: `node scripts/drive.mjs <id> /game/<id>/<n> <steps> text:.result__line`. |
| G7 | Driver screenshots per game: one level in play, the same level after the run ends, and the largest level with `--laptop`. |
| F1 | `node scripts/drive.mjs <id> /game/<id>/<n> wait:1200 'eval:[...document.querySelector(".run__board").querySelectorAll("button")].filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && (q.width < 44 \|\| q.height < 44); }).length'` prints `0` for one level of each kind of board in each game. |
| F2 | For each id, a one-line Node check that prints the count of code lines over 46 characters and the line count. |
| G9 | One refused or wasted action driven per game, with the count before and after. |
| G10, F5 | `git status --short web/` and a list of every changed string. |

## 7. Report

As base spec §7, per game. Order of work: `container`, `anomalies`, `lossy`, `hops`, `pages`, `onetrip`, then
`cut`, `sixty`, `twominutes`, `hardones`. Finish one game before starting the next.

# Spec: insights that tell the best line as if the player had played it

Builds on `docs/specs/games-base.md`, `games-classics.md` and `games-internals.md`. Written 2026-11-14
(EST) by the reviewer, after accepting `proxy`, `wrapped`, `futures`, `fanout`, `delivered` and `lastseat`
as built (all 33 of their levels end at par when re-run on a production build).

## 1. The problem

The runner shows a level's `insight` whenever the level is solved, at any number of marks. Five insights
tell the best line in the past tense, as what just happened. After a run that was not the best line they
say something false: on `wrapped` level 1, with `%v` at the store and the handler answering `false`, the
panel reads "Wrapped with %w at both layers, the handler still found ErrNotFound ...".

An insight states what is true of the level, whatever the player did. The specs are corrected; the five
strings change in the games.

## 2. Required changes

Files: `web/src/games/wrapped/index.ts`, `web/src/games/chunks/index.ts`, `web/src/games/fanout/index.ts`,
and a test file only where it asserts one of these strings.

| Game, level | New `insight`, exactly |
| --- | --- |
| `wrapped`, `plain` | `With %w at both layers the handler still finds ErrNotFound on the chain and answers 404, and the log reads service: load store: store 42: not found.` |
| `wrapped`, `typed` | `With %w all the way up, errors.As walks the chain and finds the *NotFoundError with its id. One %v anywhere below leaves only text.` |
| `chunks`, `one` | `A hash list costs one upload and shows that only block 5 differs: two uploads against eight.` |
| `chunks`, `shared` | `Five blocks are already stored under the same hashes and need not be sent. That is deduplication, and it comes from naming blocks by their content.` |
| `fanout`, `ordinary` | `Everyone here posts once or twice and is read all day. Pushing costs 112 writes; pulling costs 425 fetches.` |

Nothing else changes.

## 3. Checks

- **N1** The five strings are exactly as above (the reviewer compares `index.ts` with the table).
- **N2** `cd web && GAMES=wrapped,chunks,fanout node --test tests/games/wrapped.test.ts tests/games/chunks.test.ts tests/games/fanout.test.ts tests/games/registry.test.ts`
  passes, and `npx tsc --noEmit 2>&1 | grep -E "games/(wrapped|chunks|fanout)/"` prints nothing.
- **N3** Driven at 440 x 956: `wrapped` level 1 with `%v` at the store and `%w` at the service ends
  `Solved, 3 over par.` and `text:.result__insight` is the new string.

## 4. Report

Files changed; N2's result lines; N3's command and what it printed. Every time written for a person is
America/New_York, labelled EST or EDT.

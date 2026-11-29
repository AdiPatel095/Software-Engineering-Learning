# Spec: fixes from the second review round

Builds on `docs/specs/games-base.md` and the spec each item names. Written 2026-11-14 (EST) by the
reviewer. Items are added as reviews finish; each is a required change with its own check.

## 1. Scope

Only the files named per item.

## 2. Required changes

### 2.1 `staleflag`: an ordinary turn of the loop flashes as refused

Files: `web/src/games/staleflag/Board.tsx`.

On the flag levels, pressing `Run A` before B has set the flag shows the row in the refused look (hot for
600 ms) although the move is legitimate: A read false and went round. The spec said "a move that changed
nothing shows its row refused"; it is corrected (`games-finish-two.md` §4.2): only the kinds `clean`,
`ahead`, `wired` and `ended` show the row refused.

Check:
- **S1** `/game/staleflag/1`: `Run A` first: the status reads `A read false and went round.` and
  `[data-move="run:0"]` never has `data-state="refused"`; `Flush A` does get it for 600 ms. The driven
  lines of `games-finish-two.md` H6 still end as written there.

### 2.2 `anomalies`: the taller ladder pushes a press out of the well

Files: `web/src/games/anomalies/anomalies.css`.

Review round 1 set the rungs to `min-block-size: 3.5rem` on a narrow well. That made the ladder 12 px
taller, and on level 6, once the result panel shows, the press `Run it at repeatable read` ends 11 px below
the well. The two rows of names need 2.375rem (the lower row starts at 1.375rem and is 1rem tall), so the
height was more than needed. The spec is corrected (`games-review-1.md` §3.1): on a narrow well
`.an__rung` has `min-block-size: 2.75rem`. Nothing else changes: the names stay at 0.8125rem on two
alternating rows, and each rung's touch area (its box plus the part that reaches up over its stop) stays
at least 2.75rem tall.

Checks:
- **L1** `/game/anomalies/6` at 440 x 956, driven to the result (`tap:.an__rung:nth-of-type(3)`, then
  `tap:.an__keys button`, wait 9 s): no button of the board ends below the well's bottom edge, and the
  result line is `At par.`
- **L2** Checks A1 to A4 of `games-review-1.md` still hold (no text under 13 px, the five names do not
  intersect with each of the five levels picked, touch areas at least 44 x 44 px, one row with `--laptop`).

### 2.3 `probe`: three-digit values crowd the smaller beads

Files: `web/src/games/probe/probe.css` (and `Board.tsx` only if a class is needed to tell the length).

On a well at most 34rem wide the variable beads are 2.5rem, and a value of three characters (`200` on
level 4) touches the bead's inner ring. A value of three or four characters is set at 0.8125rem inside its
bead, weight unchanged; shorter values keep the bead's own size; values of more than four characters stay
under the bead as now.

Check:
- **V1** `/game/probe/4` at 440 x 956 after `Run to here` on line 6: the text box of each `200` lies inside
  its bead's inner ring (the bead's box inset by 13% on every side), and its font size is 13 px. Level 2's
  one-digit values are unchanged. The four driven lines of `games-craft.md` P5 still end `At par.`

## 3. Report

Per item: files changed, the check run with what it printed. Every time written for a person is
America/New_York, labelled EST or EDT.

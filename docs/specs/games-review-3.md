# Spec: fixes from the review of the four classic design games

Builds on `docs/specs/games-base.md` and `docs/specs/games-classics.md`. Written 2026-11-14 (EST) by the
reviewer, after re-running all 18 levels on a production build (every one ends at par) and looking at each
game on a phone and a laptop. `fanout`, `delivered` and `lastseat` are accepted as built. Two required
changes, both in `chunks`, both from errors in the spec, now corrected there (`games-classics.md` §5.4).

## 1. Scope

Only `web/src/games/chunks/` and, if a rule changes, `web/tests/games/chunks.test.ts`.

## 2. Required changes

### 2.1 The blocks are 41 px

Files: `web/src/games/chunks/chunks.css`.

On a phone the block beads of levels 1 to 4 measure 41 x 41 px: under the 44 px minimum (the widened tap
area does not count; the control itself is measured). Both rods use `gap: 0.25rem` and beads of
`--d: min(max(3rem, 7cqh), calc((100cqw - 2rem) / 8 - 0.25rem))`.

Check:
- **K1** `/game/chunks/1` to `/game/chunks/4` at 440 x 956:
  `eval:[...document.querySelector(".run__board").querySelectorAll("button")].filter(e=>{const q=e.getBoundingClientRect();return q.width>0&&(q.width<43.5||q.height<43.5)}).length`
  prints `0`; all 8 blocks of each rod are inside the well; with `--laptop` on level 3 nothing is clipped.

### 2.2 The sound tells which blocks are missing

Files: `web/src/games/chunks/Board.tsx`.

Before the hashes are compared, an upload the server lacked plays a bead's note and a wasted one a thud, so
the player can hear what the board is hiding. Before comparing, every upload plays `feel.clack()`. After
comparing, the two sounds are as they are now.

Check:
- **K2** The reviewer reads the upload handler: before comparing there is one sound for every block. No
  attribute, class, label or style of a block differs before comparing either (CH4 of the game's spec).
- **K3** The five driven lines of CH3 still end `At par.`, and `GAMES=chunks node --test
  tests/games/chunks.test.ts tests/games/registry.test.ts` passes.

## 3. Report

Per item: files changed, each check with the exact command and what it printed, the screenshots looked at
(phone level 1 in play and after comparing; laptop level 3). Every time written for a person is
America/New_York, labelled EST or EDT.

# Spec: the base every SEL game is built to

Status: normative. Every game spec in `docs/specs/games-*.md` builds on this file and states only what is its
own. Where a game spec and this file disagree, the game spec wins for that game. Written 2026-11-13 (EST).

## 1. Goal and scope

SEL is interview prep for one learner in which each idea is a small game (see `web/GAMES.md`, "Who it is for"
and "What makes it a game here"). This file fixes, once, what every game must be so that a game spec can be
short and still exact: where its files go, how it talks to the runner, how its board is laid out and styled,
what "done" means, and how that is checked.

In scope for an implementer of a game spec: the game's own folder and its own test file. Out of scope, always:
the kit (`web/src/games/kit/`, `web/src/ui/`), the registry, `planned.ts`, other games, `mobile/`, `server/`,
`apple/`, `docs/`. If a spec seems to need a change outside the game's folder, stop and report it.

## 2. Verified facts about the code a game plugs into (as of this spec)

- A game is the folder `web/src/games/<id>/` holding `logic.ts`, `index.ts`, `Board.tsx`, `<id>.css`, and the
  test `web/tests/games/<id>.test.ts`. `web/src/games/registry.ts` finds the folder by itself.
- Types: `web/src/games/types.ts` (`GameDef`, `Level`, `Lesson`, `BoardProps`). A level is
  `{ id, name, par, fair, goal, how, aim?, hint?, insight?, n?, setup }`; a game also has `aim`. What these
  three texts must say is in `docs/specs/games-say-the-problem.md` §4, and the registry test checks their
  presence and length.
- The runner is `web/src/games/kit/run.tsx`. A board's only channel to it is `useRun()`:
  `run.spend(n = 1)` adds to the count shown against par; `run.solve(cost?)` ends the run as solved (the
  optional `cost` replaces the count for scoring); `run.fail(why)` ends it as lost with `why` shown as the
  result line; `run.over` is true once the run has ended. Marks: 3 when cost <= par, 2 when cost <= fair,
  1 otherwise, 0 when not solved; a hint caps at 2. A restart, a new level and "Again" remount the board.
- The runner draws, outside the board: the head (name, level beads, sound), the count and the par rail, the
  goal with, under it, the level's `how` and the aim (the hint takes their place once asked; the goal
  stays), the result panel (marks, result line, the level's `insight`), the keys, and
  the idea sheet (lesson name, principle, the growth chart when `lesson.curves` and level `n` exist, the code,
  "In the room", marks per level). On a phone the result panel takes about 190 px from the well when a run
  ends. `<Readout value label format? />` (exported by `run.tsx`) is the one live figure of a board.
- The board is rendered inside `.run__board`: a size container (`container-type: size`), `position: relative`,
  `overflow: hidden`, `touch-action: none`, background `var(--well)`, radius 1.75rem. `--hue` there is the
  track's bead color.
- Kit components (`web/src/ui/kit.tsx`): `Bead` (`d` in rem, `t` 0..1 for the value ramp, `state`
  `unknown | hot | dim | seat`, `held`, `onClick`, `label`), `Press` (`kind` `hue | quiet | bare`, `size`
  `small`, `icon`), `Roll`, `Tally`, `Pick`, `Marks`, `Code`, `Icon` (names: back, next, play, close, check,
  again, sound, mute, gear, mic, send, hint, lock, plus, notes, trash), `cx`, `useSize`.
- Tokens (`web/src/ui/theme.css`): surfaces `--ground`, `--well`, `--lift`; lines `--rod`, `--rod-2`; text
  `--ink`, `--ink-2`, `--ink-3`; `--hot`; `--hue`; easings `--clack`, `--settle`, `--roll`; type classes
  `.t-display`, `.t-title`, `.t-head`, `.t-figure`, `.t-label`, `.t-small`, `.t-quiet`, `.t-code`.
- Feel (`web/src/ui/feel.ts`): `feel.bead(i?, n?)`, `feel.clack()`, `feel.thud()`, `feel.run(n)`,
  `still()` (true under reduced motion). The runner plays the spend and the win.
- Seeded shuffles: `web/src/games/kit/rng.ts` (`rng(seed)`, `shuffled(items, random)`).
- Reference boards to read before building: `weigh`, `neighbors`, `halve`, `napkin`, `fence`.

## 3. Behavior every game has

1. **Pure rules.** `logic.ts` exports pure functions only: no React, no DOM, no timers, no randomness that is
   not seeded, relative imports with the `.ts` extension. Everything a test needs is exported from it.
2. **Fixed levels.** A level deals the same pieces every time. Level data is written out in the game spec.
3. **Cost.** The board calls `run.spend()` exactly when the game spec says an action costs, and never for
   anything else. A game spec that scores "how far from the best" calls `run.solve(cost)` with that number.
4. **Par.** Each game spec defines par by a rule (a formula, a search, a simulation) and gives the value the
   rule is expected to produce. The test computes the rule. If the computed value differs from the expected
   one, the computed value is the par, `fair` keeps its stated distance from par, text placeholders take the
   computed value, and the difference is listed in the implementer's report. Nothing else changes.
5. **End of a run.** When the level's end condition is met the board calls `run.solve(...)` once, after any
   closing motion (at most 1000 ms later). Where the game spec defines a lost state it calls `run.fail(why)`
   with the exact sentence given. After `run.over` the board takes no input but stays readable.
6. **State.** All state lives in the board component. No module-level state, no storage. Every timer and
   animation frame is cancelled on unmount.
7. **Sound and touch.** `feel.bead(i, n)` when a piece is picked up or set down, `feel.clack()` when two
   pieces meet or an action lands, `feel.thud()` on a refused or wasted action, `feel.run(n)` when a row lands
   in order. Nothing else makes sound.

## 4. The board: layout, type, color, states

Unless a game spec says otherwise:

- **Root.** One element with the class `<id>` (the game's id): `position: absolute; inset: 0; display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto; gap: 0.75rem; padding: 1rem; outline: none`.
  Row 1 is the readout, row 2 the stage, row 3 the actions. Every other class is `<id>__<part>`; no class
  name of another game is restyled. A short prefix of the game's own in place of `<id>` is accepted when the
  registry's clash test passes. A kit class may be restyled only under the game's own wrapper class (as
  `napkin` does with the kit's choice rod), and only to meet a size or text rule of this section.
- **Readout (row 1).** `<Readout value label />`, centered. Its label is the exact string in the game spec.
  A status line, when the game spec has one, sits directly under it: one line, class `t-label`, centered,
  `min-block-size: 1.25rem`, `aria-live="polite"`.
- **Stage (row 2).** `min-block-size: 0; display: grid; align-content: center; justify-items: center;
  gap: 0.75rem; overflow-y: auto`. It must stay usable when the well is 15rem tall.
- **Actions (row 3).** `display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem;
  min-block-size: 3rem`. Buttons are `<Press>`: the one action that commits is `kind="hue"`, others
  `kind="quiet"`. A button's label is the exact string in the game spec and says what it does.
- **Beads.** A piece is a `Bead`. Default size on a board with N beads across:
  `--d: min(max(3rem, 7cqh), calc((100cqw - 2rem) / N - 0.5rem))`. Small beads 1.75rem, marker beads
  1.25rem. A value's color is the ramp (`t` = rank / (count - 1)); a piece with nothing known about it is
  `state="unknown"`; an empty place is `state="seat"`; wrong or lost is `state="hot"`; out of play is
  `state="dim"`. A bead the player holds or has picked has `held`.
- **Rods.** A line things sit on is 3px, `background: var(--rod)`, `border-radius: 2px`.
- **Long beads** (a row that is a step, an option or a sentence): class `<id>__row`, a `<button>` with
  `min-block-size: 2.75rem; padding: 0.375rem 1rem; border-radius: 1.375rem; background: var(--rod);
  color: var(--ink); font-weight: 650; text-align: start; line-height: 1.3`. Chosen: `background: var(--ink);
  color: var(--well)`. Done or right: `background: var(--hue); color: var(--well)`. Refused or wrong:
  `background: var(--hot); color: var(--well)` for 600 ms, then back. Not available: `opacity: 0.4`.
- **Text on a board.** Labels, values, units and status only: sentence case, no all caps, no emoji, no middle
  dots, no arrows, no exclamation marks, never a sentence that explains the idea. Numbers that count use
  `t-figure`; what they count uses `t-label`; names use `t-head`. Code is `<Code>` and its lines are 46
  characters at most.
- **Color.** Only the tokens above. No shadows, gradients as decoration, borders around groups, or white.
- **Motion.** Position changes by CSS transition: 300 ms `var(--clack)`; presses and picks: scale over
  160 ms `var(--clack)`. Nothing loops; nothing moves except to answer the player. A JavaScript tween checks
  `still()` and jumps to the end state under reduced motion.
- **Sizes.** Every control is at least 2.75rem in both directions. Nothing is clipped or overlaps at a
  440 x 956 viewport (measured 2026-11-14: the well is about 420 x 660 to 710 px in play and about
  420 x 500 to 620 px once the result panel
  shows) or at 1920 x 1110 (the well is about 1400 x 1070 px). On a wide well pieces grow with the `cqh`
  term above and text blocks are at most 44rem wide, centered.
- **Input.** Pointer events on `<button>` elements, so touch, mouse and keyboard all work. Tab order is
  display order; Enter and Space activate; a game spec names any arrow-key behavior. Whatever is dragged has
  `touch-action: none` and also works by tap (tap the piece, then the place). Every bead and icon-only
  control has an `aria-label` that says what it is in the game's own words.

## 5. Acceptance criteria common to every game

- **G1** The folder holds exactly the files its spec lists, and the test file exists.
- **G2** `cd web && GAMES=<id> node --test tests/games/<id>.test.ts tests/games/registry.test.ts` passes: the
  definition is well formed, its ids exist in the curriculum, `par <= fair`, wording rules hold, and no class
  name clashes with another game.
- **G3** `cd web && npx tsc --noEmit 2>&1 | grep "games/<id>/"` prints nothing.
- **G4** The test proves each level's par by the rule its spec names, and that the game's own rules hold as
  the spec states them.
- **G5** Every `GameDef` and level string equals the spec's text exactly (placeholders filled as §3.4 says).
- **G6** Driven on a 440 x 956 touch viewport, the optimal line of every level ends with the result line
  "At par." (or the exact line the spec gives for that level).
- **G7** At 440 x 956, in play and after the result panel shows, and at 1920 x 1110: nothing is clipped,
  nothing overlaps, every control is at least 44 px in both directions, and text is readable (at least
  13 px).
- **G8** The board follows §3 and §4, with the differences its spec states and no others.
- **G9** A refused or wasted action costs exactly what the spec says, changes nothing else, and is felt
  (`feel.thud()`), on every level where it can occur.
- **G10** No file outside the game's folder and its test file is created or changed.

## 6. Validation plan

| Criterion | Check, run by the implementer and repeated by the reviewer |
| --- | --- |
| G1, G10 | `git status --short web/` lists only the game's folder and test file as new or changed by this work. |
| G2, G4 | The command in G2; the reviewer reads the test for what it proves. |
| G3 | The command in G3. |
| G5 | The reviewer compares `index.ts` strings with the spec. |
| G6 | `cd web && node scripts/drive.mjs <id> /game/<id>/<level> <steps> text:.result__line` for every level, with the steps of the optimal line. The implementer lists the exact command per level in the report. |
| G7 | Screenshots from the driver (`shot:`) at 440 x 956 in play and after the run ends, and with `--laptop` for at least the largest level; the reviewer looks at each. |
| G8, G9 | The reviewer reads `Board.tsx` and the css against §3, §4 and the game spec, and drives one refused action per level kind. |

The driver always opens the page with `?dry`: nothing is written to the server. Level addresses count from 1
(`/game/<id>/1`). Other games in the checkout may be half written: if the dev server's error overlay covers a
screenshot, remove it inside the driven page with an `eval:` step and say so; do not touch another game.

## 7. What the implementer reports

Files written; for each level its par, how the test proves it, and any difference from the expected value;
the exact driver command that reaches "At par." on each level; screenshots looked at; anything in the spec
that could not be built as written, and what was done instead (ask before inventing a different design).
Every time written for a person is America/New_York, labelled EST or EDT.

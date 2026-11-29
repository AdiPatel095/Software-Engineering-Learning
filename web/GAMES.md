# Building a game for SEL

SEL is interview prep you play. The curriculum (`engine/content/`) is no longer taught by reading and
answering: each idea is turned into a small game whose mechanic **is** the idea. The player does by hand what
the algorithm or the system does, the app counts what it costs, and the lesson is said only after it has been
felt. Read this whole file, then the three reference games, before writing anything.

Reference games (read all three, logic and board): `src/games/weigh/` (hidden values, an adversary, tap two),
`src/games/neighbors/` (visible values, drag along a rod, pars proven by search), `src/games/halve/` (a rod that
zooms, a press to commit, levels in two modes).

## Who it is for

One learner, and only what that learner lacks. SEL is not a course in software engineering. An idea gets a
game because the evidence says the learner does not have it: the starting assessment built from their resume
and their own messages (`engine/content/baseline.ts`), the gaps it states (`engine/content/focus.ts`),
what a tutor found, what they have shown in play. `web/src/core/need.ts` turns that into a standing per idea
(lacking, shaky, already had); the plan offers only what is lacked, and what is already had is folded away.
So: before designing a game, look up how its ideas stand (`/play/<track>` shows it) and aim the game at the
part that is missing. For this learner that is usually the form an interview asks for (writing it by hand,
saying it in order, at code level) and not the idea in the abstract, which they often know from real systems.
Every game can also be proved: its last level played first, solved for two marks, stands for the whole game.
Make the last level one that only someone who has the idea solves at par.

## What makes it a game here, and not a quiz

1. **The mechanic is the lesson.** No multiple choice, no "pick the right statement", no reading followed by a
   check. The player operates the thing: weighs, swaps, routes, schedules, evicts, cuts.
2. **Count the real cost.** Every action that costs calls `run.spend()`. The level's `par` is the true optimum
   (a formula, or an exhaustive search in the test); `fair` is what a sound but naive method spends. Fewer is
   always better. A game that maximizes something reports how far short it fell (0 = par).
3. **One live figure.** The board keeps one number in view that is the heart of the idea ("orders still
   possible", "pairs out of order", "places it can still be"): `<Readout value label />`. The player learns by
   watching what their moves do to it.
4. **Hidden information means an adversary.** When values are hidden, the game never lies but always gives the
   answer that leaves the most possibilities open. Every run is then the worst case, luck is impossible, and
   the par is a real lower bound. Where a system fails (races, lost leases, dropped packets) the player is
   often best cast as the adversary: "make it break", then "make it impossible to break".
5. **Levels grow.** 3 to 6 levels, 1 to 3 minutes each, growing in size or changing one rule, so the growth is
   felt. Each level has an `insight`: one or two sentences naming what that level just showed, written as
   something the player did ("Backwards, every pair is out of order: 10 swaps").
6. **The idea, last.** `lesson` names it the way an interviewer would, states the principle in two or three
   sentences, says how it comes up in the room, and gives the code (25 lines at most; Java, or Go for Go
   topics). When levels differ in size, give `curves` so the player's results are drawn against how the cost
   grows.

## Files and the contract

A game is a folder `src/games/<id>/`:

| File | What it is |
| --- | --- |
| `logic.ts` | The rules: pure functions, no DOM, relative imports only. Tested. |
| `index.ts` | `export default` a `GameDef` (`src/games/types.ts`): id, title, pitch, track, unit, concepts, minutes, counts, levels, lesson, `Board: lazy(() => import('./Board.tsx'))`. |
| `Board.tsx` | `export default function Board({ level }: BoardProps<Setup>)`: the playable part. TSX on the app's own renderer (`src/ui/view.ts`: `createElement`, `useState`, `useRef`, `useEffect`, ...; import `createElement` and `Fragment` in every .tsx file). Layout motion between places: `Glide` in `src/ui/motion.ts`. |
| `<id>.css` | Its styles, linked by the board with `css('games/<id>/<id>.css')` (`src/ui/css.ts`) when it loads. Every class starts with a prefix no other game uses (the game's id is always safe; the registry test fails on a clash, because a game's styles stay loaded for the visit). |
| `tests/web/games/<id>.test.ts` | `node:test`. Proves every level's `par` is the true optimum and reachable, and the rules hold. |

Nothing is registered by hand: `cargo build` lists the folder in `src/games/found.ts` and `src/games/registry.ts` loads it. `tests/web/games/registry.test.ts` checks
every game's definition (ids exist in the curriculum, `par <= fair`, text present).

- `id`: short, lowercase, unique. `track` / `unit` / `concepts`: real ids from the curriculum; `unit` is the unit
  that holds the first concept. A game is finished when every level is solved; its concepts are then done.
- `counts`: what one spent bead is, singular and plural: `['weighing', 'weighings']`.
- `order` (optional): where the game comes among games that teach the same idea, lower first.
- `aim` (on the game, 100 characters at most): what one counted unit is and which way is good, shown on every
  level: "A step is one hand moved one seat. Fewest wins." A level sets its own `aim` only when it counts
  something else.
- A level: `{ id, name, par, fair, goal, how, aim?, hint?, insight?, n?, setup }`. `hint` is shown on request
  and holds the run to two marks.
- **The words above the board must say what is being solved** (`docs/specs/games-say-the-problem.md` §4).
  Someone who has never opened the game reads only a level's `goal`, `how` and aim and can say: what the
  problem is in an engineer's words, what has to be true for the level to end, what to do first with their
  hands, and what is counted. `goal` (160 characters at most) names the real thing (a queue, a rate limiter;
  the beads may stand beside the name, never instead of it) and the outcome wanted, with its numbers. `how`
  (130 at most) gives the first action and how the level is finished, naming controls as the board labels
  them. Every level stands alone: levels are opened singly from Today, so never "the same", "now", "again".
  Never give the trick away: the hint, the insight and the lesson keep that.
- The board talks to the runner only through `useRun()` (`src/games/kit/run.tsx`):
  `run.spend(n?)` for every costed action, `run.solve(cost?)` once the level is done (pass `cost` to score by
  something other than beads spent), `run.fail(why)` when the run is lost for good, `run.over` to stop taking
  input. The runner draws the count, the par rail, the goal, the result, the idea; records the run; plays the
  win. A restart remounts the board: keep all state in the board.
- Levels are fixed (seed with `src/games/kit/rng.ts` if you need shuffles): the same level deals the same
  pieces every time, so a par stays true and a replay can be improved.

## The look: "Abacus"

The whole app is a counting frame. `src/ui/theme.css` has the tokens and the pieces, `src/ui/kit.tsx` the
components; read both, with `kit.css` and the reference boards.

- **Ground is one deep indigo everywhere; color belongs to the pieces.** A game is played in the well
  (`.run__board`, already drawn by the runner). `--hue` is the track's bead color (set by the runner).
  `--ink` bone for text and unknown beads, `--ink-2` / `--ink-3` quieter text, `--rod` / `--rod-2` rods and
  waiting beads, `--hot` wrong or over, `--well` / `--ground` / `--lift` surfaces.
- **Beads and rods.** A piece is a bead: `<Bead>` or `class="bead"` (set `--d` for its size). A value's color is
  the sunset ramp: `data-t` + `--t` from 0 (smallest, pale) to 1 (largest, deep); size can carry the value too.
  `data-state`: `unknown` (bone, nothing known), `hot`, `dim`, `seat` (an empty place). Things sit on rods
  (`.rod`, or a 3px line in `--rod`). Buttons are `<Press>` (`kind="hue" | "quiet" | "bare"`).
- **No cards, no shadows, no gradients as decoration, no glass, no white, no borders around groups.** No icons
  beyond `Icon` in the kit. If you need a new primitive, build it in your game's folder.
- **Type.** Recursive, already set. `.t-figure` for numbers that count, `.t-label` for what they count,
  `.t-head` / `.t-title` for names (the casual cut). Code is `<Code>` only.
- **Words.** Sentence case. No all caps, no emoji, no "A · B" strings, no arrows on buttons, no exclamation
  marks. On the board: labels, values, units and status only, never a caption that explains. Plain verbs;
  a button says what it does ("Look under lid 512").
- **Layout.** The board root is `position: absolute; inset: 0` inside the well, which is a size container:
  size pieces with `cqw` / `cqh` so the board fits a phone well (about 400 x 480 px) and a desk well
  (1400 x 1000): let pieces grow with a tall well (`min(max(3.75rem, 8cqh), ...)`) so a desk board is not a
  small board in a large box. Touch targets 2.75rem at least. Phone first: 440 x 956. Then look at 1920 x 1110.
- **Motion is momentum on a line.** Pieces move by transition with `var(--clack)` (arrive, overshoot, settle)
  or `var(--settle)`. Nothing loops, nothing moves by itself except to answer the player. Reduced motion is
  handled for CSS; a JS tween checks `still()` from `src/ui/feel.ts`.
- **Feel.** `feel.bead(i, n)` when a bead is picked or moved (it sings its value), `feel.clack()` when two
  things meet, `feel.thud()` on a wasted or illegal move, `feel.run(n)` when a row lands in order. The runner
  plays the win and the spend.
- **Input.** Pointer events, so touch and mouse both work (`touch-action: none` on what is dragged). Tap first
  (tap A, then B); drag where the motion is the point. Arrow keys and Enter where cheap.

## Checking your work

The app runs at `http://127.0.0.1:4777` (`cargo run --release` in the checkout, which also builds the web app;
run it in the background only if it is down). Other people are building games in this checkout at the same time.

- `npx tsc -p tsconfig.json --noEmit 2>&1 | grep "games/<id>"` prints nothing for your files (errors in other
  folders are someone else's work in progress: leave them).
- `GAMES=<id>,<id> node --test tests/web/games/<id>.test.ts tests/web/games/registry.test.ts` passes (`GAMES`
  limits the definition checks to your games while others are still being written).
- Look at it and play it: `node tools/drive.mjs <name> /game/<id>/<level> <steps...>` (headless Chrome, a real
  touch screen at 440 x 956; `--laptop` for 1920 x 1110; steps `shot:x`, `tap:<css>`, `tapxy:x,y`,
  `drag:x1,y1,x2,y2`, `wait:ms`, `text:<css>`, `eval:<js>`; screenshots land in `/tmp/sel-shots/`). The driver
  always adds `?dry`: nothing is written to the server. Read your screenshots as a designer would and fix
  what a designer would send back. Play every level to the end at least once through the driver and confirm
  the result panel shows "At par." for the optimal line.

## Rules

- Write only inside `web/src/games/<your ids>/` and `tests/web/games/<your ids>.test.ts`. Never edit the kit,
  the theme, the registry, another game, `engine/` or `src/` (the server). If the kit lacks something, build
  it locally and say so in your report.
- No commits, no pushes, no installs, no server restarts.
- Content must be correct: an interviewer's facts, real complexities, code that compiles in your head.
- Every time you write for a person is America/New_York, labelled EST or EDT.
- Report at the end: the games built, each level's par and how it is proven, what you could not do and why.

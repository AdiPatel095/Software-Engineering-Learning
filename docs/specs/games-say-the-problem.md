# Every level says what is being solved

Adds to `docs/specs/games-base.md` and `web/GAMES.md` (both are updated by the coordinator to match).

## 1. Goal and scope

**Problem.** The learner, 2026-11-14: "A lot of this games are not obvious on what i am trying to solve for
example the bead queue system asking what kind of data object i would use." The game is "The right
container", level "A queue". Above its board stands one line: `Beads leave in the order they came. Choose
what holds them, then run every call.` It does not say what the problem is (a queue, and which Java
collection runs it cheapest), when the level ends (all 11 calls run), what a "call" is, or what the count
of `steps` measures. The same holds across the 78 games (379 levels): the line is written in the game's own
picture, levels after the first lean on the first (`Three blocks changed. Get the server up to date.`), and
some say nothing about the outcome wanted (`Choose what happens.`, `Then run the day.`, `Set the scene, then
call.`). Levels are also opened alone (a due level from Today), so a later level cannot rely on an earlier one.

**Outcome.** Above every board the app says three things, always in view: the problem and what has to be
achieved (`goal`), what to do with your hands (`how`), and what the count measures and which way is good
(`aim`). Each level's words stand alone.

**Included.**
1. The runner shows `goal`, then `how` and `aim` (§3, §5).
2. `GameDef` gains `aim`; `Level` gains `how` and an optional `aim` (§3.1).
3. The words of all 78 games are rewritten to the standard of §4.
4. The definition checks enforce presence and length (§3.3).

**Excluded.** Boards (`Board.tsx`), rules (`logic.ts`), styles of a game, pars, level ids, names, `hint`,
`insight`, `lesson`, `pitch`, `title`; the planned games (`planned.ts`); every other screen; `mobile/`,
`server/`, `apple/`; releasing (`npm run build`, `build-web.sh`, restarts). No commits.

## 2. Verified facts (2026-11-14)

- `web/src/games/kit/run.tsx` line 245 renders `<p className="run__goal">{hinted && level.hint ? level.hint : level.goal}</p>`:
  a hint replaces the goal. Nothing else in the app reads `goal` or `hint`.
- `.run` (`run.css`) is a grid; on a phone its rows are head, count, goal, board (`minmax(0, 1fr)`), foot;
  from 900 px the goal has `grid-area: goal` in the left column and the board the right column.
- Many games build their levels with a local helper (`level(id, name, par, fair, setup, goal, hint, insight)`).
- At 440 x 956 before this change: the smallest well over all 379 levels is 626 px tall, the tallest goal
  line is 137 px, 10 levels have some piece partly outside the well, no page scrolls
  (`node /tmp/sel-sweep/sweep.mjs <out.json>`; the coordinator reruns it in review).
- `cd web && npx tsc --noEmit` is clean and `npm test` passes 575.

## 3. Behavior and contracts

### 3.1 `web/src/games/types.ts`

```ts
export type Level<Setup = unknown> = LevelMeta & {
  name: string;
  /** The problem and what has to be achieved, in the words an engineer would use. Stands alone. */
  goal: string;
  /** What to do with your hands: the first action, and how the level is finished. */
  how: string;
  /** What this level counts, when it differs from the game's `aim`. */
  aim?: string;
  hint?: string;
  insight?: string;
  n?: number;
  setup: Setup;
};

export type GameDef<Setup = any> = Omit<GameMeta, 'levels'> & {
  pitch: string;
  counts: [one: string, many: string];
  /** What the count counts and which way is good, in one or two short sentences. Shown on every level. */
  aim: string;
  ...
};
```

`how` and `GameDef.aim` are required. Everything else in the file is unchanged.

### 3.2 The runner (`run.tsx`)

The goal's paragraph becomes a block of two paragraphs, in the same place in the grid:

```tsx
<div className="run__say">
  <p className="run__goal">{level.goal}</p>
  {hinted && level.hint ? (
    <p className="run__how" data-hint="">{level.hint}</p>
  ) : (
    <p className="run__how">{level.how} {level.aim ?? game.aim}</p>
  )}
</div>
```

- The goal is always shown. A hint no longer replaces it: the hint takes the place of the second paragraph.
- `how` and the aim are joined by one space into one paragraph.
- Nothing else in the runner changes (the count, the rail, the call step, the result, the keys, the idea).

### 3.3 The definition checks (`web/tests/games/registry.test.ts`)

In `games: levels have a goal, unique ids and a par no larger than the fair count`, for every game:
- `g.aim` is a non-empty string of at most 100 characters that ends with `.`: `<id>: aim`.
- for every level: `l.how` is a non-empty string of at most 130 characters: `<id>/<level>: how`;
  `l.goal` is at most 160 characters: `<id>/<level>: goal is too long`; `l.aim`, when present, is non-empty,
  at most 100 characters and ends with `.`: `<id>/<level>: aim`.

In `games: the words follow the house rules`, the words checked also include `g.aim` and every level's
`how` and `aim ?? ''`.

## 4. The standard for the words

**The test.** Someone who has never opened the game reads only the level's `goal`, `how` and aim. They can
then say, without playing: (1) what the problem is, in the words an engineer or an interviewer would use;
(2) what has to be true for the level to end; (3) what to do first with their hands and how the level is
finished; (4) what the count counts and whether fewer is better. If any of the four is missing, the words
fail.

**`goal`** (at most 160 characters): the situation and the objective.
- Name the real thing: `a queue`, `a Java collection`, `a rate limiter`, `two transactions`. The game's
  picture (beads, pegs, lids) may stand next to the real name, never in place of it.
- Say the outcome wanted and the numbers that decide it: how many calls, the target, the limit.
- Stand alone: never `The same ...`, `Now ...`, `again`, `This time ...` unless the sentence still says
  everything by itself. Repeat what an earlier level said when this level needs it.
- Never give the answer or the trick away: which choice is right, the best strategy, the par's formula. The
  hint, the insight and the lesson keep those. Do say what the choices are about.
- Words alone: no reference to a color unless the board shows it by that name.

**`how`** (at most 130 characters): the hands.
- The first action and how the level is finished, with plain verbs: tap, drag, slide, press.
- Name controls exactly as the board labels them (read `Board.tsx`; a button labelled `Run the shift` is
  `Run the shift`). Say what a row, a lane or a mark on the board stands for when that is not labelled.
- Where a level is finished by a press (`Run`, `Keep the line`, `It holds`), say so.

**`aim`** (at most 100 characters, on the game; a level overrides it only when it counts something else):
- What one counted unit is, and which way is good: `A step is one bead read, written, shifted or compared.
  The fewest steps in total wins.`
- For a game whose par is 0 (it counts how far short a run fell): what adds to the count, and that none is
  the best: `Counts every hop sent to the wrong place. None is perfect.`
- It must agree with the game's `counts` word and with what `logic.ts` really counts.

**House rules** (already checked): sentence case, no all caps, no emoji, no middle dots, no arrows, no
exclamation marks. Short sentences. Numbers as the board shows them. Facts must be correct: read the
game's `logic.ts` and `Board.tsx` before writing, never guess what a level does.

**Worked example** (use exactly this for `container`, level `queue`; write the other five levels of
`container` to the same pattern):

| Field | Before | After |
| --- | --- | --- |
| `goal` | `Beads leave in the order they came. Choose what holds them, then run every call.` | `A queue: new beads join the back and the oldest leaves from the front. Pick the Java collection that runs these 11 calls in the fewest steps.` |
| `how` | (none) | `The top row is held already; the rows below are the calls. Tap a collection, then press the key at the bottom once for each call.` |
| `aim` (game) | (none) | `A step is one basic operation inside the collection, such as a read, shift or compare. Fewest wins.` |

(Review 1 of part K: the first row of that board is what is already held, not a call; and `logic.ts` also
counts a hash, a link followed and a tree turn, so the aim says "such as".)

More before and after, to show the pattern (the implementer verifies each against the board before using it):

| Game, level | Before | After (`goal`) |
| --- | --- | --- |
| `fanout`, `people` | `For each author choose how their posts travel. Then run the day.` | says what the two ways are (pushed to every follower when posted, or pulled when a follower looks), what a day costs, and that the cheapest day wins |
| `chunks`, `three` | `Three blocks changed. Get the server up to date.` | says it is a file sync, that three of its blocks changed since the last sync, and that the server must end with the whole file for the fewest uploads |
| `delivered`, `group` | `One message to a group of 200. Choose how it is written.` | says what the choice is between (one copy the group shares, or a copy per member) and what it is judged on |
| `proxy`, `inside` | `submit() saves a report and then fails. After the failure the table must hold no report row. Set the scene, then call.` | keeps the first two sentences; `how` says what setting the scene means on this board |

## 5. UI

Region: the block between the count and the board (phone), or under the count in the left column (wide).
Breakpoint 900 px.

`run.css`: the rule for `.run__goal` loses its padding, which moves to the new block; these rules are added
or changed, nothing else:

```css
.run__say { display: grid; gap: 0.375rem; padding: 0.75rem var(--gutter) 0.625rem; }
.run__goal { font-size: 1.0625rem; line-height: 1.35; font-weight: 600; text-wrap: balance; }
.run__how { font-size: 0.9375rem; line-height: 1.4; color: var(--ink-2); text-wrap: pretty; }
.run__how[data-hint] { color: var(--ink); }

@media (min-width: 900px) {
  .run__say { grid-area: goal; gap: 0.625rem; padding-block-start: 1.25rem; }
  .run__goal { font-size: 1.3125rem; }
  .run__how { font-size: 1.0625rem; }
}
```

In the wide rule, `.run__goal` no longer has `grid-area` or `padding-block-start` (the block has them).

- Order: goal (bone, weight 600), then one quieter paragraph: `how`, a space, the aim.
- With a hint taken: the goal stays; the second paragraph shows the hint alone, in `--ink`.
- Both paragraphs are plain text, not selectable, no label, no icon, no border.
- States: there are no loading, empty or error states; every level has all three texts (the checks see to it).
- Accessibility: the two paragraphs are read in order; nothing is announced live.

## 6. Implementation boundaries

**Part K (one implementer, first).** `web/src/games/types.ts` (§3.1), `web/src/games/kit/run.tsx` (§3.2),
`web/src/games/kit/run.css` (§5), `web/tests/games/registry.test.ts` (§3.3), and the game
`web/src/games/container/index.ts` as the worked example (§4). After part K, `tsc` and the registry test
fail for the 77 games not yet rewritten: that is expected until part W is done.

**Part W (several implementers, each a list of games).** For each game in the list, only
`web/src/games/<id>/index.ts`: add `aim`, give every level `how`, rewrite every `goal` to §4. A local
`level(...)` helper may gain a parameter. Nothing else in the file changes: ids, names, pars, setups, hints,
insights, the lesson and the pitch stay byte for byte. Never touch `Board.tsx`, `logic.ts`, a stylesheet,
a test, the kit, or another implementer's games.

Preserved: every game plays exactly as before; every `play` event is the same.

## 7. Acceptance criteria

- **K1** `types.ts` has `Level.how` (required), `Level.aim` (optional) and `GameDef.aim` (required), with
  the comments of §3.1.
- **K2** The runner renders `div.run__say > p.run__goal + p.run__how` as §3.2; a hint leaves the goal and
  replaces the second paragraph, which then has `data-hint`.
- **K3** `run.css` holds the rules of §5 and no other change.
- **K4** The registry test fails with the messages of §3.3 for a missing `aim`, a missing `how`, a `how` of
  131 characters, a `goal` of 161 characters, an `aim` with no final period; and passes for `container`
  (`GAMES=container node --test tests/games/registry.test.ts`).
- **K5** `container`, level `queue`, carries exactly the three texts of the worked example; its other five
  levels pass the test of §4.
- **W1** Every game has `aim`; every level has `how`; all pass the limits of §3.3.
- **W2** Every level passes the four-part test of §4 read alone, and gives no answer away.
- **W3** Every `how` names controls as the board labels them, and every `aim` agrees with what `logic.ts`
  counts.
- **W4** In every `index.ts`, nothing but `goal`, `how`, `aim` and the helper that carries them changed
  (`git diff` cannot show it, the folder is untracked: the implementer keeps a copy of each file before
  editing in `/tmp/sel-say-before/<id>.index.ts`, and the reviewer diffs against it).
- **Z1** `cd web && npx tsc --noEmit` reports nothing; `npm test` passes, 575 or more.
- **Z2** At 440 x 956 over all 379 levels: no page scrolls, no well is under 480 px tall, and no level has
  more pieces outside the well than before the change.
- **Z3** At 440 x 956 and at 1920 x 1110 the block reads as §5 on `container` level 1 and on at least eleven
  other games across the seven tracks; a hint shows as §5.

## 8. Validation plan

| Criteria | Check |
| --- | --- |
| K1 to K3 | the reviewer reads the three files |
| K4 | the implementer makes each fault in turn in `container/index.ts`, runs the limited test, restores the file; the reviewer repeats two of them |
| K5, W1 to W3 | the reviewer prints every game's `aim` and every level's `goal` and `how`, reads all of them against §4, and checks a sample of `how` lines against the boards by driving them |
| W4 | `diff /tmp/sel-say-before/<id>.index.ts src/games/<id>/index.ts` for every game: only lines carrying `goal`, `how`, `aim` or the helper differ |
| Z1 | the two commands |
| Z2 | `node /tmp/sel-sweep/sweep.mjs /tmp/sel-sweep/after-phone.json`, compared level by level with `before-phone.json` |
| Z3 | `node scripts/drive.mjs <name> /game/<id>/1 shot:x` and with `--laptop`; a hint by tapping `Hint` |

Each part W implementer also runs, for every game in its list: `npx tsc --noEmit 2>&1 | grep "games/<id>/"`
(prints nothing), `GAMES=<its ids> node --test tests/games/registry.test.ts` (passes), and
`node scripts/drive.mjs say /game/<id>/1 text:.run__say` (prints the block, no page errors).

## 9. Report

Files changed; the result lines of the checks; for part W the final `aim` and each level's `goal` and
`how` are in the files themselves, so list only the games done and anything that could not be written to
the standard (a level whose board gives too little to say how it ends, a control with no label).

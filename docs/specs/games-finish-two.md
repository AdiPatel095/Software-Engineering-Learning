# Spec: finish the two half-built games (Shorten, Stale flag)

Builds on `docs/specs/games-base.md` (read it first; its §3 to §7 apply). Written 2026-11-14 (EST).

## 1. Goal and scope

Two games were left half written when their builders stopped on 2026-11-13. While they are in the tree the
production build of the web app fails, so no new build can ship.

| Game | Exists | Missing |
| --- | --- | --- |
| `shorten` "Shorten" (`sd-design-url-shortener`, `sd-unique-ids`; in the stated gap "system design in the interview's form") | `logic.ts`, `index.ts`, `Board.tsx` (which imports `./shorten.css`) | `shorten.css`, `web/tests/games/shorten.test.ts` |
| `staleflag` "Stale flag" (`fn-os-atomics`; in the stated gap "explaining internals in your own words") | `logic.ts`, `index.ts`, `web/tests/games/staleflag.test.ts` | `Board.tsx`, `staleflag.css` |

Outcome: both games meet base criteria G1 to G10, and `cd web && npm run build` succeeds.

Included: the two game folders and their two test files. Excluded: any change to the rules, levels, pars or
wording as built (`logic.ts`, `index.ts` of both; `Board.tsx` of `shorten`; `staleflag.test.ts`), except
where a base criterion cannot be met otherwise or a statement of fact is wrong; then the smallest change,
listed in the report with its reason. Everything out of scope in the base spec stays out of scope;
`lostupdate/` is read, never changed.

## 2. Verified facts (2026-11-14, 12:37 AM EST)

- `shorten/logic.ts` exports `base62`, `WAYS` (`random`, `counter`, `block`), `BLOCK` 100, `LOST` 5,
  `start`, `serve`, `play`, `cost`, `done`, `left`, `counterDown`, `cheapest`, `naive`, `space`, `fewest`,
  `fullIn`, `inWords`, `reaches`. Levels as built, par / fair: `blocks` 3 / 12, `outage` 3 / naive,
  `restart` 4 / naive, `length` 0 / 1, `redirect` 0 / 0, `launch` 8 / 12. Each `issue` level has 12 links.
- `shorten/Board.tsx` renders one of three boards under a root `div.sh[data-mode]` and uses these classes:
  `sh__shared`, `sh__place`, `sh__thing` (`data-as` `db | counter`, `data-state="dim"`), `sh__pulse`
  (`data-hot`), `sh__handed`, `sh__line`, `sh__one`, `sh__block` (`data-gone`), `sh__servers`,
  `sh__server` (`data-now`), `sh__face` (`data-held`), `sh__left`, `sh__arrive`, `sh__queue` (`--n`; its
  `li` has `data-down`, `data-first-down`), `sh__mark`, `sh__mark--under`, `sh__link` (`data-now`,
  `data-done`, `data-lost`), `sh__words`, `sh__said`, `sh__news` (`data-hot`), `sh__ways`; for the length
  board (root carries `--max` and `--at`) `sh__code`, `sh__char` (`data-in`), `sh__slide`, `sh__knob`,
  `sh__stop` (`data-on`, `data-tried`); for the redirect board `sh__web`, `sh__browsers`, `sh__counted`.
  Elements owned by a server carry `data-who` `0 | 1 | 2`.
- `staleflag/logic.ts` exports the flag machine (`flagStart`, `flagPlay(volatile, s, move, cap)` returning
  `{ state, happened, changed }`, `FLAG_MOVES`, `mostStale`, `shortfall`) and the counter
  (`counter(fix)`, `DECLARED`, `turns`, `rightCall`, `refusals`, `finished`) on
  `../lostupdate/engine.ts` (`start`, `apply`, `tap`, `moves`, `nextStep`, `ended`, `outcome`).
  `staleflag/index.ts` has five levels, all par 0, fair 3, 0, 1, 1, 0, with `setup.mode` `stale`, `holds`,
  `break`, `choose`, `cas`; `counts` is `['miss', 'misses']`.
- `lostupdate/Threads.tsx` exports `Threads({ cols, onRun, slots, heads })` with `Col = { name, note,
  pills, done, mood, hot }`; `embrace` and `pipes` already borrow it, and the class-clash test allows
  names lent that way.

## 3. Shorten

### 3.1 Behavior

As built. Only what the stylesheet must make true is new.

### 3.2 The stylesheet (`shorten.css`)

The root keeps the class `sh`; if the registry's clash test reports it, rename the prefix to `shn` in
`Board.tsx` and here, and report it.

**Root, all three boards.** `.sh`: `position: absolute; inset: 0; display: flex; flex-direction: column;
justify-content: space-between; gap: 0.5rem; padding: 0.875rem 1rem; overflow-y: auto; outline: none`.
Children do not shrink (`flex: none`). The colors of the three servers come from the value ramp:
`.sh [data-who='0'] { --t: 0.1 }`, `'1'` 0.5, `'2'` 0.9, and
`.sh [data-who] { --fill: oklch(calc(0.93 - 0.29 * var(--t)) calc(0.105 + 0.085 * var(--t)) calc(100 - 150 * var(--t))) }`.

**Shared state (`sh__shared`).** `display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.75rem;
align-items: end`.
- `sh__place`: `display: grid; justify-items: center; gap: 0.25rem`.
- `sh__thing`: a bead, `--d: 2.5rem`, `position: relative`; `data-as="db"` `--fill: var(--ink-2)`;
  `data-as="counter"` `--fill: var(--hue)`; `data-state="dim"` as the kit's dim bead.
- `sh__pulse`: the ring a trip makes where it lands: `position: absolute; inset: -4px; border-radius: 50%;
  border: 3px solid var(--ink); pointer-events: none`, animated once over 500 ms `var(--settle)` from
  `scale: 1; opacity: 1` to `scale: 1.6; opacity: 0`; `data-hot`: `border-color: var(--hot)`.
- `sh__handed`: `display: grid; gap: 0.25rem; min-inline-size: 0`.
- `sh__line`: a rod with the counter at its start and what it has handed out after it: `position:
  relative; display: flex; align-items: center; gap: 0.25rem; min-block-size: 2.5rem; overflow: hidden`,
  with the base spec's 3px rod through its middle behind the pieces.
- `sh__one`: a bead, `--d: 0.75rem`, no groove. `sh__block`: `display: grid; place-items: center;
  block-size: 1.25rem; min-inline-size: 2rem; padding: 0 0.5rem; border-radius: 0.625rem;
  background: var(--fill); color: var(--well); font-size: 0.8125rem; font-weight: 820`; `data-gone`:
  `background: var(--rod); color: var(--ink-2)`.

**Servers and browsers (`sh__servers`, `sh__browsers`).** `display: grid; grid-template-columns:
repeat(3, minmax(0, 1fr)); gap: 0.5rem`.
- `sh__server`: `display: grid; justify-items: center; gap: 0.25rem`. Not `data-now`: its face at
  `opacity: 0.6` (160 ms linear).
- `sh__face`: a bead, `--d: min(3rem, 12cqh)`, the letter inside; `data-held` as the kit's held bead.
- `sh__left`: `display: flex; align-items: baseline; gap: 0.25rem; min-block-size: 1.25rem`; its figure
  `font-size: 1.125rem`; a label with `data-hot` is `color: var(--hot)`.

**What arrives (`sh__arrive`).** `display: grid; gap: 0.25rem`.
- `sh__queue`: `position: relative; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  padding-block: 1.25rem 1.5rem`, with a 3px rod through the centers of its beads.
- its `li`: `position: relative; display: grid; justify-items: center`. `data-down`: a 3px line of
  `var(--hot)` across the `li`, 0.375rem under the bead (the stretch the counter is down).
- `sh__link`: a bead, `--d: min(1.5rem, calc((100cqw - 2rem) / var(--n) - 0.25rem))`, no groove. Waiting
  (none of the three states): `background: none; box-shadow: inset 0 0 0 2px var(--fill)`. `data-now`:
  filled, ringed `box-shadow: 0 0 0 3px var(--well), 0 0 0 5px var(--ink)`. `data-done`: filled,
  `opacity: 0.55`. `data-lost`: `--fill: var(--hot); opacity: 1`.
- `sh__mark`: `position: absolute; inset-block-end: calc(100% + 0.125rem); inset-inline-start: 50%;
  translate: -50% 0; white-space: nowrap`. `sh__mark--under`: below instead
  (`inset-block-end: auto; inset-block-start: calc(100% + 0.625rem)`), `color: var(--hot)`.

**Words (`sh__words`).** `display: grid; gap: 0.125rem; min-block-size: 2.375rem; text-align: center`.
`sh__said`, `sh__news`: `font-size: 0.8125rem; line-height: 1.3; font-weight: 560; color: var(--ink-2);
min-block-size: 1.0625rem`; `data-hot`: `color: var(--hot)`. Standing alone on the length board,
`sh__said` is centered too.

**Actions (`sh__ways`).** `display: flex; gap: 0.5rem; justify-content: center; min-block-size: 3rem`.
Its presses share the row: `flex: 1 1 0; min-inline-size: 0; padding-inline: 0.5rem; font-size: 0.875rem`.
Three fit one row at 440 px. On a well wider than 40rem they are `flex: 0 1 12rem`.

**Length board.** `sh__code`: `display: flex; justify-content: center; gap: 0.25rem`. `sh__char`: a bead,
`--d: min(2.5rem, calc((100cqw - 2rem) / var(--max) - 0.25rem))`; `data-in` `--fill: var(--hue)`;
otherwise a seat (`background: none; box-shadow: inset 0 0 0 2px var(--rod); color: var(--ink-3)`, no
groove). `sh__slide`: `position: relative; display: grid; grid-template-columns:
repeat(var(--max), minmax(0, 1fr)); align-items: end; block-size: 4.25rem; touch-action: none`, with a 3px
rod 1.25rem from its top; focus ring as the theme's. `sh__knob`: a bead, `--d: 2.5rem; --fill: var(--ink);
position: absolute; inset-block-start: 0; inset-inline-start: calc((var(--at) + 0.5) * 100% / var(--max));
translate: -50% 0; transition: inset-inline-start 300ms var(--clack); pointer-events: none`. `sh__stop`:
`text-align: center; font-size: 0.8125rem; font-weight: 600; color: var(--ink-3)`; `data-on`
`color: var(--ink); font-weight: 820`; `data-tried` `color: var(--hot)`. The press under it is centered
(`align-self: center`).

**Redirect board.** `sh__web`: `display: grid; gap: 0.75rem`. `sh__counted`: `display: grid; gap: 0.25rem`.

Every block of text on a wide well is at most 44rem wide and centered; the three server columns and the
queue are at most 44rem wide, centered.

### 3.3 The test (`web/tests/games/shorten.test.ts`)

It proves, with `node:test`:

1. **Pars.** For each of the four `issue` levels, the least `cost(play(script, ways))` over all 3^12 lines
   of choices equals `cheapest(script).cost` and the level's `par`; expected 3, 3, 4, 8.
2. **Fair.** `fair` of `blocks`, `outage`, `restart` equals `cost(play(script, naive(script)))`; `launch`
   is 12; `par <= fair` on every level.
3. **Rules.** A random code costs 2 trips; asking the counter costs 1 and, while it is down, loses the
   link (`LOST`); a block costs 1 trip and then 99 links cost nothing; a block in hand works while the
   counter is down; a restart forgets the block and the forgotten numbers are never issued.
4. **Uniqueness.** Over 2,000 seeded random lines per `issue` level, no two issued codes are equal and
   every code is the base 62 of its number.
5. **Length.** `fewest(100_000_000, 60)` is 6; `space(5) < 6e9 < space(6)`; `fullIn(5, …)` is 10 and
   `fullIn(6, …)` is null; the numbers in the level's insight (916 million, 56.8 billion, 3.5 trillion)
   agree with `inWords(space(n))`.
6. **Redirect.** `reaches(clicks, 302)` is all true; with 301 exactly 3 of the 10 are true.

## 4. Stale flag

### 4.1 Behavior (`Board.tsx`)

`level.setup.mode` picks the board. Every board follows base §3 (state in the component, timers cancelled
on unmount, no input once `run.over`).

**`stale` and `holds`: the flag.** State is a `Flag` from `flagStart()`. Six controls, one per
`FLAG_MOVES` entry. A press calls `flagPlay(setup.volatile, s, move)`:

| `happened.kind` | Status line | Feel |
| --- | --- | --- |
| `spun`, `stale` true | `A read its own copy, false, and went round again.` | `feel.bead(spun, target)` |
| `spun`, `stale` false | `A read false and went round.` | `feel.bead(0, target)` |
| `left` | `A read true and left the loop.` | `feel.clack()` |
| `wrote`, not volatile | `B wrote true in its own copy.` | `feel.clack()` |
| `wrote`, volatile | `B wrote true, straight to memory.` | `feel.clack()` |
| `flushed` | `The copy of B is written back to memory.` | `feel.clack()` |
| `reloaded` | `{A or B} refreshed its copy from memory: {true or false}.` | `feel.clack()` |
| `clean` | `{A or B} has nothing to write back.` | `feel.thud()` |
| `ahead` | `The write of B is newer than memory.` | `feel.thud()` |
| `wired`, `flush` | `volatile: there is nothing to hold back.` | `feel.thud()` |
| `wired`, `reload` | `volatile: there is nothing to refresh.` | `feel.thud()` |
| `ended` | `{A or B} has finished.` | `feel.thud()` |

Nothing here spends. The run ends, 800 ms after the move:
- `stale`: `run.solve(0)` when `s.spun >= target`; `run.solve(shortfall(s, target))` when A has left the
  loop first.
- `holds`: `run.solve(0)` when A has left the loop after B set the flag.

**`break`: count++ under `volatile`.** `p = counter(setup.fix)`, `s = start(p)`. Pressing a thread's
column runs its next step (`tap`, `apply`); a thread that has finished is refused (`feel.thud()`, status
`{name} has finished`). When both have finished: `count` 1 → `feel.clack()`, status `an update was lost`,
`run.solve()` after 1000 ms; `count` 2 → `feel.thud()`, status `nothing was lost`, `run.spend()` (one
miss), and after 900 ms the threads start again from the top.

**`choose`: three declarations.** Three presses in this order: `volatile`, `synchronized`, `atomic`,
labelled `DECLARED[fix]`. Pressing one that has not been run: the board shows `counter(fix)` and plays
`turns(p)` one move every 350 ms (all at once when `still()`); presses are disabled meanwhile. At the end:
`count` 2 → status `{DECLARED[fix]}: both updates landed`, `feel.run(2)`, the press is marked right;
`count` 1 → status `{DECLARED[fix]}: an update was lost`, `feel.thud()`, `run.spend()`, the press is
marked wrong. A press that has been run is disabled. When `synchronized` and `atomic` are both right:
`run.solve()` after 1000 ms.

**`cas`: be the compare-and-swap.** `p = counter('atomic')`. Pressing a column runs the thread's next
step, except when `rightCall(p, s, t)` is not null: then the two presses `Let it through` and `Refuse it`
become active for that thread (status `{name} wants to write {seen + 1}. count is {x}, {name} read
{seen}.`) and columns are not pressable until one is chosen. The choice that equals `rightCall` (`swap` for
`Let it through`, `refuse` for `Refuse it`) applies the move (`feel.clack()`; a refusal sends the thread
back to its read, status `{name} was refused and reads again`); the other choice is a miss: `feel.thud()`,
`run.spend()`, status `count is {x} and {name} read {seen}`, and the question stays open. When both
threads have finished: `refusals(s) >= 1` → `run.solve()` after 1000 ms; otherwise status
`no write was refused`, `feel.thud()`, `run.spend()`, and after 900 ms the threads start again.

### 4.2 Layout (`staleflag.css`), in display order

Root `div.staleflag[data-mode]` as base §4 (three rows: readout, stage, actions).

**Readout.** `stale`, `holds`: value `s.spun`, label `turns A has spun since the flag was set`.
`break`, `choose`, `cas`: value `count` (the engine's `x`), label `count`. Under it the status line
(`p.staleflag__said.t-label`, centered, `min-block-size: 1.25rem`, `aria-live="polite"`).

**Stage, the flag (`stale`, `holds`).** `div.staleflag__machine`: `display: grid; grid-template-columns:
repeat(2, minmax(0, 1fr)); gap: 0.75rem 1rem; justify-items: center; inline-size: min(100%, 30rem)`.
1. Across both columns, `div.staleflag__mem`: `display: grid; justify-items: center; gap: 0.25rem`: a
   `t-label` reading `memory` (`volatile done` on `holds`), then a `Bead d={3}` showing `false` or `true`
   (`font-size: 0.8125rem`), `state="unknown"` while false and plain (the track's color) once true;
   `aria-label="memory holds {value}"`.
2. One `div.staleflag__thread` per thread (A left, B right): `display: grid; justify-items: center;
   gap: 0.375rem`: a `t-head` `A` or `B`; a `Bead d={2.5}` for its copy, with the same two looks, and for B
   before it has one `state="seat"` and no text; `aria-label="copy of {A or B}: {value or none}"`; a
   `t-label` naming what it runs: `while (!done)` for A, `done = true` for B; under A, once it has left
   the loop, the label reads `left the loop`.
3. A 3px rod (`var(--rod)`) runs from each copy up to the memory bead, drawn behind them.

**Actions, the flag.** `div.staleflag__moves`: `display: grid; grid-template-columns: repeat(2, minmax(0,
1fr)); gap: 0.5rem; inline-size: min(100%, 30rem); justify-self: center`. Six `button.staleflag__row`
(base §4 long bead, text centered), column A then column B, rows in this order, each with
`data-move="{act}:{who}"`:

| Row | A (`who` 0) | B (`who` 1) |
| --- | --- | --- |
| 1 | `Run A` | `Run B` |
| 2 | `Flush A` | `Flush B` |
| 3 | `Reload A` | `Reload B` |

A refused move (the kinds `clean`, `ahead`, `wired` and `ended`) shows its row refused (base §4: hot for
600 ms). A going round is never refused, also before the flag is set. (Amended 2026-11-14, 1:12 AM EST,
after review: "a move that changed nothing" also flashed `Run A` hot for an ordinary turn of the loop.)

**Stage, the counter (`break`, `choose`, `cas`).** `div.staleflag__count`: a `t-label` with
`DECLARED[fix]` of the program on the board, then a `Bead d={3}` holding `count` with `t = count / 2` and
`state="hot"` when a run ended with an update lost; `aria-label="count is {n}"`. Under it
`<Threads cols={…} onRun={…} />`, as `lostupdate` builds its columns: `name` `T1`, `T2`; `pills` from the
program's step labels; `done` the thread's step counter; `note` `read {n}` once it has read; `mood`
`ready`, `asleep` (waiting for the lock) or `ended`. On `choose` the columns are not pressable.

**Actions, the counter.**
- `break`: none (the row keeps its height).
- `choose`: three `button.staleflag__row` side by side on a wide well, stacked on a phone, each with
  `data-fix="{fix}"`, text in the code face (`t-code`, `font-size: 0.8125rem`): right is the base's done
  look (`var(--hue)`), wrong the hot look, kept; both disabled once run.
- `cas`: two `Press`: `Let it through` (`kind="hue"`, `data-call="swap"`) and `Refuse it`
  (`kind="quiet"`, `data-call="refuse"`), both disabled unless a compare-and-swap is waiting.

Wide well: the flag machine and its moves keep their 30rem; `Threads` grows as it does in `lostupdate`.

## 5. Acceptance criteria

For both games, base criteria **G1 to G10**, and:

- **H1** `cd web && npx tsc --noEmit` prints nothing for `games/shorten/` or `games/staleflag/`, and
  `cd web && npm run build` succeeds.
- **H2** `shorten.test.ts` proves the six points of §3.3; `staleflag.test.ts` passes unchanged.
- **H3** Shorten at 440 x 956: on every `issue` level the readout, shared state, three servers, the
  queue with its marks, both lines of words and the three presses are all in view without scrolling while
  the run is in play, the three presses share one row, and no mark or label is cut by the well's edge.
- **H4** Shorten, the driven optimal line of each of its six levels ends `At par.` (for `issue` levels
  the line is `cheapest(script).ways`).
- **H5** Stale flag: every sentence, label and press of §4 is exact; each of the twelve rows of the flag's
  table can be produced and reads as written.
- **H6** Stale flag, driven: `stale`: `Run B`, then `Run A` ten times ends `At par.`; `Run B`, `Flush B`,
  `Reload A`, `Run A` ends with the count at 10 misses. `holds`: `Run B`, `Run A` ends `At par.`, and
  `Flush B` before it is refused with `volatile: there is nothing to hold back.` `break`: T1, T2, T1, T1,
  T2, T2 ends `At par.`; T1 three times then T2 three times costs one miss and starts again. `choose`:
  `synchronized` then `atomic` ends `At par.`; `volatile` first costs one miss. `cas`: T1, T2, T1, T1,
  `Let it through`, T2, T2, `Refuse it`, T2, T2, T2, `Let it through` ends `At par.`; choosing
  `Let it through` at the second question costs one miss and leaves the question open.
- **H7** At 440 x 956 in play, after the result panel shows, and at 1920 x 1110, both games meet G7.

## 6. Validation plan

| Criterion | Check |
| --- | --- |
| G2, G4, H2 | `cd web && GAMES=shorten,staleflag node --test tests/games/shorten.test.ts tests/games/staleflag.test.ts tests/games/registry.test.ts` |
| G3, H1 | the two commands of H1 |
| G6, H4, H6 | one driver command per level and per line of H6: `node scripts/drive.mjs <id> /game/<id>/<n> <steps> text:.result__line` (Shorten: `tap:.sh__ways .press:nth-child(k)`; Stale flag: `tap:[data-move="run:1"]`, `tap:.thd__col:nth-child(k)`, `tap:[data-fix="atomic"]`, `tap:[data-call="swap"]`) |
| G7, H3, H7 | driver screenshots of every level in play, one per game after the run ends, and each board kind with `--laptop`; the size check of the base spec §6 on each board kind |
| G5, H5 | the reviewer compares strings with §4 and `index.ts` |
| G9 | one refused action per board kind, with the count before and after |
| G10 | `git status --short web/` |

## 7. Report

As base spec §7, per game: files written; each level's par and how the test proves it; the exact driver
command per level and per line of H6 with what it printed; the result of `npm run build`; screenshots
looked at; anything that could not be built as written, and what was done instead (ask before inventing a
different design). Order of work: `shorten` first. Every time written for a person is America/New_York,
labelled EST or EDT.

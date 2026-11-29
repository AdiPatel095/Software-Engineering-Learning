# Spec: ways to learn an idea, part 3: where the choice shows

Written 2026-11-14 (EST). Part 3 of 3. Builds on `docs/specs/ways-1-engine.md` (the record, `standing`,
`waysFor`, `wayPath`) and `docs/specs/ways-2-screens.md` (the screens the paths lead to). Read both first.

## 1. Goal and scope

**Problem.** After parts 1 and 2 the app can choose a way for an idea and run it, but nothing asks the
chooser: Today still offers "the next game", the idea sheet lists games, questions and scripts with no
recommendation, and Progress says nothing about which ways work.

**Outcome.**

1. Today's next piece is an idea in the way the chooser picked, with the reason, and up to two other ways
   one press away. The learner keeps control: the app recommends, it does not force.
2. An idea that is due to come back is offered again, in a different way from last time.
3. The idea sheet shows the learner's own instance of the idea from their chats, what was missing then, the
   recommended ways with reasons, and a key for every other form the idea supports.
4. Progress shows how each way has held up, starting from the first guesses and replaced by results.

**Included:** the files in §4. **Excluded:** the engine, `forms.ts`, `need.ts`, `sessions.ts`, the session
screens and the runner (parts 1 and 2: if one must change, stop and report, except the one export added to
`ways.ts` in §3.4); the Play map's rows; Speak; Tutor; Settings; games; `server/`; `apple/`.

**Constraints.** The "Abacus" design and wording rules as in part 2 §1. Short text: every sentence on these
surfaces is one of the exact strings below or comes from `evidence()`, `waysFor()` or the curriculum.

## 2. Verified facts (2026-11-14, 12:33 AM EST)

- `web/src/core/next.ts`: `nextUp(s, units, games, now)` returns `Next[]`: per track in `needByTrack`
  order, a `game` (the first unfinished game, in `inOrder`, on something lacking, else shaky) or, with no
  such game, a `lesson` (the first idea not completed and not had), or a `challenge`; it stops at three;
  then `replay`, `review` (5 or more due questions) and `speak` (2 or more due scripts) are placed after the
  first item. `gameStanding` gives the game's least-known idea as `concept` and `unit`.
- `web/src/areas/today/Today.tsx`: `show(n, gaps)` turns a `Next` into
  `{ track, title, line, facts, path, why }`; the first is drawn as `button.piece` with `p.today__why`
  under it, the others as `today__row` rows. Styles in `today.css`.
- `web/src/areas/play/Concept.tsx` (`ConceptSheet`), top to bottom: the hook, the standing line (`.stands`),
  the games (`.sheetcol__games` with the prove presses), the notes with the lens pick, `.sheetcol__keys`
  (the questions press and the marks), `.sheetcol__say` (scripts). Styles in `play.css`.
- `web/src/areas/progress/Progress.tsx` sections, in order: head, `lacks`, `fortnight`, `counts`, `targets`,
  `spent` (where the time went), the lens line, `timeline`. `.spent__row` is a name, a label and a `Tally`
  across. Styles in `progress.css`.
- `ui/format.ts`: `percent`, `plural`, `minutes`, `dayKeyLabel('2026-09-22')` gives `Sep 22`.
- From part 1: `Standing` has `anchor`, `gap`, `said`, `proof`, `slipped`; `WAY_INFO[way]` has `label`,
  `noun`, `does`; `WayPlan = { stage, why, options: { way, value, because, path }[] }`;
  `dueIdeas(s, now)`; `s.ideas[id]` has `last`, `by`; `SESSION_FAIL`, `PRIOR_WEIGHT`, `WAY_PRIOR`,
  `EVIDENCE_META`.

## 3. Exact behavior

### 3.1 What to do now (`web/src/core/next.ts`)

`Next` becomes:

```ts
| { kind: 'game'; game: GameMeta; level: number; reason: Reason; unit: Unit; concept: Concept; plan: WayPlan }
| { kind: 'lesson'; unit: Unit; concept: Concept; reason: Reason; plan: WayPlan }
| { kind: 'return'; unit: Unit; concept: Concept; plan: WayPlan; count: number }
| replay, challenge, review, speak: unchanged
```

- `game` and `lesson` are chosen exactly as today. `game` gains the idea it is offered for (the `concept`
  and `unit` of `gameStanding`); both gain `plan = waysFor(s, concept, unit, ordered, now)`, where `ordered`
  is `inOrder(games, units)`.
- `return`: from `dueIdeas(s, now)`, keep ideas that are in the curriculum and are completed or whose last
  session scored under `SESSION_FAIL`; drop every idea a track item of the list is offered for. When any
  remain, one `return` item for the first, with `count` the number that remain and its `plan`.
- Order of the result: the first track item, then `return`, `replay`, `review`, `speak`, then the other
  track items.

### 3.2 Today (`web/src/areas/today/Today.tsx`)

For `game`, `lesson` and `return`, with `o = plan.options[0]` and, for `play` and `call`, `g` the game named
in `o.path` (`gameOf(o.path.split('/')[2])`):

| First way | Title | Line | Facts |
| --- | --- | --- | --- |
| `play` | `g.title` | `g.pitch` | `minutes(g.minutes)`, the track's title |
| `call` | `Call it first: {g.title}` | `WAY_INFO.call.does` | `minutes(g.minutes)`, the track's title |
| any other | `concept.title` | `WAY_INFO[o.way].does` | `WAY_INFO[o.way].label`, the track's title |

- Path: `o.path`; except a `game` item whose first way is `play`, which keeps `/game/{id}/{level + 1}` as
  today; and any item in stage `down`, which opens the idea's sheet
  `/play/{unit.track}/{unit.id}/{concept.id}` (the notes come first).
- Under the piece, in order: `p.today__why` as today for `game` and `lesson` (the evidence sentence and the
  track's share); for `return` it reads `{plural(count, 'idea is', 'ideas are')} due to come back.` Then
  `p.today__stage` with `plan.why`. Then, when the plan has more than one option, the row of §5.1 with the
  other options, each going to its `path`.
- A `return` item that is not first is a row like the others: its title as the table, and `due` as its
  label.
- `replay`, `challenge`, `review`, `speak` are shown as today.

### 3.3 The idea sheet (`web/src/areas/play/Concept.tsx`)

With `st = standing(state, concept, unit)` and `plan = waysFor(state, concept, unit, inOrder(GAMES, UNITS),
now)`, the sheet reads, top to bottom:

1. The hook (as today).
2. The standing line (as today), except when the standing's basis is `chats`: then it reads
   `{KIND_WORD[kind]}. From your own messages.` and the block below carries the detail. (Amended
   2026-11-14, 12:57 AM EST, after review: the full sentence stood twice, once here and once in the block.)
3. **New: from your own work** (§5.2), only when `st.anchor` is not null.
4. **New: ways in** (§5.3): `plan.why` and one row per option of the plan.
5. The games and the prove presses (as today).
6. The notes (as today).
7. The keys (`.sheetcol__keys`): the questions press and the marks as today, then **new**, in this order,
   one quiet press for each of `recall`, `fault`, `rebuild`, `call` that `available(concept, GAMES)` lists,
   labelled `WAY_INFO[way].label`, going to `wayPath(...)`.
8. The scripts (as today).

### 3.4 Progress (`web/src/areas/progress/Progress.tsx`)

A new section **How you learn** (§5.4) between `targets` and `spent`, always shown. It lists all seven
ways, ordered by `shrunk` descending (ties in `WAYS` order), from a new export of `web/src/core/ways.ts`:

```ts
/** A way's record as Progress shows it: `mean` is null until three returns; `shrunk` has no exploring bonus. */
export function wayRecord(s: LearnerState, way: Way): { n: number; laterN: number; mean: number | null; shrunk: number };
// mean = laterN >= 3 ? laterSum / laterN : null
// shrunk = (WAY_PRIOR[way] * PRIOR_WEIGHT + laterSum) / (PRIOR_WEIGHT + laterN)
```

## 4. Implementation boundaries

| File | Change |
| --- | --- |
| `web/src/core/next.ts`, `web/tests/next.test.ts` | §3.1; new tests, existing ones unchanged |
| `web/src/core/ways.ts`, `web/tests/ways.test.ts` | `wayRecord` and its test only |
| `web/src/areas/today/Today.tsx`, `today.css` | §3.2, §5.1 |
| `web/src/areas/play/Concept.tsx`, `play.css` | §3.3, §5.2, §5.3 |
| `web/src/areas/progress/Progress.tsx`, `progress.css` | §3.4, §5.4 |

Reuse the kit (`Bead`, `Press`, `Icon`, `Tally`) and the existing classes named below; no change to
`ui/kit.tsx`, `ui/kit.css`, `ui/theme.css`. Preserved: everything else on these three screens, the Play
map, and `nextUp`'s choice of track items. Other agents may be editing `web/src/games/<id>/`: do not touch
it. Do not commit.

## 5. UI

Breakpoint 900 px as everywhere. Every control is at least 2.75rem in both directions.

### 5.1 Today, under the next piece

In `section.today__next`, after `button.piece`:

1. `p.t-label.today__why` (as today; max 52ch).
2. `p.t-label.today__stage`: `plan.why`. `max-inline-size: 52ch; color: var(--ink)`.
3. `div.today__ways`, only with two or three options: `display: flex; flex-wrap: wrap; align-items: center;
   gap: 0 0.25rem; margin-inline-start: -0.5rem`. First a `span.t-label` reading `Or` with
   `padding-inline-start: 0.5rem`; then for each other option a `Press kind="bare"` labelled
   `WAY_INFO[way].label`, `data-way={way}`, `color: var(--hue)`, going to its path.
4. `ul.today__more` (as today).

Wide: unchanged grid; the three new lines stay in `today__next`.

### 5.2 The idea sheet: from your own work

`section.ownwork.selectable`: `display: grid; gap: 0.375rem; max-inline-size: 64ch;
padding-inline-start: 0.875rem; box-shadow: inset 3px 0 0 var(--rod)` (a rod down its left edge, no box).
In order:

1. `h3.t-label`: `From your own work`
2. `p`: `st.anchor`
3. Only when `st.gap` is not null: `h3.t-label` `What was missing then` (with `margin-block-start:
   0.375rem`), then `p` with the gap, its first letter upper-cased and a full stop added unless it ends in
   `.`, `?` or `"`.
4. `p.t-quiet.ownwork__said`: `st.said` between `“` and `”`, `font-style: normal`, `--slnt: -8`.

### 5.3 The idea sheet: ways in

`section.waysin`: `display: grid; gap: 0.5rem`. In order:

1. `h3.t-head`: `Ways in`
2. `p.t-quiet`: `plan.why` (`max-inline-size: 64ch; text-wrap: pretty`).
3. `ul` (`display: grid`), one `li` per option, each a `button.wayrow` with `data-way={way}` going to the
   option's `path`: `display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0.875rem;
   align-items: center; inline-size: 100%; min-block-size: 3.5rem; padding: 0.375rem 0; color: var(--ink)`.
   - `Bead d={2.25}`: the first option filled in the track's color holding `Icon name="play" size={1}`;
     the others `state="seat"`, empty.
   - `span.wayrow__text` (`display: grid; gap: 0.0625rem; min-inline-size: 0`): `span.wayrow__label`
     (`font-weight: 760; --casl: 1; line-height: 1.3`) with `WAY_INFO[way].label`; `span.t-label` with the
     option's `because`.
   - `span.t-label.wayrow__best`, only when `state.ideas[concept.id]?.by[way]` exists:
     `best {percent(that)}`.
   - Pressed: the bead scales to 0.92 over 200 ms `var(--clack)`.

### 5.4 Progress: how you learn

`section.howlearn`: `display: grid; gap: 0.625rem`. In order:

1. `h2.t-head`: `How you learn`
2. `p.t-quiet` (`max-inline-size: 62ch`): `Each way is judged by how an idea stood the next time it came
   back.`
3. One `div.spent__row` per way: `span.spent__name` `WAY_INFO[way].label`; `span.t-label`:
   `{plural(n, 'session')}, ` followed by `came back at {percent(mean)} over {plural(laterN, 'return')}`
   when `mean` is not null, else `first guess {percent(WAY_PRIOR[way])}`; then
   `<Tally total={20} count={Math.round(shrunk * 20)} d={0.875} label="{percent(shrunk)}" />`.
4. `p.t-label` (`max-inline-size: 62ch`): `The first guesses come from {EVIDENCE_META.messages, with
   thousands separators} of your messages, {dayKeyLabel(from)} to {dayKeyLabel(to)}. Your own results
   replace them.`

Wide: the section takes one column of the two, like `spent`.

## 6. Acceptance criteria

Logic (`web/tests/next.test.ts`, `web/tests/ways.test.ts`):

- **X1** Every `game` and `lesson` item carries a `plan` with 1 to 3 options; a `game` item's `concept` is
  one the game teaches. The existing tests of `nextUp` pass unchanged.
- **X2** An idea completed at `T` (one `learn` at 1.0) is not offered at `T + 1 h` and is a `return` item at
  `T + 25 h`, placed second, with `count` 1 and a plan whose first way is not the last one used.
- **X3** An idea whose only session failed is a `return` item once its 10 minutes have passed, in stage
  `down`. An idea played once in an unfinished game (passed, not completed) is never a `return` item.
- **X4** An idea a `game` or `lesson` item is offered for is never also the `return` item.
- **X5** `wayRecord`: fresh state gives `{ n: 0, laterN: 0, mean: null, shrunk: prior }`; with `laterN` 3
  and `laterSum` 1.2 on `fault`: `mean` 0.4, `shrunk` 0.5714 within 0.0005.

Today (driven by the reviewer at 440 x 956 and with `--laptop`):

- **T1** The next piece shows the title, line and facts of the table of §3.2 for its first way, the why
  line, the stage line, and `Or` with one or two ways; each of those presses opens that way's address.
- **T2** With the plan's first way `play` on a `game` item, the piece opens `/game/<id>/<level>` as before
  this change.
- **T3** After a failed session on the first idea, the piece opens the idea's sheet and the stage line
  starts `Last time it did not hold`.
- **T4** With an idea due, a `return` item shows second as a row with `due`; when it is first, its why line
  reads `1 idea is due to come back.`

Idea sheet:

- **I1** `/play/system-design/<unit>/sd-caching` (it has a chat row with no gap) shows `From your own work`
  with the anchor and the quoted words, and no `What was missing then`. An idea with a gap (for example
  `fn-db-indexes`) shows both. An idea with no chat row shows neither heading.
- **I5** On the sheet of an idea whose standing rests on the chats (for example `fn-db-indexes`), the
  standing line reads `Shaky. From your own messages.` and the gap sentence appears once, in the block. On
  Today and in the Play map's rows the sentence is unchanged.
- **I2** `Ways in` shows the plan's why and its options in order, the first with the filled bead; each row
  opens its address; `best {n}%` shows only for a way already used on the idea.
- **I3** The keys show one quiet press for each of `recall`, `fault`, `rebuild`, `call` the idea supports,
  and none for a way it does not (for `sd-caching`: no `call` unless a built game teaches it with a level
  whose par is above 0).
- **I4** Everything that was on the sheet before is still there and works: games, prove presses, notes and
  the lens pick, the questions press, scripts.

Progress:

- **G1** `How you learn` sits between the targets and where the time went, lists seven ways, and on a fresh
  record reads `0 sessions, first guess 70%` for `Find the fault` first and `first guess 30%` for
  `Answer questions` last.
- **G2** After three returns credited to a way its row reads `came back at {n}% over 3 returns`.

All three:

- **L1** At 440 x 956 and at 1920 x 1110 nothing is clipped or overlaps, text is at least 13 px, and every
  control is at least 44 x 44 px.
- **L2** No string on these surfaces breaks the wording rules; no new color, shadow or border around a
  group.
- **W1** `cd web && npx tsc --noEmit` reports nothing outside `src/games/`;
  `node --disable-warning=ExperimentalWarning --test tests/next.test.ts tests/ways.test.ts tests/sessions.test.ts`
  passes; `git status --short` shows no file outside §4 changed by this work.

## 7. Validation plan

| Criteria | Check |
| --- | --- |
| X1 to X5, W1 | the commands of W1; the reviewer reads the tests |
| T1, T2, L1 | `cd web && node scripts/drive.mjs today / shot: 'text:.today__stage' 'text:.today__ways'`, then `tap:` each way and `eval:location.pathname`; again with `--laptop` |
| T3, T4, G2 | on a scratch server with a copy of the record (`PORT=4791 SEL_OTA_PORT=4792 SEL_DATA=/tmp/sel-ways SEL_WEB=<dist> node src/main.ts`), driven with `--base=http://127.0.0.1:4791 --live`: fail a session, look at Today; advance by adding events dated earlier; look at Today and Progress |
| I1 to I4, L1 | `node scripts/drive.mjs sheet /play/system-design/<unit>/sd-caching shot:` and the same for `fn-db-indexes` and for an idea with no chat row; `tap:.wayrow` and `eval:location.pathname`; again with `--laptop` |
| G1 | `node scripts/drive.mjs progress /progress 'text:.howlearn' shot:`; again with `--laptop` |
| L2 | the reviewer reads the diff's strings and styles |

## 8. Report

Files changed; the result lines of the commands in W1; for each of T1 to G2 the driver command you ran and
what it printed; screenshots you looked at; anything that could not be built as written (ask before
building something else). Every time written for a person is America/New_York, labelled EST or EDT.

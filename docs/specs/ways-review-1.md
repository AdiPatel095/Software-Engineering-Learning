# Spec: fixes from the review of the ways work

Builds on `docs/specs/ways-1-engine.md`, `ways-2-screens.md` and `ways-3-surfaces.md`, all three built and
reviewed. Written 2026-11-14 (EST) by the reviewer. One required change.

## 1. Scope

Only the file named in the item. Nothing else on the idea sheet changes.

## 2. Required change

### 2.1 The idea sheet says the same sentence twice

File: `web/src/areas/play/Concept.tsx`.

For an idea whose standing rests on the learner's own messages (`standing(...).basis === 'chats'`), the
sheet's standing line reads, for example, `Shaky. Missing in your messages: Names index fields but gives no
query pattern or column order.`, and the block right under it ("From your own work", "What was missing
then") says the same sentence again. The spec is corrected (`ways-3-surfaces.md` §3.3, item 2): on the
sheet, when the basis is `chats`, the standing line reads

`{KIND_WORD[kind]}. From your own messages.`

with the kind word styled as now (`.stands__kind`), and the block below carries the detail. For every other
basis the line is unchanged. `evidence()` in `core/because.ts` is not changed: Today and the Play map's rows
keep the full sentence.

Checks:
- **Y1** `/play/fundamentals/fn-db/fn-db-indexes` (basis `chats`, with a gap): `text:.stands` is
  `Shaky. From your own messages.`; the sentence `Names index fields but gives no query pattern or column
  order.` appears exactly once in the sheet, under `What was missing then`.
- **Y2** `/play/system-design/sd-blocks/sd-load-balancing` (basis `chats`, with a gap, lacking):
  `text:.stands` is `Lacking. From your own messages.`
- **Y3** An idea on another basis is unchanged: `/play/coding/cd-foundations/cd-big-o` still reads
  `Shaky. Worked here. It counts as yours once you rebuild its code without help.`; the Play map row of
  `fn-db-indexes` still reads `Shaky. Missing in your messages: Names index fields but gives no query
  pattern or column order.`
- **Y4** `cd web && npx tsc --noEmit` reports nothing outside `src/games/`;
  `node --disable-warning=ExperimentalWarning --test tests/next.test.ts tests/ways.test.ts tests/sessions.test.ts`
  passes.

## 3. Report

The file changed; each check with the exact command and what it printed; the screenshot you looked at
(phone, the sheet of `fn-db-indexes`). Every time written for a person is America/New_York, labelled EST or
EDT.

# SEL content guide (for anyone writing curriculum)

SEL is an adaptive interview-prep app for one learner. Content is plain TypeScript data under
`engine/content/tracks/<track>/`. The schema is `engine/content/types.ts` (read it fully). A good existing
example is `engine/content/tracks/ml-ai/02-fitting.ts`.

## The learner

- The public curriculum is written for any software engineer preparing for interviews. Where a lesson needs a
  concrete person (the behavioral track, the "your scripts" parts of the company playbooks), it uses **Sam**, a
  fictional sample learner: a biology graduate who moved from an IT help desk into engineering, built the
  booking API at the fictional Brightside Clinics (Python/Django, MySQL), now works on the shipment-tracking
  platform at the fictional Acme Freight (Java/Spring Boot, PostgreSQL, React), and runs a small side project,
  Tidewatch (an uptime monitor in Go). Keep Sam's facts consistent with `tracks/behavioral/03-story-bank.ts`.
- The projects track's sample is SEL itself (`tracks/projects/01-sel.ts`), described from this repository's code.
- A real learner's own content (their resume, stories, baseline, evidence, projects) never goes in this
  repository: it goes in their personal overlay (README, "Your own content"), which replaces files by path.
- Interview language: Java is the default for code examples (Python second when it is much clearer). Go for
  Go-specific topics.

## Writing rules

1. **Accurate.** Interview content must be correct. If a fact is uncertain or changes often (company formats),
   say so in the text ("reported in 2025–2026 candidate accounts").
2. **Teach, don't list.** Each concept: a short `hook`; lenses `story` (intuition) plus at least two of
   `visual` (describe the whiteboard diagram in words / ASCII in `code`), `math` (precise: definitions,
   complexity, invariants, numbers), `example` (a worked problem). Paragraphs of 2–3 sentences, 2–5 per lens.
   Put code in `code` (Java by default, ≤25 lines), formulas/rules in `formula`, one-line `takeaway`.
   When a lens's `code` is the code the learner rebuilds (`rebuildSource` in `engine/content/rebuild.ts`:
   the `example` lens's, else the `math` lens's), give that lens a `task`: `title` (the problem's name), `problem`
   (what the code must do, never the technique), `given` (one small input; required in the coding track when the
   code opens with a method or a class) and `result` (exactly what the code gives for it, traced; without a
   `given`, the outcome the code must leave). The rebuild screen shows it above the code, and
   `tests/engine/content.test.ts` requires it. Rules: `docs/specs/rebuild-problems.md` §8.
3. **Questions are the lesson.** 3–5 `checks` per concept spanning levels 1–3. Every option has a `why` that
   teaches (why it's right, or the specific misconception). `choice` has exactly one correct option; `multi`
   has ≥1. Prefer realistic interview situations: "the interviewer pushes back with...", "which pattern fits...",
   "what's the complexity of this code" (put code in `context`), "spot the bug".
4. **`predict`** (optional) primes curiosity before the explanation: a question with no wrong answer and a reveal.
5. **`rehearse`** for anything said out loud (behavioral stories, "walk me through", explaining a design,
   explaining an approach before coding). `model` is first person, natural spoken English: in Sam's voice where
   the lesson uses Sam, otherwise with bracketed placeholders like `[number of users]` for the learner's own
   details (set `draft: true`). A personal overlay's models use the learner's real details; never invent
   metrics or facts about a real person's jobs.
6. **`minutes`**: realistic first-pass time (10–25).
7. **Unit** needs ≥2 concepts and ≥3 `boss` questions (harder, mixed). `icon`: 1–3 capital letters/digits, no
   emoji. `track`: your track id.
8. **IDs**: unit ids and concept ids are globally unique across all tracks, kebab-case, prefixed with your
   track prefix (coding `cd-`, system design `sd-`, behavioral `bh-`, companies `co-`, projects `pj-`,
   fundamentals `fn-`, ML/AI `ai-`). Question ids `<conceptOrUnitId>-q1`… ; rehearsal ids `<conceptId>-r1`….
9. No emoji anywhere. Plain text and unicode only (no LaTeX, no markdown inside strings).
10. Tone: professional, direct, encouraging. Second person in explanations ("you"), first person in models.

## File layout

- One unit per file: `engine/content/tracks/<track>/NN-name.ts` exporting `const <camelName>: Unit`.
- Register units in order in `engine/content/tracks/<track>/index.ts` (the exported array already exists).
- Import types with `import type { Unit } from '../../types.ts';` (explicit `.ts`, required by Node tests).

## Validate

- `npm test` (`tests/engine/content.test.ts` checks structure: ids, lenses, checks, rehearsals) and `cargo test`
  (the server reads these same files as data: values must be literals or a top-level `const` of the file; after
  a change run `node tools/fixtures.ts` so the server's fixtures follow).
  Other test files may fail while the app is being rebuilt; only the content tests must pass for your units.
- `npx tsc -p tsconfig.json --noEmit` must print nothing.

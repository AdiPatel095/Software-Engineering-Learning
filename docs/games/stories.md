# Games: telling your stories (track `behavioral`)

Build these four on one engine (write it in `cut/` and import it from the others). Rules for building are in
`web/GAMES.md`. The material is the learner's real stories: read `mobile/src/content/tracks/behavioral/`
(all four units), especially each rehearsal's `model`, `outline` and `pitfalls`, and `docs/content-guide.md`
for who the learner is. Never invent a fact, a number or an employer detail: use only sentences that are in
the curriculum, split and lightly trimmed. Where a `model` has a bracketed placeholder, keep it.

The engine, "the string": an answer is a string of sentence beads. A bead's length is how long the sentence
takes to say (words / 2.5 seconds). The rod is the time allowed. Each sentence carries a hidden tag written
by you: what an interviewer writes down when hearing it: `action` (what you personally did, specifically),
`result` (an outcome, best with a number), `learned` (reflection), or nothing (scene-setting, team praise,
background, hedging); some are flags (`blame`, `vague`, `we`). "Tell it" plays the string: a marker runs
along it at speaking pace and a note bead drops onto the interviewer's rod for each sentence that earns one;
a flag drops a hot bead. The player does not see the tags, only what the interviewer writes.
Cost is always: notes missed against the best possible string for that time, plus 1 per flag kept, plus 1 for
every 10 seconds over. Par 0, by search (it is a small knapsack). The player may tell it as often as they
like; only the telling they keep with "Keep this version" is scored.
Readout: "seconds" of the string against the time allowed.

## `cut` — "Cut" (concepts `bh-star`, `bh-pitfalls`; unit `bh-craft`)
A story told too long: tap sentence beads to cut them (tap again to restore) until it fits two minutes with
the most notes. Four levels, four of the learner's stories from `03-story-bank.ts`, each padded only with
sentences the curriculum itself calls weak (its `pitfalls`): long situation, "we" where "I" belongs, a result
with no number. Insight per level: what was cheap to cut and what the notes were given for.
Lesson: STAR with the weight on Action and Result. Situation and Task get two sentences; the interviewer
scores what you did and what came of it; a number makes a result a result.

## `sixty` — "Sixty seconds" (concepts `bh-tmay`, `bh-resume-walk`, `bh-why-leaving`, `bh-nontraditional`; unit `bh-your-story`)
The openers. Here the player builds rather than cuts: a pool of sentence beads (from the models of these
four concepts) and an empty rod of 60 or 90 seconds; tap beads to add them in order. Order matters: present,
then past, then why this role; a sentence out of place earns no note. One level per concept. For "why are
you leaving" the flags are complaints about an employer.
Lesson: an opener is present, past, future, in a minute; it ends on why this job, and it never runs anyone
down.

## `twominutes` — "Two minutes each" (concepts: every story of the story bank, `bh-story-*`; unit `bh-stories`)
One level per story, nine levels. Each gives the story's full model answer as a string longer than two
minutes; the level names the question it is being told for ("Tell me about a time you moved fast", "a time
you improved performance"...), taken from the story's own concept. The player cuts it to two minutes for
that question. The same engine as `cut`, with one more rule: the first sentence must answer the question
that was asked (a headline), or the first note is lost.
Lesson: every story has a two-minute cut, and the cut depends on the question: lead with the line that
answers it.

## `hardones` — "The hard ones" (concepts `bh-failure`, `bh-conflict`, `bh-disagree-manager`, `bh-feedback`, `bh-deadline`, `bh-ai-tools`; unit `bh-hard`)
Build an answer to a hard question from a pool that mixes the model's sentences with the wrong moves the
curriculum's `pitfalls` list for that question, written as sentences (blaming a teammate, a failure that is
secretly a boast, "I always meet deadlines", vagueness about how AI output was checked). 90 seconds. One level
per concept, six levels. Notes for owning it, for what changed afterwards, for specifics; hot beads for the
flags. Lesson: a hard question is asking whether you own outcomes and learn; the answer names your part, what
you did about it, and what you do differently now.

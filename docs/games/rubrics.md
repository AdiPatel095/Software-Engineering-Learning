# Games: how you are scored, and each company's loop (tracks `behavioral` and `companies`)

Build these five. Rules for building are in `web/GAMES.md`. Read the curriculum first:
`mobile/src/content/tracks/behavioral/01-craft.ts` and `03-story-bank.ts` (the concept `bh-story-map` maps
stories to question types), every file in `mobile/src/content/tracks/companies/`, and
`mobile/src/content/companies.ts` (how much each track weighs in each loop). Facts about companies come only
from those files; where the curriculum says a format is "reported", keep that wording.

## `otherchair` — "The other chair" (concepts `bh-scoring`, `bh-honest-gaps`; unit `bh-craft`)
You are the interviewer. A candidate's answer is a string of sentence beads. The player marks it: tap a
sentence once to give it a note, twice to flag it, a third time to clear. Then "Compare" lays a bar raiser's
marking beside the player's. Cost is sentences marked differently. Par 0, fair 2.
Five levels, each a different question and a different thing the rubric looks for: ownership ("I" against
"we"), depth (a claim against how it was done), impact (a number against "it went well"), reflection, and an
honest gap handled well against one that is bluffed. Write the answers yourself in the learner's world (use
the story bank's facts only), with the weak sentences drawn from the curriculum's pitfalls.
Readout: "notes on the pad".
Lesson: an interviewer writes down evidence against a rubric: what you did, how, what came of it, what you
learned. Sentences that give none are time spent for nothing, and a bluff is a flag where "I have not done
that; here is the closest thing" is a note.

## `coverage` — "Cover the loop" (concepts `bh-bank`, `bh-story-map`; unit `bh-craft`)
A loop will ask about a set of competencies (beads on a rod: failure, conflict, ownership, ambiguity,
learning fast, disagreement, impact...). The learner's stories are larger beads; picking one lights the
competencies it can answer, from `bh-story-map`. Goal: light them all with as few stories as possible, and no
story used for more than two questions. Cost is stories picked beyond the fewest, plus 3 per competency left
dark. Par by search. Levels: 5 competencies, 8, 11, and one where no cover exists with the bank as it is: the
level is solved by naming the gap (tap the competency no story reaches).
Readout: "questions you have no story for".
Lesson: a story bank is a cover problem: a few stories that between them reach every question type, and a
known list of gaps to fill before the loop.

## `screens` — "What they screen for" (concepts `co-amazon-values`, `co-google-values`, `co-meta-values`, `co-openai-values`, `co-anthropic-values`, `co-spacex-values`, `co-microsoft-values`, `co-apple-values`, `co-netflix-values`, `co-stripe-values`, `co-nvidia-depth`; unit `co-amazon`)
The same cover engine, one level per company: the rod holds that company's principles or values as the
curriculum lists them (Amazon's Leadership Principles, Anthropic's values, and so on); the stories light the
ones the curriculum maps them to. Where the curriculum gives no mapping for a pair, do not invent one: leave
it dark. Cost and par as in `coverage`. Eleven levels.
Lesson: every company scores stories against its own list; the same story bank is re-aimed, not rewritten.

## `loop` — "The loop" (concepts: the twelve `co-<company>-loop` ids, in the curriculum's order; unit `co-amazon`)
One level per company. The rounds of that company's loop are beads in a jumble; the player puts them on the
rod in the order they happen, then slides 20 prep hours (beads) across the tracks the loop tests. Cost is
rounds out of place plus how far the hours are from the loop's weights in `companies.ts`, in beads moved.
Par 0, fair 3. Readout: "hours placed".
Lesson: a loop is a known sequence with known weights; prep time should follow the weights.

## `deeper` — "Go deeper" (concept `bh-go-deeper`; unit `bh-craft`)
The interviewer asks a follow-up five times, each one deeper: "what did you do?", "how exactly?", "why that
way and not another?", "what did it cost?", "what would you change?". The player holds detail beads for one
story, each with a depth; every follow-up must be answered with an unused bead at least that deep. Spend a
deep bead too early and the last questions cannot be answered. Cost is follow-ups left unanswered. Par 0.
Three levels on three stories from the bank; the details are the story's own facts, taken from its model
answer and follow-ups.
Readout: "how deep you have gone".
Lesson: follow-ups walk down from what to how to why to trade-offs. Prepare each story to that depth and
answer the question asked at the level it was asked.

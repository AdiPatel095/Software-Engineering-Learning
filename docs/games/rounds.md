# Games: running the round itself (tracks `system-design` and `coding`)

Build these two on one engine (write it in `whiteboard/` and import it from `fortyfive/`). Rules for building
are in `web/GAMES.md`; read its "Who it is for" first.

The gap these answer, in the learner's own baseline: "Interview-format system design: you reason well about
real systems; practice the 45-minute framework" and "Hand-written coding and DSA: no evidence in your history".
The learner knows how to build and run systems. What is missing is the shape of a 45-minute round: what to do
first, how long to stay, what an interviewer is waiting to hear. Take the steps, their order and what each is
for from the curriculum, not from memory: `mobile/src/content/tracks/system-design/01-framework.ts` (concepts
`sd-delivery-framework`, `sd-level-signals`) and `mobile/src/content/tracks/coding/01-foundations.ts` (concept
`cd-process`).

The engine, "the round": 45 minutes are 9 beads of five minutes. The phases of the round are rods in order.
The player slides beads onto the phases, then presses "Run the round": a marker walks the 45 minutes and the
interviewer's notepad gains a note bead for each thing the round showed. Each phase has notes it can earn and
a point past which more time earns nothing; some notes are only available if an earlier phase got enough
time. Scripted things happen on the way (see each game). The player does not see the scoring, only the notes
appearing and the moments that go wrong. They may run the round as often as they like; "Keep this plan"
scores the one they keep. Cost is notes missed against the best plan; par 0, by search over every way of
placing 9 beads (it is a few thousand).
Readout: "minutes placed", then while running "notes on the pad".

## `whiteboard` — "The board" (concepts `sd-delivery-framework`, `sd-level-signals`; unit `sd-framework`)
A system design round. Phases as the curriculum names them (requirements, estimates, API, data model,
high-level design, deep dives, wrap-up; use its names and its timings as the reference plan).
Levels: a plain round on a familiar prompt; a round where a requirement nobody stated surfaces at minute 30
and costs two beads of rework unless requirements had at least one bead; an interviewer who interrupts with a
deep-dive question at minute 25 (no beads left for deep dives: the notes there are lost); a senior-level
round where the notes for trade-offs and "what would you do differently" in the wrap-up count double; a round
that starts ten minutes late (7 beads): what to cut.
Insight per level: what the missing note was and which phase earns it.
Lesson: the framework is a time budget. Requirements and estimates are cheap and unlock the rest; the deep
dives are where the level is decided; a design that fills the board but leaves no time for trade-offs reads
as mid-level. Give the reference split in minutes.

## `fortyfive` — "Forty-five minutes" (concept `cd-process`; unit `cd-foundations`)
A coding round. Phases from the curriculum's problem-solving process (clarify, examples, brute force,
optimize, walk through, code, test).
Levels: an easy problem (finishing early leaves beads for the follow-up question, which earns notes); a
problem with an unstated twist (duplicates, empty input, negatives) that turns up as a failing test at the
end unless "clarify" had a bead; coding with no plan (the code phase costs double when "brute force" and
"walk through" had nothing); no time left to test (the interviewer finds the bug: a hot bead); a hard
problem where staying silent in "optimize" earns nothing and asking for a hint costs one note and saves two
beads (a press that appears during the run).
Lesson: the process is what is scored when the solution is not perfect: say the brute force, state the
complexity, walk an example before typing, test out loud. Code is the last third, not the first.

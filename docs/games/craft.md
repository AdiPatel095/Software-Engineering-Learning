# Games: coding by hand, the parts a working engineer skips (track `coding`)

Build these five. Rules for building are in `web/GAMES.md`; read its "Who it is for" first.

The gap these answer, in the learner's own baseline: "Hand-written coding and DSA: no evidence in your
history" and "Go and Java at the code level". The learner ships software by directing coding agents, so what
is missing is what happens inside the code: what a collection costs, what Java really does, how to trace a
bug by hand. In each game the player is the machine. Facts come from the curriculum:
`mobile/src/content/tracks/coding/01-foundations.ts`, `04-trees-graphs.ts`, `06-practical-rounds.ts`. Java
is the interview language: every name on screen is the real Java name.

## `container` — "The right container" (concept `cd-java-collections`; unit `cd-foundations`)
A script of operations on a handful of beads: add at the end, add at the front, get by position, "is it in
there?", take the smallest, read them in order, put and get by key. Before it runs the player picks the Java
collection to hold them (ArrayList, ArrayDeque, LinkedList, HashMap, HashSet, TreeMap, PriorityQueue: only
those that can do the level's operations are offered). Then they run the script one operation at a time
(tap), and the structure is drawn doing the work: an ArrayList shifting every bead to add at the front, a
LinkedList walking link by link to a position, a PriorityQueue sifting, a HashMap dropping into a bucket.
Every elementary step (a shift, a link followed, a comparison, a hash) costs 1.
Readout: "steps". Par is the steps of the best collection for that script, by simulation; fair is the
second best. Levels: a queue (ArrayDeque against ArrayList.remove(0)); lookups by key; always take the
smallest; keys read back in order and the nearest key below a value (TreeMap); recently used first (a
LinkedHashMap, or a deque plus a map).
Lesson: choose the collection by the operation that has to be fast. Give the table an interviewer expects
(ArrayList get O(1), add-front O(n); ArrayDeque both ends O(1); HashMap O(1) average; TreeMap O(log n) and
ordered; PriorityQueue peek O(1), poll O(log n)) and the exact method names.

## `wraparound` — "Wrap around" (concept `cd-java-pitfalls`; unit `cd-foundations`)
Be the JVM. Each level is a few lines of Java (shown with `<Code>`) and the objects it makes, drawn as
beads; the player carries out the lines by hand and must land on what Java really does. A wrong step costs 1
and shows what Java does instead. Par 0.
Levels: an 8-bit abacus (eight rods of one bead, two's complement): add two numbers by sliding beads with
the carries, and watch 100 + 100 come out negative; then `mid = (lo + hi) / 2` near the top of the range
against `lo + (hi - lo) / 2`. Boxes: `Integer a = 127, b = 127` point at one cached bead and `128` at two:
the player answers `a == b` by following the two variables to their beads. Strings: a literal and
`new String` of the same text: `==` against `equals`. A map key changed after it was put in: the bead sits
in the bucket of its old hash and the lookup walks to the wrong bucket. Removing from a list inside a
for-each loop: run the loop by hand over [2, 4, 6, 7] removing the even ones with an index that keeps
counting up, and see the one that is skipped.
Readout: the value Java ends with.
Lesson: `int` wraps silently; `==` compares references and `equals` compares values, with the Integer cache
making small numbers look fine; a mutated key is lost; removing while iterating skips or throws. Each is a
bug that passes your example and fails the hidden test.

## `starts` — "Shared starts" (concept `cd-trie`; unit `cd-trees-graphs`)
Words kept letter by letter in a tree of beads, where words that start the same share their first beads.
Levels 1-2, build it: add each word by walking from the top, tapping an existing letter to follow it (free)
or "new letter" to grow one (1 each): the count of beads is the count of distinct beginnings. Level 3: the
same words are also shown as a plain list; answer "how many words start with CA?" both ways, 1 per letter
compared: the list costs a comparison per word, the tree costs two steps and then the size of what hangs
below. Level 4: mark where words end (CAR inside CARD): without the end mark the tree cannot tell a word
from a beginning. Level 5: a pattern with a wildcard ("C.T"): explore every branch that could match; cost is
beads visited; par by search.
Readout: "beads in the tree".
Lesson: a trie stores shared prefixes once, so prefix questions cost the length of the prefix and not the
number of words. Nodes hold children and an end-of-word flag. Code: insert and startsWith with a
`Node[26]` or a map.

## `rollback` — "Roll back" (concept `cd-in-memory-db`; unit `cd-practical`)
Be the database. A small key-value store (keys are seats, values are beads) and a script of commands: SET,
GET, BEGIN, ROLLBACK, COMMIT, with transactions inside transactions. The store changes by itself as SETs
arrive. The player's job is to be able to undo: before a SET inside a transaction they may save that key's
old value onto the open transaction's undo rod (1 per value saved), or at BEGIN copy the whole store (1 per
key). On ROLLBACK the game restores from whatever was saved for that transaction; if a changed key has
nothing saved, the store is wrong from then on and the run is lost
(`run.fail('A value could not be put back')`).
Readout: "values copied". Par is the fewest copies that survive the script: the first old value of each key
per transaction and nothing else (prove by search). Levels: one transaction touching 2 keys of 8; the same
key set three times (save once); a transaction inside a transaction, the inner one rolled back; an inner
COMMIT whose saved values have to pass to the outer transaction, which then rolls back; a key that did not
exist before (its "old value" is absence).
Lesson: rollback needs only the first old value of each key a transaction touched: an undo log, not a
snapshot. Nested transactions are a stack of undo logs; committing an inner one merges its log into the
outer. This is the "extend it without breaking it" round: say the design, then the edge cases.

## `probe` — "Trace it" (concept `cd-debugging-round`; unit `cd-practical`)
The baseline says the learner reasons well from symptoms to causes but directs agents to do the debugging.
Here they do it. A short Java method (10 to 15 lines) with one bug, a failing test, and the method's
variables as beads. The player runs the code by hand: "Step" runs one line and updates the variable beads
(1 per step); "Run to here" jumps to a tapped line (1); then they tap the line that is wrong. A wrong
accusation costs 3. Par is the fewest steps that put the wrong value on screen at the faulty line, plus
nothing for the accusation (by simulation); fair is par + 4.
Levels, each a bug the curriculum names: a binary search that never ends because `lo = mid`; a sliding
window that forgets to shrink; a loop bound off by one that misses the last element; a sum that overflows
`int`; a comparison of boxed values with `==`. Use short, correct Java apart from the one planted bug.
Readout: "lines run".
Lesson: debug by narrowing: reproduce with the smallest input, state what each variable should be, find the
first line where it is not. Say it aloud as you go: the interviewer scores the method, not the luck.

# Games: arrays and strings (track `coding`, unit `cd-arrays`)

Build these four. Rules for building are in `web/GAMES.md`. Each spec fixes the mechanic and the lesson;
level data, wording and layout are yours.

## `pigeonholes` — "Pigeonholes" (concepts `cd-hashing`, `fn-java-hashmap`)
Find the twins: n face-down beads, exactly two of them equal. Two tools. **Compare**: tap two beads, costs 1,
says only same or different. **The rack**: a row of holes; drop a bead in (tap bead, then the rack), costs 1;
the bead falls into the hole for its value and a twin already in that hole is revealed at once.
The game is an adversary: the twin pair is not decided in advance. Keep the set of pairs that could still be
the twins; a compare of (i, j) answers "different" unless that pair is the last candidate; a bead dropped in
the rack rules out every pair it makes with beads already in the rack. So comparing costs n(n-1)/2 in the
worst case and the rack costs n. Readout: "pairs that could still be the twins".
Levels: 5, 8 and 12 beads (par n). Then two levels with visible numbered beads where the rack is too small or
the values clump (all multiples of 4 into 4 holes): beads sharing a hole form a chain and each lookup walks
the chain, 1 per bead passed; the player picks the rack size from a few choices before a scripted run of
lookups; cost is the beads passed. Par is the best choice, by search in the test.
Lesson: a hash map trades memory for time: one drop compares a bead with everything seen so far at once.
O(1) on average needs room and a hash that spreads; a full or clumped table degrades to walking chains.

## `pinch` — "Pinch" (concept `cd-two-pointers`)
A sorted rod of visible number beads and a target sum. Two hands start on the two end beads. A step moves one
hand one seat, either way, and costs 1. A beam shows the two held beads against the target: too heavy, too
light, or level. Solve it by resting the hands on a pair that makes the target; in the last level no pair
exists and the level is solved when the hands meet.
Readout: "pairs not yet ruled out" (a pair is ruled out once it lies outside the hands): each good step rules
out a whole row of pairs at once. Par is the fewest steps that reach the pair, which is what the two-pointer walk takes: simulate the walk in
logic and prove it with a breadth-first search over hand positions in the test. Fair is par + 2.
Levels: 6, 8, 10, 12 beads, then 10 beads with no pair. Lesson: on sorted data the sum tells you which hand to
move, and every move discards a bead for good, so n - 1 moves replace n^2 / 2 pairs. Code: two-sum on a
sorted array. Mention the same pinch in 3-sum, container with most water, and partitioning.

## `window` — "Window" (concept `cd-sliding-window`)
A strip of beads and a window with a left edge and a right edge. Moving an edge one seat costs 1; edges may
move either way. Levels 1-3: colored beads, "find the longest stretch with no color twice". Levels 4-5:
number beads, "find the shortest stretch that sums to at least S". The level is solved when the player presses
"That is the best" while the window sits on a best stretch and the window has been over every stretch that
could beat it; pressing it wrongly costs 2 and the run goes on. (Decide "could beat it" simply: the right edge
has reached the end and the standard algorithm's windows have all been seen; or simpler, require that the
best stretch has been visited and the right edge has reached the last bead.)
Readout: the best stretch found so far. The window shows its own state (which color repeats, or its sum).
Par is the edge steps of the standard sliding window run to the end; fair is par + n / 2. Prove par by search
on the small levels. Sizes 6, 9, 12, then 9 and 12.
Lesson: neither edge ever has to move back, so both cross the strip once: 2n steps, not n^2. Say when it
applies (the window's property changes monotonically as an edge moves) and when it does not (negative
numbers in a sum).

## `running` — "Running total" (concept `cd-prefix-sums`)
A rod of n visible number beads and a list of questions, asked one at a time: "what do seats i to j add up
to?". Reading a bead into the sum costs 1 (tap it). The player may instead build a second rod of running
totals, left to right, 1 per total written; with it, a question is answered by tapping the total at j and the
total before i (2 reads): the second tap subtracts. A question is answered when the tapped beads make exactly
the right sum; the next question then appears.
Readout: "beads read". Par is the cheaper of reading every range directly and n + 2q, computed exactly per
level. Levels: 1 question (building is a mistake), 3 questions, 8 questions with long ranges, 12 questions.
Fair is par + n.
Lesson: precompute once, answer many: any range is the difference of two prefixes. Mention prefix counts in a
hash map for "how many stretches sum to k", and that it only pays when there are enough questions.

# Games: stacks, heaps, lists, intervals (track `coding`, unit `cd-linear`)

Build these five. Rules for building are in `web/GAMES.md`.

## `twopegs` — "Two pegs" (concepts `cd-stack`, `cd-amortized-recursion`)
A peg holds beads one on top of another: only the top bead can be taken (a stack). Beads arrive in a scripted
sequence mixed with requests to "serve the oldest bead". The player has two pegs and must serve beads in
arrival order (a queue) using only: take the arriving bead onto peg A, move the top of one peg to the other,
serve the top of a peg. Every move of a bead costs 1. Serving the wrong bead is refused (thud, costs 1).
Readout: "moves per bead served" (to one decimal) so the amortized cost is the number in view.
The trap: pouring B back onto A after each serve costs n per request. The find: pour A into B only when B is
empty; each bead then moves exactly three times (in, across, out). Par is 3 moves per bead served plus 1 per
bead still waiting, by simulation; prove on small levels by search that nothing does better.
Levels: 3 beads then serve all; 5 beads with serves mixed in; 8 mixed; 12 mixed. Then one level that is only a
stack puzzle: brackets arrive one at a time and each closing bracket must be matched with a peg (tap to push
an opener, tap to pop on a closer; a mismatch is refused).
Lesson: a stack answers "what was the most recent unfinished thing"; two stacks make a queue; and one pour
that costs n pays for n cheap serves: amortized O(1). Code: queue with two stacks.

## `pyramid` — "Pyramid" (concept `cd-heap`)
A binary min-heap drawn as a pyramid of visible beads (the same beads also shown as a row under it, so the
array form is seen). Scripted operations. "Add": a new bead lands in the next free seat at the bottom and the
player sifts it up by tapping its parent to trade (1 per trade). "Take the smallest": the top leaves, the
last bead jumps to the top, and the player sifts it down by tapping the child to trade with (1 per trade);
trading with the larger child breaks the rule and has to be repaired. The operation ends when no parent is
larger than its child. Readout: "parents larger than a child" (0 when the heap is in order).
Par is the trades the correct sift makes (always the smaller child), by simulation; fair is par + 2.
Levels: add three beads; take the smallest twice; a mixed script on 7 beads; a mixed script on 15. Last level,
"the three largest of twelve": beads arrive one at a time into a pyramid that may hold only 3; for each the
player either lets it pass (free, right only when it is no larger than the top) or replaces the top and sifts.
Lesson: the smallest is always on top and every repair walks one path, so add and take cost the height:
log n. Top-k keeps a heap of only k. Code: sift down, and top-k with a PriorityQueue.

## `piles` — "Pile up" (concepts `cd-heap`, `cd-greedy`)
Several piles of beads, each pile a bead whose size and number give its count. Tap two piles to merge them:
the merge costs the size of the new pile. Go on until one pile is left. Readout: "beads moved".
Par is the optimal total (always merging the two smallest: compute it greedily and prove it by exhaustive
search over merge orders on every level with 6 piles or fewer). Fair is 1.2 x par.
Levels: [2, 3, 4], [1, 2, 3, 9], [4, 4, 4, 4, 4, 4, 4, 4] (equal piles: the balanced tree of merge sort),
[1, 1, 2, 3, 5, 8, 13], [2, 2, 3, 3, 7, 12, 20, 25].
Lesson: a bead is moved once for every merge its pile is part of, so big piles should be merged last: always
merge the two smallest. Taking the two smallest again and again is what a heap is for. Name the places it
shows up: merging k sorted lists, Huffman codes, connecting ropes. Code: PriorityQueue loop.

## `recouple` — "Recouple" (concept `cd-linked-list`)
A train of beads: each bead has one coupling to the next bead (draw it as a short link with a direction). The
player has three hands, shown as markers that can each rest on one bead. Moving a hand along a coupling is
free; a hand can only reach a bead by following couplings from a bead another hand is on, or from the front.
Re-pointing the coupling of the bead under a hand at the bead under another hand (or at nothing) costs 1.
A bead that no hand and no chain of couplings from a held bead can reach drifts away: the run is lost
(`run.fail('The rest of the train drifted away')`).
Goal: reverse the train. The find: put a hand on the next bead before cutting the coupling to it: prev, cur,
next. Par is one re-pointing per bead. Readout: "beads still facing the old way".
Levels: reverse 3; reverse 5; reverse 7; reverse only seats 2 to 5 of 7 (par by search). Last level is a
different goal: a train that may bite its own tail and cannot be marked: two runners, one stepping 1 and one
stepping 2 per tick; the player advances ticks (1 each) and says "it loops" or "it ends"; right when they meet
or the fast one runs off. Par by simulation of Floyd's method.
Lesson: with a linked list you only have what you are holding: save the next bead before you cut. Three
pointers reverse a list in one pass; a fast and a slow runner find a loop with no memory. Code: reverse.

## `overlap` — "Overlap" (concept `cd-intervals`)
Bars on a time line (each a rod with a bead at each end), in no order. Tap two bars to test them: costs 1;
if they overlap they fuse into one bar. Goal: no two bars overlap any more, then press "Nothing overlaps"
(pressing it wrongly costs 2). One more action: "Sort by start" costs ceil(n log2 n) once and lines the bars
up by start; after that only neighbors can overlap, so one pass of n - 1 tests is enough and the game knows
it: the press is accepted once every neighbor pair has been tested.
Without sorting the game is an adversary only in what it requires: every pair that has not been tested, and
is not ruled out by tested pairs, still has to be tested. Readout: "pairs not yet settled".
Par is the cheaper of the two routes for that level. Levels: 4 bars (testing pairs is cheaper), 7, 10, 14.
Last level changes the goal: "rooms": drag meetings into lanes so that no lane holds two that overlap, using
as few lanes as possible; cost is lanes used beyond the most that ever overlap at one moment (par 0).
Lesson: sort by start and overlap becomes a question between neighbors: one pass. The rooms question is a
sweep: the answer is the most meetings open at once. Code: merge intervals.

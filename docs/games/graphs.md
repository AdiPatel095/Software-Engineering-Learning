# Games: trees and graphs (track `coding`, unit `cd-trees-graphs`)

Build these five. Rules for building are in `web/GAMES.md`. `rings` and `tolls` share one engine: write it
once in `rings/` and import it from `tolls/` (a game may import another game's `logic.ts` when one person
builds both).

## `rings` — "Rings" (concept `cd-graph-traversal`)
A floor plan of square rooms with walls, and a door. Goal: write on every room the fewest steps from the
door. The door is 0. Tap a room next to a labeled room to label it: it gets 1 + the smallest label among its
labeled neighbors as known right now, and costs 1. If a room later gains a neighbor that makes a smaller
label possible, its label is stale (show it hot) and must be tapped again to fix it, 1 each time; fixes can
cascade. The level is solved when every room is labeled and none is stale.
Readout: "labels that had to be redone". Rooms are colored by label on the sunset ramp, so rings appear.
Par is rooms - 1: each room labeled exactly once, which happens only when rooms are labeled in order of
distance. Levels: an open 4 x 4 room; 5 x 5 with walls; a 6 x 6 spiral where walking greedily along the
corridor mislabels the far side; a 6 x 7 plan with two routes of different length round an obstacle.
Lesson: breadth-first search. Handle rooms in the order they were found (a queue) and the first label a room
gets is its true distance; depth-first reaches rooms by long routes first and has to redo them. Code: BFS on
a grid. Interview: shortest path in an unweighted graph is BFS; say why DFS is wrong for it.

## `tolls` — "Tolls" (concept `cd-dijkstra`)
The same floor, but stepping into a room has a price (plain 1, mud 3, water 6; show the price in the room).
The label is the cheapest total from the door. Tapping a room labels it with the cheapest way in through its
labeled neighbors as known right now; a label that later turns out too high is stale and costs 1 to redo.
Along the bottom, the rooms that could be labeled next sit on a rod in order of the label they would get:
the cheapest first. Readout: "labels that had to be redone".
Par is rooms - 1. Levels: 4 x 4 with a mud patch; 5 x 5 where the short way is expensive; 6 x 6 with a cheap
long road around mud. Last level adds one "slide" that pays you 2 for stepping in (a negative price): show
that settling the cheapest first now goes wrong, with a par found by search rather than rooms - 1.
Lesson: Dijkstra. Always settle the cheapest room not yet settled: with no negative prices nothing found
later can make it cheaper. The rod of candidates is the priority queue. Code: Dijkstra with a heap.

## `prereqs` — "Prerequisites" (concept `cd-topo-sort`)
Tasks are beads joined by "must come before" links. Goal: take every task in an order that respects the
links. Tap a bead to take it: 1 if all its prerequisites are already taken (it slides onto the done rod);
if not, it is refused and still costs 1, and the links blocking it flash.
Level 1 and 2 show only the links (a tangle on purpose): the player wastes taps tracing them. From level 3
each bead carries a number: how many of its prerequisites are still missing, updated as beads are taken.
Readout: "taps wasted". Par is the number of tasks. Levels: 5 tasks, 8 tasks (no numbers); 8 again and 12
(with numbers); last, 9 tasks containing a loop: the goal becomes "take what can be taken, then say what is
wrong": a "There is a loop" press that is right exactly when beads remain and none has a 0.
Lesson: Kahn's algorithm. Count what each task still waits for; anything at 0 is free to take; taking it
lowers its dependents. If you run out of zeros with tasks left, there is a cycle. Code: Kahn with a queue.

## `bridges` — "Bridges" (concept `cd-union-find`)
Islands (beads). A script alternates two things. "A bridge joins X and Y": the two groups become one, and the
player chooses which group's captain reports to the other's (tap one of the two captains). "Are X and Y
joined?": the player answers by walking: tapping an island steps to the island it reports to, 1 per step,
until both walks stand on captains; the answer is then given by the game (same captain or not).
Each island shows an arrow to the island it reports to; a captain reports to itself.
Readout: "longest walk to a captain".
From level 3 a walk may be "flattened" for free when it ends: every island passed is re-pointed straight at
the captain (the player turns it on once and sees later walks shorten).
Par is the steps taken with union by size and path compression, by simulation; fair is par x 1.5.
Levels: 5 islands, 4 bridges, 3 questions; 8 islands; 12 islands with flattening; 16 islands with long
scripts. Lesson: union-find. Hang the smaller group under the larger and trees stay shallow; flatten paths as
you walk them and questions become nearly free. Code: find with compression, union by size.

## `sprout` — "Sprout" (concept `cd-tree-traversal`)
A handful of visible number beads to plant, one at a time, into a search tree: smaller goes left, larger goes
right. Planting a bead walks down from the root comparing as it goes: 1 per comparison. The player's only
choice is which bead to plant next (tap it); the walk then animates.
Readout: "depth of the tree". Par is the fewest comparisons any planting order gives: plant the middle bead
first, then the middles of the halves (prove by search over all orders for 7 or fewer, and by the formula for
15). Fair is 1.3 x par.
Levels: 3 beads; 7 beads; 15 beads. Then "look them up": the tree is given already built two ways (a chain
from sorted planting, and a balanced one); a script of lookups is walked by tapping left or right at each
node, 1 per step, a wrong turn refused at 1: the same lookups cost n on the chain and log n on the bushy tree.
Last level: "in order": tap the beads of a given tree from smallest to largest; a wrong tap costs 1; the walk
left, self, right is what gets it right every time.
Lesson: a search tree is only fast if it is bushy: its cost is its depth, log n when balanced and n when it
is a chain, which is what sorted input makes of it. In-order traversal reads it back sorted. Code: insert and
in-order traversal; say that balanced trees (TreeMap) keep the depth low by rotation.

# Games: recursion, dynamic programming, greedy (track `coding`, unit `cd-dp`)

Build these five. Rules for building are in `web/GAMES.md`.

## `echoes` — "Echoes" (concept `cd-dp-1d`)
"How many ways are there to climb n steps, taking 1 or 2 at a time?" The question is a bead labeled ways(n).
Tapping an unanswered bead splits it into the two smaller questions it depends on, ways(n-1) and ways(n-2),
drawn as a tree growing downward: 1 per split. ways(0) and ways(1) answer themselves. A bead answers itself
when both its children are answered, and shows its number.
Beads asking the same question glow together when one is touched. Level 1 and 2 have no notebook: everything
has to be split (count it: 7 splits for ways(5), 20 for ways(7)). From level 3 there is a notebook, a rod
with a seat per question: the first time a question is answered it is written there by itself, and from then
on tapping any bead that asks it answers it from the notebook for free.
Readout: "questions asked more than once".
Par is the fewest splits: every split with no notebook (the count is forced), n - 1 with one.
Levels: ways(5) and ways(7) without; ways(7) and ways(12) with. Last level, no tree at all: only the notebook,
filled left to right by tapping each seat (1 each) once the two before it are known.
Lesson: the recursion asks the same few questions an exponential number of times. Remember each answer
(memoize) and the work collapses to one per distinct question; fill the table in order (tabulate) and the
recursion is gone. Code: fib three ways in a dozen lines, or climbing stairs with two variables.

## `corner` — "Corner to corner" (concept `cd-dp-2d`)
A grid with some blocked cells. Goal: how many routes lead from the top left to the bottom right, moving only
right or down. Two ways to work. "Walk a route": trace one route by tapping cells; costs its length; the
route is counted when it reaches the corner. "Fill a cell": tap a cell whose upper and left neighbors are
both known (or are walls or edges) and it takes their sum: 1 per cell. The level is solved when the corner
cell is known, or when every route has been walked.
Readout: "routes counted so far".
Par is the number of open cells (every cell filled once). Levels: 3 x 3 open (6 routes: walking them is
bearable), 4 x 4 with a wall, 5 x 6 with walls (walking is hopeless).
Then two levels on a table for two short words: "longest common subsequence". Each cell is filled by tapping
it, then choosing its rule: when the two letters match, the diagonal neighbor plus 1; when they differ, the
larger of the cell above and the cell to the left. The player taps the neighbor(s) the cell should take
from; a wrong choice is refused at 1. Par is the cell count.
Lesson: when a cell's answer depends only on a few neighbors, fill the table in an order that has the
neighbors ready, and every cell costs one step. State what the cell means before writing the rule: that is
the whole interview. Code: unique paths with obstacles, or LCS.

## `pack` — "Pack" (concept `cd-dp-knapsack`)
Items as beads: the size of the bead is its weight, its number is its value. A bag with a capacity. Goal: the
most value that fits. Levels 1 and 2 are played by hand: tap items in and out of the bag; press "This is the
best I can do"; the cost is how far the value falls short of the true best (0 is par). Level 2 is built to
trap the obvious rules (take the most valuable first; take the best value per weight first).
Levels 3 to 5 are the table: rows are "using the first k items", columns are capacities 0..C. A cell is filled
by tapping it and then the cells it should be built from: the cell above (skip the item), and the cell one row
up and the item's weight to the left (take it, plus its value); the game takes the larger. A wrong source is
refused at 1. Par is the number of cells. Keep the tables small: 4 items x capacity 6, 5 x 8.
Readout: by hand "value in the bag"; in the table "best value so far".
Lesson: 0/1 knapsack. Greedy by value or by ratio fails because a choice now changes what fits later; the
table tries both "take" and "skip" for every item and capacity, n x C work. Name the family: subset sum,
partition, coin change, each "take or skip" over a capacity. Code: the one-row version, capacity descending.

## `deadends` — "Dead ends" (concept `cd-backtracking`)
Place n queens on an n x n board so that none attacks another, one per row from the top. Tapping a square in
the next row places a queen there: 1 per placement. A square under attack is shown as such and a queen placed
on it is refused at 1. When a row has no free square, the player must lift the last queen (free) and try the
next square in that row.
Readout: "placements that had to be undone".
Par is the placements a depth-first search with pruning makes if it tries squares left to right and stops at
the first solution; fair is 1.5 x par. Prove by simulation. Levels: 4 queens, 5, 6, 8.
Last level, a different skin: choose beads from a rod of numbers to hit a target sum exactly, deciding take
or skip left to right; the running total shows; a branch is dead as soon as the total passes the target or
the beads left cannot reach it, and the board says so.
Lesson: backtracking is depth-first search over choices: make one, check it at once, and when it cannot work
undo only the last choice. Pruning early is the whole speedup. Give the template: choose, explore, un-choose.
Code: N-queens with the three boolean arrays, or subsets.

## `obvious` — "The obvious one" (concept `cd-greedy`)
Meetings as bars on a day; a room holds one at a time. Goal: fit in as many as possible. Tap a bar to keep
it; bars that clash with a kept one dim. Press "This is the most" when done. Cost is how many meetings short
of the true most (0 is par). Readout: "meetings kept".
Levels are built to trap the obvious rules, one each: starting earliest (a long early meeting blocks many),
shortest first (a short one straddles two), fewest clashes first; then a 12-meeting day where only "ends
earliest" finds the most. After each level the result names the rule that would have found it.
Two more levels on a second skin: make an amount from coins, tapping coins, using as few as possible. With
coins 1, 5, 10, 25 "largest first" works; with 1, 3, 4 and the amount 6 it does not (4 + 1 + 1 against
3 + 3). Cost is coins beyond the fewest.
Lesson: greedy takes the best-looking piece now and never looks back. It is right only when you can show that
the first greedy choice is part of some best answer (the exchange argument: ends-earliest always is). When a
choice now can spoil a better one later, as with those coins, it is dynamic programming. Code: sort by end,
then one pass.

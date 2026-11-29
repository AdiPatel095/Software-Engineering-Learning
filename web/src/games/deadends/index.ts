import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewestChoices, leftToRight, takeFirst } from './logic.ts';

export type Setup = { kind: 'queens'; n: number } | { kind: 'sum'; beads: number[]; target: number };

// Par is a clean run: every choice kept. The fair count is what the plain search spends: squares tried
// left to right (or "take" tried before "skip"), every dead end walked into and backed out of.
const queens = (n: number, goal: string, how: string, insight: string, hint?: string): Level<Setup> => ({
  id: `q${n}`,
  name: `${n} queens`,
  par: n,
  fair: leftToRight(n).placements,
  goal,
  how,
  hint,
  insight,
  setup: { kind: 'queens', n },
});

const BEADS = [9, 4, 7, 6, 2, 8, 5, 3];
const TARGET = 21;
const LOOK = 'Before you place a queen, look at the rows below it: a row left with no ring is a dead end you can see coming. Lift at once and try the next square.';

const game: GameDef<Setup> = {
  id: 'deadends',
  title: 'Dead ends',
  pitch: 'Place queens row by row and back out of dead ends.',
  track: 'coding',
  unit: 'cd-dp',
  concepts: ['cd-backtracking'],
  minutes: 9,
  counts: ['choice', 'choices'],
  aim: 'A choice is one try to place a queen, a refused one too. Lifting is free. Fewest wins.',
  levels: [
    queens(
      4,
      'Backtracking: place 4 queens on a 4 by 4 board, one per row from the top, so no two share a column or a diagonal. Back out of dead ends.',
      'Tap a square in the next row to place a queen. When a row has no free square, tap the last queen to lift it. Ends when all stand.',
      'Four queens stand. A search that tries squares left to right makes 8 placements here: its first branches are dead ends, and it backs out of each by lifting only the last queen.',
    ),
    queens(
      5,
      'Backtracking: place 5 queens on a 5 by 5 board, one per row from the top, so no two share a column or a diagonal. Back out of dead ends.',
      'Tap a square in the next row to place a queen. When a row has no free square, tap the last queen to lift it. Ends when all stand.',
      'Five queens, and trying squares left to right works at once: no row ever runs out. How much backing up a search does depends on the order it tries its choices in.',
      LOOK,
    ),
    queens(
      6,
      'Backtracking: place 6 queens on a 6 by 6 board, one per row from the top, so no two share a column or a diagonal. Back out of dead ends.',
      'Tap a square in the next row to place a queen. When a row has no free square, tap the last queen to lift it. Ends when all stand.',
      'Six queens fit in only 4 ways. Left to right takes 31 placements to find one. Without a check after every queen it would be 46,656 full boards.',
      LOOK,
    ),
    queens(
      8,
      'Backtracking: place 8 queens on an 8 by 8 board, one per row from the top, so no two share a column or a diagonal. Back out of dead ends.',
      'Tap a square in the next row to place a queen. When a row has no free square, tap the last queen to lift it. Ends when all stand.',
      'Eight queens. Left to right takes 113 placements; filling the board first and checking afterwards is 16 million boards. Checking each choice the moment it is made is what cuts the search down.',
      LOOK,
    ),
    {
      id: 'sum21',
      name: 'Take or skip to 21',
      par: fewestChoices(BEADS, TARGET)!,
      fair: takeFirst(BEADS, TARGET)!.choices,
      goal: 'Backtracking on a subset sum: from the left, take or skip each of 8 beads so the total is exactly 21. Back out of dead branches in the fewest choices.',
      how: 'Press Take or Skip for each bead in turn. When the branch is dead, press Undo to change the last choice. Ends at exactly 21.',
      aim: 'A choice is one press of Take or Skip. Undo is free. Fewest wins.',
      hint: 'Trying "take" first walks into 11 dead ends here. The total has to land on 21 exactly, so look for beads that leave a gap the later beads can fill.',
      insight: 'Take or skip, bead by bead, is the same search as the queens. The board stopped you the moment the total passed 21 or the beads left could not reach it: choose, check at once, un-choose only the last.',
      setup: { kind: 'sum', beads: BEADS, target: TARGET },
    },
  ],
  lesson: {
    name: 'Backtracking',
    principle:
      'Backtracking is depth-first search over choices: make one, check it at once, and when it cannot work undo only the last choice and try the next. Checking early is the whole speedup: a branch that is already broken is never extended.',
    interview:
      'N-queens, subsets, permutations, combination sum and word search share one template: choose, explore, un-choose. Say what a partial answer is, how you can tell it is already dead, and what you undo on the way back. The cost is the size of the pruned tree, usually still exponential: say so plainly.',
    code: `// Count the ways to place n queens, row by row.
// Three arrays: columns and diagonals in use.
int solve(int n) {
  return place(0, n, new boolean[n],
      new boolean[2 * n], new boolean[2 * n]);
}

int place(int row, int n, boolean[] col,
          boolean[] down, boolean[] up) {
  if (row == n) return 1;  // all rows filled
  int ways = 0;
  for (int c = 0; c < n; c++) {
    int d = row - c + n, u = row + c;
    // Prune at once: skip an attacked square.
    if (col[c] || down[d] || up[u]) continue;
    // choose
    col[c] = down[d] = up[u] = true;
    // explore
    ways += place(row + 1, n, col, down, up);
    // un-choose
    col[c] = down[d] = up[u] = false;
  }
  return ways;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

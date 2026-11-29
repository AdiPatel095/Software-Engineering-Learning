import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewestSteps, grid, routeLength, routes } from './logic.ts';

export type Setup = { kind: 'grid'; lines: string[]; start: 'walk' | 'fill' } | { kind: 'words'; down: string; across: string };

const onGrid = (id: string, name: string, lines: string[], start: 'walk' | 'fill', goal: string, how: string, insight: string, hint?: string): Level<Setup> => {
  const g = grid(lines);
  // Par is every needed cell filled once; the fair count is the sound, slow way: every route walked.
  return { id, name, par: fewestSteps(g), fair: routes(g) * routeLength(g), goal, how, hint, insight, setup: { kind: 'grid', lines, start } };
};

const onWords = (id: string, down: string, across: string, goal: string, how: string, insight: string): Level<Setup> => {
  const cells = down.length * across.length;
  return {
    id,
    name: `${down[0].toUpperCase()}${down.slice(1)} and ${across}`,
    par: cells,
    fair: cells + Math.ceil(cells / 4),
    goal,
    how,
    aim: 'A step is one pick of a neighbor to fill a cell from, a wrong pick included. Fewest wins.',
    hint: 'Light the two letters first. The same letter: one more than the diagonal. Different letters: the cell cannot beat its better neighbor, so it takes the larger of above and left.',
    insight,
    setup: { kind: 'words', down, across },
  };
};

const FILL_HINT = 'Switch to filling. Start in the top left cell and work along a row: a cell is ready as soon as the cell above it and the cell to its left hold a number.';

const game: GameDef<Setup> = {
  id: 'corner',
  title: 'Corner to corner',
  pitch: 'Count every route across a grid without walking them all.',
  track: 'coding',
  unit: 'cd-dp',
  concepts: ['cd-dp-2d'],
  minutes: 9,
  counts: ['step', 'steps'],
  aim: 'A step is one move of a walk, or one cell filled. Fewest wins.',
  levels: [
    onGrid(
      'open3',
      '3 by 3',
      ['...', '...', '...'],
      'walk',
      'Unique paths: count every route from the top left to the bottom right of a 3 by 3 grid, moving only right or down. Walk them, or fill in each cell\'s count.',
      'Walk a route: tap the cell right or below, until all routes are walked. Fill a cell: tap cells until the bottom right is filled.',
      'Six routes. Walking them all costs 24 steps; filling the nine cells costs 9, and every cell was only the sum of two neighbors.',
      FILL_HINT,
    ),
    onGrid(
      'wall4',
      '4 by 4, one blocked',
      ['....', '..#.', '....', '....'],
      'fill',
      'Unique paths: count every route from the top left to the bottom right of a 4 by 4 grid, moving only right or down. No route may pass the 1 blocked cell.',
      'Walk a route: tap the cell right or below, until all routes are walked. Fill a cell: tap cells until the bottom right is filled.',
      'Eleven routes for 15 steps, where walking them takes 66. A blocked cell just adds nothing to the cells beside it.',
      FILL_HINT,
    ),
    onGrid(
      'walls5',
      '5 by 6, four blocked',
      ['......', '...##.', '......', '.##...', '......'],
      'fill',
      'Unique paths: count every route from the top left to the bottom right of a grid of 5 rows and 6 columns, moving only right or down, around 4 blocked cells.',
      'Walk a route: tap the cell right or below, until all routes are walked. Fill a cell: tap cells until the bottom right is filled.',
      'Thirty-eight routes for 26 steps, where walking them takes 342. The routes multiply as the grid grows; the table only grows by its cells.',
      FILL_HINT,
    ),
    onWords(
      'sea',
      'sea',
      'east',
      'Longest common subsequence of sea and east, by a table: each cell is the diagonal plus 1 if its two letters match, else the larger of above and left.',
      'Tap an empty cell beside filled ones, then the neighbor it takes from. The next cell is held for you. Ends at the bottom right.',
      'Twelve cells, one step each, and the corner says 2: e, a. Each cell answered a smaller question, the same one asked of two beginnings, so its neighbors already held everything it needed.',
    ),
    onWords(
      'heat',
      'heat',
      'earth',
      'Longest common subsequence of heat and earth, by a table: each cell is the diagonal plus 1 if its two letters match, else the larger of above and left.',
      'Tap an empty cell beside filled ones, then the neighbor it takes from. The next cell is held for you. Ends at the bottom right.',
      'Twenty cells for heat and earth, and the corner says 3: e, a, t. Checking every subsequence of one word against the other grows exponentially; the table is rows times columns.',
    ),
  ],
  lesson: {
    name: 'Dynamic programming on a table',
    principle:
      'When a cell depends only on a few neighbors, fill the table in an order that has those neighbors ready and every cell costs one step: rows times columns in all. Say what a cell means before you write its rule: the routes that reach this cell, or the longest common subsequence of these two beginnings. Once the meaning is right, the rule is one line.',
    interview:
      'Unique paths, minimum path sum, edit distance and longest common subsequence are all this table. State what a cell means, then the recurrence, then the first row and column. The usual follow-ups are space (keep one row) and recovering the answer itself by walking back from the corner.',
    code: `// Routes from the top left to the bottom right,
// moving right or down. grid[r][c] == 1 is
// blocked. O(rows * cols).
int uniquePaths(int[][] grid) {
  int rows = grid.length, cols = grid[0].length;
  int[][] ways = new int[rows][cols];
  for (int r = 0; r < rows; r++) {
    for (int c = 0; c < cols; c++) {
      if (grid[r][c] == 1) continue;  // stays 0
      int up = r > 0 ? ways[r - 1][c] : 0;
      int left = c > 0 ? ways[r][c - 1] : 0;
      ways[r][c] = r + c == 0 ? 1 : up + left;
    }
  }
  return ways[rows - 1][cols - 1];
}

// Longest common subsequence: the same table.
// t[i][j] = a.charAt(i - 1) == b.charAt(j - 1)
//     ? t[i - 1][j - 1] + 1
//     : Math.max(t[i - 1][j], t[i][j - 1]);`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { byWalking, floor } from './logic.ts';

/** A floor as it is drawn in logic.ts: `floor(plan)` reads it. */
export type Setup = { plan: string[] };

const OPEN = [
  '+---+---+---+---+',
  '  D   .   .   . |',
  '+   +   +   +   +',
  '| .   .   .   . |',
  '+   +   +   +   +',
  '| .   .   .   . |',
  '+   +   +   +   +',
  '| .   .   .   . |',
  '+---+---+---+---+',
];

// The room beside the door is the last one reached: the only way to it is up, across and all the way back.
const WALLS = [
  '+---+---+---+---+---+',
  '| .   .   .   .   . |',
  '+   +---+---+   +   +',
  '| . | .   .   .   . |',
  '+   +   +---+---+   +',
  '| . | .   . | .   . |',
  '+   +   +   +   +   +',
  '| . | .   .   .   . |',
  '+   +---+---+   +   +',
  '  D | .   .   .   . |',
  '+---+---+---+---+---+',
];

// A spiral corridor with two holes in its walls: one under the top arm, one into the middle.
const SPIRAL = [
  '+---+---+---+---+---+---+',
  '  D   .   .   .   .   . |',
  '+---+---+---+   +---+   +',
  '| .   .   .   .   . | . |',
  '+   +---+---+---+   +   +',
  '| . | .   .   . | . | . |',
  '+   +   +---+   +   +   +',
  '| . | . | .   . | . | . |',
  '+   +   +   +---+   +   +',
  '| . | .   .   .   . | . |',
  '+   +---+---+---+---+   +',
  '| .   .   .   .   .   . |',
  '+---+---+---+---+---+---+',
];

// A solid bar across the middle: round its left end is the short way up, round its right end the long one.
const ROUND = [
  '+---+---+---+---+---+---+',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   #   #   #   #   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   D   .   .   .   . |',
  '+---+   +---+---+---+---+',
];

const HINT = 'A room gets one more than its lowest numbered neighbor at the moment you tap it. Finish every room that is 1 away before any that is 2 away, then 3, and so on outward.';

const HOW = 'Tap a room beside a numbered one: it gets one more than its lowest numbered neighbor. A number too high must be tapped again.';

// Fair is what walking depth first and mending as you go spends, held to a quarter over par.
function level(id: string, name: string, plan: string[], goal: string, insight: string): Level<Setup> {
  const f = floor(plan);
  const par = f.rooms.length - 1;
  return { id, name, n: f.rooms.length, par, fair: Math.max(par + 2, Math.min(byWalking(f), par + Math.ceil(par / 4))), goal, how: HOW, hint: HINT, insight, setup: { plan } };
}

const game: GameDef<Setup> = {
  id: 'rings',
  title: 'Rings',
  pitch: 'Write on every room how far it is from the door.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-graph-traversal'],
  minutes: 8,
  counts: ['label', 'labels'],
  aim: 'A label is one number written on a room, the first time or again. Fewest wins.',
  levels: [
    level('open', 'Open room', OPEN, 'Shortest paths in a grid: an open floor of 15 rooms and a door. Write on every room its fewest steps from the door, all right at the end.', 'Numbered outward from the door, the labels come out in rings and every room is written once: 15 rooms, 15 labels.'),
    level('walls', 'Walls', WALLS, 'Shortest paths in a grid: a floor of 24 rooms, walls between some, and a door. Write on every room its fewest steps from the door, all right at the end.', 'The room beside the door is 15 steps away. Walls only bend the rings: taken in order of distance, every room is still right the first time.'),
    level('spiral', 'Spiral', SPIRAL, 'Shortest paths in a grid: 35 rooms in a corridor that winds inward, two holes in its walls. Write on every room its fewest steps from the door, all right.', 'Follow the corridor round and the far side reads 21 where the hole in the wall makes it 5: ten labels to write again. Ring by ring, the hole is used the moment it is reached.'),
    level('round', 'Two ways round', ROUND, 'Shortest paths in a grid: 37 rooms round a solid bar, a short way and a long way. Write on every room its fewest steps from the door, all right at the end.', 'Go all the way round one end and the far side is numbered by the long route first. In order of distance the two fronts meet where the routes are equally long, and nothing is written twice.'),
  ],
  lesson: {
    name: 'Breadth-first search',
    principle:
      'Handle rooms in the order they were found, which is what a queue does, and every room 1 step away is finished before any room 2 steps away, and so on outward. The first number a room gets is then its fewest steps, so each room is written once: O(rooms + doorways). Depth-first keeps going down whatever route it is on, reaches rooms by long routes first, and has to write them again.',
    interview:
      'Shortest path when every step costs the same is BFS: grids, word ladders, fewest moves. Say why DFS is wrong for it: it finds a path, not the shortest one. Mark a cell when it goes into the queue, not when it comes out, or the same cell is queued many times.',
    code: `// Fewest steps from (sr, sc) to every open
// cell of the grid; -1 where it cannot reach.
int[][] bfs(char[][] g, int sr, int sc) {
  int R = g.length, C = g[0].length;
  int[][] dist = new int[R][C];
  for (int[] row : dist) Arrays.fill(row, -1);
  int[] dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};
  Deque<int[]> queue = new ArrayDeque<>();
  dist[sr][sc] = 0;        // mark as it goes in
  queue.add(new int[] {sr, sc});
  while (!queue.isEmpty()) {
    int[] at = queue.poll();     // oldest first
    for (int k = 0; k < 4; k++) {
      int r = at[0] + dr[k], c = at[1] + dc[k];
      if (r < 0 || c < 0 || r >= R || c >= C
          || g[r][c] == '#' || dist[r][c] >= 0)
        continue;
      dist[r][c] = dist[at[0]][at[1]] + 1;
      queue.add(new int[] {r, c});
    }
  }
  return dist;
}`,
    curves: [{ label: 'each room once', f: (n) => n - 1 }],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, graph, sweep, type Link } from './logic.ts';

export type Setup = {
  /** How many tasks. */
  n: number;
  /** [before, after]: the first must be taken before the second. */
  links: Link[];
  /** Where each task sits in the tangle, as fractions of a square field. No link runs through a bead that is not its own. */
  at: [number, number][];
  /** Each bead shows how many tasks it is still waiting for. */
  counts: boolean;
  /** The graph has a loop, and the board offers "There is a loop". */
  loop: boolean;
};

const FIVE: Pick<Setup, 'n' | 'links' | 'at'> = {
  n: 5,
  links: [[2, 0], [4, 0], [0, 3], [4, 1], [3, 1]],
  at: [[0.13, 0.51], [0.9, 0.1], [0.9, 0.58], [0.47, 0.88], [0.42, 0.11]],
};

const EIGHT: Pick<Setup, 'n' | 'links' | 'at'> = {
  n: 8,
  links: [[5, 0], [5, 3], [1, 3], [1, 6], [0, 2], [3, 2], [3, 7], [6, 7], [2, 4], [7, 4]],
  at: [[0.86, 0.68], [0.91, 0.12], [0.62, 0.91], [0.61, 0.09], [0.09, 0.87], [0.32, 0.09], [0.36, 0.67], [0.09, 0.58]],
};

const TWELVE: Pick<Setup, 'n' | 'links' | 'at'> = {
  n: 12,
  links: [[7, 0], [7, 5], [2, 5], [2, 9], [10, 9], [10, 1], [0, 3], [5, 3], [5, 11], [9, 11], [3, 6], [11, 6], [11, 8], [1, 8], [6, 4], [8, 4]],
  at: [[0.26, 0.45], [0.82, 0.54], [0.07, 0.56], [0.49, 0.27], [0.93, 0.78], [0.34, 0.07], [0.93, 0.16], [0.14, 0.13], [0.7, 0.93], [0.09, 0.8], [0.26, 0.68], [0.45, 0.81]],
};

// Five tasks can go. Then 0, 5 and 2 wait on each other in a circle, and 8 waits behind them.
const LOOP: Pick<Setup, 'n' | 'links' | 'at'> = {
  n: 9,
  links: [[3, 1], [3, 4], [6, 4], [1, 7], [4, 0], [0, 5], [5, 2], [2, 0], [5, 8], [7, 8]],
  at: [[0.63, 0.31], [0.4, 0.1], [0.09, 0.67], [0.88, 0.09], [0.91, 0.37], [0.15, 0.38], [0.91, 0.87], [0.57, 0.57], [0.62, 0.91]],
};

/** The tasks as the eye reads them: top to bottom, left to right. */
export const reading = (at: [number, number][]) => at.map((_, t) => t).sort((a, b) => at[a][1] - at[b][1] || at[a][0] - at[b][0]);

const HINT_LINKS = 'Look for a task that no link points at: it waits for nothing. Taking it takes its links away, and that frees others.';
const HINT_COUNTS = 'A task showing 0 waits for nothing. Take any of those.';

// Fair is what trial and error spends: round the tasks in reading order, tapping each, until all are gone
// (held to half over par). With the counts showing there is nothing to try, so fair is a slip or two.
function level(id: string, name: string, shape: Pick<Setup, 'n' | 'links' | 'at'>, counts: boolean, goal: string, how: string, insight: string, hint: string): Level<Setup> {
  const g = graph(shape.n, shape.links);
  const par = fewest(g);
  const loop = par !== shape.n;
  const fair = counts ? par + (loop ? 2 : 1) : Math.max(par + 1, Math.min(sweep(g, reading(shape.at)), par + Math.ceil(par / 2)));
  return { id, name, par, fair, goal, how, hint, insight, setup: { ...shape, counts, loop } };
}

const game: GameDef<Setup> = {
  id: 'prereqs',
  title: 'Prerequisites',
  pitch: 'Take every task in an order its prerequisites allow.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-topo-sort'],
  minutes: 7,
  counts: ['tap', 'taps'],
  aim: 'A tap is one tap on a task, whether it is taken or refused. Fewest wins.',
  levels: [
    level('five', '5 tasks', FIVE, false, 'A dependency graph of 5 tasks: an arrow runs from a task to one that must wait for it. Take all 5 in an order every arrow allows.', 'Tap a task to take it and it moves to the rod below; a task an arrow still points at is refused. Ends when all 5 are on the rod.', 'A task that no link points at is free to take. You found each one by following lines.', HINT_LINKS),
    level('eight', '8 tasks', EIGHT, false, 'A dependency graph of 8 tasks: an arrow runs from a task to one that must wait for it. Take all 8 in an order every arrow allows.', 'Tap a task to take it and it moves to the rod below; a task an arrow still points at is refused. Ends when all 8 are on the rod.', 'Eight tasks, ten links, and before every tap the lines had to be traced again. Asking "is this one free" cost a search each time.', HINT_LINKS),
    level('counted', '8 tasks, counted', EIGHT, true, 'A dependency graph of 8 tasks, arrows running from a task to one that waits for it. Each shows how many it still waits for. Take all 8 in a valid order.', 'Tap a task to take it and it moves to the rod below; a task still waiting is refused. Ends when all 8 are on the rod.', 'The same tangle, and nothing to trace: a 0 is free, and taking it lowers every task it points at. Keeping that count is the whole method.', HINT_COUNTS),
    level('twelve', '12 tasks', TWELVE, true, 'A dependency graph of 12 tasks, arrows running from a task to one that waits for it. Each shows how many it still waits for. Take all 12 in a valid order.', 'Tap a task to take it and it moves to the rod below; a task still waiting is refused. Ends when all 12 are on the rod.', 'Twelve tasks take twelve taps when only zeros are tapped. Each link is used once, at the moment the task it leaves is taken: the work is tasks plus links, however tangled.', HINT_COUNTS),
    { ...level('loop', 'Something is wrong', LOOP, true, 'A dependency graph of 9 tasks with a cycle in it. Take every task that can be taken, then report the cycle that blocks the rest.', 'Tap a task to take it; a task still waiting is refused. When no task left can be taken, press There is a loop to finish.', 'Five went and four were left, none of them at 0: three wait on each other in a circle, and one waits behind them. Zeros running out with tasks left is how the same method finds a cycle.', 'When tasks are left and none of them shows 0, each is waiting for another that is waiting too.'), aim: 'A tap is one tap on a task or on There is a loop, right or not. Fewest wins.' },
  ],
  lesson: {
    name: "Topological sort (Kahn's algorithm)",
    principle:
      'Keep, for every task, a count of the prerequisites it still waits for. Anything at 0 is free to take; taking it lowers the count of each task that depends on it, and those that reach 0 join the queue. Every task and every link is handled once: O(tasks + links). If the zeros run out while tasks are left, those tasks wait on each other: there is a cycle, and no order exists.',
    interview:
      'Course Schedule is exactly this: build the adjacency list and the in-degrees, queue the zeros, count what you take, and fewer than n taken means a cycle. Say that many orders can be valid, and that a PriorityQueue in place of the queue gives the smallest one. The DFS version colors nodes unvisited, visiting, done, and reverses the finish order.',
    code: `// An order that respects every {before, after}
// pair, or an empty list if there is a cycle.
List<Integer> order(int n, int[][] links) {
  List<List<Integer>> next = new ArrayList<>();
  for (int i = 0; i < n; i++)
    next.add(new ArrayList<>());
  int[] waits = new int[n];       // in-degree
  for (int[] l : links) {
    next.get(l[0]).add(l[1]);
    waits[l[1]]++;
  }
  Deque<Integer> free = new ArrayDeque<>();
  for (int i = 0; i < n; i++)
    if (waits[i] == 0) free.add(i);
  List<Integer> out = new ArrayList<>();
  while (!free.isEmpty()) {
    int u = free.poll();
    out.add(u);
    for (int v : next.get(u))
      if (--waits[v] == 0) free.add(v);
  }
  return out.size() == n ? out : List.of();
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

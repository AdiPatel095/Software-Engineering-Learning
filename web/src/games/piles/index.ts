import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { greedy } from './logic.ts';

export type Setup = { piles: number[] };

const level = (id: string, name: string, piles: number[], insight: string, goal = `Minimum cost merging, as in connecting ropes: merge ${piles.length} piles of ${piles.join(', ')} beads into one, two at a time. A merge moves every bead it joins.`, how = 'Tap a pile, then another standing pile, to merge them. The level ends when one pile is left.'): Level<Setup> => ({
  id,
  name,
  par: greedy(piles),
  fair: Math.round(greedy(piles) * 1.2),
  goal,
  how,
  hint: 'A pile is moved again in every merge it is part of from then on. Look at which piles you are carrying along, and how large they are.',
  insight,
  setup: { piles },
});

const game: GameDef<Setup> = {
  id: 'piles',
  title: 'Pile up',
  pitch: 'Merge piles into one, moving as few beads as you can.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-heap', 'cd-greedy'],
  minutes: 7,
  counts: ['bead moved', 'beads moved'],
  aim: 'Counts every bead moved, once for each merge it is part of. Fewest wins.',
  levels: [
    level('three', 'Three piles', [2, 3, 4], 'The 2 and the 3 were moved twice and the 4 once: 14 beads. Merge the 4 first and it is the one that moves twice.'),
    level('heavy', 'One heavy pile', [1, 2, 3, 9], 'The 9 waited until the end and moved once. Merged first, its nine beads would have been carried through every merge after it.'),
    level('equal', 'Eight equal piles', [4, 4, 4, 4, 4, 4, 4, 4], 'Equal piles pair off into a balanced tree: three rounds, each moving all 32 beads once. That is merge sort, and why it costs n log n.'),
    level('chain', 'Fibonacci piles', [1, 1, 2, 3, 5, 8, 13], 'Every merge made a pile just large enough to be merged next, so the tree is one long chain. The two 1s moved six times each, the 13 once: small piles deep, large ones near the top.'),
    level('mixed', 'Eight piles', [2, 2, 3, 3, 7, 12, 20, 25], 'At every step the two smallest piles were the right ones to merge. Finding the two smallest again and again is what a heap is for.'),
  ],
  lesson: {
    name: 'Greedy merging: always the two smallest',
    principle:
      'A bead is moved once for every merge its pile is part of, so the total is each pile\'s size times its depth in the tree of merges. Large piles belong near the top of that tree, which means merging them last: always merge the two smallest. Taking the two smallest again and again is what a heap is for, so the whole job is O(n log n).',
    interview:
      'The same greedy comes in several coats: the least cost to connect ropes or sticks, the best order to merge sorted files, and Huffman codes, where a pile is how often a symbol occurs and its depth is the length of its code. Be ready to say why it is safe: the two smallest piles can always be made the deepest pair of leaves without raising the cost (an exchange argument). Merging k sorted lists uses a heap too, but to hold one head per list.',
    code: `// The least it costs to merge all the piles into
// one: always merge the two smallest. O(n log n).
long mergeCost(int[] piles) {
  var heap = new PriorityQueue<Long>();
  for (int p : piles) heap.offer((long) p);
  long cost = 0;
  while (heap.size() > 1) {
    long merged = heap.poll() + heap.poll();
    cost += merged;   // all of it moves once
    heap.offer(merged);
  }
  return cost;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

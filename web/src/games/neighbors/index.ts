import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, type Rule } from './logic.ts';

export type Setup = { beads: number[]; rule: Rule };

const level = (id: string, name: string, beads: number[], rule: Rule, insight: string, slack = 2): Level<Setup> => ({
  id,
  name,
  par: fewest(beads, rule),
  fair: fewest(beads, rule) + slack,
  goal: rule === 'neighbors' ? `Sort an array of ${beads.length} beads, smallest first, by adjacent swaps only: a bead can trade places only with the one beside it.` : `Sort an array of ${beads.length} beads, smallest first. Any two beads may swap places, side by side or far apart.`,
  how: rule === 'neighbors' ? 'Drag a bead past the one beside it, or tap one and then its neighbor, to swap them. Ends when the rod is in order.' : 'Tap a bead, then any other, to swap them. The level ends when the rod is in order, smallest on the left.',
  hint: rule === 'neighbors' ? 'Watch the count of pairs out of order. A swap that brings it down by one is never wasted.' : 'Send a bead straight to the seat it belongs in. Whatever was sitting there comes back to you.',
  insight,
  setup: { beads, rule },
});

const game: GameDef<Setup> = {
  id: 'neighbors',
  title: 'Neighbors',
  pitch: 'Sort a rod when a bead can only trade places with the one beside it.',
  track: 'coding',
  unit: 'cd-foundations',
  concepts: ['cd-big-o'],
  order: 2,
  minutes: 7,
  counts: ['swap', 'swaps'],
  aim: 'A swap is two beads trading places. Fewest wins.',
  levels: [
    level('four', 'Four beads', [2, 1, 4, 3], 'neighbors', 'Two pairs were out of order, and each swap fixed exactly one of them.'),
    level('backwards', 'Backwards', [5, 4, 3, 2, 1], 'neighbors', 'Backwards, every pair is out of order: 5 x 4 / 2 = 10 pairs, so 10 swaps. Double the rod and that count quadruples.'),
    level('nearly', 'Nearly there', [1, 2, 4, 3, 5, 7, 6], 'neighbors', 'Seven beads, two swaps. The cost is the disorder, not the length: that is why insertion sort flies on input that is almost sorted.'),
    level('shuffled', 'Shuffled', [4, 1, 6, 2, 7, 3, 5], 'neighbors', 'Eight pairs out of order, eight swaps. No order of swapping neighbors could have done it in seven.'),
    level('far', 'Any two, backwards', [7, 6, 5, 4, 3, 2, 1], 'any', 'Backwards costs 21 neighbor swaps and 3 long ones. A far swap can fix many out-of-order pairs at once: what is cheap changes what is best.', 1),
    level('home', 'Any two, shuffled', [3, 7, 1, 6, 2, 4, 5], 'any', 'Every long swap can send at least one bead home for good, so n beads never need more than n - 1. That is selection sort: few swaps, paid for in comparisons.', 1),
  ],
  lesson: {
    name: 'Why bubble and insertion sort are quadratic',
    principle:
      'Swapping neighbors fixes exactly one out-of-order pair, never more. A rod in reverse has n(n-1)/2 such pairs, so any sort that only trades neighbors is quadratic in the worst case. The same count explains the best case: a nearly sorted rod has few pairs out of order, so insertion sort finishes it almost for free.',
    interview:
      'The count is called inversions. It is why insertion sort is the right call for small or nearly sorted input, and why library sorts fall back to it. Counting inversions in O(n log n) with a merge sort is a classic follow-up.',
    code: `// Insertion sort: walk each value left past everything bigger.
// Every step left is one neighbor swap, so the work is
// n + (pairs out of order): n for sorted input, n^2 for reversed.
void insertionSort(int[] a) {
  for (int i = 1; i < a.length; i++) {
    int v = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > v) {
      a[j + 1] = a[j];   // shift the bigger one right
      j--;
    }
    a[j + 1] = v;
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

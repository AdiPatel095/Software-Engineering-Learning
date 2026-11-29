import { lazy } from '../../ui/view.ts';

import type { GameDef } from '../types.ts';
import { floorFor, log2Factorial, mergeWorst } from './logic.ts';

export type Setup = { n: number };

const INSIGHTS: Record<number, string> = {
  3: 'Three beads can lie in 6 orders. A weighing rules out half at best: 6, 3, 2, 1. Three weighings, and no way around it.',
  4: '24 orders, and four weighings can tell at most 16 apart. That is why the fifth was forced.',
  5: '120 orders need 7 halvings, because 2 to the 7th is 128. The scale always kept the bigger half: you were playing the worst case the whole time.',
  6: '720 orders, 10 weighings. Weighing every pair would have cost 15.',
  7: '5,040 orders, 13 weighings. Every pair would have cost 21. The gap keeps widening as the row grows.',
};

const game: GameDef<Setup> = {
  id: 'weigh',
  title: 'Weigh in',
  pitch: 'Put beads in order when all you can do is weigh two.',
  track: 'coding',
  unit: 'cd-foundations',
  concepts: ['cd-big-o'],
  order: 1,
  minutes: 9,
  counts: ['weighing', 'weighings'],
  aim: 'A weighing is one comparison of two beads, even one you could have worked out. Fewest wins.',
  levels: [3, 4, 5, 6, 7].map((n) => ({
    id: `n${n}`,
    name: `${n} beads`,
    n,
    par: floorFor(n),
    fair: Math.max(floorFor(n), mergeWorst(n)),
    goal: `Comparison sorting: find the order of ${n} beads of hidden weight, lightest to heaviest, with a scale that weighs two. It answers in the worst way for you.`,
    how: 'Tap one bead, then another, to put the two on the scale. The level ends when only one order is still possible.',
    hint: 'Pick one bead and read the numbers under the others: each is how many orders the worst answer would leave. Smaller is a better question.',
    insight: INSIGHTS[n],
    setup: { n },
  })),
  lesson: {
    name: 'Why sorting costs n log n',
    principle:
      'A scale answers one yes-or-no question, so a weighing can at best halve the orders still possible. n beads can lie in n! orders, so any method needs at least log2(n!) weighings in the worst case, and that grows like n log n. Merge sort and heapsort sit on that floor. Nothing that only compares can go under it.',
    interview:
      'When you call a sort O(n log n), this is why a comparison sort cannot do better. Going under it takes knowing something about the values themselves, the way counting sort and radix sort do.',
    code: `// Merge sort: split evenly, sort the halves, merge.
// Each level of splitting costs n comparisons at most,
// and there are log2(n) levels.
void sort(int[] a, int lo, int hi) {       // [lo, hi)
  if (hi - lo < 2) return;
  int mid = (lo + hi) >>> 1;
  sort(a, lo, mid);
  sort(a, mid, hi);
  int[] out = new int[hi - lo];
  int i = lo, j = mid, k = 0;
  while (i < mid && j < hi)
    out[k++] = a[i] <= a[j] ? a[i++] : a[j++];
  while (i < mid) out[k++] = a[i++];
  while (j < hi) out[k++] = a[j++];
  System.arraycopy(out, 0, a, lo, out.length);
}`,
    curves: [
      { label: 'every pair', f: (n) => (n * (n - 1)) / 2 },
      { label: 'log2(n!)', f: log2Factorial },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

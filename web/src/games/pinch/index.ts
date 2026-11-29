import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { walk } from './logic.ts';

export type Setup = { beads: number[]; target: number };

const HINT = 'The rod is in order. Too heavy: move the right hand in, to a smaller bead. Too light: move the left hand in, to a bigger one.';

function level(id: string, name: string, beads: number[], target: number, insight: string, chart = true): Level<Setup> {
  const { steps, pair } = walk(beads, target);
  return {
    id,
    name,
    n: chart ? beads.length : undefined,
    par: steps,
    fair: steps + 2,
    goal: pair
      ? `Two sum on a sorted array: find two beads that add up to ${target}. Two hands start on the end beads, and a beam weighs their sum against ${target}.`
      : `Two sum on a sorted array where no two beads add up to ${target}. Prove it by ruling out every pair. A beam weighs the two held beads against ${target}.`,
    how: pair
      ? 'Drag a hand along the rod, or press the keys under left hand and right hand. The level ends when the hands rest on the pair.'
      : 'Drag a hand along the rod, or press the keys under left hand and right hand. Ends when the hands meet with no pair left.',
    hint: HINT,
    insight,
    setup: { beads, target },
  };
}

const game: GameDef<Setup> = {
  id: 'pinch',
  title: 'Pinch',
  pitch: 'Close two hands on the pair that makes the sum.',
  track: 'coding',
  unit: 'cd-arrays',
  concepts: ['cd-two-pointers'],
  minutes: 6,
  counts: ['step', 'steps'],
  aim: 'A step is one hand moved one seat. Fewest wins.',
  levels: [
    level('n6', '6 beads', [1, 3, 8, 11, 12, 17], 19, 'Six beads make 15 pairs, and following the beam weighs 5 of them. Each of those steps throws out a bead together with every pair it is in.'),
    level('n8', '8 beads', [2, 5, 12, 17, 18, 21, 24, 26], 30, '28 pairs, 5 steps. Too heavy means the right bead is too big even for the smallest bead still in play, so it can go. Too light means the left bead can go.'),
    level('n10', '10 beads', [7, 12, 16, 20, 22, 26, 29, 33, 38, 40], 51, '45 pairs, 7 steps. Which hand moves is never a guess: the beam names it.'),
    level('n12', '12 beads', [1, 2, 13, 16, 25, 26, 28, 32, 35, 41, 43, 47], 58, '66 pairs, 9 steps. Twelve beads can never take more than 11, because every step that follows the beam discards a bead for good.'),
    level('none', 'No pair', [2, 8, 10, 12, 19, 24, 31, 32, 36, 39], 45, 'Nine steps to be sure that no two of the ten beads make 45. Every step that followed the beam ruled out a whole row of pairs, so when the hands met there was nothing left to check.', false),
  ],
  lesson: {
    name: 'Two pointers',
    principle:
      'On a sorted rod the sum tells you which hand to move. Too heavy: the right bead is too big for every bead still in play, so it can go. Too light: the left bead is too small, so it can go. Every move discards a bead for good, so n−1 moves stand in for all n(n−1)/2 pairs.',
    interview:
      'Say the invariant aloud: no pair that uses a discarded bead can make the target. The same pinch drives 3-sum (sort, fix one bead, pinch the rest), container with most water (move the shorter wall) and partitioning, as in the Dutch flag and quicksort. It needs sorted input, or some other reason a move can never throw the answer away. On unsorted data with no time to sort, reach for a hash map.',
    code: `// Two sum on a sorted array:
// O(n) time, O(1) extra space.
int[] twoSum(int[] a, int target) {
  int lo = 0, hi = a.length - 1;
  while (lo < hi) {
    int sum = a[lo] + a[hi];
    if (sum == target)
      return new int[] {lo, hi};
    if (sum < target) lo++;   // a[lo] is spent
    else hi--;                // a[hi] is spent
  }
  return null;                // the hands met
}`,
    curves: [
      { label: 'every pair', f: (n) => (n * (n - 1)) / 2 },
      { label: 'the pinch', f: (n) => n - 1 },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { slide, type Strip } from './logic.ts';

export type Setup = { strip: Strip };

function level(id: string, name: string, strip: Strip, insight: string, chart = false): Level<Setup> {
  const n = strip.beads.length;
  const par = slide(strip).moves.length;
  const clean = strip.kind === 'clean';
  return {
    id,
    name,
    n: chart ? n : undefined,
    par,
    fair: par + Math.ceil(n / 2),
    goal: clean
      ? `Longest substring without repeats: in a strip of ${n} lettered beads, find the longest stretch with no letter twice. Pass the window over the whole strip.`
      : `Shortest subarray with sum at least ${strip.need}: in a strip of ${n} positive numbers, find the shortest stretch that adds up to ${strip.need} or more.`,
    how: 'Drag an edge, or press the arrows by left edge and right edge. With the right edge on the last bead, press That is the best.',
    hint: clean
      ? 'Take beads in on the right until a color repeats, then let beads go on the left until none does. It is the best once the right edge is on the last bead and nothing repeats.'
      : `Take beads in on the right until the sum reaches ${strip.need}, then let beads go on the left until it drops under. It is the best once the right edge is on the last bead and the sum is under ${strip.need}.`,
    insight,
    setup: { strip },
  };
}

const game: GameDef<Setup> = {
  id: 'window',
  title: 'Window',
  pitch: 'Slide a frame along a strip to find the best stretch.',
  track: 'coding',
  unit: 'cd-arrays',
  concepts: ['cd-sliding-window'],
  minutes: 9,
  counts: ['step', 'steps'],
  aim: 'A step is one edge moved one seat. A wrong That is the best adds 2. Fewest wins.',
  levels: [
    level('c6', '6 beads', { kind: 'clean', beads: [0, 1, 0, 2, 3, 2] }, 'Six beads, 10 steps. The right edge took every bead in once and the left edge let go of four: neither ever had to move back.', true),
    level('c9', '9 beads', { kind: 'clean', beads: [1, 4, 1, 0, 4, 3, 2, 3, 1] }, 'Nine beads, 15 steps. The longest stretch sat in the middle and the window ended somewhere else, which is why the best found so far has to be kept.', true),
    level('c12', '12 beads', { kind: 'clean', beads: [0, 1, 3, 4, 4, 1, 0, 3, 2, 1, 3, 2] }, 'Twelve beads, 21 steps, and never more than 24: each edge crosses the strip once. Trying every stretch would mean looking at 78 of them.', true),
    level('s9', 'Sum to 12', { kind: 'sum', beads: [4, 4, 6, 3, 6, 9, 1, 9, 2], need: 12 }, 'The same window with the rule turned around: take beads in until the sum is enough, then let go while it still is. Nine beads, 16 steps.'),
    level('s12', 'Sum to 20', { kind: 'sum', beads: [5, 3, 2, 8, 9, 5, 1, 7, 5, 3, 1, 5], need: 20 }, 'Twelve beads, 20 steps. It works because a bead taken in can only raise the sum and a bead let go can only lower it. With negative numbers that is no longer true and the window fails: use prefix sums.'),
  ],
  lesson: {
    name: 'Sliding window',
    principle:
      'A stretch is a left edge and a right edge. Take beads in on the right; when the window breaks the rule, let beads go on the left until it holds again. Neither edge ever has to move back, so both cross the strip once: at most 2n steps, where trying every stretch means n(n+1)/2 of them.',
    interview:
      'Reach for it when the question says longest, shortest or count of a contiguous stretch. It applies when the property changes one way as an edge moves: a longer window can only gain repeats, and a longer window of positive numbers can only gain sum. With negative numbers a sum no longer does that, so use prefix sums and a hash map. Say what the window holds (a set, a count map, a running sum) and when each edge moves.',
    code: `int longestNoRepeat(String s) {
  int[] count = new int[128];
  int best = 0, l = 0;
  for (int r = 0; r < s.length(); r++) {
    char c = s.charAt(r);
    count[c]++;                  // take one in
    while (count[c] > 1)         // c repeats:
      count[s.charAt(l++)]--;    // let one go
    best = Math.max(best, r - l + 1);
  }
  return best;
}

int shortestAtLeast(int[] a, int need) {
  int best = a.length + 1, sum = 0, l = 0;
  for (int r = 0; r < a.length; r++) {
    sum += a[r];             // positives only
    while (sum >= need) {
      best = Math.min(best, r - l + 1);
      sum -= a[l++];
    }
  }
  return best > a.length ? 0 : best;
}`,
    curves: [
      { label: 'every stretch', f: (n) => (n * (n + 1)) / 2 },
      { label: 'the window', f: (n) => 2 * n },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, type Question } from './logic.ts';

export type Setup = { beads: number[]; questions: Question[] };

/** Questions are written with seats counted from 1, as the board names them. */
const seats = (list: [number, number][]): Question[] => list.map(([from, to]) => [from - 1, to - 1]);

function level(id: string, name: string, beads: number[], asked: [number, number][], insight: string): Level<Setup> {
  const questions = seats(asked);
  const par = fewest(beads.length, questions).cost;
  return {
    id,
    name,
    n: questions.length,
    par,
    fair: par + beads.length,
    goal: `Range sum queries on an array of ${beads.length} numbers: answer ${questions.length === 1 ? '1 question, the sum' : `${questions.length} questions, each the sum`} of a stretch of seats, in the fewest reads and writes.`,
    how: 'Tap beads into the sum until it holds only the asked seats. Or write running totals below and tap them: a second is taken away.',
    hint: 'A range is the total at its last seat minus the total just before its first seat. Before writing anything, count what the questions would cost read bead by bead.',
    insight,
    setup: { beads, questions },
  };
}

const game: GameDef<Setup> = {
  id: 'running',
  title: 'Running total',
  pitch: 'Answer many "what does this stretch add up to" questions cheaply.',
  track: 'coding',
  unit: 'cd-arrays',
  concepts: ['cd-prefix-sums'],
  minutes: 7,
  counts: ['read or write', 'reads and writes'],
  aim: 'A read is one bead or total tapped into the sum; a write is one total written. Fewest wins.',
  levels: [
    level('q1', '1 question', [3, 1, 4, 1, 5, 9, 2, 6], [[3, 6]], 'One question, 4 beads read. Writing totals first costs 6 writes and 2 reads for the same answer: precomputing is a loss when nothing is asked twice.'),
    level('q3', '3 questions', [2, 7, 1, 8, 2, 8, 1, 8], [[2, 5], [4, 8], [1, 3]], 'Read bead by bead, the three ranges cost 12. Writing the 8 totals first costs 13: three questions do not quite pay for the rod.'),
    level(
      'q8',
      '8 questions',
      [5, 2, 6, 1, 4, 3, 7, 2],
      [[1, 8], [2, 7], [1, 6], [3, 8], [2, 8], [1, 7], [3, 7], [2, 6]],
      'Eight questions cost 21 with the totals: 8 writes once, then two reads a question, or one when the range starts at the first seat. Read bead by bead they cost 50.',
    ),
    level(
      'q12',
      '12 questions',
      [4, 9, 2, 7, 3, 8, 1, 6],
      [[1, 8], [4, 4], [2, 6], [5, 8], [7, 7], [1, 5], [3, 8], [2, 2], [4, 7], [1, 3], [6, 8], [2, 8]],
      'Twelve questions for 26, against 48 read bead by bead. The three questions about a single seat were still cheaper read directly: one read beats two.',
    ),
  ],
  lesson: {
    name: 'Prefix sums',
    principle:
      'Precompute once, answer many. Write the running total at every seat and any range is the difference of two of them: the total at its last seat minus the total just before its first. That costs n once and two reads a question, so it only pays when there are enough questions.',
    interview:
      'Offer it when the same array is asked many range questions, or when you see "subarray sum". Keep one extra slot so that prefix[0] is 0: the range i..j is then prefix[j + 1] - prefix[i], with no special case at the left end. Counting earlier prefixes in a hash map answers "how many stretches sum to k" in one pass, negative numbers included. For a single question, just add the range up.',
    code: `// Range sums: O(n) once, O(1) a question.
int[] prefix(int[] a) {
  int[] p = new int[a.length + 1];  // p[0] = 0
  for (int i = 0; i < a.length; i++)
    p[i + 1] = p[i] + a[i];
  return p;
}
int rangeSum(int[] p, int i, int j) {
  return p[j + 1] - p[i];         // seats i..j
}

// How many stretches sum to k: count the
// earlier prefixes equal to sum - k.
int stretches(int[] a, int k) {
  Map<Integer, Integer> seen = new HashMap<>();
  seen.put(0, 1);
  int sum = 0, count = 0;
  for (int x : a) {
    sum += x;
    count += seen.getOrDefault(sum - k, 0);
    seen.merge(sum, 1, Integer::sum);
  }
  return count;
}`,
    curves: [
      { label: '5 reads each', f: (q) => 5 * q },
      { label: '8 + 2 each', f: (q) => 8 + 2 * q },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

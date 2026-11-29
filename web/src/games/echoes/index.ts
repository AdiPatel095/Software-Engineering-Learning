import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, type Mode } from './logic.ts';

export type Setup = { n: number; mode: Mode };

const level = (id: string, name: string, n: number, mode: Mode, goal: string, how: string, insight: string, more: { slack?: number; hint?: string; chart?: boolean; aim?: string } = {}): Level<Setup> => ({
  id,
  name,
  n: more.chart ? n : undefined,
  par: fewest(n, mode),
  fair: fewest(n, mode) + (more.slack ?? 0),
  goal,
  how,
  aim: more.aim,
  hint: more.hint,
  insight,
  setup: { n, mode },
});

const HINT = 'If another bead asking the same question is already being worked out, finish that one first. Its answer lands in the notebook and the twin costs nothing.';
const SQRT5 = Math.sqrt(5);

const game: GameDef<Setup> = {
  id: 'echoes',
  title: 'Echoes',
  pitch: 'Answer one big question that keeps asking the same small ones.',
  track: 'coding',
  unit: 'cd-dp',
  concepts: ['cd-dp-1d'],
  minutes: 8,
  counts: ['sum', 'sums'],
  aim: 'A sum is one question split into the two smaller ones it adds up. Fewest wins.',
  levels: [
    level(
      'w5',
      '5 steps',
      5,
      'bare',
      'Climbing stairs by plain recursion: count the ways up 5 steps, 1 or 2 at a time. ways(5) is ways(4) plus ways(3). Answer the top question.',
      'Tap a bead to split its question into the two smaller ones; 0 and 1 answer themselves. Ends when the top bead holds its answer.',
      'Seven sums to learn that ways(5) is 8, and three of them were repeats: ways(3) was worked out twice and ways(2) three times.',
      { chart: true },
    ),
    level(
      'w7',
      '7 steps',
      7,
      'bare',
      'Climbing stairs by plain recursion: count the ways up 7 steps, 1 or 2 at a time. ways(7) is ways(6) plus ways(5). Answer the top question.',
      'Tap a bead to split its question into the two smaller ones; 0 and 1 answer themselves. Ends when the top bead holds its answer.',
      'Two more steps and the sums went from 7 to 20. Only six different questions needed a sum; the other 14 were echoes. Each extra step multiplies the work by about 1.6.',
      { chart: true },
    ),
    level(
      'w7book',
      '7 steps, with a notebook',
      7,
      'book',
      'Climbing stairs, 7 steps, 1 or 2 at a time, by recursion with a notebook (a memo): each answer is written there the first time it is found. Answer ways(7).',
      'Tap a bead to split its question, or to read its answer free when the notebook holds it. Ends when the top bead holds its answer.',
      'Six sums where there were 20: one for each different question. Every echo was read from the notebook.',
      { slack: 3, hint: HINT },
    ),
    level(
      'w12book',
      '12 steps, with a notebook',
      12,
      'book',
      'Climbing stairs, 12 steps, 1 or 2 at a time, by recursion with a notebook (a memo): each answer is written there the first time it is found. Answer ways(12).',
      'Tap a bead to split its question, or to read its answer free when the notebook holds it. Ends when the top bead holds its answer.',
      'Eleven sums for ways(12), where the bare tree needs 232. Remembering each answer the first time it is found is memoization: the work is one sum per different question.',
      { slack: 6, hint: HINT, chart: true },
    ),
    level(
      'w20table',
      '20 steps, no tree',
      20,
      'table',
      'Climbing stairs, 20 steps, 1 or 2 at a time, with no tree: a table where each seat is the sum of the two before it. Fill it up to ways(20).',
      'Tap an empty seat once the two before it are filled; it fills itself. Seats 0 and 1 hold 1 already. Ends when seat 20 is filled.',
      'Nineteen sums for ways(20), where the bare tree needs 10,945. Filling the notebook in order is tabulation, and since each sum only looks at the last two answers, two variables are enough.',
      { aim: 'A sum is one seat filled from the two before it. Fewest wins.' },
    ),
  ],
  lesson: {
    name: 'Memoization and tabulation',
    principle:
      'The recursion for ways(n) asks the same few questions an exponential number of times. Write each answer down the first time it is found (memoize) and the work collapses to one sum per different question. Fill the table in order from the smallest question up (tabulate) and the recursion is gone.',
    interview:
      'Climbing stairs, house robber, decode ways and coin change all have this shape. Say what the state means, write the recurrence, then point out that there are only n different states, so a memo or a table makes it O(n). When each state only looks back a fixed distance, keep just those few values and the space drops to O(1).',
    code: `// Bare recursion: about 1.6^n calls.
int ways(int n) {
  return n < 2 ? 1 : ways(n - 1) + ways(n - 2);
}

// Memoized: each question is worked out once.
int ways(int n, int[] memo) {
  if (n < 2) return 1;
  if (memo[n] == 0)
    memo[n] = ways(n - 1, memo)
            + ways(n - 2, memo);
  return memo[n];
}

// Tabulated, keeping only the last two answers:
// O(n) time, O(1) space.
int waysTable(int n) {
  int before = 1, last = 1;  // ways(0), ways(1)
  for (int i = 2; i <= n; i++) {
    int next = before + last;
    before = last;
    last = next;
  }
  return last;
}`,
    curves: [
      // ways(n) - 1, drawn between whole numbers with the closed form.
      { label: 'no notebook', f: (n) => ((1 + SQRT5) / 2) ** (n + 1) / SQRT5 - 1 },
      { label: 'notebook', f: (n) => n - 1 },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

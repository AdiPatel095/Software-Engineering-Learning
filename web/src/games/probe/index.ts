import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { parOf, type Method } from './logic.ts';

export type Setup = {
  method: Method;
  /** The method as printed, one entry per line, numbered from 1. */
  code: string[];
  /** The failing test, shown until the failure is on screen. */
  test: string;
  failure: string;
  wrong: number[];
  vars: string[];
  /** Level 4: show under each boxed value whether it is the cached object. */
  boxed?: boolean;
};

const level = (id: string, name: string, insight: string, setup: Setup): Level<Setup> => {
  const par = parOf(setup.method, setup.code.length);
  return {
    id,
    name,
    par,
    fair: par + 3,
    goal: `A Java method fails its test: ${setup.test}. Debug it: trace it until the failure shows, then point at a line at fault.`,
    how: 'Press Step, or tap a line and press Run to here. Once the failure shows, tap the faulty line and press This line is wrong.',
    hint: 'Say what each variable should be before you step. The bug is on the first line where one of them is not.',
    insight,
    setup,
  };
};

const game: GameDef<Setup> = {
  id: 'probe',
  title: 'Trace it',
  pitch: 'Run a failing method by hand and point at the line that is wrong.',
  track: 'coding',
  unit: 'cd-practical',
  concepts: ['cd-debugging-round'],
  minutes: 8,
  counts: ['step', 'steps'],
  aim: 'A step is one press of Step or Run to here. Accusing a line that is right adds 3. Fewest wins.',
  levels: [
    level('last', 'One short', 'i stopped at 1, so a[2] was never added. The bound a.length − 1 is right for the last index and wrong as a loop limit with <.', {
      method: 'sum',
      code: ['int sum(int[] a) {', '  int s = 0;', '  for (int i = 0; i < a.length - 1; i++)', '    s += a[i];', '  return s;', '}'],
      test: 'sum([2, 4, 6]) should be 12',
      failure: 'It returned 6.',
      wrong: [3],
      vars: ['i', 's'],
    }),
    level('round', 'Round and round', 'With lo at 2 and hi at 3 the midpoint is 2 again, so lo = mid changes nothing. The range has to shrink every time: lo = mid + 1.', {
      method: 'find',
      code: ['int find(int[] a, int t) {', '  int lo = 0, hi = a.length - 1;', '  while (lo < hi) {', '    int mid = lo + (hi - lo) / 2;', '    if (a[mid] < t) lo = mid;', '    else hi = mid;', '  }', '  return lo;', '}'],
      test: 'find([1, 3, 5, 7], 7) should be 3',
      failure: 'It is going round with the same values.',
      wrong: [5],
      vars: ['lo', 'hi', 'mid'],
    }),
    level('big', 'Too big', 'Four billion does not fit in an int, so s wrapped to −294,967,296. The sum and the return type have to be long.', {
      method: 'total',
      code: ['int total(int[] a) {', '  int s = 0;', '  for (int x : a) s += x;', '  return s;', '}'],
      test: 'total([2000000000, 2000000000]) should be 4000000000',
      failure: 's went negative.',
      wrong: [1, 2],
      vars: ['x', 's'],
    }),
    level('boxed', 'The same, twice', 'Both lists held 200, in two different Integer objects, and != compared the objects. Above 127 that is always true. Use equals.', {
      method: 'same',
      code: ['boolean same(List<Integer> a,', '             List<Integer> b) {', '  for (int i = 0; i < a.size(); i++)', '    if (a.get(i) != b.get(i))', '      return false;', '  return true;', '}'],
      test: 'same([5, 200], [5, 200]) should be true',
      failure: 'It returned false.',
      wrong: [4],
      vars: ['i', 'a.get(i)', 'b.get(i)'],
      boxed: true,
    }),
  ],
  lesson: {
    name: 'Debugging by narrowing',
    principle:
      'Make it fail with the smallest input, say what every variable should hold, and find the first line where one of them does not. Reading the whole method hoping to spot the bug is slower and looks worse than tracing it.',
    interview:
      'In a debugging round, talk through the trace: this is the input, this is what I expect here, this is what I see. Name the class of bug when you find it (off by one, a loop that does not shrink, overflow, comparing objects with ==), fix the one line, and run the failing case again.',
    code: `// 1. Reproduce: the smallest failing input
// 2. Expect: what should each variable be?
// 3. Trace: step until one is not
// 4. Fix that line, then rerun the test

// The usual suspects
// i < n - 1        misses the last element
// lo = mid         a range that never shrinks
// int sum          wraps past 2.1 billion
// a.get(i) != b    compares objects, not values`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

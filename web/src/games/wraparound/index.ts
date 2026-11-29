import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { boxLines, byteLines, label, midLines, smallLines, stringLines, type Setup, type Tick } from './logic.ts';

export type { Setup } from './logic.ts';

const plain = (values: number[]): Tick[] => values.map((value) => ({ label: label(value), value }));

const level = (id: string, name: string, goal: string, how: string, insight: string, setup: Setup): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: 1,
  goal,
  how,
  hint: 'Work the line out on paper first, then ask: can this number leave its range, and are these two names one object?',
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'wraparound',
  title: 'Wrap around',
  pitch: 'Say what each line of Java does before the machine does it.',
  track: 'coding',
  unit: 'cd-foundations',
  concepts: ['cd-java-pitfalls'],
  minutes: 8,
  counts: ['wrong call', 'wrong calls'],
  aim: 'Counts every marked line whose result you called wrong. None is perfect.',
  levels: [
    level(
      'byte',
      'A byte',
      'Java integer types: a byte b starts at 100. Before each of the 3 marked lines runs, predict the value b holds after it.',
      'A marked line ends in a small ring: tap the value you expect on the ring, then press Run the line. Ends after the last line.',
      '127 + 1 came out as −128, and nothing warned you. A byte is a ring of 256 values. An int is the same ring with about 4.3 billion.',
      { control: 'ring', ticks: plain([-128, -100, -28, 0, 28, 100, 127]), lines: byteLines(), start: 100 },
    ),
    level(
      'mid',
      'The midpoint',
      'Java int arithmetic in a binary search: lo is 1.5 billion and hi 2 billion. Before each of the 3 marked lines runs, predict the value it gives.',
      'A marked line ends in a small ring: tap the value you expect on the ring, then press Run the line. Ends after the last line.',
      'lo + hi went past the top of the ring and came back negative, so the midpoint was negative too. lo + (hi − lo) / 2 never leaves the range. Write the midpoint that way every time.',
      {
        control: 'ring',
        ticks: [
          { label: 'min', value: -2147483648 },
          { label: '−0.79 bn', value: -794967296 },
          { label: '−0.40 bn', value: -397483648 },
          { label: '0', value: 0 },
          { label: '1.5 bn', value: 1500000000 },
          { label: '1.75 bn', value: 1750000000 },
          { label: 'max', value: 2147483647 },
        ],
        lines: midLines(),
        start: 1500000000,
      },
    ),
    level(
      'small',
      'Small print',
      'Java integer division and remainder: before each of the 4 marked lines runs, predict the int value it gives.',
      'A marked line ends in a small ring: tap the value you expect on the rod, then press Run the line. Ends after the last line.',
      'Division cuts toward zero, and % keeps the sign of its left side, so −7 % 3 is −1. Math.floorMod gives the 2 you wanted for an index.',
      { control: 'rod', ticks: plain([-4, -3, -2, -1, 0, 1, 2, 3]), lines: smallLines() },
    ),
    level(
      'strings',
      'Strings',
      'Java String comparison: before each of the 3 marked lines runs, predict whether it is true or false.',
      'A marked line ends in a small ring: tap true or false, then press Run the line. Other lines just run. Ends after the last.',
      '== asks whether two names point at one object. equals asks whether what is inside matches. For Strings you nearly always mean equals.',
      { control: 'truth', ticks: [], lines: stringLines() },
    ),
    level(
      'boxes',
      'Boxes',
      'Java boxed Integer comparison: before each of the 3 marked lines runs, predict whether it is true or false.',
      'A marked line ends in a small ring: tap true or false, then press Run the line. Other lines just run. Ends after the last.',
      'Boxing hands out one shared object for each value from −128 to 127 and a new one above that. So == on Integers passes your small example and fails the big test.',
      { control: 'truth', ticks: [], lines: boxLines() },
    ),
  ],
  lesson: {
    name: "Java's quiet traps",
    principle:
      'An int is a ring: one past the largest value is the smallest, and nothing warns you. == on objects asks whether two names point at one object, and boxing shares small Integers, so the bug hides until the numbers get big. Division cuts toward zero, and % keeps the sign of its left side.',
    interview:
      'Say three checks aloud in your test step. Can a sum or a product pass 2.1 billion: use long. Am I comparing objects with ==: use equals. Can anything be negative: use floorMod. Catching your own overflow before the interviewer does is a strong signal.',
    code: `// A midpoint that cannot overflow
int mid = lo + (hi - lo) / 2;

// Sums and products: widen first
long total = 0;
for (int x : a) total += x;
long area = (long) w * h;

// Objects: equals, not ==
if (!countA.get(c).equals(countB.get(c)))
  return false;

// An index that is never negative
int i = Math.floorMod(k, n);`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

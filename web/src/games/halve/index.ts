import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewest, type Mode } from './logic.ts';

export type Setup = {
  n: number;
  mode: Mode;
  /** What the press says for the place the bead is on: "Look under lid 512". */
  press: string;
  /** What the count of places left is a count of. */
  left: string;
  /** In 'first' mode, what a place says before the flip and after it. */
  before?: string;
  after?: string;
};

const level = (id: string, name: string, n: number, mode: Mode, words: Omit<Setup, 'n' | 'mode'>, goal: string, how: string, insight: string, chart = true): Level<Setup> => ({
  id,
  name,
  n: chart ? n : undefined,
  par: fewest(n, mode),
  fair: fewest(n, mode) + Math.max(1, Math.round(fewest(n, mode) * 0.3)),
  goal,
  how,
  hint: 'Wherever you look, the answer hides on the bigger side. Look where both sides are the same size.',
  insight,
  setup: { n, mode, ...words },
});

const LID = { press: 'Look under lid', left: 'lids it can still be under' };
const COMMIT = { press: 'Test commit', left: 'commits could be the first bad one', before: 'good', after: 'bad' };
const SETTING = { press: 'Test setting', left: 'settings could be the lowest that works', before: 'fails', after: 'works' };

const game: GameDef<Setup> = {
  id: 'halve',
  title: 'Halve',
  pitch: 'Find one place in a long sorted row with as few looks as you can.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-binary-search'],
  minutes: 8,
  counts: ['look', 'looks'],
  aim: 'A look is one place looked at or tested, a wasted one too. Fewest wins.',
  levels: [
    level('n7', '7 lids', 7, 'find', LID, 'Search a sorted array: 7 numbers in order, face down under lids. A look says if the one there is smaller or bigger than the one wanted, or found.', 'Slide the bead along the rod, or tap - and +, then press Look under lid. The level ends when the number is found.', 'Seven places, three looks: 7, then 3, then 1.'),
    level('n31', '31 lids', 31, 'find', LID, 'Search a sorted array: 31 numbers in order, face down under lids. A look says if the one there is smaller or bigger than the one wanted, or found.', 'Slide the bead along the rod, or tap - and +, then press Look under lid. The level ends when the number is found.', 'Four times as many lids cost two more looks, not four times as many.'),
    level('n1000', '1,000 lids', 1000, 'find', LID, 'Search a sorted array: 1,000 numbers in order, face down under lids. A look says if the one there is smaller or bigger than the one wanted, or found.', 'Slide the bead along the rod, or tap - and +, then press Look under lid. The level ends when the number is found.', 'A thousand places, ten looks. A million would take twenty: doubling the row adds a single look.'),
    level('commits', '64 commits', 64, 'first', COMMIT, 'First bad commit: of 64 commits in order, the build broke at one and stayed broken after it. A test says good or bad. Find the first bad commit.', 'Slide the bead along the rod, or tap - and +, then press Test commit. The level ends when one commit is left.', 'You were not looking for a value here. You were looking for the place where the answer flips from good to bad, and anything that flips only once can be halved.', false),
    level('answers', 'A million answers', 1_000_000, 'first', SETTING, 'Search on the answer: a setting from 1 to 1,000,000 fails when too low and works when high enough. A test says which. Find the lowest that works.', 'Slide the bead along the rod, or tap - and +, then press Test setting. The level ends when one setting is left.', 'A million possible answers and twenty tests. This is binary search on the answer: no array anywhere, just a question whose answer flips once.', false),
  ],
  lesson: {
    name: 'Binary search',
    principle:
      'When the row is in order, one look tells you which side the answer is on, so every look can throw away half of what is left. That is log2(n) looks: 10 for a thousand, 20 for a million. The same halving finds the point where any yes-or-no answer flips, which is why it works on answers as well as on arrays.',
    interview:
      'Say the invariant aloud: the answer is in [lo, hi], and every step shrinks that range. Nearly every bug is an off-by-one at the ends or a loop that fails to shrink. "First bad version" and "smallest capacity that ships in D days" are this same loop with a check in place of a comparison.',
    code: `// The first index where ok(i) is true, or n if there is none.
// ok must flip once: false ... false true ... true.
int firstTrue(int n) {
  int lo = 0, hi = n;               // the answer is in [lo, hi]
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;   // never overflows
    if (ok(mid)) hi = mid;          // mid, or left of it
    else lo = mid + 1;              // right of mid
  }
  return lo;
}`,
    curves: [
      { label: 'every lid', f: (n) => n },
      { label: 'log2(n)', f: (n) => Math.log2(n) + 1 },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

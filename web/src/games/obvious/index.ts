import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fewestCoins, follow, largestFirst, most, type Meeting, type Rule } from './logic.ts';

export type Setup = { kind: 'day'; meetings: Meeting[] } | { kind: 'coins'; coins: number[]; amount: number };

/** A day in half hours from 9:00: [start, end]. */
const day = (...spans: [number, number][]): Meeting[] => spans.map(([start, end]) => ({ start, end }));

const LOOK = 'Before you keep a meeting, look at when it ends. The sooner the room is free again, the more can follow.';

// Par is the true most (nothing short). The fair count is how far short the obvious rules fall: the best of
// the ones the day is built to trap. Each day traps its rule however the rule's ties are broken (see the test).
const onDay = (id: string, name: string, meetings: Meeting[], traps: Rule[], goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: Math.min(...traps.map((rule) => most(meetings) - follow(meetings, rule).length)),
  goal,
  how,
  hint: LOOK,
  insight,
  setup: { kind: 'day', meetings },
});

const onCoins = (id: string, name: string, coins: number[], amount: number, goal: string, how: string, insight: string, hint?: string): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: largestFirst(coins, amount).length - fewestCoins(coins, amount),
  goal,
  how,
  aim: 'Counts the coins used beyond the fewest that make the amount. None extra is perfect.',
  hint,
  insight,
  setup: { kind: 'coins', coins, amount },
});

const game: GameDef<Setup> = {
  id: 'obvious',
  title: 'The obvious one',
  pitch: 'Fit in the most meetings, and find where the obvious rule fails.',
  track: 'coding',
  unit: 'cd-dp',
  concepts: ['cd-greedy'],
  minutes: 8,
  counts: ['off the best', 'off the best'],
  aim: 'Counts the meetings kept short of the most the day can hold. None short is perfect.',
  levels: [
    onDay(
      'early',
      'An early start',
      day([0, 9], [5, 7], [7, 10], [13, 16], [12, 15], [2, 4], [4, 6]),
      ['start'],
      'Interval scheduling: one room holds one meeting at a time. Keep the most of these 7 meetings, no two overlapping. One may start as another ends.',
      'Tap a bar to keep that meeting, and tap it again to let it go. When no more fit, press This is the most to finish.',
      'The long meeting that starts first clashes with four others. Starting earliest keeps 2. Taking whatever ends earliest keeps all 4.',
    ),
    onDay(
      'short',
      'A short one',
      day([5, 7], [8, 12], [1, 3], [6, 10], [2, 5], [12, 15], [0, 4], [11, 13]),
      ['short'],
      'Interval scheduling: one room holds one meeting at a time. Keep the most of these 8 meetings, no two overlapping. One may start as another ends.',
      'Tap a bar to keep that meeting, and tap it again to let it go. When no more fit, press This is the most to finish.',
      'The short afternoon meeting lies across two longer ones. Shortest first keeps 3. Taking whatever ends earliest keeps 4.',
    ),
    onDay(
      'clashes',
      'Few clashes',
      day([0, 3], [4, 7], [9, 12], [13, 16], [6, 10], [1, 5], [1, 6], [2, 6], [10, 14], [10, 15], [11, 15]),
      ['clashes'],
      'Interval scheduling: one room holds one meeting at a time. Keep the most of these 11 meetings, no two overlapping. One may start as another ends.',
      'Tap a bar to keep that meeting, and tap it again to let it go. When no more fit, press This is the most to finish.',
      'The mid-day meeting clashes with only two others, fewer than any other, and those two are meetings the best day needs. Fewest clashes first keeps 3. Taking whatever ends earliest keeps 4.',
    ),
    onDay(
      'twelve',
      'Twelve meetings',
      day([3, 7], [3, 5], [0, 2], [2, 7], [13, 15], [7, 10], [12, 14], [10, 16], [11, 16], [5, 9], [3, 6], [9, 13]),
      ['start', 'short', 'clashes'],
      'Interval scheduling: one room holds one meeting at a time. Keep the most of these 12 meetings, no two overlapping. One may start as another ends.',
      'Tap a bar to keep that meeting, and tap it again to let it go. When no more fit, press This is the most to finish.',
      'Five fit. Starting earliest, shortest first and fewest clashes each keep 4 here. Ends earliest keeps 5, and always will: the meeting that ends first leaves the most room, so it can be swapped into any best day without losing one.',
    ),
    onCoins(
      'coins67',
      'Coins: 67',
      [25, 10, 5, 1],
      67,
      'Coin change: make exactly 67 from coins of 25, 10, 5 and 1, each as often as you like, using as few coins as possible.',
      'Tap a coin below to add it, or a coin in the pile to take it back. At exactly 67, press This is the fewest.',
      'Six coins: two 25s, a 10, a 5 and two 1s. With these coins, taking the largest that fits is always right.',
    ),
    onCoins(
      'coins6',
      'Coins: 6',
      [4, 3, 1],
      6,
      'Coin change: make exactly 6 from coins of 4, 3 and 1, each as often as you like, using as few coins as possible.',
      'Tap a coin below to add it, or a coin in the pile to take it back. At exactly 6, press This is the fewest.',
      'Two coins: 3 and 3. Largest first takes the 4 and then needs a 1 and a 1. The first choice spoiled a better one later, so no greedy rule is safe here: this one takes dynamic programming.',
      'Largest first is not forced on you. Try leaving the 4 out.',
    ),
  ],
  lesson: {
    name: 'Greedy and the exchange argument',
    principle:
      'Greedy takes the best-looking piece now and never looks back. It is right only when you can show that the first greedy choice belongs to some best answer: the meeting that ends earliest can always be swapped into a best schedule without losing a meeting. When a choice now can spoil a better one later, as with those coins, it is dynamic programming.',
    interview:
      'For interval scheduling say it plainly: sort by end time, keep every meeting that starts once the last kept one has ended, O(n log n). Then give the exchange argument in two sentences. Asked whether a greedy rule is right, either make that argument or find a counterexample: most obvious rules have one.',
    code: `// The most meetings one room can hold: sort by
// end time, then one pass. O(n log n).
int mostMeetings(int[][] m) {  // {start, end}
  Arrays.sort(m,
      (a, b) -> Integer.compare(a[1], b[1]));
  int kept = 0;
  int free = Integer.MIN_VALUE;  // room is free
  for (int[] meeting : m) {
    // Keep it if the room is free in time.
    if (meeting[0] >= free) {
      kept++;
      free = meeting[1];
    }
  }
  return kept;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

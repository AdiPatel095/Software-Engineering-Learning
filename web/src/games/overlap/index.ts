import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { routes, type Bar } from './logic.ts';

export type Setup = { mode: 'merge' | 'rooms'; bars: Bar[] };

const bars = (...ends: [number, number][]): Bar[] => ends.map(([start, end]) => ({ start, end }));

/** Par is the cheaper of the two ways of being sure; the dearer one is the fair count. */
function merge(id: string, name: string, list: Bar[], goal: string, how: string, insight: string): Level<Setup> {
  const { pairs, sorted } = routes(list);
  return {
    id,
    name,
    n: list.length,
    par: Math.min(pairs, sorted),
    fair: Math.max(pairs, sorted),
    goal,
    how,
    hint: 'Count before you start: every pair of bars left standing costs a test, and the sort costs what the press says, plus one test for each bar after the first.',
    insight,
    setup: { mode: 'merge', bars: list },
  };
}

const game: GameDef<Setup> = {
  id: 'overlap',
  title: 'Overlap',
  pitch: 'Fuse the bars that overlap, with as few tests as you can.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-intervals'],
  minutes: 9,
  counts: ['test', 'tests'],
  aim: 'A test is one pair of bars compared. The sort costs its price, a wrong claim 2. Fewest wins.',
  levels: [
    merge(
      'four',
      '4 bars',
      bars([55, 70], [10, 30], [78, 92], [22, 45]),
      'Merge intervals: 4 bars on a time line, and bars that overlap must fuse into one. Finish by being sure no two bars left overlap.',
      'Tap two bars to test them; bars that overlap fuse. Sort by start is optional. Press Nothing overlaps once every pair is settled.',
      'Three bars were left standing, so three pairs had to be tested before you could be sure. Sorting four bars first would have cost more than it saved.',
    ),
    merge(
      'seven',
      '7 bars',
      bars([58, 70], [14, 30], [86, 95], [5, 18], [66, 80], [44, 52], [26, 38]),
      'Merge intervals: 7 bars on a time line, and bars that overlap must fuse into one. Finish by being sure no two bars left overlap.',
      'Tap two bars to test them; bars that overlap fuse. Sort by start is optional. Press Nothing overlaps once every pair is settled.',
      'Four bars left, six pairs to tell apart. The sort would have cost 20 before the first test: still not worth it.',
    ),
    merge(
      'ten',
      '10 bars',
      bars([62, 78], [3, 9], [89, 93], [40, 70], [17, 26], [96, 99], [30, 36], [48, 55], [12, 20], [82, 86]),
      'Merge intervals: 10 bars on a time line, and bars that overlap must fuse into one. Finish by being sure no two bars left overlap.',
      'Tap two bars to test them; bars that overlap fuse. Sort by start is optional. Press Nothing overlaps once every pair is settled.',
      'Seven bars left, 21 pairs. The pairs grow with the square of the bars, and the sort only a little faster than the bars: the gap is closing.',
    ),
    merge(
      'fourteen',
      '14 bars',
      bars([64, 69], [15, 20], [92, 97], [43, 52], [1, 6], [78, 83], [29, 34], [57, 62], [8, 13], [85, 90], [50, 55], [22, 27], [71, 76], [36, 41]),
      'Merge intervals: 14 bars on a time line, and bars that overlap must fuse into one. Finish by being sure no two bars left overlap.',
      'Tap two bars to test them; bars that overlap fuse. Sort by start is optional. Press Nothing overlaps once every pair is settled.',
      'Lined up by start, a bar can only overlap the one after it, so 13 tests settled all 91 pairs. Sort once, then one pass: that is how intervals are merged.',
    ),
    {
      id: 'rooms',
      name: 'Rooms',
      par: 0,
      fair: 1,
      goal: 'Meeting rooms: each lane is a room. Put these 8 meetings into as few rooms as possible, with no two in one room at the same time.',
      how: 'Drag a meeting up or down into another room, or tap it and then a room. Press These rooms will do to finish.',
      aim: 'Counts the rooms used beyond the fewest possible. None extra is perfect.',
      hint: 'Find the moment when the most meetings are open at once. No plan can use fewer rooms than that.',
      insight: 'At the busiest moment three meetings were open at once, so no plan could use fewer than three rooms. Taking the meetings in order of start and giving each the first free room never needs more.',
      setup: { mode: 'rooms', bars: bars([34, 60], [10, 22], [64, 90], [18, 45], [50, 72], [5, 30], [76, 95], [26, 40]) },
    },
  ],
  lesson: {
    name: 'Merge intervals: sort by start, one pass',
    principle:
      'Unsorted, any two intervals might overlap, so being sure means looking at every pair: n squared. Sorted by start, an interval can only overlap the one being built just before it, so one pass is enough: O(n log n) for the sort and O(n) for the sweep. The rooms question is the same sweep counted another way: the answer is the most meetings open at any one moment.',
    interview:
      'Say the invariant: after sorting, compare each interval with the last one you kept, and extend its end with max, because an interval can sit wholly inside the one before it. The usual follow-ups are inserting one interval, removing the fewest to leave none overlapping (greedy by end), and meeting rooms, done with a min-heap of end times or by sweeping the sorted starts and ends.',
    code: `// Merge intervals: sort by start, then compare
// each one with the interval being built.
int[][] merge(int[][] a) {
  Arrays.sort(a,
      (x, y) -> Integer.compare(x[0], y[0]));
  List<int[]> out = new ArrayList<>();
  int[] last = null;
  for (int[] cur : a) {
    if (last != null && cur[0] <= last[1]) {
      // it may end inside last: take the max
      last[1] = Math.max(last[1], cur[1]);
    } else {
      last = cur;     // a gap: a new one starts
      out.add(last);
    }
  }
  return out.toArray(new int[0][]);
}`,
    curves: [
      { label: 'every pair', f: (n) => (n * (n - 1)) / 2 },
      { label: 'sort, one pass', f: (n) => n * Math.log2(n) + n - 1 },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

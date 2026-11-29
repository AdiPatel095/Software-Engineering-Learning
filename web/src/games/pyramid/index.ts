import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { play, type Op, type Setup } from './logic.ts';

export type { Setup } from './logic.ts';

const SINK = 'When a bead sinks, the bead that comes up will sit above the other one. Bring up the smaller of the two.';

/** Par is what the textbook sift spends on the script; two trades more is one wrong turn taken and undone. */
function level(id: string, name: string, start: number[], ops: Op[], goal: string, how: string, hint: string, insight: string, keep?: number, aim?: string): Level<Setup> {
  const setup: Setup = keep === undefined ? { start, ops } : { start, ops, keep };
  const par = play(setup).trades;
  return { id, name, par, fair: par + 2, goal, how, ...(aim ? { aim } : {}), hint, insight, setup };
}

const game: GameDef<Setup> = {
  id: 'pyramid',
  title: 'Pyramid',
  pitch: 'Keep the smallest bead on top as beads come and go.',
  track: 'coding',
  unit: 'cd-linear',
  concepts: ['cd-heap'],
  minutes: 9,
  counts: ['trade', 'trades'],
  aim: 'A trade is one swap of the ringed bead with a bead joined to it. Fewest wins.',
  levels: [
    level(
      'add',
      'Add three',
      [3, 6, 4, 9],
      [5, 8, 1],
      'A binary min-heap drawn as a pyramid: no bead may sit above a smaller one. Add 3 beads, and after each add put the heap back in order.',
      'Press Add 5 at the bottom; the new bead is ringed. Tap a bead joined to it to trade the two. Ends when all 3 are in and in order.',
      'A new bead only has to get past the beads above it that are larger. Stop as soon as the one above is smaller.',
      'Each new bead was only ever compared with the beads straight above it. The 1 climbed from the bottom to the top in two trades, and nothing else in the pyramid moved.',
    ),
    level(
      'take',
      'Take two',
      [1, 3, 2, 7, 4, 5, 6],
      ['take', 'take'],
      'A binary min-heap drawn as a pyramid: no bead may sit above a smaller one. Remove the smallest twice, and after each put the heap back in order.',
      'Press Take the smallest; the last bead jumps to the top, ringed. Tap a bead joined to it to trade the two. Ends after both takes.',
      SINK,
      'The bead that jumped to the top sank along one path. Trading with the smaller child each time meant the bead that came up was fit to sit above its neighbor.',
    ),
    level(
      'seven',
      'Seven beads',
      [2, 4, 3, 8, 5, 9],
      [1, 'take', 7, 'take', 6, 'take'],
      'A binary min-heap of up to 7 beads drawn as a pyramid: no bead may sit above a smaller one. Run 6 adds and removes, restoring the order after each.',
      'Press the key at the bottom, such as Add 1 or Take the smallest, then tap a bead joined to the ringed one to trade. Ends after 6.',
      SINK,
      'Adding and taking both broke the pyramid along a single path between the top and the bottom, and that path was all you had to repair.',
    ),
    level(
      'fifteen',
      'Fifteen beads',
      [4, 5, 11, 9, 8, 13, 16, 18, 12, 15, 19, 17, 14],
      [1, 20, 'take', 'take', 10, 'take'],
      'A binary min-heap of up to 15 beads drawn as a pyramid: no bead may sit above a smaller one. Run 6 adds and removes, restoring the order after each.',
      'Press the key at the bottom, such as Add 1 or Take the smallest, then tap a bead joined to the ringed one to trade. Ends after 6.',
      SINK,
      'Fifteen beads, and no operation took more than three trades. Doubling the pyramid adds one row, so one more trade at worst: the cost is the height, log n.',
    ),
    level(
      'largest',
      'Three largest of twelve',
      [],
      [5, 9, 3, 7, 2, 11, 6, 4, 12, 8, 1, 10],
      'Top k from a stream: 12 beads arrive one by one. Keep the 3 largest in a min-heap pyramid that holds only 3, no bead above a smaller one.',
      'Press Add 5, Add 9, Add 3. Then press Let 7 pass or Put 7 on top for each newcomer, and trade a ringed bead into order.',
      'The top is the smallest bead you are keeping. A newcomer earns a seat only by being larger than that one.',
      'Twelve beads went by and the pyramid never held more than three. Its top is the smallest of the ones you are keeping, so one look at it settles each newcomer.',
      3,
      'A trade is one swap of two joined beads. A refused pass or put adds 1 too. Fewest wins.',
    ),
  ],
  lesson: {
    name: 'Binary heap: sift up, sift down, top k',
    principle:
      'A heap keeps one promise: no parent is larger than its children. That is enough to hold the smallest on top, and cheap to keep, because an add or a take can break it only along one path between the top and the bottom. The repair costs the height of the pyramid, about log2(n) trades. The pyramid is really an array: the children of seat i sit at 2i + 1 and 2i + 2. To keep the k largest of a stream, hold a min-heap of only k: its top is the weakest of the best, so each newcomer costs one comparison and at most log k trades.',
    interview:
      'Know the numbers: offer and poll O(log n), peek O(1), building a heap from n items O(n). Say what a heap does not give you: it is not sorted, and finding anything but the top is O(n). For the k largest, a min-heap of size k is O(n log k) time and O(k) space; quickselect is the follow-up when they ask for O(n) on average. The same structure merges k sorted lists and keeps a running median with two heaps.',
    code: `// The bead at i sinks until no child is smaller.
void siftDown(int[] a, int n, int i) {
  while (true) {
    int l = 2 * i + 1, r = l + 1, min = i;
    if (l < n && a[l] < a[min]) min = l;
    if (r < n && a[r] < a[min]) min = r;
    if (min == i) return;
    int t = a[i]; a[i] = a[min]; a[min] = t;
    i = min;
  }
}

// The k largest: a min-heap of k at most. Its
// top is the smallest one kept.
List<Integer> largest(int[] nums, int k) {
  var heap = new PriorityQueue<Integer>();
  for (int x : nums) {
    if (heap.size() < k) heap.offer(x);
    else if (x > heap.peek()) {
      heap.poll();
      heap.offer(x);
    }
  }
  return new ArrayList<>(heap);
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

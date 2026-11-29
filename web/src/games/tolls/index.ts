import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { byRings, cheapestFirst, floor } from './logic.ts';

/** A floor as it is drawn in ../rings/logic.ts: m is mud, w water, > a slide running east, # solid. */
export type Setup = { plan: string[] };

// Along the top row the way lies through mud; round by the bottom it is plain all the way.
const PATCH = [
  '+---+---+---+---+',
  '  D   m   m   . |',
  '+   +   +   +   +',
  '| .   m   m   . |',
  '+   +   +   +   +',
  '| .   .   .   . |',
  '+   +   +   +   +',
  '| .   .   .   . |',
  '+---+---+---+---+',
];

// Straight down from the door is three steps and a wade; round by the dry end of the moat is seven steps.
const MOAT = [
  '+---+---+   +---+---+',
  '| .   .   D   .   . |',
  '+   +   +   +   +   +',
  '| .   .   .   .   . |',
  '+   +   +   +   +   +',
  '| w   w   w   w   . |',
  '+   +   +   +   +   +',
  '| .   .   .   .   . |',
  '+   +   +   +   +   +',
  '| .   .   .   .   . |',
  '+---+---+---+---+---+',
];

// A field of mud with a plain road down, along and up the far side.
const ROAD = [
  '+---+---+---+---+---+---+',
  '  D   m   m   m   m   . |',
  '+   +   +   +   +   +   +',
  '| .   m   m   m   m   . |',
  '+   +   +   +   +   +   +',
  '| .   m   m   m   m   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   m   m   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+---+---+---+---+---+---+',
];

// Water, mud, then a slide that pays: 6 + 3 - 5 + 1 = 5 to the room past it, which the plain way round reaches for 8.
const SLIDE = [
  '+---+---+---+---+---+---+',
  '  D   w   m   >   .   . |',
  '+   +---+---+---+   +   +',
  '| .   #   #   #   .   . |',
  '+   +---+---+---+   +   +',
  '| .   .   .   .   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   m   m   .   . |',
  '+   +   +   +   +   +   +',
  '| .   .   .   .   .   . |',
  '+---+---+---+---+---+---+',
];

const HINT = 'The rod along the bottom holds every room you could label now, the cheapest first. Take its front bead every time.';

const HOW = 'Tap a room beside a labeled one, or a bead on the rod below, to write its total. A total that is too high must be written again.';

// With every price above zero, fair is what going ring by ring spends (right when steps all cost 1), held to
// a quarter over par. On the slide it is what always taking the cheapest spends, however its ties fall.
function level(id: string, name: string, plan: string[], goal: string, insight: string, hint = HINT): Level<Setup> {
  const f = floor(plan);
  const par = f.rooms.length - 1;
  const slide = f.slides.length > 0;
  const fair = slide ? cheapestFirst(f).most : Math.max(par + 2, Math.min(byRings(f), par + Math.ceil(par / 4)));
  return { id, name, n: slide ? undefined : f.rooms.length, par, fair, goal, how: HOW, hint, insight, setup: { plan } };
}

const game: GameDef<Setup> = {
  id: 'tolls',
  title: 'Tolls',
  pitch: 'Find the cheapest way to every room when rooms have prices.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-dijkstra'],
  minutes: 9,
  counts: ['label', 'labels'],
  aim: 'A label is one total written on a room, the first time or again. Fewest wins.',
  levels: [
    level('patch', 'Mud patch', PATCH, 'Shortest paths with weights: 15 rooms and a door. Stepping into a plain room costs 1, into mud 3. Write on every room its cheapest total from the door.', 'A label written through the mud can be undercut later by a plain way round. One taken from the front of the rod cannot: everything still waiting costs at least as much.'),
    level('moat', 'Moat', MOAT, 'Shortest paths with weights: 24 rooms and a door. Stepping into a plain room costs 1, into water 6. Write on every room its cheapest total from the door.', 'Seven dry steps round the end of the moat beat three steps through it: 7 against 8. Fewest steps is not cheapest, so going ring by ring writes labels twice here. Cheapest first does not.'),
    level('road', 'Long road', ROAD, 'Shortest paths with weights: 35 rooms, mud with a plain road round it. A plain step costs 1, mud 3. Write on every room its cheapest total from the door.', 'To the far corner the road is 11 steps for 11; straight across the mud is 5 steps for 13. The rod is a priority queue, and whatever is at its front is safe to settle.'),
    level(
      'slide',
      'Slide',
      SLIDE,
      'Shortest paths, one weight negative: plain steps cost 1, mud 3, water 6, a one-way slide pays 5. Label each room with its cheapest total from the door.',
      'Cheapest first goes the plain way round and writes 8 past the slide; down the slide it is 5, so three labels turn red. Dijkstra is only right when no price is below zero. With one that is, it takes Bellman-Ford.',
      'Add up the top row before you start: 6, then 3, then 5 back. The rooms past the slide are cheaper that way than the way the rod reaches them first.',
    ),
  ],
  lesson: {
    name: "Dijkstra's algorithm",
    principle:
      'Always settle the cheapest room not yet settled. Any other way into it would have to come through a room that already costs at least as much, and no price is negative, so nothing found later can make it cheaper: every room is written once. The rod of waiting rooms is a priority queue; kept as a heap, the whole floor costs O((rooms + doorways) log rooms).',
    interview:
      "Shortest path with weights and no negative ones is Dijkstra with a heap. Say the invariant: when a node comes off the heap, its distance is final. Java's PriorityQueue has no decrease-key, so push a new entry and skip the old one when it surfaces. Negative edges need Bellman-Ford; equal weights need only BFS.",
    code: `// Cheapest total from src to every node.
// adj.get(u) holds {v, price}, no price < 0.
long[] dijkstra(List<List<int[]>> adj, int s) {
  long[] dist = new long[adj.size()];
  Arrays.fill(dist, Long.MAX_VALUE);
  dist[s] = 0;
  // the waiting rooms: {total, node}
  PriorityQueue<long[]> heap =
      new PriorityQueue<>(
          (a, b) -> Long.compare(a[0], b[0]));
  heap.add(new long[] {0, s});
  while (!heap.isEmpty()) {
    long[] top = heap.poll();  // the cheapest
    int u = (int) top[1];
    if (top[0] > dist[u]) continue;  // stale
    for (int[] e : adj.get(u)) {
      long total = dist[u] + e[1];
      if (total < dist[e[0]]) {  // cheaper way
        dist[e[0]] = total;
        heap.add(new long[] {total, e[0]});
      }
    }
  }
  return dist;
}`,
    curves: [{ label: 'each room once', f: (n) => n - 1 }],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

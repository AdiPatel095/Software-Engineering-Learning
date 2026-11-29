import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { fresh, type Event, type Forest } from './logic.ts';

export type Setup = {
  /** How many islands: A, B, C ... round a ring. */
  n: number;
  /** Who reports to whom before the script starts. */
  start: Forest;
  script: Event[];
  /** Flattening: not in this level, offered (off until the player turns it on), or always on. */
  flatten: 'no' | 'offer' | 'on';
  /** The depth the color ramp runs out to. */
  deep: number;
};

const LETTERS = 'ABCDEFGHIJKLMNOP';

/** "BFA" is a bridge between F and A; "QDB" asks whether D and B are joined. */
const script = (...events: string[]): Event[] => events.map((e) => ({ kind: e[0] === 'B' ? 'bridge' : 'ask', a: LETTERS.indexOf(e[1]), b: LETTERS.indexOf(e[2]) }));

// Every script was picked so that keeping the larger group's captain (either one on a tie) is exactly the
// fewest steps any choice of captains can reach: the test tries every choice at every bridge to prove it.
const FIVE = script('BBE', 'BDB', 'QBC', 'BBC', 'QCD', 'BAC', 'QED');
const EIGHT = script('BFA', 'BFC', 'BBC', 'QDA', 'BAH', 'QFE', 'BHE', 'BFD', 'QEC', 'QDB', 'BGC', 'QDF', 'QBA');
// Joined before the player arrives, the careless way: A to G in one long line, H to K in another, L alone.
const CHAINS: Forest = [1, 2, 3, 4, 5, 6, 6, 8, 9, 10, 10, 11];
const TWELVE = script('QFB', 'QJC', 'QAF', 'BHA', 'QCF', 'QBG', 'QDB', 'BLK', 'QAC', 'QEG', 'QDF', 'QGA');
const SIXTEEN = script(
  'BBM', 'BHM', 'BMP', 'QKM', 'BFG', 'BFB', 'QCM', 'BHL', 'BOG', 'QFJ', 'BHK', 'QKI', 'BPD', 'BEO',
  'QED', 'BIA', 'QHF', 'BBI', 'QEG', 'BIC', 'QKN', 'QGJ', 'BNA', 'QIB', 'BFJ', 'QKH', 'QAN', 'QBP',
);

const HINT = 'Look at the number by each captain: it is the size of the group. Keep the captain of the larger group, so that the fewer islands end up one step further away.';

// Par is the steps union by size takes (with flattening where the level has it), which the test proves is
// the fewest possible. Fair is half as much again.
const level = (id: string, name: string, par: number, setup: Setup, goal: string, how: string, insight: string, hint = HINT): Level<Setup> => ({ id, name, par, fair: Math.ceil(par * 1.5), goal, how, hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'bridges',
  title: 'Bridges',
  pitch: 'Keep track of which islands are joined as bridges go up.',
  track: 'coding',
  unit: 'cd-trees-graphs',
  concepts: ['cd-union-find'],
  minutes: 10,
  counts: ['step', 'steps'],
  aim: 'A step is one hop from an island to the island it reports to. Fewest wins.',
  levels: [
    level(
      'five',
      '5 islands',
      4,
      { n: 5, start: fresh(5), script: FIVE, flatten: 'no', deep: 3 },
      'Union-find on 5 islands: each group has one captain, its root. 4 bridges join groups and 3 questions ask if two islands are joined. Answer in the fewest steps.',
      'Bridge: tap the captain who stays. Question: tap each marked island until it reaches a captain. It ends after the last question.',
      'Whoever stops being captain reports to the other, and every island behind them is one step further from a captain. Chosen well, the three questions take four steps.',
    ),
    level(
      'eight',
      '8 islands',
      8,
      { n: 8, start: fresh(8), script: EIGHT, flatten: 'no', deep: 4 },
      'Union-find on 8 islands: each group has one captain, its root. 7 bridges join groups and 6 questions ask if two islands are joined. Answer in the fewest steps.',
      'Bridge: tap the captain who stays. Question: tap each marked island until it reaches a captain. It ends after the last question.',
      'Keeping the captain of the larger group, the six questions cost 8 steps. Keeping the second island named every time, whatever the sizes, builds long lines: the same questions cost 25.',
    ),
    level(
      'twelve',
      '12 islands',
      22,
      { n: 12, start: CHAINS, script: TWELVE, flatten: 'offer', deep: 6 },
      'Union-find on 12 islands, joined beforehand in long chains, each led by a captain. 2 bridges and 10 is-it-joined questions follow. Path compression is offered.',
      'Optional: tap Flatten every walk. Bridge: tap the captain who stays. Question: tap each marked island until it reaches a captain.',
      'Flattened, every island a walk passed reports straight to the captain, so the next walk through it is one step: 22 steps for ten questions. Unflattened, the same questions cost 58.',
      'Turn flattening on before the first walk. The first walk through an island costs what it costs; after it, that island is one step from its captain.',
    ),
    level(
      'sixteen',
      '16 islands',
      20,
      { n: 16, start: fresh(16), script: SIXTEEN, flatten: 'on', deep: 4 },
      'Union-find with path compression on 16 islands, each group led by a captain. 15 bridges join groups and 13 questions ask if two are joined. Fewest steps wins.',
      'Bridge: tap the captain who stays. Question: tap each marked island up to its captain. Every walk is flattened as it ends.',
      'Fifteen bridges and thirteen questions can cost as little as 20 steps: under two a question. The careless way costs 42. Smaller under larger, and flatten as you go.',
    ),
  ],
  lesson: {
    name: 'Union-find (disjoint sets)',
    principle:
      'Every element points at a parent and a group is known by its root, so "are these two joined" is two walks to a root. Hang the smaller group under the larger and no walk is longer than log2(n). Flatten each path as it is walked and the cost per operation, averaged over a long run, is the inverse Ackermann function: under five for any input there will ever be.',
    interview:
      'Reach for it when edges arrive one at a time and the question is connectivity: number of islands, redundant connection, accounts merge, Kruskal. Write find with path compression and union by size or rank, and say the bound: nearly constant amortized. It cannot remove an edge; if the graph is fixed, BFS or DFS answers the same thing in one pass.',
    code: `class DisjointSets {
  int[] parent, size;
  DisjointSets(int n) {
    parent = new int[n];
    size = new int[n];
    Arrays.fill(size, 1);
    for (int i = 0; i < n; i++) parent[i] = i;
  }
  int find(int x) {  // walk, then flatten
    if (parent[x] != x)
      parent[x] = find(parent[x]);
    return parent[x];
  }
  boolean union(int a, int b) {
    int ra = find(a), rb = find(b);
    if (ra == rb) return false;  // joined
    if (size[ra] < size[rb]) {  // ra larger
      int t = ra; ra = rb; rb = t;
    }
    parent[rb] = ra;  // smaller under larger
    size[ra] += size[rb];
    return true;
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

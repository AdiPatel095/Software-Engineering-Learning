import { lazy } from '../../ui/view.ts';

import { blobs } from '../../../../engine/ml/data.ts';
import type { GameDef, Level } from '../types.ts';
import { cloud, type Pt } from './logic.ts';

export type Setup = {
  points: Pt[];
  /** How many centers the player may use: one number, or a choice. */
  ks: number[];
  /** The number of centers that fits the points. */
  elbow: number;
  /** The smallest total k centers can settle at, for each k on offer (proven in the test). */
  best: Record<number, number>;
  /** Where the centers stand when the level opens, when they are not waiting in the bank. */
  start?: Pt[];
};

// One wide group and two small ones; three groups, two of them close together; four groups in the corners.
const SIZES = cloud(1, [{ x: -0.6, y: 0.5, n: 40, sd: 0.95 }, { x: 2.3, y: -1.6, n: 12, sd: 0.3 }, { x: 2.2, y: 2.2, n: 12, sd: 0.3 }]);
const THREE = cloud(2, [{ x: -2, y: 0, n: 20, sd: 0.45 }, { x: 1.6, y: 1.3, n: 20, sd: 0.45 }, { x: 1.6, y: -1.3, n: 20, sd: 0.45 }]);
const FOUR = cloud(1, [{ x: -2, y: 1.9, n: 20, sd: 0.42 }, { x: 1.9, y: 2, n: 20, sd: 0.42 }, { x: -1.8, y: -1.9, n: 20, sd: 0.42 }, { x: 2, y: -1.8, n: 20, sd: 0.42 }]);

// Par is three presses on every level: Assign, Move, and the Assign that changes nothing. A start that
// reaches it exists for each (tests/games/kmeans.test.ts); fair is par + 4.
const HOW = 'Drag the centers onto the plane, then press Assign and Move in turn. The level ends when an Assign changes nothing.';

const level = (id: string, name: string, setup: Setup, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par: 3, fair: 7, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'kmeans',
  title: 'Gather',
  pitch: 'Run k-means by hand: assign, move, repeat.',
  track: 'ml-ai',
  unit: 'unsupervised',
  concepts: ['clustering'],
  minutes: 7,
  counts: ['press', 'presses'],
  aim: 'Each Assign or Move adds 1, and each 10% your settled total is over the best adds 1. Fewest wins.',
  levels: [
    level(
      'blobs',
      'Three blobs',
      { points: blobs(3), ks: [3], elbow: 3, best: { 3: 28.241 } },
      'k-means clustering with k = 3 on three blobs of points. Choose where the centers start, then run it until it settles, at the lowest total squared distance.',
      HOW,
      'A center that starts inside a blob has little left to do. Put one in each.',
      'One center started in each blob, so the first Assign already drew the final groups: Assign, Move, Assign, and nothing changed. Every press lowered the total or left it alone.',
    ),
    level(
      'sizes',
      'Unequal blobs',
      { points: SIZES, ks: [3], elbow: 3, best: { 3: 62.763 } },
      'k-means with k = 3 on one wide blob and two small ones. Choose where the centers start, then run it until it settles, at the lowest total squared distance.',
      HOW,
      'A point joins the nearest center, whichever blob it came from, so the small blobs take the near fringe of the wide one. Start their centers a little toward it.',
      'The small blobs took the near fringe of the wide one, because a point joins whichever center is nearest. k-means draws its borders half way between centers: it knows nothing of how wide a blob is.',
    ),
    level(
      'stuck',
      'A bad start',
      { points: THREE, ks: [3], elbow: 3, best: { 3: 27.26 }, start: [{ x: -2.4, y: 0.4 }, { x: -1.6, y: -0.4 }, { x: 1.8, y: 0 }] },
      'k-means with k = 3 from a bad start: two centers sit in one blob, one between the other two. Run it until it settles, at the lowest total squared distance.',
      'You may drag the centers before the first press. Then press Assign and Move in turn; it ends when an Assign changes nothing.',
      'Run it as it stands and it settles with one blob split in two. Before the first press, drag one of the doubled centers into an empty blob.',
      'Left as they were, two centers split one blob and the third was stretched over two. Every round agreed with that, so nothing moved again, at more than three times the best total. One center dragged across before the first press is all it takes: where k-means settles depends on where it starts.',
    ),
    level(
      'elbow',
      'How many',
      { points: FOUR, ks: [2, 3, 4, 5], elbow: 4, best: { 2: 310.328, 3: 157.973, 4: 27.483, 5: 23.619 } },
      'Choosing k for k-means: use 2 to 5 centers; each count shows the best total squared distance it can reach. Pick the k where one more stops paying, then run it.',
      'Tap a count, drag its centers onto the plane, then press Assign and Move in turn. It ends when an Assign changes nothing.',
      'More centers always lower the total. Look for the count after which the drop is small.',
      'From 2 to 3 to 4 centers the best total fell by half or more each time; a fifth bought almost nothing. The total alone always says to add a center, so the count to pick is where the fall flattens: the elbow, here 4.',
      'Presses, plus 1 per 10% over the best total, plus 3 per center past the right k. Fewest wins.',
    ),
  ],
  lesson: {
    name: 'k-means clustering',
    principle:
      'k-means alternates two cheap steps: give every point to its nearest center, then move every center to the mean of its points. Neither step can raise the total squared distance, so it always settles. Where it settles depends on where it started, and k is yours to choose.',
    interview:
      'Say the loop and why it stops: each step can only lower the within-cluster sum of squares. Then the caveats: it finds a local optimum, so run it several times or seed it with k-means++; it assumes round clusters of similar size; features must be on the same scale. For k, look for the elbow or a silhouette score, and ask what the clusters are for.',
    code: `// Lloyd's algorithm. c holds the starting centers.
int[] kMeans(double[][] x, double[][] c) {
  int[] label = new int[x.length];
  boolean changed = true;
  while (changed) {
    changed = false;
    for (int i = 0; i < x.length; i++) {       // assign
      int best = 0;
      for (int j = 1; j < c.length; j++)
        if (dist2(x[i], c[j]) < dist2(x[i], c[best])) best = j;
      if (label[i] != best) { label[i] = best; changed = true; }
    }
    for (int j = 0; j < c.length; j++) {       // move
      double sx = 0, sy = 0; int n = 0;
      for (int i = 0; i < x.length; i++)
        if (label[i] == j) { sx += x[i][0]; sy += x[i][1]; n++; }
      if (n > 0) c[j] = new double[] { sx / n, sy / n };
    }
  }
  return label;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

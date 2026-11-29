import { lazy } from '../../ui/view.ts';

import { rng, shuffled } from '../kit/rng.ts';
import type { GameDef, Level } from '../types.ts';
import { everyPair, fewest, ranked } from './logic.ts';

export type FindSetup = { mode: 'find'; n: number; seed: number };
export type ChainSetup = {
  mode: 'chains';
  /** The beads in the rack, in the order they were dropped. */
  beads: number[];
  /** The racks on offer, by their number of holes. */
  sizes: number[];
  /** The rack the level opens with. */
  first: number;
  /** The run: the beads to look up, in order. */
  lookups: number[];
};
export type Setup = FindSetup | ChainSetup;

const FOUND: Record<number, string> = {
  5: 'The rack shows the twins in 5 drops, because a drop checks a bead against everything already in the rack at once: the drops rule out 0, 1, 2 and 3 pairs, and the last bead has no empty hole left. Comparing every pair costs 10.',
  8: 'Eight drops, where comparing every pair costs 28. The first bead in the rack rules out nothing and the seventh rules out six: the rack is worth more the more it holds.',
  12: 'Twelve drops, where comparing every pair costs 66. Double the row and the rack costs twice as much. Comparing costs four times as much.',
};

const find = (n: number): Level<Setup> => ({
  id: `n${n}`,
  name: `${n} beads`,
  n,
  par: fewest(n),
  fair: 2 * n,
  goal: `Contains duplicate: of ${n} face-down beads exactly two are equal. Find them by comparing two beads, or by dropping beads into a rack (a hash set).`,
  how: 'Tap two beads to compare them, or tap a bead and then the rack to drop it in. The level ends when the twins are shown.',
  hint: 'Watch what each move does to the count. A comparison rules out one pair. A bead dropped in the rack is checked against every bead already there.',
  insight: FOUND[n],
  setup: { mode: 'find', n, seed: 40 + n },
});

function chained(id: string, name: string, beads: number[], sizes: number[], seed: number, words: { goal: string; how: string; aim: string; hint: string; insight: string }): Level<Setup> {
  const lookups = shuffled(beads, rng(seed));
  const order = ranked(beads, sizes, lookups);
  return { id, name, par: order[0].cost, fair: order[1].cost, ...words, setup: { mode: 'chains', beads, sizes, first: sizes[0], lookups } };
}

const game: GameDef<Setup> = {
  id: 'pigeonholes',
  title: 'Pigeonholes',
  pitch: 'Find the two equal beads among many you cannot see.',
  track: 'coding',
  unit: 'cd-arrays',
  concepts: ['cd-hashing', 'fn-java-hashmap'],
  minutes: 8,
  counts: ['check', 'checks'],
  aim: 'A check is one comparison of two beads, or one bead dropped in the rack. Fewest wins.',
  levels: [
    find(5),
    find(8),
    find(12),
    chained('small', 'A small rack', [14, 27, 35, 42, 56, 63, 71, 88], [2, 4, 8], 7, {
      goal: 'A hash table with chaining: 8 beads, each in hole (its number mod the holes), under any bead there first. Choose the number of holes, then look up every bead.',
      how: 'Pick how many holes before the first lookup, then press Look up once for each bead. The level ends at All found.',
      aim: 'A check is one bead looked at on the way down a chain, the one wanted too. Fewest wins.',
      hint: 'A lookup starts at the hole and passes every bead above the one it wants. Before the first lookup you can try every rack for nothing: watch the longest chain.',
      insight: 'Two holes pass 20 beads for these 8 lookups and eight holes pass 11, because most beads are then first in their hole. A hash table is only fast while it has room, which is why HashMap doubles its table once it is three quarters full.',
    }),
    chained('clump', 'Multiples of four', [4, 8, 12, 16, 20, 24], [4, 6, 7, 8], 11, {
      goal: 'A hash table with chaining: 6 beads, all multiples of 4, go in hole (number mod holes), under any bead there first. Choose the holes, then look up every bead.',
      how: 'Pick how many holes before the first lookup, then press Look up once for each bead. The level ends at All found.',
      aim: 'A check is one bead looked at on the way down a chain, the one wanted too. Fewest wins.',
      hint: 'More holes only help if the beads spread across them. Try each rack and see which holes stay empty.',
      insight: 'Eight holes pass 12 beads and seven holes pass 6. With 8 holes a multiple of 4 can only land in hole 0 or hole 4, so half the rack is never used. 7 shares no factor with 4, so the beads spread. Room is not enough: the hash has to spread the keys.',
    }),
  ],
  lesson: {
    name: 'Hash sets and hash maps',
    principle:
      'A hash set trades memory for time. Dropping a value into its hole checks it against everything seen so far in one step, so finding a duplicate among n values takes n steps, where comparing pairs takes n(n−1)/2. That one step is O(1) only on average: it needs room and a hash that spreads, and a full or clumped table degrades to walking chains.',
    interview:
      'When the brute force has an inner loop that is really a search, offer to trade O(n) memory for it with a HashSet or a HashMap: contains duplicate, two sum, group anagrams. Say O(1) on average, and if pressed name the worst case, many keys in one bucket. Java\'s HashMap doubles its table at 75% full, mixes the high bits of hashCode into the index because its table is a power of two, and turns a long chain into a tree. Keys need equals and hashCode that agree.',
    code: `// Contains duplicate: one pass.
boolean hasTwins(int[] a) {
  Set<Integer> seen = new HashSet<>();
  for (int x : a)
    if (!seen.add(x)) return true;  // was there
  return false;
}

// add(): pick the hole, walk its chain.
boolean add(int x) {
  int h = Math.floorMod(x, table.length);
  Node n = table[h];
  if (n == null) table[h] = new Node(x);
  else {
    while (n.value != x && n.next != null)
      n = n.next;                // a bead passed
    if (n.value == x) return false;
    n.next = new Node(x);        // end of the chain
  }
  if (++size > 0.75 * table.length) resize();
  return true;
}`,
    curves: [
      { label: 'every pair', f: everyPair },
      { label: 'the rack', f: fewest },
    ],
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

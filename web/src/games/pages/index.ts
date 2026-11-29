import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { bestCompaction, compactedCost, parOf, treeOf, workloadCost, type Lsm, type Op, type Setup } from './logic.ts';

export type { Setup };

const find = (key: number): Op => ({ kind: 'find', key });
const put = (key: number): Op => ({ kind: 'put', key });

// Twelve keys, the same in both: four leaves under a root, and three runs of four.
const FULL_TREE = treeOf([[5, 11, 14], [20, 23, 29], [32, 38, 41], [47, 50, 56]]);
const THREE_RUNS: Lsm = { mem: [], runs: [[14, 20, 32, 47], [5, 29, 38, 56], [11, 23, 41, 50]] };

const LOOKUPS: Setup = { mode: 'hand', tree: FULL_TREE, lsm: THREE_RUNS, ops: [find(47), find(38), find(23), find(26)] };
const INSERTS: Setup = { mode: 'hand', tree: treeOf([[5, 11, 14], [20, 23, 29]]), lsm: { mem: [], runs: [] }, ops: [put(8), put(26), put(2), put(32), put(17)] };

// Eleven keys in both. The writes here change keys that are already there, so the tree keeps its shape.
const WHICH: Setup = {
  mode: 'choose',
  tree: treeOf([[2, 5, 8], [11, 14, 17], [20, 23], [26, 29, 32]]),
  lsm: { mem: [8, 17, 32], runs: [[2, 14, 23, 29], [5, 11, 20, 26]] },
  loads: [
    { name: '8 writes, 2 lookups', ops: [put(14), put(5), put(29), find(20), put(11), put(26), put(2), put(23), find(8), put(17)] },
    { name: '8 lookups, 2 writes', ops: [find(5), find(26), find(20), put(14), find(11), find(23), find(35), find(2), put(29), find(20)] },
  ],
};

const MIXED: Op[] = [find(23), put(8), put(17), put(26), put(35), find(41), find(50), put(44), put(53), put(2), put(59), find(11), find(5), find(23)];
const COMPACT: Setup = { mode: 'compact', lsm: THREE_RUNS, ops: MIXED };

const level = (id: string, name: string, setup: Setup, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par: parOf(setup), fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'pages',
  title: 'Pages',
  pitch: 'Keep sorted keys on disk two ways and count the page reads and writes.',
  track: 'fundamentals',
  unit: 'fn-db',
  concepts: ['fn-db-storage', 'sd-db-choice'],
  minutes: 10,
  counts: ['page', 'pages'],
  aim: 'A page is one page read from or written to disk; memory is free. Fewest wins.',
  levels: [
    level(
      'lookups',
      'Lookups',
      LOOKUPS,
      // A wrong page here and there.
      parOf(LOOKUPS) + 3,
      'B-tree against LSM tree lookups: the same 12 keys are stored both ways. Look up 4 keys, each in the B-tree and then in the LSM tree, reading the fewest pages.',
      'Tap a page under the root to read it; in the LSM tree tap memory, then runs from the newest. The level ends after the last key.',
      'In the tree, the keys on the root say which page to go down into. In the LSM tree the runs are read from the newest to the oldest.',
      'The tree read one page for every lookup: 4 in all. The LSM tree read 9, because a key in the oldest run, or in none, costs a read of every run on the way.',
    ),
    level(
      'inserts',
      'Inserts',
      INSERTS,
      parOf(INSERTS) + 3,
      'B-tree against LSM tree writes: insert 5 new keys, each into the B-tree and then into the LSM tree, for the fewest pages read and written.',
      'Tap the B-tree page the key belongs in, then press the button below to write, split, put or flush. It ends after the fifth key.',
      'In the tree a key has one page it belongs in. The LSM tree takes it in memory.',
      'Five writes cost the tree 14 pages: every one read a leaf and wrote it, and two leaves overflowed and split. The LSM tree wrote 1 page, when its memory table filled and was flushed as a run.',
    ),
    level(
      'which',
      'Which one',
      WHICH,
      // Both workloads on the LSM tree.
      workloadCost('lsm', WHICH.tree, WHICH.lsm, WHICH.loads[0].ops) + workloadCost('lsm', WHICH.tree, WHICH.lsm, WHICH.loads[1].ops),
      'Choosing a storage engine: one workload is 8 writes and 2 lookups, the other 8 lookups and 2 writes, each on 11 keys. Give each a B-tree or an LSM tree.',
      'For each workload pick B-tree or LSM tree, then press Run both workloads. The level ends when both have run.',
      'Count what a write costs each structure, and what a lookup costs.',
      'Mostly writes: 7 pages on the LSM tree against 18 on the B-tree. Mostly lookups: 12 on the B-tree against 20 on the LSM tree. Read-heavy or write-heavy is the first question behind which database.',
    ),
    level(
      'compact',
      'When to compact',
      COMPACT,
      // Compacting whenever there is more than one run.
      compactedCost(THREE_RUNS, MIXED, MIXED.map((_, i) => i)),
      'LSM tree compaction: 14 writes and lookups run on an LSM tree of 3 runs. Choose when to compact, merging every run into one, for the fewest pages in all.',
      'Press the Find or Write button to run the next operation; press Compact between them when you choose. It ends after the last one.',
      'Compacting costs a page for every four keys, and makes each lookup after it read one run. Look at what is coming.',
      `Compacting once, after the first flush and just before the lookups, came to ${bestCompaction(THREE_RUNS, MIXED).cost} pages. Never compacting costs ${compactedCost(THREE_RUNS, MIXED, [])}: every lookup of an old key reads every run. Compacting at every chance costs more too, because merging rewrites all the keys each time.`,
      'A page is one page read or written; a compaction writes one for every 4 keys. Fewest wins.',
    ),
  ],
  lesson: {
    name: 'B-trees and LSM trees',
    principle:
      'A B-tree pays on every write, a read and a write in place and now and then a split, to keep any read down to a few pages. An LSM tree makes a write nearly free and pays for it on reads, which may have to look in several runs, and in compaction. That is the first question behind choosing a database: is the load read-heavy or write-heavy?',
    interview:
      'Give the numbers: a real page holds hundreds of keys, so three levels reach a hundred million rows, four reach billions, and the top levels stay in memory. PostgreSQL, SQL Server and MongoDB\'s WiredTiger keep B-trees; RocksDB, Cassandra and ScyllaDB are LSM trees, which is why wide-column stores take very high write rates. Then name what the LSM tree pays: read amplification, which Bloom filters cut by skipping runs that cannot hold the key, and write amplification from compaction. If compaction falls behind, runs pile up and reads slow down.',
    code: `// An LSM tree: a write lands in memory. A
// read looks in memory, then in each run on
// disk, newest first.
TreeMap<Integer, String> mem =
    new TreeMap<>();
Deque<TreeMap<Integer, String>> runs =
    new ArrayDeque<>();

void put(int key, String value) {
  mem.put(key, value);      // no page written
  if (mem.size() == 4) {    // full: flush it
    runs.addFirst(mem);     // one sorted run
    mem = new TreeMap<>();
  }
}

String get(int key) {
  if (mem.containsKey(key)) // no page read
    return mem.get(key);
  for (var run : runs)      // one read a run
    if (run.containsKey(key))
      return run.get(key);
  return null;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

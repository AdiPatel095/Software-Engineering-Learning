import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { calls, cheapest, majority, needed, type Design } from './logic.ts';

export type Setup =
  /** A read: n replicas, and a write that reached w of them. */
  | { kind: 'read'; n: number; w: number }
  /** A design: set r and w for a workload. The dials begin at `start`. */
  | { kind: 'design'; design: Design; start: [r: number, w: number] };

// A read is certain with n - w + 1 replicas asked (the test tries every set of replicas and every place the
// write could be). The fair count is asking all of them: always certain, never needed.
const read = (id: string, name: string, n: number, w: number, goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: needed(n, w),
  fair: n,
  goal,
  how,
  hint: 'Count the replicas the write did not reach. They could be the very ones you ask.',
  insight,
  setup: { kind: 'read', n, w },
});

// A design is scored by the calls it makes above the cheapest legal setting, so its par is 0. The fair count
// is what a majority for both reads and writes costs above that.
function design(id: string, name: string, d: Design, start: [number, number], goal: string, how: string, hint: string, insight: string): Level<Setup> {
  const m = majority(d.n);
  return { id, name, par: 0, fair: calls(d, m, m) - cheapest(d).calls, goal, how, aim: 'Counts the calls the workload makes beyond the cheapest safe setting. None is perfect.', hint, insight, setup: { kind: 'design', design: d, start } };
}

const game: GameDef<Setup> = {
  id: 'quorum',
  title: 'Quorum',
  pitch: 'Read as few replicas as you can and still be sure of the latest write.',
  track: 'system-design',
  unit: 'sd-storage',
  concepts: ['sd-replication', 'sd-consensus-quorums', 'sd-consistency'],
  minutes: 7,
  counts: ['call', 'calls'],
  aim: 'A call is one replica asked. Fewest calls wins.',
  levels: [
    read(
      'three',
      '2 of 3',
      3,
      2,
      'Quorum read: the latest write reached 2 of these 3 replicas, and you cannot tell which. Ask the fewest replicas that guarantee you see that write.',
      'Tap the replicas to ask, then press Send the read. The level ends when the answers are in; a stale read loses it.',
      'One replica missed the write, and the first one you asked was that one. Asking two left it nowhere to hide: 2 + 2 is more than 3.',
    ),
    read(
      'five',
      '3 of 5',
      5,
      3,
      'Quorum read: the latest write reached 3 of these 5 replicas, and you cannot tell which. Ask the fewest replicas that guarantee you see that write.',
      'Tap the replicas to ask, then press Send the read. The level ends when the answers are in; a stale read loses it.',
      'Two replicas could be stale, and the two you asked first were. The third had to hold the write: any 3 of 5 overlap any other 3.',
    ),
    read(
      'one',
      '1 of 5',
      5,
      1,
      'Quorum read: the latest write reached just 1 of these 5 replicas, and you cannot tell which. Ask the fewest replicas that guarantee you see that write.',
      'Tap the replicas to ask, then press Send the read. The level ends when the answers are in; a stale read loses it.',
      'A write that waits for one replica is fast and leaves four that may be stale. To be certain, a read has to ask every one of them.',
    ),
    read(
      'all',
      '5 of 5',
      5,
      5,
      'Quorum read: the latest write waited for all 5 of these replicas. Ask the fewest replicas that guarantee you see that write.',
      'Tap the replicas to ask, then press Send the read. The level ends when the answers are in; a stale read loses it.',
      'When a write reaches every replica, any single one will do. The work has moved from the read to the write.',
    ),
    design(
      'reads',
      'Mostly reads',
      { n: 5, reads: 9, writes: 1 },
      [3, 3],
      'Quorum tuning: 5 replicas, 9 reads per write. Set W (a write waits for) and R (a read asks) so no read is stale and one replica may be down. Fewest calls.',
      'Tap or slide the beads on the W and R rods, press Try these settings, then Keep these settings once the trial passes.',
      'Reads are the common case, so make them cheap and let the rare write pay. Then try the cheapest read of all, and see what one replica going down does to its write.',
      'With reads nine times as common, a read asks 2 and a write waits for 4: 22 calls where a majority for both makes 30. A read that asks 1 would be cheaper still, but its write would need all 5 and stop the moment one replica is down.',
    ),
    design(
      'writes',
      'Mostly writes',
      { n: 5, reads: 2, writes: 8 },
      [3, 3],
      'Quorum tuning: 5 replicas, 8 writes per 2 reads. Set W (a write waits for) and R (a read asks) so no read is stale and one replica may be down. Fewest calls.',
      'Tap or slide the beads on the W and R rods, press Try these settings, then Keep these settings once the trial passes.',
      'The rule is only that the two add up to more than 5. Which of them should carry the weight this time?',
      'The same rule, tilted the other way: a write waits for 2 and a read asks 4. The two only have to add up to more than the number of replicas, and the cheap side goes to whichever the workload does most.',
    ),
  ],
  lesson: {
    name: 'Quorums: R + W > N',
    principle:
      'With N replicas, a write that waits for W of them and a read that asks R of them must share at least one replica whenever R + W > N, so the read always sees the latest write. Tuning R and W moves the cost between reads and writes. Pushing either to N makes the other as cheap as it gets, and stops that operation when a single replica is down.',
    interview:
      'Say it for leaderless stores such as Cassandra or Dynamo: N = 3, W = 2, R = 2. The everyday form is a leader with asynchronous followers: a write acknowledged by the leader alone is W = 1, so a read from a follower can be stale, which is the read-your-writes bug. Fix it for the writer by reading from the leader or from a replica that has caught up to the write. The overlap is necessary, not sufficient: concurrent writes and sloppy quorums can still surprise you.',
    code: `// A quorum read: ask every replica and keep the newest of the
// first R answers. With R + W > N, one of them holds the latest write.
Versioned read(String key) throws InterruptedException {
  CompletionService<Versioned> asked = new ExecutorCompletionService<>(pool);
  for (Replica replica : replicas) asked.submit(new Get(replica, key));  // a Callable
  Versioned newest = null;
  int answered = 0;
  for (int i = 0; i < replicas.size() && answered < R; i++) {
    try {
      Versioned v = asked.take().get();        // the next replica to answer
      answered++;
      if (newest == null || v.version > newest.version) newest = v;
    } catch (ExecutionException down) {
      // a replica that failed does not count
    }
  }
  if (answered < R) throw new IllegalStateException("fewer than R answered");
  return newest;                               // with R = N, one silent replica hangs this
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

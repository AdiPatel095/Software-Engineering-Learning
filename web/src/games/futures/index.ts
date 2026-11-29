import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { LevelId } from './logic.ts';

export type Setup = { plan: LevelId };

const level = (id: LevelId, name: string, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({ id, name, par: 0, fair: 0, goal, how, hint, insight, setup: { plan: id } });

const game: GameDef<Setup> = {
  id: 'futures',
  title: 'Futures',
  pitch: 'Finish a set of calls as early as the threads allow.',
  track: 'fundamentals',
  unit: 'fn-java',
  concepts: ['fn-java-async'],
  minutes: 5,
  counts: ['turn late', 'turns late'],
  aim: 'A turn late is a turn past the earliest finish any choice allows. None is perfect.',
  levels: [
    level(
      'apart',
      'Three calls',
      'Async calls: three calls of 3, 2 and 4 turns that do not need each other, on a pool of 3 threads. Choose how they are started so all three finish earliest.',
      'Tap a way under the calls, then press Run. The chart fills a lane per thread, turn by turn, and the level ends with the run.',
      'Nothing here waits for anything else.',
      'Side by side the three took as long as the longest, 4 turns. One after another they took the sum, 9.',
    ),
    level(
      'common',
      'The common pool',
      'The common pool: three blocking calls of 4 turns, and two parallel stream tasks that can run only on the common pool of 2 threads. Choose where the calls run.',
      'Tap the common pool or their own executor, then press Run. The chart fills a lane per thread, and the level ends with the run.',
      'The common pool has two threads, and the stream work can only run there.',
      'On the common pool the blocking calls held both threads and the stream work waited behind them: 8 turns. On their own executor everything ran at once: 4.',
    ),
    level(
      'combine',
      'Two, then one',
      'Combining futures: C needs the results of A, 3 turns, and B, 2 turns, on a pool of 2 threads. Choose how A and B are run so that C finishes earliest.',
      'Tap a way under A and B, then press Run. The chart fills a lane per thread, turn by turn, and the level ends with the run.',
      'A and B do not need each other.',
      'A and B ran together and C began when the slower one ended: 5 turns, the longest path through the graph.',
    ),
    level(
      'starve',
      'A pool of two',
      'Thread starvation: tasks X and Y each need the result of task Z, and X, Y, Z and W share a pool of 2 threads. Choose how X and Y wait so all four finish.',
      'Tap get() or thenApply for X and for Y, then press Run. A run in which every thread waits for ever fails the level.',
      'Count the threads that are left for Z when X and Y are both waiting.',
      'With get(), X and Y held both threads while they waited for Z, and Z had no thread to run on: nothing could ever finish. Composed, they took a thread only once Z was done.',
    ),
    level(
      'virtual',
      'Cheap to block',
      'Blocking code: X and Y wait with get() for task Z, and W runs too. Keep the code as it is and choose what the four tasks run on so that all of them finish.',
      'Tap 2 platform threads or virtual threads, then press Run. A run in which every thread waits for ever fails the level.',
      'A virtual thread that waits gives its carrier back.',
      'The code still blocks, but a waiting virtual thread holds no carrier, so Z ran. Blocking became cheap. The limit that remains is whatever the calls share downstream.',
    ),
  ],
  lesson: {
    name: 'Compose, do not block; virtual threads',
    principle:
      'Asynchronous code is a graph of work, and it can finish no earlier than its longest path. A thread waiting on get() is a thread doing nothing, and in a small pool the waiting tasks can hold every thread the awaited task needs. Compose instead, so a task takes a thread only when it can run. Blocking I/O belongs on its own executor, not on the common pool. A virtual thread that blocks gives its carrier back.',
    interview:
      'Say thenApply maps a result and thenCompose chains another async call. Say supplyAsync without an executor uses the common pool, about one thread a core less one, shared with parallel streams, so blocking calls there starve everything. Virtual threads make blocking cheap: one per task, never pooled. They do not add database connections, so cap concurrency at the real bottleneck.',
    code: `var io = Executors
    .newVirtualThreadPerTaskExecutor();

var p = supplyAsync(
    () -> profiles.get(id), io);
var o = supplyAsync(
    () -> orders.recent(id), io);
var r = p
    .thenCompose(pr -> risk.scoreAsync(pr))
    .completeOnTimeout(Risk.UNKNOWN, 500, MS)
    .exceptionally(ex -> Risk.UNKNOWN);

allOf(p, o, r).orTimeout(2, SECONDS).join();
var d = new Dashboard(
    p.join(), o.join(), r.join());
// thenApply here would give a future
// of a future: compose async with async.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

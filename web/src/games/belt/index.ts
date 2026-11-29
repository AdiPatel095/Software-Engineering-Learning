import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Load, Settings } from './logic.ts';

export type Setup = {
  load: Load;
  /** Where the two rods stand when the level opens. */
  start: Settings;
};

const every = (turns: number, jobs: number) => Array.from({ length: turns }, () => jobs);
/** `size` jobs at once, every `gap` turns, `times` times over. */
const bursts = (gap: number, size: number, times: number) => Array.from({ length: gap * times }, (_, t) => (t % gap === 0 ? size : 0));

const level = (id: string, name: string, par: number, fair: number, setup: Setup, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({ id, name, par, fair, goal, how, hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'belt',
  title: 'Belt',
  pitch: 'Size a queue and a pool of workers for a load that comes in bursts.',
  track: 'fundamentals',
  unit: 'fn-os',
  concepts: ['fn-os-pools', 'fn-go-patterns', 'sd-queues-streams'],
  minutes: 8,
  counts: ['point', 'points'],
  aim: 'Points: 1 a worker, 1 a turn blocked, 3 a dropped job, 1 a turn a job waits too long. Fewest wins.',
  levels: [
    level(
      'steady',
      'Steady',
      3,
      4,
      { load: { producers: [every(12, 1)], work: 3, full: 'wait', target: 1, maxBelt: 6, maxWorkers: 6 }, start: { belt: 2, workers: 1 } },
      'Size a worker pool and its queue: a job arrives each turn for 12 turns and keeps a worker busy 3 turns. A job may wait 1 turn; a full belt blocks the producer.',
      'Tap beads on the belt rod to set its seats and on the workers rod to hire, then press Run the shift. It ends with the shift.',
      'While one job is being worked on, how many more arrive?',
      'Three workers, because a job arrives every turn and stays for three: the work in flight is the rate times the time each job takes. With enough hands the belt has nothing to hold.',
    ),
    level(
      'bursts',
      'Bursts',
      2,
      4,
      { load: { producers: [bursts(6, 4, 3)], work: 3, full: 'drop', target: 3, maxBelt: 6, maxWorkers: 6 }, start: { belt: 0, workers: 2 } },
      'Size a worker pool and its queue for bursts: 4 jobs land at once every 6 turns, 3 times, each 3 turns of work. A job may wait 3 turns; a full belt drops it.',
      'Tap beads on the belt rod to set its seats and on the workers rod to hire, then press Run the shift. It ends with the shift.',
      'Count the jobs over the whole shift, not at the peak. What has to hold the ones that cannot start at once?',
      'Two workers keep up with four jobs every six turns, and the belt held the two that had to wait. Hiring for the peak would have meant four workers who stand idle half the shift.',
    ),
    level(
      'overload',
      'Too much',
      4,
      6,
      { load: { producers: [every(18, 1), every(18, 1)], work: 2, full: 'wait', target: 2, maxBelt: 6, maxWorkers: 6, endless: true }, start: { belt: Infinity, workers: 2 } },
      'Overload: two producers each bring a job every turn for 18 turns, 2 turns of work each. The belt has no end; a job may wait 2 turns. Find the cheapest setting.',
      'Tap beads on the workers rod to hire; Give the belt an end lets you set its seats. Then press Run the shift, which ends the level.',
      'Try any belt you like. Then look at how many jobs come in each turn and how many go out.',
      'No belt length fixed it. More jobs came in each turn than went out, so a short belt made the producers wait and an endless one only hid the trouble as a wait that kept climbing. A pool that matches the rate was the only cure.',
    ),
    level(
      'slow',
      'One slow worker',
      3,
      5,
      { load: { producers: [bursts(5, 4, 4)], work: 2, slow: { count: 1, work: 6 }, full: 'wait', target: 2, maxBelt: 6, maxWorkers: 6 }, start: { belt: 1, workers: 2 } },
      'Size a pool with one slow worker: 4 jobs land every 5 turns, 4 times. The first worker hired takes 6 turns a job, the rest 2. A job may wait 2 turns.',
      'Tap beads on the belt rod to set its seats and on the workers rod to hire, then press Run the shift. It ends with the shift.',
      'Two quick workers would be enough. How much of a worker is the slow one?',
      'Two workers looked enough on paper, but the slow one finishes a job in 6 turns where the others take 2. Size a pool by what it gets through, not by its head count, and give the belt room for the burst.',
    ),
  ],
  lesson: {
    name: 'Queues, backpressure and sizing a pool',
    principle:
      'A queue smooths bursts; it cannot fix a rate that is too high on average. A bounded queue pushes back on the producers when it fills, which is backpressure; an unbounded one turns overload into waiting, and then into memory. Size the workers for the steady rate, and give the queue just enough room for the bursts.',
    interview:
      "Size with Little's law: work in flight is the arrival rate times the time per job. Executors.newFixedThreadPool hides an unbounded queue, so say you would build a ThreadPoolExecutor with a bounded ArrayBlockingQueue and a rejection policy such as CallerRunsPolicy. The same picture is consumer lag in Kafka or SQS: the backlog grows at the produce rate minus the consume rate. In Go it is a buffered channel feeding a fixed number of worker goroutines.",
    code: `// 4 workers and room for 100 waiting jobs.
// When both are full the caller runs the job
// itself, which slows the producer down.
ExecutorService pool = new ThreadPoolExecutor(
    4, 4,          // core = max: a fixed pool
    0, TimeUnit.SECONDS,
    new ArrayBlockingQueue<>(100),  // bounded
    new ThreadPoolExecutor.CallerRunsPolicy());

for (Job job : jobs) {
  pool.execute(() -> handle(job));
}
pool.shutdown();
pool.awaitTermination(1, TimeUnit.MINUTES);

// The trap: Executors.newFixedThreadPool(4)
// has the same 4 workers and an unbounded
// queue. Overload piles up as latency, then
// as memory, and nothing pushes back.

// Go: jobs := make(chan Job, 100) and 4
// goroutines that range over it. A send
// blocks while the buffer is full.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

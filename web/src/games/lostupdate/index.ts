import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Shape } from './logic.ts';

export type Setup = {
  /** break: run the threads so that x ends as low as it can. fix: place the lock. retry: finish with a refused swap. */
  mode: 'break' | 'fix' | 'retry';
  shape: Shape;
  threads: number;
  /** fix: the fewest steps, over all threads, that have to sit inside the lock (proven in the test). */
  fewest?: number;
};

const level = (id: string, name: string, setup: Setup, par: number, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par, fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'lostupdate',
  title: 'Lost update',
  pitch: 'Be the scheduler: make two threads lose a count, then make that impossible.',
  track: 'fundamentals',
  unit: 'fn-os',
  concepts: ['fn-os-races', 'fn-java-concurrency', 'fn-go-sync', 'cd-concurrency-coding', 'sd-lld-concurrency'],
  minutes: 8,
  counts: ['run', 'runs'],
  aim: 'A run is one schedule played until every thread has finished. Fewest wins.',
  levels: [
    level(
      'two',
      'Two threads',
      { mode: 'break', shape: 'plain', threads: 2 },
      1,
      2,
      'A race condition: two threads each run x++ as read x, add 1, write x, so x should end at 2. Schedule them so an update is lost and x ends at 1.',
      'You are the scheduler: tap a thread to run its next step. A run ends when all have finished; Run again starts another.',
      'Each thread adds 1 to its own copy of x. Let both take their copy before either writes it back.',
      'Both threads read 0, so both wrote 1, and one update was gone. Of the 20 orders these six steps can run in, 18 lose it the same way.',
    ),
    level(
      'three',
      'Three threads',
      { mode: 'break', shape: 'plain', threads: 3 },
      1,
      2,
      'A race condition: three threads each run x++ as read x, add 1, write x, so x should end at 3. Schedule them so x ends at 1.',
      'You are the scheduler: tap a thread to run its next step. A run ends when all have finished; Run again starts another.',
      'The last write wins. Let every thread read before anyone writes.',
      'Three updates and one survivor, because everyone read 0. The count can come out anywhere from 1 to 3, which is why this bug looks random in production.',
    ),
    level(
      'fix',
      'Place the lock',
      { mode: 'fix', shape: 'padded', threads: 2, fewest: 6 },
      0,
      2,
      'Fix a race with a lock: two threads each parse, read x, add 1, write x, reply. Lock steps so that no schedule loses an update, and lock no more than needed.',
      'Tap a step, or drag across several, to move it in or out of the lock. Then press Search every schedule; a safe lock ends it.',
      'The lock has to cover the whole trip, from reading x to writing it back.',
      'With read, add and write inside the lock in both threads, the search found no schedule that loses an update. Locking parse or reply too would be just as safe, but then every other thread waits on work that never touches x.',
      'A search that still loses an update costs 2, a step locked for nothing 1. None is perfect.',
    ),
    level(
      'lockwrite',
      'Lock only the write',
      { mode: 'break', shape: 'lockwrite', threads: 2 },
      1,
      2,
      'A lock around the write alone: two threads each read x, add 1, then lock, write x and unlock. Schedule them so an update is lost and x ends at 1.',
      'You are the scheduler: tap a thread to run its next step. A run ends when all have finished; Run again starts another.',
      'The lock makes the writes take turns. It does nothing about what was read before it.',
      'The writes took turns and it changed nothing: both threads had already read 0. A lock around part of a read-modify-write protects nothing.',
    ),
    level(
      'cas',
      'Compare and swap',
      { mode: 'retry', shape: 'cas', threads: 2 },
      1,
      2,
      'Compare and swap, no lock: two threads read x and add 1, and a write goes through only if x still holds what was read, else it retries. Get a swap refused.',
      'You are the scheduler: tap a thread to run its next step. A run ends when all have finished; Run again starts another.',
      'Let both threads read, then let one of them finish. Watch the swap of the other.',
      'The second swap saw that x was no longer what it had read, refused to write and went round again: 0 of 20 schedules lose an update. Nobody waited for a lock; the loser did its work twice.',
    ),
  ],
  lesson: {
    name: 'Race conditions and the lost update',
    principle:
      'x++ is three steps: read, add, write. Another thread can run between them, read the same old value and write on top of yours, so one update is lost. Mutual exclusion has to cover the whole read-modify-write, not only the write. An atomic compare-and-swap gives the same safety without blocking: it writes only if the value is still the one it read, and retries when it is not.',
    interview:
      'Say why count++ is not atomic, then pick the tool: synchronized or a ReentrantLock for a compound action, AtomicInteger (LongAdder when the counter is very hot) for one variable, sync.Mutex or sync/atomic in Go. volatile gives visibility, not atomicity. The same bug hides in every check-then-act, such as containsKey followed by put: make it one atomic step with merge, computeIfAbsent or a lock around both.',
    code: `// x++ is read, add, write. Two threads can
// both read 5 and both write 6: one is lost.
class Counter {
  private int x;
  // Fix 1: a lock around all three steps.
  synchronized void inc() { x++; }
}

// Fix 2: compare-and-swap. Nobody blocks; the
// loser sees x changed, reads again, retries.
class AtomicCounter {
  final AtomicInteger x = new AtomicInteger();
  void inc() {   // what incrementAndGet() does
    for (;;) {
      int seen = x.get();
      if (x.compareAndSet(seen, seen + 1))
        return;
    }
  }
}

// Go: mu.Lock(); x++; mu.Unlock()
//  or: var x atomic.Int64; x.Add(1)`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { parFor } from './logic.ts';

export type Setup = {
  /**
   * break: schedule the two workers until a late write lands. place: choose where the lease number is
   * checked and watch the worst schedule run against it. holds: try to break the store that checks.
   */
  mode: 'break' | 'place' | 'holds';
  /** Ticks a lease lasts while its holder is paused. */
  ttl: number;
};

const breakIt = (id: string, name: string, ttl: number, goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: parFor(ttl),
  fair: parFor(ttl) + 2,
  goal,
  how,
  hint: 'A lease only runs down while its holder is paused. Watch who the lock goes to next, and whose write lands last.',
  insight,
  setup: { mode: 'break', ttl },
});

const game: GameDef<Setup> = {
  id: 'fence',
  title: 'Fencing',
  pitch: 'Make two workers both believe they hold the lock, then make that harmless.',
  track: 'system-design',
  unit: 'sd-reliability',
  concepts: ['sd-distributed-locks'],
  minutes: 7,
  counts: ['move', 'moves'],
  aim: 'A move is one worker step run or one press of Let time pass. Fewest wins.',
  levels: [
    breakIt(
      'break',
      'Break it',
      1,
      'A distributed lock with a lease of 1 tick. As the scheduler, make one worker write to the store after its lease ran out, landing over the other\'s newer write.',
      'Tap a worker\'s column to run its next step, or press Let time pass. It ends when a late write lands; both landing in turn fails.',
      'One worker paused, its lease ran out, the other took the lock and wrote, and the first woke up and wrote over it. It never learned the lock was gone.',
    ),
    breakIt(
      'longer',
      'A longer lease',
      3,
      'A distributed lock with a lease of 3 ticks. As the scheduler, make one worker write to the store after its lease ran out, landing over the other\'s newer write.',
      'Tap a worker\'s column to run its next step, or press Let time pass. It ends when a late write lands; both landing in turn fails.',
      'Two more ticks of the clock and it broke the same way. However long the lease, a pause can be longer.',
    ),
    {
      id: 'check',
      name: 'Where to check',
      par: 0,
      fair: 1,
      goal: 'Fencing tokens: a lock service numbers each lease 1, 2, 3. Choose where that number is checked so a worker whose lease ran out cannot write over a newer one.',
      how: 'Drag or tap the check to the lock service, a worker or the store. The worst schedule runs; it ends when the old write is refused.',
      aim: 'Counts each place tried where the old write still lands. None is best.',
      hint: 'Ask who is still there to compare numbers at the moment the late write arrives.',
      insight: 'A check made by the worker, or answered by the lock service, is already old when the write lands: the pause comes after it. Only the store is there when the late write arrives.',
      setup: { mode: 'place', ttl: 1 },
    },
    {
      id: 'holds',
      name: 'Try again',
      par: 0,
      fair: 0,
      goal: 'Fencing tokens: the store refuses any write whose lease number is lower than the last it saw. As the scheduler, try to make a late write land anyway.',
      how: 'Tap a worker\'s column to run its next step, or press Let time pass. Press It holds when you are sure it cannot break.',
      aim: 'Nothing is counted here: trying schedules costs nothing.',
      insight: 'Both workers could still believe they held the lock. It no longer mattered: the late write carried an old number, and the store turned it away. Without that check, 362 of the same 1,556 schedules corrupt the store.',
      setup: { mode: 'holds', ttl: 1 },
    },
  ],
  lesson: {
    name: 'Fencing tokens',
    principle:
      'A lease can run out while its holder is paused, so "I hold the lock" is never something a worker can know. Have the lock service number every lease, and have the resource refuse any write whose number is lower than the last it saw: the late write becomes harmless. The timeout keeps the system moving; the token keeps it correct.',
    interview:
      'A Redis lock with a TTL is the mid-level answer. Add that a GC pause can outlive any TTL, so every write carries a fencing token the storage checks, or the write is made idempotent. A controller that claims a Postgres advisory lock can do the same: each claim mints an epoch, every write it makes carries that epoch, and the store rejects an older one, so a retired instance that wakes up can do nothing.',
    code: `// The resource checks the token where the write lands,
// so no pause can come between the check and the write.
class Store {
  private long lastSeen = 0;
  private String value;

  synchronized boolean write(long token, String v) {
    if (token < lastSeen) return false;   // stale holder
    lastSeen = token;
    value = v;
    return true;
  }
}

// The same check in SQL. Zero rows changed: you lost the lock.
//   UPDATE batches SET status = 'DONE', fence = :tok
//    WHERE id = 7 AND fence <= :tok`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

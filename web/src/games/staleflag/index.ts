import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Fix } from './logic.ts';

export type Setup =
  /** One flag, two threads. `target`: the turns A is to be kept spinning after the flag is set. */
  | { mode: 'stale' | 'holds'; volatile: boolean; target: number }
  /** count++ from two threads: lose an update. */
  | { mode: 'break'; fix: Fix }
  /** Put a declaration on the counter; the game plays its worst schedule against it. */
  | { mode: 'choose' }
  /** Be the compare-and-swap: let each write through or refuse it. */
  | { mode: 'cas' };

const level = (id: string, name: string, setup: Setup, par: number, fair: number, goal: string, how: string, insight: string, hint?: string, aim?: string): Level<Setup> => ({ id, name, par, fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'staleflag',
  title: 'Stale flag',
  pitch: 'Keep a thread spinning on a flag another thread already changed.',
  track: 'fundamentals',
  unit: 'fn-os',
  concepts: ['fn-os-atomics'],
  minutes: 7,
  counts: ['miss', 'misses'],
  aim: 'A miss is a run or a choice that does not do what the level asks. None is perfect.',
  levels: [
    level(
      'stale',
      'Break it',
      { mode: 'stale', volatile: false, target: 10 },
      0,
      3,
      'Memory visibility in Java: thread A loops while done is false, B sets done = true, and each works on its own copy. Keep A spinning 10 turns after B sets it.',
      'You are the machine: tap Run, Flush or Reload for A or B, in any order. It ends at 10 turns or when A leaves the loop.',
      'B set the flag and A went round ten more times, because nothing made the machine write the copy of B back or refresh the copy of A. With no rule that forces it, a thread may never see what another thread wrote.',
      'Nothing makes you copy anything. A only ever looks at its own copy.',
      'Counts the turns A fell short of 10 spins after the flag was set. None is perfect.',
    ),
    level(
      'volatile',
      'volatile',
      { mode: 'holds', volatile: true, target: 10 },
      0,
      0,
      'Memory visibility with volatile: A loops while done is false and B sets done = true. Every write goes to memory and every read comes from it. Keep A spinning.',
      'You are the machine: tap Run, Flush or Reload for A or B, in any order. The level ends when A leaves the loop.',
      'The write was in memory the moment B made it, and the next read of A came from memory: A stopped on its next turn. The machine had nothing left to hold back.',
    ),
    level(
      'count',
      'count++',
      { mode: 'break', fix: 'volatile' },
      0,
      1,
      'A race on a volatile counter: two threads each run count++ as read count, add 1, write count. Schedule them so an update is lost and count ends at 1.',
      'You are the scheduler: tap a thread to run its next step. A run that loses nothing starts again; count at 1 ends the level.',
      'Both threads read 0 from memory, as fresh as volatile promises, and both wrote 1. count++ is three steps, and volatile makes each of them visible, not the three of them one: 18 of the 20 schedules lose an update.',
      'Every read is fresh. Look at what can happen between the read of a thread and its write.',
    ),
    level(
      'fix',
      'Three declarations',
      { mode: 'choose' },
      0,
      1,
      'Make count++ safe from two threads: of three declarations of the counter, two stop a lost update. Find both; each is run against threads that take turns.',
      'Tap a declaration to put it on the counter and run the threads against it. The level ends when both safe ones have run.',
      'synchronized lets one thread at a time through all three steps: 2 schedules are left and neither loses an update. AtomicInteger lets the threads interleave and refuses a write made from a stale read: 0 of 20 lose one. volatile only changes what a thread sees.',
      'One of the three changes what a thread sees and nothing else.',
    ),
    level(
      'cas',
      'Compare and swap',
      { mode: 'cas' },
      0,
      0,
      'Compare and swap: count is an AtomicInteger, and two threads each get(), add 1 and compareAndSet. You decide each swap. End with count at 2 and a write refused.',
      'Tap a thread to run its next step; at compareAndSet press Let it through or Refuse it. A run with no write refused starts again.',
      'A write went through only while count still held what its thread had read. The thread that lost the race was refused, read again and added 1 to the new value: both updates landed, and nobody held a lock.',
      'Compare what the thread read with what count holds now.',
    ),
  ],
  lesson: {
    name: 'Visibility, volatile and compare-and-swap',
    principle:
      'Unless something creates a happens-before edge between a write and a read, a thread may never see what another thread wrote: it is free to keep working on its own copy. volatile gives visibility and not atomicity: every read is fresh, and count++ is still a read, an add and a write. synchronized and the atomic classes give both. Compare-and-swap is a write that goes through only if nobody else got there first.',
    interview:
      'Asked why a stop flag needs volatile, say that without a happens-before edge the JIT may hoist the read out of the loop and keep it in a register, so the loop can spin for ever; volatile, a lock or AtomicBoolean creates the edge. Asked whether volatile makes count++ safe, say no and name the tool: synchronized for a compound action, AtomicInteger for one variable, LongAdder for a very hot counter, a lock again when an invariant spans two fields. CAS is one instruction (lock cmpxchg on x86); the loser retries instead of blocking, and ABA is what it cannot see.',
    code: `class Worker {
  private volatile boolean done;   // without volatile, run()
  void run()  { while (!done) work(); }   // may never see it
  void stop() { done = true; }
}

class Hits {
  private volatile int n;
  void lossy() { n++; }            // read, add, write: loses

  private int m;
  synchronized void locked() { m++; }   // one at a time

  private final AtomicInteger a = new AtomicInteger();
  void atomic() {                  // same result as
    int seen;                      // a.incrementAndGet()
    do {
      seen = a.get();
    } while (!a.compareAndSet(seen, seen + 1));
  }
}

// Go: var done atomic.Bool; var n atomic.Int64; n.Add(1)
//     n.CompareAndSwap(old, old+1)`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

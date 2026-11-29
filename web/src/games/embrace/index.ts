import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { round, type Table } from './logic.ts';

export type Setup = {
  /** break: schedule the threads into a deadlock. fix: reorder lock steps until no schedule can deadlock. */
  mode: 'break' | 'fix';
  table: Table;
  /** How the picture of who holds and who waits is laid out: threads in a row over their columns, or a table. */
  layout: 'row' | 'ring';
  /** fix: the fewest threads whose order has to change (proven in the test). */
  fewest?: number;
};

const WORDS = { take: 'take', work: 'work', release: 'release' };
const TWO: Table = { locks: ['A', 'B'], threads: [{ name: 'T1', needs: [0, 1] }, { name: 'T2', needs: [1, 0] }], words: WORDS };
const THREE: Table = { locks: ['A', 'B'], threads: [{ name: 'T1', needs: [0, 1] }, { name: 'T2', needs: [1, 0] }, { name: 'T3', needs: [0, 1] }], words: WORDS };

const level = (id: string, name: string, setup: Setup, par: number, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par, fair, goal, how, ...(aim ? { aim } : {}), hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'embrace',
  title: 'Deadly embrace',
  pitch: 'Schedule threads into a deadlock, then reorder their locks so that none can happen.',
  track: 'fundamentals',
  unit: 'fn-os',
  concepts: ['fn-os-deadlock'],
  minutes: 7,
  counts: ['step', 'steps'],
  aim: 'A step is one step a thread runs. Fewest wins.',
  levels: [
    level(
      'two',
      'Two locks',
      { mode: 'break', table: TWO, layout: 'row' },
      2,
      4,
      'A deadlock: thread T1 takes lock A, then B; thread T2 takes B, then A. Run them in an order that leaves both waiting for ever.',
      'You are the scheduler: tap a thread to run its next step. The level ends when no thread can move; Run again starts over.',
      'Let each thread take its first lock before either takes its second.',
      'T1 held A and wanted B; T2 held B and wanted A. That loop of waiting never ends, and 2 of the 4 schedules these threads have run straight into it.',
    ),
    level(
      'order',
      'One order',
      { mode: 'fix', table: THREE, layout: 'row', fewest: 1 },
      0,
      1,
      'Prevent a deadlock: three threads each take locks A and B, each in its own order. Swap the order in as few threads as you can so no schedule deadlocks.',
      'Drag a lock step past the other in its column, or tap it, to swap the two. Then press Search every schedule; a safe one ends it.',
      'Two of the threads agree on an order. One does not.',
      'T2 was the only thread that took B before A. Now whoever holds A is the only one who can ask for B, so no loop of waiting can form: 0 of 6 schedules deadlock.',
      'A failed search costs 1, as does each thread changed beyond the fewest needed. None is perfect.',
    ),
    level(
      'table',
      'Five philosophers',
      { mode: 'break', table: round(5), layout: 'ring' },
      5,
      7,
      'Dining philosophers: five threads round a table, five forks as locks. Each takes its left fork, then its right, eats and puts both down. Deadlock all five.',
      'You are the scheduler: tap a philosopher to run its next step. The level ends when nobody can move; Run again starts over.',
      'Nobody may get to eat. Give every philosopher exactly one fork.',
      'Everyone held one fork and waited for the next, all the way round the table. Only 120 of 13,712,800 schedules end like this, which is why such a bug passes every test and waits for a busy day.',
    ),
    level(
      'lefty',
      'Break the ring',
      { mode: 'fix', table: round(5), layout: 'ring', fewest: 1 },
      0,
      1,
      'Dining philosophers: each of five takes the fork on its left, then the one on its right, so the table can deadlock. Swap the order of as few as you can.',
      'Drag a fork step past the other in its column, or tap it, to swap the two. Then press Search every schedule; a safe one ends it.',
      'The loop needs everyone to reach the same way round. What if one does not?',
      'One philosopher who reaches the other way is enough: the loop of waiting can no longer close, and 0 of 10,625,504 schedules deadlock. A global order does exactly this: take the lower-numbered fork first, and P5 is the one who changes.',
      'A failed search costs 1, as does each thread changed beyond the fewest needed. None is perfect.',
    ),
  ],
  lesson: {
    name: 'Deadlock and lock ordering',
    principle:
      'A deadlock is a loop of waiting: each thread holds a lock and waits for one that the next thread holds. It needs four things at once: locks only one thread can hold, a thread that keeps one while it waits for another, nobody able to take a lock away, and the loop itself. Take locks in one global order and the loop cannot form.',
    interview:
      'Name the four conditions (mutual exclusion, hold and wait, no preemption, circular wait) and say which one you break. Lock ordering is the usual answer. The other ways out are tryLock with a timeout that gives up and releases what it holds, one coarse lock in place of several, or sharing nothing. To find one in production take a thread dump: jstack prints the loop. Databases detect it and abort one transaction, which the caller retries.',
    code: `// transfer(a, b) meets transfer(b, a): each
// holds one account and waits for the other.
void transfer(Account a, Account b, long n) {
  synchronized (a) {
    synchronized (b) { move(a, b, n); }
  }
}
// One global order, lower id first: no loop.
void inOrder(Account a, Account b, long n) {
  Account first = a.id() < b.id() ? a : b;
  Account second = first == a ? b : a;
  synchronized (first) {
    synchronized (second) { move(a, b, n); }
  }
}

// Or give up instead of waiting for ever:
if (a.lock.tryLock(50, MILLISECONDS)) {
  try {
    if (b.lock.tryLock(50, MILLISECONDS)) {
      try { move(a, b, n); }
      finally { b.lock.unlock(); }
    }
  } finally { a.lock.unlock(); }
}                 // if not: back off, retry`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

// Deadly embrace: threads that each need two locks. A thread takes one, then the other, works, and gives both
// back. If the threads do not agree on the order, a schedule exists in which each holds one lock and waits for
// one that another holds: a loop of waiting that never ends. Running steps is the scheduler in
// ../lostupdate/engine.ts; this file builds the programs, finds the loop and scores the fixes.

import { ended, explore, nextStep, outcome, start, witness, type Found, type Program, type State } from '../lostupdate/engine.ts';

export type Table = {
  /** What each lock is called. */
  locks: string[];
  /** Each thread and the two locks it needs, in the order it takes them. */
  threads: { name: string; needs: [number, number] }[];
  words: { take: string; work: string; release: string };
};

/** Philosophers round a table: each needs the fork on the left, then the one on the right. */
export function round(n: number): Table {
  return {
    locks: Array.from({ length: n }, (_, i) => `${i + 1}`),
    threads: Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, needs: [i, (i + 1) % n] })),
    words: { take: 'fork', work: 'eat', release: 'put down' },
  };
}

/** The locks thread `t` takes, in order. `flipped` swaps the two. */
export const order = (table: Table, t: number, flipped?: boolean[]): [number, number] => {
  const [a, b] = table.threads[t].needs;
  return flipped?.[t] ? [b, a] : [a, b];
};

export function program(table: Table, flipped?: boolean[]): Program {
  return {
    locks: table.locks.length,
    threads: table.threads.map((thread, t) => {
      const [a, b] = order(table, t, flipped);
      return {
        name: thread.name,
        steps: [
          { op: 'lock', lock: a, label: `${table.words.take} ${table.locks[a]}` },
          { op: 'lock', lock: b, label: `${table.words.take} ${table.locks[b]}` },
          { op: 'work', label: table.words.work },
          { op: 'unlock', locks: [a, b], label: table.words.release },
        ],
      };
    }),
  };
}

/** True of an ending in which threads are left that can never run again. */
export const deadlocked = (p: Program) => (s: State) => outcome(p, s) === 'stuck';

/** How many schedules from `from` end in a deadlock, out of how many. */
export const verdict = (p: Program, from: State = start(p)): Found => explore(p, from, deadlocked(p));

/** The fewest steps any schedule takes to reach a deadlock, or null when none can. */
export const shortest = (p: Program) => witness(p, start(p), deadlocked(p))?.length ?? null;

/** The lock thread `t` is asleep at: one that another thread holds. */
export function wants(p: Program, s: State, t: number): number | null {
  const st = nextStep(p, s, t);
  return st?.op === 'lock' && s.held[st.lock] >= 0 && s.held[st.lock] !== t ? st.lock : null;
}

/** The threads that wait in a loop, each for a lock the next one holds. Empty when there is no loop. */
export function loop(p: Program, s: State): number[] {
  for (let from = 0; from < p.threads.length; from++) {
    const seen: number[] = [];
    let t = from;
    while (!seen.includes(t)) {
      seen.push(t);
      const lock = ended(p, s, t) ? null : wants(p, s, t);
      if (lock === null) break;
      t = s.held[lock];
      if (t === from) return seen;
    }
  }
  return [];
}

/** The fewest threads whose order has to change for no schedule to deadlock, and how many ways there are. */
export function fewestFlips(table: Table): { fewest: number; ways: number } {
  const n = table.threads.length;
  let fewest = Infinity;
  let ways = 0;
  for (let mask = 0; mask < 1 << n; mask++) {
    const flipped = Array.from({ length: n }, (_, i) => !!(mask & (1 << i)));
    const count = flipped.filter(Boolean).length;
    if (count > fewest || verdict(program(table, flipped)).bad > 0) continue;
    if (count < fewest) {
      fewest = count;
      ways = 0;
    }
    ways++;
  }
  return { fewest, ways };
}

/** What a fix costs: 1 for every try that could still deadlock, and 1 for each thread changed beyond the fewest. */
export const fixCost = (failed: number, changed: number, fewest: number) => failed + Math.max(0, changed - fewest);

// Lost update: threads that each add 1 to a shared counter x in three steps (read x into a copy, add 1 to the
// copy, write the copy back). Run in the wrong order, a write lands on top of another and an update is gone.
// The rules of running steps are in engine.ts; this file builds the programs and scores the fixes.

import { endings, explore, start, type Found, type Program, type State, type Step } from './engine.ts';

/** What each thread does. `padded` has work before and after that never touches x. */
export type Shape = 'plain' | 'padded' | 'lockwrite' | 'cas';

const READ: Step = { op: 'read', label: 'read x' };
const ADD: Step = { op: 'add', label: 'add 1' };
const WRITE: Step = { op: 'write', label: 'write x' };
const LOCK: Step = { op: 'lock', lock: 0, label: 'lock' };
const UNLOCK: Step = { op: 'unlock', locks: [0], label: 'unlock' };

export const BASE: Record<Shape, Step[]> = {
  plain: [READ, ADD, WRITE],
  padded: [{ op: 'work', label: 'parse' }, READ, ADD, WRITE, { op: 'work', label: 'reply' }],
  lockwrite: [READ, ADD, LOCK, WRITE, UNLOCK],
  cas: [READ, ADD, { op: 'cas', label: 'compare and swap' }],
};

/** One step of a column as the board draws it. */
export type Slot = { id: string; step: Step; /** Its place in the steps before any lock was added. */ base: number | null; inside: boolean };

/**
 * A thread's steps with the lock taken before every run of steps marked `inside` and given back after it.
 * Without marks, the steps as they are (a shape may bring its own lock).
 */
export function column(shape: Shape, inside?: boolean[]): Slot[] {
  const base = BASE[shape];
  const out: Slot[] = [];
  let held = false;
  base.forEach((step, i) => {
    const on = inside?.[i] ?? false;
    if (on && !inside?.[i - 1]) out.push({ id: `lock${i}`, step: LOCK, base: null, inside: false });
    if (step.op === 'unlock') held = false;
    out.push({ id: `s${i}`, step, base: i, inside: on || held });
    if (step.op === 'lock') held = true;
    if (on && !inside?.[i + 1]) out.push({ id: `unlock${i}`, step: UNLOCK, base: null, inside: false });
  });
  return out;
}

export function program(shape: Shape, threads: number, inside?: boolean[][]): Program {
  return {
    threads: Array.from({ length: threads }, (_, t) => ({ name: `T${t + 1}`, steps: column(shape, inside?.[t]).map((c) => c.step) })),
    locks: 1,
  };
}

/** True of an ending in which x came out lower than the number of threads that added 1 to it. */
export const lost = (p: Program) => (s: State) => s.x < p.threads.length;

/** How many schedules from `from` lose an update, out of how many. */
export const verdict = (p: Program, from: State = start(p)): Found => explore(p, from, lost(p));

/** The lowest x any schedule can end with. */
export const lowest = (p: Program) => Math.min(...endings(p).map((s) => s.x));

export const lockedSteps = (inside: boolean[][]) => inside.reduce((sum, row) => sum + row.filter(Boolean).length, 0);

/** The fewest steps that have to sit inside the lock, over both threads, for no schedule to lose an update. */
export function fewestLocked(shape: Shape, threads: number): { fewest: number; ways: number } {
  const n = BASE[shape].length;
  const rows = Array.from({ length: 1 << n }, (_, mask) => Array.from({ length: n }, (_, i) => !!(mask & (1 << i))));
  let fewest = Infinity;
  let ways = 0;
  const pick = (chosen: boolean[][]) => {
    if (chosen.length < threads) {
      for (const row of rows) pick([...chosen, row]);
      return;
    }
    const count = lockedSteps(chosen);
    if (count > fewest || verdict(program(shape, threads, chosen)).bad > 0) return;
    if (count < fewest) {
      fewest = count;
      ways = 0;
    }
    ways++;
  };
  pick([]);
  return { fewest, ways };
}

/** What a fix costs: 2 for every try that still lost an update, and 1 for each step locked beyond the fewest. */
export const fixCost = (failed: number, locked: number, fewest: number) => 2 * failed + Math.max(0, locked - fewest);

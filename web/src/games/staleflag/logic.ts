// Stale flag: what one thread is guaranteed to see of another thread's write, and what it is not.
//
// The first two levels are one flag and two threads. Each thread works on its own copy of the flag; memory
// holds the real one. A loops on "while (!done)", B runs "done = true". The player is the machine: it runs
// a thread, writes a copy back to memory (flush) or refreshes a copy from memory (reload). Nothing obliges
// it to do either, which is the whole bug. Declared volatile, every write goes straight to memory and every
// read comes from it: the machine has no choice left.
//
// The last three levels are a counter and count++ from two threads, run on the scheduler in
// ../lostupdate/engine.ts: read, add, write. Fresh reads do not make three steps one.

import { apply, moves, nextStep, outcome, start, type Move, type Program, type State, type Step } from '../lostupdate/engine.ts';

// ---------- the flag ----------

/** 0 is A, the thread that loops; 1 is B, the thread that sets the flag. */
export type Who = 0 | 1;
export type FlagMove = { act: 'run' | 'flush' | 'reload'; who: Who };

export type Flag = {
  /** What memory holds. */
  mem: boolean;
  /** Each thread's own copy. B has none until it writes or reloads. */
  copy: [boolean, boolean | null];
  /** B's copy holds a write that memory does not have yet. */
  dirty: boolean;
  /** B has run "done = true". */
  set: boolean;
  /** A has left its loop. */
  stopped: boolean;
  /** Turns A has spun since B set the flag. */
  spun: number;
};

export type FlagHappened =
  /** A went round once more. `stale`: the flag had already been set. */
  | { kind: 'spun'; stale: boolean }
  /** A read true and left the loop. */
  | { kind: 'left' }
  | { kind: 'wrote' }
  | { kind: 'flushed'; who: Who }
  | { kind: 'reloaded'; who: Who; value: boolean }
  /** Nothing to flush: this thread's copy holds no write. */
  | { kind: 'clean'; who: Who }
  /** B's own write is newer than memory: a thread never loses sight of what it wrote itself. */
  | { kind: 'ahead' }
  /** The flag is volatile: there is nothing for the machine to hold back or to refresh. */
  | { kind: 'wired'; act: 'flush' | 'reload' }
  | { kind: 'ended'; who: Who };

export const flagStart = (): Flag => ({ mem: false, copy: [false, null], dirty: false, set: false, stopped: false, spun: 0 });

/**
 * One move of the machine. `changed` is false when nothing moved. `cap` stops the count of stale turns
 * there, so that the states are finitely many.
 */
export function flagPlay(volatile: boolean, s: Flag, m: FlagMove, cap = Infinity): { state: Flag; happened: FlagHappened; changed: boolean } {
  const same = (happened: FlagHappened) => ({ state: s, happened, changed: false });
  if (m.act === 'run' && m.who === 0) {
    if (s.stopped) return same({ kind: 'ended', who: 0 });
    // volatile: the read comes from memory. Otherwise the thread looks at its own copy.
    const seen = volatile ? s.mem : s.copy[0];
    const next: Flag = { ...s, copy: [seen, s.copy[1]] };
    if (seen) return { state: { ...next, stopped: true }, happened: { kind: 'left' }, changed: true };
    const spun = Math.min(cap, s.spun + (s.set ? 1 : 0));
    return { state: { ...next, spun }, happened: { kind: 'spun', stale: s.set }, changed: spun !== s.spun || seen !== s.copy[0] };
  }
  if (m.act === 'run') {
    if (s.set) return same({ kind: 'ended', who: 1 });
    // volatile: the write goes straight to memory. Otherwise it stays in B's copy until it is flushed.
    return { state: { ...s, copy: [s.copy[0], true], set: true, mem: volatile ? true : s.mem, dirty: !volatile }, happened: { kind: 'wrote' }, changed: true };
  }
  if (volatile) return same({ kind: 'wired', act: m.act });
  if (m.act === 'flush') {
    if (m.who === 0 || !s.dirty) return same({ kind: 'clean', who: m.who });
    return { state: { ...s, mem: true, dirty: false }, happened: { kind: 'flushed', who: 1 }, changed: true };
  }
  if (m.who === 1 && s.dirty) return same({ kind: 'ahead' });
  const copy: Flag['copy'] = m.who === 0 ? [s.mem, s.copy[1]] : [s.copy[0], s.mem];
  return { state: { ...s, copy }, happened: { kind: 'reloaded', who: m.who, value: s.mem }, changed: copy[m.who] !== s.copy[m.who] };
}

export const FLAG_MOVES: FlagMove[] = [
  { act: 'run', who: 0 },
  { act: 'run', who: 1 },
  { act: 'flush', who: 0 },
  { act: 'flush', who: 1 },
  { act: 'reload', who: 0 },
  { act: 'reload', who: 1 },
];

const flagKey = (s: Flag) => `${+s.mem}${+s.copy[0]}${s.copy[1] === null ? 'n' : +s.copy[1]}${+s.dirty}${+s.set}${+s.stopped}:${s.spun}`;

/** Every state the machine can bring about, with the count of stale turns stopped at `cap`. */
export function flagStates(volatile: boolean, cap: number): Flag[] {
  const first = flagStart();
  const seen = new Map([[flagKey(first), first]]);
  const queue = [first];
  for (let i = 0; i < queue.length; i++) {
    for (const m of FLAG_MOVES) {
      const r = flagPlay(volatile, queue[i], m, cap);
      if (!r.changed || seen.has(flagKey(r.state))) continue;
      seen.set(flagKey(r.state), r.state);
      queue.push(r.state);
    }
  }
  return queue;
}

/** The most turns A can be kept spinning after the flag is set, up to `cap`. */
export const mostStale = (volatile: boolean, cap: number) => Math.max(...flagStates(volatile, cap).map((s) => s.spun));

/** What a run of the first level costs: the turns A fell short of the target. */
export const shortfall = (s: Flag, target: number) => target - Math.min(target, s.spun);

/** Run a list of moves from the start. */
export const flagReplay = (volatile: boolean, line: FlagMove[]) => line.reduce((s, m) => flagPlay(volatile, s, m).state, flagStart());

// ---------- the counter ----------

/** How the counter is declared. `plain` and `volatile` run the same three steps: fresh reads change nothing here. */
export type Fix = 'plain' | 'volatile' | 'synchronized' | 'atomic';

const READ: Step = { op: 'read', label: 'read count' };
const ADD: Step = { op: 'add', label: 'add 1' };
const WRITE: Step = { op: 'write', label: 'write count' };

const STEPS: Record<Fix, Step[]> = {
  plain: [READ, ADD, WRITE],
  volatile: [READ, ADD, WRITE],
  // One thread at a time through all three steps.
  synchronized: [{ op: 'lock', lock: 0, label: 'lock' }, READ, ADD, WRITE, { op: 'unlock', locks: [0], label: 'unlock' }],
  // The write goes through only if count is still what was read; if not, back to the read.
  atomic: [{ op: 'read', label: 'get()' }, ADD, { op: 'cas', label: 'compareAndSet' }],
};

/** The line of Java each declaration stands for. */
export const DECLARED: Record<Fix, string> = {
  plain: 'int count',
  volatile: 'volatile int count',
  synchronized: 'synchronized void inc()',
  atomic: 'AtomicInteger count',
};

export const counter = (fix: Fix, threads = 2): Program => ({
  threads: Array.from({ length: threads }, (_, t) => ({ name: `T${t + 1}`, steps: STEPS[fix] })),
  locks: 1,
});

/**
 * The schedule the game plays against a declaration: the threads take turns, one step each, whoever can
 * run. Against three bare steps it loses an update; a lock or a compare-and-swap has to survive it.
 */
export function turns(p: Program): Move[] {
  const out: Move[] = [];
  let s = start(p);
  let last = -1;
  for (;;) {
    const all = moves(p, s);
    if (!all.length) return out;
    const n = p.threads.length;
    let m: Move | undefined;
    for (let k = 1; k <= n && !m; k++) m = all.find((x) => x.t === (last + k) % n);
    if (!m) return out;
    out.push(m);
    last = m.t;
    s = apply(p, s, m);
  }
}

/** Is the next step of thread `t` a compare-and-swap, and what must it do: write, or refuse and go round again? */
export function rightCall(p: Program, s: State, t: number): 'swap' | 'refuse' | null {
  if (nextStep(p, s, t)?.op !== 'cas') return null;
  return s.x === s.seen[t] ? 'swap' : 'refuse';
}

export const refusals = (s: State) => s.retries.reduce((a, b) => a + b, 0);

export const finished = (p: Program, s: State) => outcome(p, s) === 'done';

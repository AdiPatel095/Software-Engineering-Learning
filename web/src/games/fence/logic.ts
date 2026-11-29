// Fencing: two workers, a lock service that hands out one lease at a time, and a store both workers write
// to. The player is the scheduler and the clock. A lease runs down only while its holder is paused (a holder
// that is awake keeps renewing it), and a worker that was given a lease goes on believing it holds the lock
// until it releases it or is told otherwise. The store is corrupt when a write made under an older lease
// lands after a write made under a newer one: the late write.

export type Who = 0 | 1;
/** Where the lease number is checked: nowhere, by asking the lock service, by the worker itself, or by the store. */
export type Check = 'none' | 'service' | 'worker' | 'store';
export type Step = 'ask' | 'lease' | 'check' | 'pause' | 'wake' | 'write' | 'release';
export type Rules = { /** Ticks a lease lasts while its holder is paused. */ ttl: number; check: Check };
export type Move = Who | 'tick';

export type Worker = {
  /** Steps run so far. */
  pc: number;
  /** The number of the lease it was given; 0 before it has one. */
  lease: number;
  paused: boolean;
  /** It was given a lease and nothing has told it the lease is gone. */
  believes: boolean;
};
export type Write = { who: Who; lease: number; landed: boolean; /** It landed after a write from a newer lease. */ late: boolean };
export type State = {
  workers: [Worker, Worker];
  /** Who the lock service says holds the lock. */
  holder: Who | null;
  /** Ticks left on the lease. */
  ttl: number;
  /** Leases handed out so far: the next one is numbered one higher. */
  granted: number;
  /** The highest lease number the store has taken a write from. */
  seen: number;
  writes: Write[];
  corrupt: boolean;
};

export type Happened =
  | { kind: 'asked' | 'paused' | 'woke' | 'blocked' | 'done' | 'renewed' | 'expired'; who: Who }
  | { kind: 'granted'; who: Who; lease: number }
  | { kind: 'checked'; who: Who; lease: number; ok: boolean }
  | { kind: 'wrote' | 'late' | 'refused'; who: Who; lease: number; seen: number }
  | { kind: 'released'; who: Who; held: boolean }
  | { kind: 'drained'; who: Who; left: number }
  | { kind: 'idle' };

const PLAIN: Step[] = ['ask', 'lease', 'pause', 'wake', 'write', 'release'];
const CHECKED: Step[] = ['ask', 'lease', 'check', 'pause', 'wake', 'write', 'release'];

/** A worker's steps, top to bottom. A check made by the worker or asked of the lock service is a step of its own. */
export const stepsOf = (rules: Rules): Step[] => (rules.check === 'service' || rules.check === 'worker' ? CHECKED : PLAIN);

const fresh = (): Worker => ({ pc: 0, lease: 0, paused: false, believes: false });

export const start = (): State => ({ workers: [fresh(), fresh()], holder: null, ttl: 0, granted: 0, seen: 0, writes: [], corrupt: false });

export const believers = (s: State) => s.workers.filter((w) => w.believes).length;

/** Run a worker's next step, or let one tick pass. `changed` is false when nothing moved. */
export function play(rules: Rules, s: State, move: Move): { state: State; happened: Happened; changed: boolean } {
  if (move === 'tick') {
    if (s.holder === null) return { state: s, happened: { kind: 'idle' }, changed: false };
    const who = s.holder;
    // A holder that is awake renews its lease: time only runs against one that is paused.
    if (!s.workers[who].paused) return { state: s, happened: { kind: 'renewed', who }, changed: false };
    const left = s.ttl - 1;
    if (left > 0) return { state: { ...s, ttl: left }, happened: { kind: 'drained', who, left }, changed: true };
    return { state: { ...s, ttl: 0, holder: null }, happened: { kind: 'expired', who }, changed: true };
  }

  const who = move;
  const steps = stepsOf(rules);
  const me = s.workers[who];
  const step = steps[me.pc];
  if (!step) return { state: s, happened: { kind: 'done', who }, changed: false };
  if (step === 'lease' && s.holder !== null) return { state: s, happened: { kind: 'blocked', who }, changed: false };

  const w: Worker = { ...me, pc: me.pc + 1 };
  const next: State = { ...s, workers: who === 0 ? [w, s.workers[1]] : [s.workers[0], w] };
  let happened: Happened;
  switch (step) {
    case 'ask':
      happened = { kind: 'asked', who };
      break;
    case 'lease':
      next.holder = who;
      next.ttl = rules.ttl;
      next.granted = s.granted + 1;
      w.lease = next.granted;
      w.believes = true;
      happened = { kind: 'granted', who, lease: w.lease };
      break;
    case 'check': {
      // The worker can only compare with what it was given; the lock service can say who holds the lock now.
      const ok = rules.check === 'worker' || s.holder === who;
      if (!ok) {
        w.believes = false;
        w.pc = steps.length;
      }
      happened = { kind: 'checked', who, lease: w.lease, ok };
      break;
    }
    case 'pause':
      w.paused = true;
      happened = { kind: 'paused', who };
      break;
    case 'wake':
      w.paused = false;
      happened = { kind: 'woke', who };
      break;
    case 'write':
      if (rules.check === 'store' && w.lease < s.seen) {
        // The store has taken a write from a newer lease: this one is turned away, and the worker learns why.
        w.believes = false;
        next.writes = [...s.writes, { who, lease: w.lease, landed: false, late: false }];
        happened = { kind: 'refused', who, lease: w.lease, seen: s.seen };
      } else {
        const late = w.lease < s.seen;
        next.writes = [...s.writes, { who, lease: w.lease, landed: true, late }];
        next.seen = Math.max(s.seen, w.lease);
        next.corrupt = s.corrupt || late;
        happened = { kind: late ? 'late' : 'wrote', who, lease: w.lease, seen: s.seen };
      }
      break;
    case 'release': {
      const held = s.holder === who;
      if (held) {
        next.holder = null;
        next.ttl = 0;
      }
      w.believes = false;
      happened = { kind: 'released', who, held };
      break;
    }
  }
  return { state: next, happened, changed: true };
}

/** Both workers have made their write (landed or refused): the store can no longer change. */
export function settled(rules: Rules, s: State): boolean {
  const at = stepsOf(rules).indexOf('write');
  return s.workers.every((w) => w.pc > at);
}

const MOVES: Move[] = [0, 1, 'tick'];
// What can still happen depends on this much of a state and no more.
const key = (s: State) => `${s.workers.map((w) => `${w.pc}.${w.lease}.${+w.paused}.${+w.believes}`).join('|')}|${s.holder}|${s.ttl}|${s.granted}|${s.seen}|${+s.corrupt}`;

/** The shortest schedule that corrupts the store, by breadth-first search; null when no schedule can. */
export function shortest(rules: Rules): Move[] | null {
  const first = start();
  const seen = new Set([key(first)]);
  let frontier: { s: State; path: Move[] }[] = [{ s: first, path: [] }];
  while (frontier.length) {
    const next: typeof frontier = [];
    for (const { s, path } of frontier) {
      for (const m of MOVES) {
        const r = play(rules, s, m);
        if (!r.changed) continue;
        if (r.state.corrupt) return [...path, m];
        const k = key(r.state);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ s: r.state, path: [...path, m] });
      }
    }
    frontier = next;
  }
  return null;
}

/**
 * Every complete schedule (both workers run all their steps; the clock ticks only when a tick changes
 * something) and how many of them corrupt the store.
 */
export function census(rules: Rules): { schedules: number; corrupt: number } {
  const memo = new Map<string, [number, number]>();
  const walk = (s: State): [number, number] => {
    const k = key(s);
    const hit = memo.get(k);
    if (hit) return hit;
    let total = 0;
    let bad = 0;
    let moved = false;
    for (const m of MOVES) {
      const r = play(rules, s, m);
      if (!r.changed) continue;
      moved = true;
      const [t, b] = walk(r.state);
      total += t;
      bad += b;
    }
    const out: [number, number] = moved ? [total, bad] : [1, s.corrupt ? 1 : 0];
    memo.set(k, out);
    return out;
  };
  const [schedules, corrupt] = walk(start());
  return { schedules, corrupt };
}

/**
 * The schedule the game plays against a set of rules: A takes the lease and pauses on it, B asks and waits,
 * the lease runs out, B takes the lock and writes, A wakes and writes.
 */
export function worst(rules: Rules): Move[] {
  const steps = stepsOf(rules);
  const toPause = steps.indexOf('pause') + 1;
  const toWrite = steps.indexOf('write') + 1;
  return [...Array<Move>(toPause).fill(0), 1, ...Array<Move>(rules.ttl).fill('tick'), ...Array<Move>(toWrite - 1).fill(1), ...Array<Move>(toWrite - toPause).fill(0)];
}

/** The fewest moves that land a late write when nothing checks the lease: ten steps and the ticks of one lease. */
export const parFor = (ttl: number) => 10 + ttl;

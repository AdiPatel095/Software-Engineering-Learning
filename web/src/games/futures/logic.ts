// Futures: a graph of calls run on pools of threads, turn by turn. A task that waits with get() takes a
// thread at once and holds it while it waits; a composed task takes one only when what it needs is done; a
// virtual pool has no limit, and a task waiting there holds nothing.

export type Wait = 'get' | 'compose';

export type Task = { name: string; len: number; needs: string[]; pool: string; wait: Wait };

/** `threads` is a count, or 'virtual'. `lane` names its lanes on the chart. */
export type Pool = { id: string; lane: string; threads: number | 'virtual' };

export type Plan = { pools: Pool[]; tasks: Task[] };

/** A stretch on one lane: a task running, or a get() task holding its thread while it waits. */
export type Bar = { task: string; pool: string; lane: number; from: number; to: number; kind: 'run' | 'wait' };

export type Result = {
  /** The turn the last task ends, or null when the run starved. */
  finish: number | null;
  /** The turn at which nothing could ever move again. */
  starvedAt: number | null;
  bars: Bar[];
};

export const STARVED = 'Nothing finished: every thread was waiting.';

export function simulate(plan: Plan): Result {
  const { tasks, pools } = plan;
  const pool = (id: string) => pools.find((p) => p.id === id)!;
  // Free threads per pool, lowest first. A virtual pool gives each task its own lane.
  const busy = new Map<string, boolean[]>(pools.map((p) => [p.id, p.threads === 'virtual' ? [] : Array<boolean>(p.threads).fill(false)]));
  const virtLane = new Map<string, number>();
  for (const p of pools) if (p.threads === 'virtual') tasks.filter((t) => t.pool === p.id).forEach((t, i) => virtLane.set(t.name, i));

  type St = { state: 'idle' | 'waiting' | 'running' | 'done'; lane: number; since: number; end: number };
  const st = new Map<string, St>(tasks.map((t) => [t.name, { state: 'idle', lane: -1, since: 0, end: 0 }]));
  const bars: Bar[] = [];
  const done = (t: Task) => t.needs.every((n) => st.get(n)!.state === 'done');

  const take = (t: Task): number => {
    if (pool(t.pool).threads === 'virtual') return virtLane.get(t.name)!;
    const free = busy.get(t.pool)!;
    const i = free.indexOf(false);
    if (i >= 0) free[i] = true;
    return i;
  };
  const holds = (t: Task) => pool(t.pool).threads !== 'virtual';
  const start = (t: Task, s: St, now: number) => {
    s.state = 'running';
    s.since = now;
    s.end = now + t.len;
  };

  let now = 0;
  for (;;) {
    // What ends now gives its thread back first.
    for (const t of tasks) {
      const s = st.get(t.name)!;
      if (s.state === 'running' && s.end === now) {
        s.state = 'done';
        bars.push({ task: t.name, pool: t.pool, lane: s.lane, from: s.since, to: now, kind: 'run' });
        if (holds(t)) busy.get(t.pool)![s.lane] = false;
      }
    }
    if (tasks.every((t) => st.get(t.name)!.state === 'done')) return { finish: now, starvedAt: null, bars };

    for (const t of tasks) {
      const s = st.get(t.name)!;
      if (s.state === 'idle') {
        if (t.wait === 'compose' && !done(t)) continue;
        const lane = take(t);
        if (lane < 0) continue;
        s.lane = lane;
        if (done(t)) start(t, s, now);
        else {
          s.state = 'waiting';
          s.since = now;
        }
      } else if (s.state === 'waiting' && done(t)) {
        if (holds(t)) bars.push({ task: t.name, pool: t.pool, lane: s.lane, from: s.since, to: now, kind: 'wait' });
        start(t, s, now);
      }
    }

    const running = tasks.filter((t) => st.get(t.name)!.state === 'running');
    if (!running.length) {
      // Nothing runs and nothing can start: the waits never end.
      for (const t of tasks) {
        const s = st.get(t.name)!;
        if (s.state === 'waiting' && holds(t)) bars.push({ task: t.name, pool: t.pool, lane: s.lane, from: s.since, to: Infinity, kind: 'wait' });
      }
      return { finish: null, starvedAt: now, bars };
    }
    now = Math.min(...running.map((t) => st.get(t.name)!.end));
  }
}

/** The lanes a plan draws: one per thread, or one per task in a virtual pool. */
export function lanes(plan: Plan): { pool: string; lane: number; label: string }[] {
  return plan.pools.flatMap((p) => {
    const n = p.threads === 'virtual' ? plan.tasks.filter((t) => t.pool === p.id).length : p.threads;
    return Array.from({ length: n }, (_, i) => ({ pool: p.id, lane: i, label: p.threads === 'virtual' ? 'virtual' : `${p.lane} ${i + 1}` }));
  });
}

// ---------- the levels ----------

export type Setting = { name: string; ways: string[] };

export type LevelId = 'apart' | 'common' | 'combine' | 'starve' | 'virtual';

export const SETTINGS: Record<LevelId, Setting[]> = {
  apart: [{ name: 'the calls', ways: ['join each, then start the next', 'start all three, then join'] }],
  common: [{ name: 'the blocking calls run on', ways: ['the common pool', 'their own executor'] }],
  combine: [{ name: 'A and B', ways: ['one after the other', 'together, then thenCombine'] }],
  starve: [
    { name: 'X waits with', ways: ['get()', 'thenApply'] },
    { name: 'Y waits with', ways: ['get()', 'thenApply'] },
  ],
  virtual: [{ name: 'the pool', ways: ['2 platform threads', 'virtual threads'] }],
};

const task = (name: string, len: number, pool: string, needs: string[] = [], wait: Wait = 'get'): Task => ({ name, len, needs, pool, wait });

/** The plan a level runs for a choice of way per setting. */
export function plan(id: LevelId, choice: number[]): Plan {
  switch (id) {
    case 'apart': {
      const chained = choice[0] === 0;
      return {
        pools: [{ id: 'thread', lane: 'thread', threads: 3 }],
        tasks: [task('A', 3, 'thread'), task('B', 2, 'thread', chained ? ['A'] : []), task('C', 4, 'thread', chained ? ['B'] : [])],
      };
    }
    case 'common': {
      const own = choice[0] === 1;
      const io = own ? 'own' : 'common';
      return {
        pools: own
          ? [{ id: 'common', lane: 'common', threads: 2 }, { id: 'own', lane: 'own', threads: 3 }]
          : [{ id: 'common', lane: 'common', threads: 2 }],
        tasks: [task('I1', 4, io), task('I2', 4, io), task('I3', 4, io), task('P1', 1, 'common'), task('P2', 1, 'common')],
      };
    }
    case 'combine': {
      const apart = choice[0] === 0;
      return {
        pools: [{ id: 'thread', lane: 'thread', threads: 2 }],
        tasks: [task('A', 3, 'thread', [], 'compose'), task('B', 2, 'thread', apart ? ['A'] : [], 'compose'), task('C', 2, 'thread', ['A', 'B'], 'compose')],
      };
    }
    case 'starve':
    case 'virtual': {
      const xw: Wait = id === 'starve' && choice[0] === 1 ? 'compose' : 'get';
      const yw: Wait = id === 'starve' && choice[1] === 1 ? 'compose' : 'get';
      const virt = id === 'virtual' && choice[0] === 1;
      const p = virt ? 'virtual' : 'thread';
      return {
        pools: [virt ? { id: 'virtual', lane: 'virtual', threads: 'virtual' } : { id: 'thread', lane: 'thread', threads: 2 }],
        tasks: [task('X', 2, p, ['Z'], xw), task('Y', 2, p, ['Z'], yw), task('Z', 3, p), task('W', 3, p)],
      };
    }
  }
}

/** Every choice a level offers: one way per setting. */
export function choices(id: LevelId): number[][] {
  return SETTINGS[id].reduce<number[][]>((acc, s) => acc.flatMap((c) => s.ways.map((_, i) => [...c, i])), [[]]);
}

/** The earliest finish over every choice: a run's cost is its finish minus this. */
export function best(id: LevelId): number {
  return Math.min(...choices(id).map((c) => simulate(plan(id, c)).finish ?? Infinity));
}

/** The latest finish over every choice: the chart has a column per turn up to it. */
export const longest = (id: LevelId) => Math.max(...choices(id).map((c) => simulate(plan(id, c)).finish ?? 0));

/** What a run costs, or null when it starved. */
export function cost(id: LevelId, choice: number[]): number | null {
  const f = simulate(plan(id, choice)).finish;
  return f === null ? null : f - best(id);
}

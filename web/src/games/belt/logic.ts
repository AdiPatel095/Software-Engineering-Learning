// Belt: producers put jobs on a belt, workers take them off, and each job keeps a worker busy for a few
// turns. The player chooses how long the belt is and how many workers stand at its end; a scripted load then
// runs, turn by turn, and what it cost is counted. Everything here is fixed by the level: the same settings
// always give the same shift.
//
// One turn:
//   1. Every worker whose job is finished is free again.
//   2. Free workers take jobs off the head of the belt, first in first out.
//   3. Each producer gets the jobs its script brings this turn and hands over what it holds: straight to a
//      free worker when the belt is empty, else onto the belt when there is room. With no room the job is
//      dropped, or the producer keeps it and is blocked for the turn, as the level says. Producers hand
//      over one job each in rotation, starting after whoever placed the last one, so none is starved.

export type Load = {
  /** Per producer, how many jobs arrive at each turn. */
  producers: number[][];
  /** Turns a worker needs for one job. */
  work: number;
  /** The first workers hired can be slower than the rest. */
  slow?: { count: number; work: number };
  /** What a producer does with a job when the belt is full. */
  full: 'wait' | 'drop';
  /** How many turns a job may wait on the belt before the wait counts against the shift. */
  target: number;
  /** The most seats and workers the player can choose, and whether the belt can be given no end. */
  maxBelt: number;
  maxWorkers: number;
  endless?: boolean;
};

/** `belt` is Infinity for a belt with no end. */
export type Settings = { belt: number; workers: number };

export type Job = {
  id: number;
  /** Who made it, and the turn it arrived there. */
  producer: number;
  born: number;
  /** The turn it got onto the belt (or straight into a worker's hands). */
  placed: number | null;
  /** The turn a worker took it, which worker, and the turn it will be finished. */
  taken: number | null;
  worker: number | null;
  ends: number | null;
  dropped: boolean;
};

export type Shift = {
  /** The turn about to be played. */
  turn: number;
  jobs: Job[];
  /** Ids of the jobs on the belt, head first. */
  belt: number[];
  /** Ids of the jobs each producer is still holding. */
  hands: number[][];
  /** The producer who hands over first next time. */
  first: number;
  /** The job each worker is busy with, or null. */
  busy: (number | null)[];
  dropped: number;
  /** Turns a producer spent holding a job it could not put down. */
  blocked: number;
  /** The longest any job has waited on the belt so far, counting the ones still on it. */
  longest: number;
  finished: number;
  over: boolean;
};

export const totalJobs = (load: Load) => load.producers.reduce((sum, p) => sum + p.reduce((a, b) => a + b, 0), 0);

/** How long the script runs. */
export const length = (load: Load) => Math.max(...load.producers.map((p) => p.length));

export const workTurns = (load: Load, worker: number) => (load.slow && worker < load.slow.count ? load.slow.work : load.work);

export function open(load: Load, set: Settings): Shift {
  return {
    turn: 0,
    jobs: [],
    belt: [],
    hands: load.producers.map(() => []),
    first: 0,
    busy: Array.from({ length: set.workers }, () => null),
    dropped: 0,
    blocked: 0,
    longest: 0,
    finished: 0,
    over: false,
  };
}

/** Play one turn. The shift given is left as it was. */
export function step(load: Load, set: Settings, prev: Shift): Shift {
  if (prev.over) return prev;
  const t = prev.turn;
  const s: Shift = { ...prev, jobs: prev.jobs.map((j) => ({ ...j })), belt: [...prev.belt], hands: prev.hands.map((h) => [...h]), busy: [...prev.busy] };

  // 1. Finished jobs leave.
  s.busy.forEach((id, w) => {
    if (id !== null && s.jobs[id].ends! <= t) {
      s.busy[w] = null;
      s.finished++;
    }
  });
  const give = (id: number, w: number) => {
    const job = s.jobs[id];
    job.taken = t;
    job.worker = w;
    job.ends = t + workTurns(load, w);
    s.busy[w] = id;
    s.longest = Math.max(s.longest, t - job.placed!);
  };
  // 2. Free workers take from the head of the belt.
  for (let w = 0; w < s.busy.length && s.belt.length; w++) if (s.busy[w] === null) give(s.belt.shift()!, w);

  // 3. Producers: new jobs arrive, then they hand over one job each in rotation for as long as any can.
  const n = load.producers.length;
  load.producers.forEach((script, p) => {
    for (let k = 0; k < (script[t] ?? 0); k++) {
      const id = s.jobs.length;
      s.jobs.push({ id, producer: p, born: t, placed: null, taken: null, worker: null, ends: null, dropped: false });
      s.hands[p].push(id);
    }
  });
  for (let p = s.first, idle = 0; idle < n; p = (p + 1) % n) {
    const id = s.hands[p][0];
    if (id === undefined) {
      idle++;
      continue;
    }
    const free = s.belt.length === 0 ? s.busy.indexOf(null) : -1;
    if (free >= 0) {
      s.jobs[id].placed = t;
      give(id, free);
    } else if (s.belt.length < set.belt) {
      s.jobs[id].placed = t;
      s.belt.push(id);
    } else if (load.full === 'drop') {
      s.jobs[id].dropped = true;
      s.dropped++;
    } else break; // No room for anyone: whoever still holds a job is blocked.
    s.hands[p].shift();
    idle = 0;
    if (!s.jobs[id].dropped) s.first = (p + 1) % n;
  }
  s.blocked += s.hands.filter((h) => h.length > 0).length;

  // A job that will still be on the belt next turn has waited one turn more.
  if (s.belt.length) s.longest = Math.max(s.longest, t + 1 - s.jobs[s.belt[0]].placed!);

  s.turn = t + 1;
  s.over = s.turn >= length(load) && s.belt.length === 0 && s.hands.every((h) => h.length === 0) && s.busy.every((id) => id === null || s.jobs[id].ends! <= s.turn);
  if (s.over) s.finished += s.busy.filter((id) => id !== null).length;
  return s;
}

/** The whole shift, played to its end. */
export function play(load: Load, set: Settings): Shift {
  let s = open(load, set);
  for (let guard = 0; !s.over && guard < 10_000; guard++) s = step(load, set, s);
  return s;
}

export type Cost = { workers: number; blocked: number; dropped: number; late: number; total: number };

/** What a shift has cost so far: 1 a worker, 1 a blocked turn, 3 a dropped job, 1 for each turn of the longest wait beyond the target. */
export function cost(load: Load, set: Settings, s: Shift): Cost {
  const late = Math.max(0, s.longest - load.target);
  return { workers: set.workers, blocked: s.blocked, dropped: s.dropped, late, total: set.workers + s.blocked + 3 * s.dropped + late };
}

/** Every setting the level allows. */
export function settings(load: Load): Settings[] {
  const belts = Array.from({ length: load.maxBelt + 1 }, (_, b) => b);
  if (load.endless) belts.push(Infinity);
  return belts.flatMap((belt) => Array.from({ length: load.maxWorkers }, (_, w) => ({ belt, workers: w + 1 })));
}

/** The cheapest shift any setting gives, and the settings that give it. */
export function best(load: Load): { total: number; ways: Settings[] } {
  let total = Infinity;
  let ways: Settings[] = [];
  for (const set of settings(load)) {
    const c = cost(load, set, play(load, set)).total;
    if (c < total) {
      total = c;
      ways = [];
    }
    if (c === total) ways.push(set);
  }
  return { total, ways };
}

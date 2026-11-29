// Lanes: you are the load balancer. One request arrives each turn and is sent to a server's lane; then every
// server does its turn of work. A request waits one turn for every full turn of work that was queued in its
// lane ahead of it, and the turns requests spend waiting are the cost.
//   free levels:   any lane may take any request. Which lane is the whole game.
//   sticky levels: a request carries a color (a session) and a rule says which lane the color belongs to.
//                  Part way through one lane goes down, and a color that lands on a new lane has to start its
//                  session over there: it waits a turn. Sending a request to the wrong lane turns it away,
//                  and that costs a turn as well.

export type Policy = 'robin' | 'work' | 'time' | 'rule';

export type Sticky = {
  /** mod: lane = color number mod the lanes that are up. ring: the first lane clockwise that is up. */
  rule: 'mod' | 'ring';
  /** The color (session number) of each request. */
  colors: number[];
  /** The lane that goes down, and the request it goes down before. */
  down: { lane: number; before: number };
  /** On the ring: where each lane and each color sits, in degrees clockwise from the top. */
  ring?: { lanes: number[]; colors: Record<number, number> };
};

export type Plan = {
  /** The work each server does in a turn. */
  rates: number[];
  /** The work in each request, in the order they arrive. */
  sizes: number[];
  sticky?: Sticky;
};

export type Job = { id: number; left: number; wait: number };

export type Lane = {
  rate: number;
  up: boolean;
  /** Requests still being worked on, the one being served first. */
  queue: Job[];
  /** Sticky levels: the colors whose session lives here. */
  holds: number[];
};

export type State = {
  plan: Plan;
  /** The request at hand. */
  at: number;
  /** The request at hand is in a lane, and the turn has not been played yet. */
  sent: boolean;
  lanes: Lane[];
  /** Turns requests have spent waiting: the cost. */
  waited: number;
  longest: number;
  /** Colors that had to move to a new lane. */
  moved: number[];
};

export const start = (plan: Plan): State => ({
  plan,
  at: 0,
  sent: false,
  lanes: plan.rates.map((rate) => ({ rate, up: true, queue: [], holds: [] })),
  waited: 0,
  longest: 0,
  moved: [],
});

export const done = (s: State) => s.at >= s.plan.sizes.length;

/** The work still queued in a lane. */
export const work = (lane: Lane) => lane.queue.reduce((sum, job) => sum + job.left, 0);

/** The turns a request sent to this lane now waits before any work is done on it. */
export const waitIn = (lane: Lane) => Math.floor(work(lane) / lane.rate);

/** The color of the request at hand, in a sticky level. */
export const colorAt = (s: State) => s.plan.sticky?.colors[s.at] ?? null;

/** Where the rule of a sticky level sends a color, given the lanes that are up now. */
export function home(s: State, color: number): number {
  const sticky = s.plan.sticky;
  const up = s.lanes.flatMap((lane, i) => (lane.up ? [i] : []));
  if (!sticky || !up.length) return -1;
  if (sticky.rule === 'mod') return up[color % up.length];
  const ring = sticky.ring!;
  const from = ring.colors[color];
  // How far round the ring each lane is from the color, going clockwise.
  const ahead = (lane: number) => (((ring.lanes[lane] - from) % 360) + 360) % 360;
  return up.reduce((best, lane) => (ahead(lane) < ahead(best) ? lane : best), up[0]);
}

export type Sent = {
  state: State;
  /** False when a sticky request was sent to a lane that is not its own: it is turned away. */
  ok: boolean;
  /** The turns this cost. */
  wait: number;
  /** The color had a session on another lane and has to start over here. */
  moved: boolean;
};

/** Send the request at hand to a lane. The turn itself is played by `turn`. */
export function send(s: State, to: number): Sent | null {
  if (done(s) || s.sent || !Number.isInteger(to) || to < 0 || to >= s.lanes.length) return null;
  const color = colorAt(s);
  if (color !== null && to !== home(s, color)) {
    return { state: { ...s, waited: s.waited + 1 }, ok: false, wait: 1, moved: false };
  }
  if (!s.lanes[to].up) return null;
  const moved = color !== null && s.lanes.some((lane, i) => i !== to && lane.holds.includes(color));
  const wait = waitIn(s.lanes[to]) + (moved ? 1 : 0);
  const job: Job = { id: s.at, left: s.plan.sizes[s.at], wait };
  const lanes = s.lanes.map((lane, i) => {
    if (i === to) return { ...lane, queue: [...lane.queue, job], holds: color !== null && !lane.holds.includes(color) ? [...lane.holds, color] : lane.holds };
    return color !== null && lane.holds.includes(color) ? { ...lane, holds: lane.holds.filter((c) => c !== color) } : lane;
  });
  const state: State = { ...s, sent: true, lanes, waited: s.waited + wait, longest: Math.max(s.longest, wait), moved: moved ? [...s.moved, color!] : s.moved };
  return { state, ok: true, wait, moved };
}

/** Every server does a turn of work, the next request arrives, and a lane that is due to go down does. */
export function turn(s: State): State {
  if (!s.sent) return s;
  const at = s.at + 1;
  const down = s.plan.sticky?.down;
  const lanes = s.lanes.map((lane, i) => {
    let can = lane.rate;
    const queue: Job[] = [];
    for (const job of lane.queue) {
      const does = Math.min(can, job.left);
      can -= does;
      if (job.left > does) queue.push({ ...job, left: job.left - does });
    }
    return down && down.lane === i && down.before === at ? { ...lane, queue: [], up: false } : { ...lane, queue };
  });
  return { ...s, at, sent: false, lanes };
}

/** The lane a rule of thumb picks for the request at hand. */
export function pick(s: State, policy: Policy): number {
  if (policy === 'rule') return home(s, colorAt(s)!);
  if (policy === 'robin') return s.at % s.lanes.length;
  // work: the least work queued. time: the lane that will be clear soonest, its work divided by its speed.
  const score = (lane: Lane) => (policy === 'work' ? work(lane) : work(lane) / lane.rate);
  return s.lanes.reduce((best, lane, i) => (score(lane) < score(s.lanes[best]) ? i : best), 0);
}

/** What a rule of thumb pays for the whole level. */
export function pays(plan: Plan, policy: Policy): number {
  let s = start(plan);
  while (!done(s)) s = turn(send(s, pick(s, policy))!.state);
  return s.waited;
}

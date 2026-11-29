// Prerequisites: tasks joined by links that say "this one must come before that one". A task can be taken
// once every task it waits for has been taken; a tap on one that is not ready is refused and still costs.
// When tasks are left and none of them is ready, they wait on each other: there is a loop.

export type Link = [before: number, after: number];

export type Graph = {
  n: number;
  links: Link[];
  /** needs[t]: the tasks t waits for. */
  needs: number[][];
  /** feeds[t]: the tasks that wait for t. */
  feeds: number[][];
};

export function graph(n: number, links: Link[]): Graph {
  const needs: number[][] = Array.from({ length: n }, () => []);
  const feeds: number[][] = Array.from({ length: n }, () => []);
  for (const [before, after] of links) {
    needs[after].push(before);
    feeds[before].push(after);
  }
  return { n, links, needs, feeds };
}

export type State = {
  /** The tasks taken, in the order they were taken. */
  taken: number[];
  /** Taps that took nothing: a task that was not ready, or "there is a loop" said when it was not so. */
  wasted: number;
  /** The loop has been named, rightly. */
  named: boolean;
};

export const start = (): State => ({ taken: [], wasted: 0, named: false });

/** The tasks t still waits for. Their number is the count a bead carries. */
export const missing = (g: Graph, s: State, t: number) => g.needs[t].filter((p) => !s.taken.includes(p));

/** The tasks not taken yet. */
export const left = (g: Graph, s: State) => Array.from({ length: g.n }, (_, t) => t).filter((t) => !s.taken.includes(t));

/** The tasks that could be taken now: left, and waiting for nothing. */
export const free = (g: Graph, s: State) => left(g, s).filter((t) => missing(g, s, t).length === 0);

/** Tap a task. It is taken if it waits for nothing; otherwise the tap is wasted, and `blocking` says why. */
export function take(g: Graph, s: State, t: number): { state: State; took: boolean; blocking: number[] } {
  if (s.taken.includes(t)) return { state: s, took: false, blocking: [] };
  const blocking = missing(g, s, t);
  if (blocking.length) return { state: { ...s, wasted: s.wasted + 1 }, took: false, blocking };
  return { state: { ...s, taken: [...s.taken, t] }, took: true, blocking: [] };
}

/** Tasks are left and none of them can be taken: the only time "there is a loop" is true to say. */
export const stuck = (g: Graph, s: State) => left(g, s).length > 0 && free(g, s).length === 0;

/** Say "there is a loop". Right exactly when the tasks left are stuck; otherwise a wasted tap. */
export function name(g: Graph, s: State): { state: State; right: boolean } {
  return stuck(g, s) ? { state: { ...s, named: true }, right: true } : { state: { ...s, wasted: s.wasted + 1 }, right: false };
}

/** Finished: every task taken, or the loop named. */
export const done = (g: Graph, s: State) => s.named || s.taken.length === g.n;

/** Kahn's algorithm: every task that can ever be taken, in an order that respects the links. */
export function kahn(g: Graph): number[] {
  const waits = g.needs.map((needs) => needs.length);
  const queue = waits.flatMap((count, t) => (count === 0 ? [t] : []));
  for (const t of queue) for (const after of g.feeds[t]) if (--waits[after] === 0) queue.push(after);
  return queue;
}

/** A full order, or null when the graph has a loop and none exists. */
export const order = (g: Graph): number[] | null => (kahn(g).length === g.n ? kahn(g) : null);

/** One loop among the tasks that can never be taken, as the tasks along it; empty when there is none. */
export function loop(g: Graph): number[] {
  const can = new Set(kahn(g));
  const start = Array.from({ length: g.n }, (_, t) => t).find((t) => !can.has(t));
  if (start === undefined) return [];
  // Every task that cannot be taken waits for another that cannot: walk back until a task comes round again.
  const path: number[] = [];
  for (let t = start; ; t = g.needs[t].find((p) => !can.has(p))!) {
    const at = path.indexOf(t);
    if (at >= 0) return path.slice(at).reverse();
    path.push(t);
  }
}

/** The fewest taps that finish a graph, by searching every set of tasks that can have been taken. */
export function fewest(g: Graph): number {
  const seen = new Set<string>(['']);
  let frontier: State[] = [start()];
  for (let taps = 0; frontier.length; taps++) {
    const next: State[] = [];
    for (const s of frontier) {
      if (done(g, s)) return taps;
      // A wasted tap changes nothing but the count, so only the taps that do something are worth following.
      const moves = [...free(g, s).map((t) => take(g, s, t).state), ...(stuck(g, s) ? [name(g, s).state] : [])];
      for (const to of moves) {
        const key = `${[...to.taken].sort((a, b) => a - b).join()}${to.named ? '!' : ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(to);
      }
    }
    frontier = next;
  }
  return -1;
}

/**
 * Trial and error: go round the tasks in the given order, tapping each one not yet taken, until a whole
 * round takes nothing. With `counts` showing, only the tasks at 0 are tapped. Says "there is a loop" at the end
 * if tasks are left.
 */
export function sweep(g: Graph, round: number[], counts = false): number {
  let s = start();
  let taps = 0;
  for (let took = true; took && !done(g, s); ) {
    took = false;
    for (const t of round) {
      if (s.taken.includes(t) || (counts && missing(g, s, t).length > 0)) continue;
      const r = take(g, s, t);
      s = r.state;
      taps++;
      took ||= r.took;
    }
  }
  return done(g, s) ? taps : taps + 1;
}

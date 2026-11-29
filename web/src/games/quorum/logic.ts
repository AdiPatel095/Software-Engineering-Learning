// Quorum: n replicas, and a write that was acknowledged by w of them. Which ones is not known.
//   A read: the player chooses which replicas to ask, each one asked costs a call, and then they answer. The
//   game is an adversary: it never lies, but every replica asked is stale for as long as that is still
//   possible. So a read is certain to have seen the latest write only when it asks more replicas than could
//   all be stale: n - w + 1 of them.
//   A design: r (replicas a read asks) and w (replicas a write waits for) are set for a workload. A setting is
//   legal when no read can be stale (r + w > n) and both reads and writes still finish with one replica down
//   (r and w at most n - 1); its cost is the replica calls the workload makes.

/** How many replicas could all be stale at once: the ones the write did not reach. */
export const missed = (n: number, w: number) => n - w;

/** Of `asked` replicas, how many could all still be stale. */
export const couldBeStale = (n: number, w: number, asked: number) => Math.min(asked, missed(n, w));

/** A read is certain once it asks more replicas than could all be stale. */
export const certain = (n: number, w: number, asked: number) => asked > missed(n, w);

/** The fewest replicas a certain read asks. */
export const needed = (n: number, w: number) => missed(n, w) + 1;

/**
 * Where the adversary puts the write, given the replicas asked in the order they were asked: on replicas that
 * were not asked for as long as there are any, and then on the ones asked last.
 */
export function holders(n: number, w: number, asked: number[]): number[] {
  const others = Array.from({ length: n }, (_, i) => i).filter((i) => !asked.includes(i));
  const late = [...asked].reverse();
  return [...others, ...late].slice(0, w).sort((a, b) => a - b);
}

/** What each replica asked says, in the order asked: true when it holds the latest write. */
export function answers(n: number, w: number, asked: number[]): boolean[] {
  const has = holders(n, w, asked);
  return asked.map((i) => has.includes(i));
}

// ---------- a design ----------

export type Design = {
  n: number;
  /** The workload: how many reads and how many writes. */
  reads: number;
  writes: number;
};

/** ok, or the way a setting fails: a read can be stale, or one replica down blocks a write or a read. */
export type Verdict = 'ok' | 'stale' | 'write blocked' | 'read blocked';

export function verdict(n: number, r: number, w: number): Verdict {
  if (r + w <= n) return 'stale';
  if (w > n - 1) return 'write blocked';
  if (r > n - 1) return 'read blocked';
  return 'ok';
}

/** The replica calls a workload makes: every read asks r replicas, every write waits for w. */
export const calls = (d: Design, r: number, w: number) => d.reads * r + d.writes * w;

/** The cheapest legal setting: every position of the two dials is tried. */
export function cheapest(d: Design): { calls: number; at: [r: number, w: number][] } {
  let best = Infinity;
  let at: [number, number][] = [];
  for (let r = 1; r <= d.n; r++) {
    for (let w = 1; w <= d.n; w++) {
      if (verdict(d.n, r, w) !== 'ok') continue;
      const c = calls(d, r, w);
      if (c < best) {
        best = c;
        at = [];
      }
      if (c === best) at.push([r, w]);
    }
  }
  return { calls: best, at };
}

/** A majority for both: always legal with an odd number of replicas, and blind to the workload. */
export const majority = (n: number) => Math.floor(n / 2) + 1;

/**
 * A trial of a setting, as the board plays it: the write lands on the first w replicas, and the adversary
 * has the read ask the replicas at the far end, the stale ones first.
 */
export function trial(n: number, r: number, w: number): { wrote: number[]; asked: number[] } {
  return { wrote: Array.from({ length: w }, (_, i) => i), asked: Array.from({ length: r }, (_, i) => n - 1 - i) };
}

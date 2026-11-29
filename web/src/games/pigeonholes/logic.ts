// Pigeonholes: n face-down beads, exactly two of them equal, and two ways to find the twins.
//   compare: look at two beads. All it says is "same" or "different".
//   the rack: drop a bead in. It falls into the hole for its value, and a twin already there is shown.
// The row is an adversary: which two are the twins is not decided in advance. It keeps every pair that could
// still be the twins and never rules out the last one, so a run is always the worst case. Comparing then
// costs every pair, n(n-1)/2, and the rack costs n, because one drop checks a bead against everything in the
// rack at once.
// In the last levels the values are visible and the rack is chained: a bead goes in hole (value mod holes),
// beads that share a hole hang in a chain, and a lookup passes every bead down to the one it wants.

export type Find = {
  n: number;
  /** open[i * n + j], i < j: beads i and j could still be the twins. */
  open: boolean[];
  /** Beads in the rack, in the order they were dropped. */
  rack: number[];
  /** The hole each bead fell into; -1 while it is on the tray. */
  hole: number[];
  /** The holes, in the order new values fill them. */
  order: number[];
  /** The twins, once they are shown. */
  found: [number, number] | null;
};

const at = (n: number, i: number, j: number) => (i < j ? i * n + j : j * n + i);

/** n beads on the tray and a rack of n - 1 holes: one for each value there can be. */
export function start(n: number, order?: number[]): Find {
  return {
    n,
    open: Array.from({ length: n * n }, (_, k) => Math.floor(k / n) < k % n),
    rack: [],
    hole: Array.from({ length: n }, () => -1),
    order: order ?? Array.from({ length: n - 1 }, (_, i) => i),
    found: null,
  };
}

/** How many pairs could still be the twins. */
export const possible = (s: Find) => s.open.reduce((sum, o) => sum + (o ? 1 : 0), 0);

export const canPair = (s: Find, i: number, j: number) => i !== j && s.open[at(s.n, i, j)];

/** Compare two beads. It says "same" only when no other pair is left; `learned` is false when it was known. */
export function compare(s: Find, i: number, j: number): { state: Find; same: boolean; learned: boolean } {
  if (s.found || i === j || !s.open[at(s.n, i, j)]) return { state: s, same: false, learned: false };
  if (possible(s) === 1) return { state: { ...s, found: [Math.min(i, j), Math.max(i, j)] }, same: true, learned: true };
  const open = [...s.open];
  open[at(s.n, i, j)] = false;
  return { state: { ...s, open }, same: false, learned: true };
}

/**
 * Drop a bead in the rack. Unless every pair left is this bead with one in the rack, it lands in an empty
 * hole, which rules out its pair with each bead already there (`ruledOut` of them were still open).
 */
export function drop(s: Find, b: number): { state: Find; twin: number | null; ruledOut: number } {
  if (s.found || s.hole[b] >= 0) return { state: s, twin: null, ruledOut: 0 };
  const mates = s.rack.filter((r) => s.open[at(s.n, b, r)]);
  const hole = [...s.hole];
  const rack = [...s.rack, b];
  if (mates.length > 0 && mates.length === possible(s)) {
    // Nothing else is left: it falls on its twin, the one that has been in the rack longest.
    const twin = mates[0];
    hole[b] = hole[twin];
    const open = s.open.map(() => false);
    open[at(s.n, b, twin)] = true;
    return { state: { ...s, open, rack, hole, found: [Math.min(b, twin), Math.max(b, twin)] }, twin, ruledOut: mates.length - 1 };
  }
  const open = [...s.open];
  for (const r of mates) open[at(s.n, b, r)] = false;
  hole[b] = s.order[s.rack.length];
  return { state: { ...s, open, rack, hole }, twin: null, ruledOut: mates.length };
}

/** What comparing every pair costs. */
export const everyPair = (n: number) => (n * (n - 1)) / 2;

/**
 * The fewest moves that show the twins. A pair with a bead that never enters the rack can only be ruled
 * out, or shown, by its own comparison. So with d beads dropped the run costs at least d plus the pairs
 * that have a bead outside the rack, and that is smallest when every bead is dropped: n.
 */
export const fewest = (n: number) => n;

// ---------- the chained rack ----------

export const holeOf = (value: number, holes: number) => ((value % holes) + holes) % holes;

/** chains[h] lists the beads in hole h, the first one dropped at the top. */
export function chains(beads: number[], holes: number): number[][] {
  const out: number[][] = Array.from({ length: holes }, () => []);
  for (const v of beads) out[holeOf(v, holes)].push(v);
  return out;
}

/** The beads a lookup passes: every bead in the hole down to the one wanted, or the whole chain if it is not there. */
export function passed(beads: number[], holes: number, value: number): number {
  const chain = chains(beads, holes)[holeOf(value, holes)];
  const k = chain.indexOf(value);
  return k < 0 ? chain.length : k + 1;
}

/** The beads a whole run of lookups passes. */
export const runCost = (beads: number[], holes: number, lookups: number[]) => lookups.reduce((sum, v) => sum + passed(beads, holes, v), 0);

export const longest = (beads: number[], holes: number) => Math.max(...chains(beads, holes).map((c) => c.length));

/** Each rack on offer with what the run costs in it, cheapest first. */
export function ranked(beads: number[], sizes: number[], lookups: number[]): { holes: number; cost: number }[] {
  return sizes.map((holes) => ({ holes, cost: runCost(beads, holes, lookups) })).sort((a, b) => a.cost - b.cost);
}

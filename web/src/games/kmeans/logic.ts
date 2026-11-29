// Gather: k-means by hand. Two presses, in turn: Assign gives every point to its nearest center, Move
// slides every center to the middle of its points. The two steps and the total are the tested math in
// engine/ml/kmeans.ts. A run is scored by its presses, plus how far its settled total stands above
// the best possible.

import type { Pt } from '../../../../engine/ml/data.ts';
import { assign, inertia, moveCentroids } from '../../../../engine/ml/kmeans.ts';
import { gaussian, mulberry32 } from '../../../../engine/ml/random.ts';

export type { Pt };

/** The plane runs from -SPAN to SPAN both ways. A center snaps to tenths and stays inside REACH. */
export const SPAN = 3.6;
export const REACH = 3.4;

export type Run = {
  centers: Pt[];
  /** Which center each point belongs to, once Assign has been pressed. */
  labels: number[] | null;
  presses: number;
  next: 'assign' | 'move';
  /** True once an Assign changes no point: nothing can move after that. */
  settled: boolean;
};

export const begin = (centers: Pt[]): Run => ({ centers, labels: null, presses: 0, next: 'assign', settled: false });

/** One press: whichever of the two steps is next. */
export function press(points: Pt[], r: Run): Run {
  if (r.settled) return r;
  if (r.next === 'move') return { ...r, centers: moveCentroids(points, r.labels!, r.centers), presses: r.presses + 1, next: 'assign' };
  const labels = assign(points, r.centers);
  const same = r.labels !== null && labels.every((l, i) => l === r.labels![i]);
  return { ...r, labels, presses: r.presses + 1, next: 'move', settled: same };
}

/** Presses on until it settles. */
export function settle(points: Pt[], centers: Pt[]): Run {
  let r = begin(centers);
  while (!r.settled) r = press(points, r);
  return r;
}

/** The total squared distance from the points to their centers (to the nearest center, before any Assign). */
export const total = (points: Pt[], r: Run) => inertia(points, r.labels ?? assign(points, r.centers), r.centers);

/** How far a total stands above the best: tenths of the best, 9 at most. */
export const shortfall = (dist: number, best: number) => Math.max(0, Math.min(9, Math.round(10 * (dist / best - 1))));

/** A center bought past the elbow costs this much. */
export const SPARE = 3;

/**
 * What a settled run costs: its presses, plus how far short it fell. With too few centers it is measured
 * against what the right number reaches; a center past the right number costs SPARE.
 */
export function cost(points: Pt[], r: Run, best: Record<number, number>, elbow: number): number {
  const k = r.centers.length;
  const dist = total(points, r);
  const short = k <= elbow ? shortfall(dist, best[elbow]) : SPARE * (k - elbow) + shortfall(dist, best[k]);
  return r.presses + short;
}

/** Where k centers wait before they are placed: a row along the foot of the plane. */
export const bank = (k: number): Pt[] => Array.from({ length: k }, (_, i) => ({ x: (i - (k - 1) / 2) * 1.1, y: -3.2 }));

export const snap = (p: Pt): Pt => ({
  x: Math.round(Math.max(-REACH, Math.min(REACH, p.x)) * 10) / 10,
  y: Math.round(Math.max(-REACH, Math.min(REACH, p.y)) * 10) / 10,
});

/** A fixed scatter of round groups: each group is n points about (x, y) with spread sd. */
export function cloud(seed: number, groups: { x: number; y: number; n: number; sd: number }[]): Pt[] {
  const random = mulberry32(seed);
  const clip = (v: number) => Math.round(Math.max(-REACH, Math.min(REACH, v)) * 100) / 100;
  const out: Pt[] = [];
  for (const g of groups) for (let i = 0; i < g.n; i++) out.push({ x: clip(g.x + gaussian(random) * g.sd), y: clip(g.y + gaussian(random) * g.sd) });
  return out;
}

/** Every way to set k centers on a square grid of `side` by `side` places (centers are interchangeable). */
export function* placements(k: number, side: number): Generator<Pt[]> {
  const step = (2 * REACH - 0.4) / (side - 1);
  const places: Pt[] = [];
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) places.push({ x: -REACH + 0.2 + i * step, y: -REACH + 0.2 + j * step });
  const pick: Pt[] = [];
  function* walk(from: number): Generator<Pt[]> {
    if (pick.length === k) {
      yield [...pick];
      return;
    }
    for (let i = from; i < places.length; i++) {
      pick.push(places[i]);
      yield* walk(i + 1);
      pick.pop();
    }
  }
  yield* walk(0);
}

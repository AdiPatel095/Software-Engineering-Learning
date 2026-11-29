import type { Pt } from './data.ts';
import { mulberry32 } from './random.ts';

export function initCentroids(pts: Pt[], k: number, seed: number): Pt[] {
  const rng = mulberry32(seed);
  const idx = new Set<number>();
  while (idx.size < Math.min(k, pts.length)) idx.add(Math.floor(rng() * pts.length));
  return [...idx].map((i) => ({ ...pts[i] }));
}

const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Assign each point to its nearest centroid. */
export function assign(pts: Pt[], centroids: Pt[]): number[] {
  return pts.map((p) => {
    let best = 0;
    for (let c = 1; c < centroids.length; c++) if (d2(p, centroids[c]) < d2(p, centroids[best])) best = c;
    return best;
  });
}

/** Move each centroid to the mean of its points (empty clusters stay put). */
export function moveCentroids(pts: Pt[], labels: number[], centroids: Pt[]): Pt[] {
  return centroids.map((c, k) => {
    const mine = pts.filter((_, i) => labels[i] === k);
    if (!mine.length) return { ...c };
    return { x: mine.reduce((s, p) => s + p.x, 0) / mine.length, y: mine.reduce((s, p) => s + p.y, 0) / mine.length };
  });
}

/** Sum of squared distances from points to their assigned centroid. */
export function inertia(pts: Pt[], labels: number[], centroids: Pt[]): number {
  return pts.reduce((s, p, i) => s + d2(p, centroids[labels[i]]), 0);
}

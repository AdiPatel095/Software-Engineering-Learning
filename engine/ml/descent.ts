/** 1D loss surfaces for the gradient-descent lab. */
export type Surface = 'bowl' | 'bumpy';

export const SURFACES: Record<Surface, { f: (w: number) => number; df: (w: number) => number; min: number; domain: [number, number] }> = {
  // Simple convex bowl, minimum at w = 1. Converges for lr < 1, diverges above.
  bowl: { f: (w) => (w - 1) ** 2, df: (w) => 2 * (w - 1), min: 1, domain: [-4, 4] },
  // Tilted double well: global minimum near w = -2.11, a local-minimum trap near w = 1.87.
  bumpy: {
    f: (w) => 0.08 * (w * w - 4) ** 2 + 0.3 * w,
    df: (w) => 0.32 * w * (w * w - 4) + 0.3,
    min: globalMin((w) => 0.08 * (w * w - 4) ** 2 + 0.3 * w, -3.5, 3.5),
    domain: [-3.5, 3.5],
  },
};

function globalMin(f: (w: number) => number, lo: number, hi: number): number {
  let best = lo;
  for (let w = lo; w <= hi; w += 1e-4) if (f(w) < f(best)) best = w;
  return best;
}

export const DIVERGE_LIMIT = 8;

export function gdStep(surface: Surface, w: number, lr: number): number {
  return w - lr * SURFACES[surface].df(w);
}

/** Runs up to `steps` updates; stops early when diverged (|w| > DIVERGE_LIMIT). */
export function runGD(surface: Surface, start: number, lr: number, steps: number): number[] {
  const path = [start];
  let w = start;
  for (let i = 0; i < steps; i++) {
    w = gdStep(surface, w, lr);
    path.push(w);
    if (!Number.isFinite(w) || Math.abs(w) > DIVERGE_LIMIT) break;
  }
  return path;
}

export const reachedMin = (surface: Surface, w: number) => Math.abs(w - SURFACES[surface].min) <= 0.05;

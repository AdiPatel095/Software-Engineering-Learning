import type { Pt } from './data.ts';

export type LossKind = 'mse' | 'mae';

export function lineLoss(pts: Pt[], w: number, b: number, kind: LossKind = 'mse'): number {
  let s = 0;
  for (const p of pts) {
    const r = p.y - (w * p.x + b);
    s += kind === 'mse' ? r * r : Math.abs(r);
  }
  return s / pts.length;
}

/** Ordinary least squares line. */
export function bestLineMSE(pts: Pt[]): { w: number; b: number } {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (const p of pts) {
    sxy += (p.x - mx) * (p.y - my);
    sxx += (p.x - mx) ** 2;
  }
  const w = sxx === 0 ? 0 : sxy / sxx;
  return { w, b: my - w * mx };
}

/** Least absolute deviations: an optimal line passes through two data points, so try every pair. */
export function bestLineMAE(pts: Pt[]): { w: number; b: number } {
  let best = { w: 0, b: 0 };
  let bestLoss = Infinity;
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x;
      if (Math.abs(dx) < 1e-9) continue;
      const w = (pts[j].y - pts[i].y) / dx;
      const b = pts[i].y - w * pts[i].x;
      const l = lineLoss(pts, w, b, 'mae');
      if (l < bestLoss) {
        bestLoss = l;
        best = { w, b };
      }
    }
  return best;
}

export function bestLine(pts: Pt[], kind: LossKind = 'mse') {
  const line = kind === 'mse' ? bestLineMSE(pts) : bestLineMAE(pts);
  return { ...line, loss: lineLoss(pts, line.w, line.b, kind) };
}

import type { LabeledPt } from './data.ts';

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export type LinearClassifier = { angleDeg: number; offset: number; sharpness: number };

/** Probability of class 1 for a boundary with unit normal at `angleDeg`, shifted by `offset`. */
export function classify(c: LinearClassifier, x: number, y: number): number {
  const a = (c.angleDeg * Math.PI) / 180;
  return sigmoid(c.sharpness * (x * Math.cos(a) + y * Math.sin(a) - c.offset));
}

export function evaluateClassifier(c: LinearClassifier, pts: LabeledPt[]): { accuracy: number; logLoss: number } {
  let correct = 0;
  let ll = 0;
  for (const p of pts) {
    const prob = Math.min(1 - 1e-9, Math.max(1e-9, classify(c, p.x, p.y)));
    if ((prob > 0.5 ? 1 : 0) === p.label) correct++;
    ll += -(p.label ? Math.log(prob) : Math.log(1 - prob));
  }
  return { accuracy: correct / pts.length, logLoss: ll / pts.length };
}

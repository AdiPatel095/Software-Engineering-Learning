import type { Scored } from './data.ts';

export type Confusion = { tp: number; fp: number; tn: number; fn: number };

/** Predict positive when score >= threshold. */
export function confusion(items: Scored[], threshold: number): Confusion {
  const c = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (const it of items) {
    const pos = it.score >= threshold;
    if (pos && it.label) c.tp++;
    else if (pos) c.fp++;
    else if (it.label) c.fn++;
    else c.tn++;
  }
  return c;
}

/** Precision is defined as 1 when nothing is flagged (no false alarms were raised). */
export const precision = (c: Confusion) => (c.tp + c.fp === 0 ? 1 : c.tp / (c.tp + c.fp));
export const recall = (c: Confusion) => (c.tp + c.fn === 0 ? 1 : c.tp / (c.tp + c.fn));
export const accuracy = (c: Confusion) => (c.tp + c.tn) / Math.max(1, c.tp + c.fp + c.tn + c.fn);

export const thresholdGoalMet = (scenario: 'screening' | 'spam', c: Confusion) =>
  scenario === 'screening' ? recall(c) >= 0.95 && precision(c) >= 0.5 : precision(c) >= 0.98 && recall(c) >= 0.6;

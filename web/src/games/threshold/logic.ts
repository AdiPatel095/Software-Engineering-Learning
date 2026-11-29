// Where to cut: cases in order of a model's score, and one cut. Everything above the cut is flagged. The
// four counts and precision, recall and accuracy are the tested math in engine/ml/metrics.ts; a level
// names a goal, and a cut is scored by how many cases it stands from the best cut for that goal.

import type { Scored } from '../../../../engine/ml/data.ts';
import { accuracy, confusion, precision, recall, type Confusion } from '../../../../engine/ml/metrics.ts';

export type { Confusion, Scored };
export { accuracy, precision, recall };

/** What a level asks of the cut. */
export type Goal =
  /** Catch at least this share of the real cases, with the fewest false alarms. */
  | { kind: 'catch'; share: number }
  /** Raise no false alarm, and catch as many as that allows. */
  | { kind: 'spare' }
  /** The best F1. */
  | { kind: 'f1' };

/** Deals cases from a string read from the highest score down: '1' is a real case, '0' is not. Lowest score first. */
export function deal(fromTop: string): Scored[] {
  const n = fromTop.length;
  return [...fromTop].map((c, i) => ({ score: 0.97 - (0.94 * i) / (n - 1), label: (c === '1' ? 1 : 0) as 0 | 1 })).reverse();
}

/** The four counts when the `cut` lowest-scoring cases are left alone and the rest are flagged. */
export function counts(cases: Scored[], cut: number): Confusion {
  const threshold = cut >= cases.length ? Infinity : cut <= 0 ? -Infinity : (cases[cut - 1].score + cases[cut].score) / 2;
  return confusion(cases, threshold);
}

/** The harmonic mean of precision and recall: low when either is low. */
export function f1(c: Confusion): number {
  const p = precision(c);
  const r = recall(c);
  return p + r === 0 ? 0 : (2 * p * r) / (p + r);
}

/** How well a cut serves the goal (more is better), or null when it breaks the goal's condition. */
export function worth(goal: Goal, c: Confusion): number | null {
  if (goal.kind === 'catch') return recall(c) >= goal.share ? -c.fp : null;
  if (goal.kind === 'spare') return c.fp === 0 ? c.tp : null;
  return f1(c);
}

/** Every cut that serves the goal best, by trying them all. */
export function bestCuts(cases: Scored[], goal: Goal): number[] {
  let top = -Infinity;
  let cuts: number[] = [];
  for (let cut = 0; cut <= cases.length; cut++) {
    const w = worth(goal, counts(cases, cut));
    if (w === null || w < top) continue;
    if (w > top) cuts = [];
    top = w;
    cuts.push(cut);
  }
  return cuts;
}

/** How far a cut stands from the nearest best cut, in cases. */
export const distance = (cases: Scored[], goal: Goal, cut: number) => Math.min(...bestCuts(cases, goal).map((b) => Math.abs(b - cut)));

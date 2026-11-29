// Fit the line: points on a plane and a line set by two knobs. The loss is one number for how far the line
// is from the points; a kept line is scored by how far that number stands above the best any line the
// knobs can make. The loss itself is the tested math in engine/ml/linear.ts.

import type { Pt } from '../../../../engine/ml/data.ts';
import { lineLoss, type LossKind } from '../../../../engine/ml/linear.ts';

export type { LossKind, Pt };

/** The plane is SIZE by SIZE. The line is held on two rods: in the middle (x = PIVOT) and at the right edge (x = ARM). */
export const SIZE = 10;
export const PIVOT = 5;
export const ARM = 10;
/** A knob moves in notches of an eighth of a unit. */
export const NOTCH = 0.125;
export const NOTCHES = SIZE / NOTCH;

/** A line by its two knobs, in whole notches: its height on the pivot rod and its height on the arm rod. */
export type Line = { h: number; t: number };

export const START: Line = { h: 40, t: 20 };

export const slope = (l: Line) => ((l.t - l.h) * NOTCH) / (ARM - PIVOT);
export const heightAt = (l: Line, x: number) => l.h * NOTCH + slope(l) * (x - PIVOT);

/** The loss of a line over the points: the mean squared miss ('mse') or the mean absolute miss ('mae'). */
export const loss = (pts: Pt[], l: Line, kind: LossKind) => lineLoss(pts, slope(l), heightAt(l, 0), kind);

/** The height knob carries the whole line up or down. It stops when either rod would run out. */
export function lift(l: Line, by: number): Line {
  const d = Math.max(-Math.min(l.h, l.t), Math.min(NOTCHES - Math.max(l.h, l.t), by));
  return { h: l.h + d, t: l.t + d };
}

/** The arm knob tilts the line about the pivot. */
export const tilt = (l: Line, by: number): Line => ({ h: l.h, t: Math.max(0, Math.min(NOTCHES, l.t + by)) });

/** Every line the two knobs can make. */
export function everyLine(): Line[] {
  const out: Line[] = [];
  for (let h = 0; h <= NOTCHES; h++) for (let t = 0; t <= NOTCHES; t++) out.push({ h, t });
  return out;
}

/** The best the knobs can do: the line with the smallest loss, found by trying every one. */
export function best(pts: Pt[], kind: LossKind): { line: Line; loss: number } {
  let line = START;
  let least = Infinity;
  for (const l of everyLine()) {
    const v = loss(pts, l, kind);
    if (v < least) {
      least = v;
      line = l;
    }
  }
  return { line, loss: least };
}

/** How far a kept line falls short: tenths of the best loss that its own loss stands above it, 9 at most. */
export const shortfall = (lossNow: number, bestLoss: number) => Math.min(9, Math.round(10 * (lossNow / bestLoss - 1)));

/** What each point adds to the loss, before the mean is taken. */
export const weight = (miss: number, kind: LossKind) => (kind === 'mse' ? miss * miss : Math.abs(miss));

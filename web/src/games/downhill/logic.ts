// Downhill in fog: a bead on a loss curve it cannot see. All it is given is the slope where it stands; a
// step moves it by step size times that slope, downhill. The curves and the step itself are the tested
// math in engine/ml/descent.ts; a level scales a curve's steepness and may add an error to every reading.

import { gdStep, reachedMin, SURFACES, type Surface } from '../../../../engine/ml/descent.ts';

/** The step sizes on the rod. */
export const RATES = [0.1, 0.2, 0.5, 1, 2, 3];
/** The bead has come to rest when a step moves it no further than this. */
export const REST = 0.1;

export type Curve = {
  surface: Surface;
  /** How steep the curve is: its heights and slopes are the surface's times this. */
  scale: number;
  start: number;
  /** Every slope reading is off by this much, too high and too low by turns. */
  noise: number;
  /** Places the bead can be picked up and set down, for the price of a step. */
  seats: number[];
};

/** Where the bead is, and how many readings it has taken (the error of a reading depends on its turn). */
export type State = { w: number; k: number };

export const begin = (c: Curve): State => ({ w: c.start, k: 0 });
export const domain = (c: Curve) => SURFACES[c.surface].domain;
export const lowest = (c: Curve) => SURFACES[c.surface].min;
export const height = (c: Curve, w: number) => c.scale * SURFACES[c.surface].f(w);
/** The true slope under w. */
export const slope = (c: Curve, w: number) => c.scale * SURFACES[c.surface].df(w);

const error = (c: Curve, k: number) => (k % 2 === 0 ? c.noise : -c.noise);

/** What the bead is told: the slope where it stands, with this turn's error. */
export const reading = (c: Curve, s: State) => slope(c, s.w) + error(c, s.k);

/** Where a step of this size would land: against the reading, stopped by the walls at the ends of the curve. */
export function landing(c: Curve, s: State, rate: number): number {
  const [lo, hi] = domain(c);
  return Math.max(lo, Math.min(hi, gdStep(c.surface, s.w, rate * c.scale) - rate * error(c, s.k)));
}

export const step = (c: Curve, s: State, rate: number): State => ({ w: landing(c, s, rate), k: s.k + 1 });

/** Pick the bead up and set it down on a seat. No reading is taken. */
export const reseat = (s: State, seat: number): State => ({ w: seat, k: s.k });

/** Solved: the step ended within reach of the lowest point, and it was short enough to call the bead at rest. */
export const settled = (c: Curve, from: State, to: State) => reachedMin(c.surface, to.w) && Math.abs(to.w - from.w) <= REST;

/** As flat as the ground round the lowest point, but somewhere else: a dip that is not the deepest, or the top of a hump. */
export function flatElsewhere(c: Curve, w: number): boolean {
  const edge = Math.abs(slope(c, lowest(c) + 0.05));
  return !reachedMin(c.surface, w) && Math.abs(slope(c, w)) <= edge;
}

/** One thing the player can do: step with RATES[rate], or move to seats[seat]. */
export type Move = { rate: number } | { seat: number };

/**
 * Every shortest way to settle the bead, by trying every sequence of moves up to `limit` long.
 * Returns the fewest moves and each sequence that achieves it, or null when none does.
 */
export function fewest(c: Curve, limit: number): { moves: number; lines: Move[][] } | null {
  for (let depth = 1; depth <= limit; depth++) {
    const lines: Move[][] = [];
    const walk = (s: State, line: Move[]) => {
      if (line.length === depth) return;
      for (const rate of RATES) {
        const next = step(c, s, rate);
        if (settled(c, s, next)) {
          if (line.length + 1 === depth) lines.push([...line, { rate }]);
          continue;
        }
        walk(next, [...line, { rate }]);
      }
      for (const seat of c.seats) if (seat !== s.w) walk(reseat(s, seat), [...line, { seat }]);
    };
    walk(begin(c), []);
    if (lines.length) return { moves: depth, lines };
  }
  return null;
}

/** How many steps of one fixed size it takes to settle, or null if `limit` steps are not enough. */
export function steady(c: Curve, rate: number, limit: number): number | null {
  let s = begin(c);
  for (let n = 1; n <= limit; n++) {
    const next = step(c, s, rate);
    if (settled(c, s, next)) return n;
    s = next;
  }
  return null;
}

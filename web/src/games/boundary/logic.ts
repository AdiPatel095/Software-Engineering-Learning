// Draw the line: two colors of points and a boundary line. A point's score is its signed distance from
// the line; the sigmoid turns that score into a probability (the tested math in engine/ml/logistic.ts).
// A point is on the wrong side when the line calls it the other color.

import type { LabeledPt } from '../../../../engine/ml/data.ts';
import { classify } from '../../../../engine/ml/logistic.ts';

export type { LabeledPt };

/** The plane the points live on runs from -SPAN to SPAN both ways. */
export const SPAN = 3;
/** The middle bead moves in notches of SHIFT; the line turns in notches of TURN degrees. */
export const SHIFT = 0.1;
export const TURN = 3;
export const REACH = SPAN / SHIFT;
export const TURNS = 360 / TURN;
/** How far along the line the turning bead sits from the middle bead. */
export const ARM = 1.1;
/** The settings of the third control: how sharply confidence rises with distance from the line. */
export const SHARP = [0.5, 1, 2, 4, 8];

/**
 * A line by its controls, in whole notches: where the middle bead is, and which way the side called
 * color 1 faces (the direction at right angles to the line).
 */
export type Line = { cx: number; cy: number; turn: number };

export const facing = (l: Line) => (l.turn * TURN * Math.PI) / 180;

const model = (l: Line, sharpness: number) => {
  const a = facing(l);
  return { angleDeg: l.turn * TURN, offset: l.cx * SHIFT * Math.cos(a) + l.cy * SHIFT * Math.sin(a), sharpness };
};

/** The probability the line gives to "this point is color 1". */
export const chance = (l: Line, sharpness: number, p: { x: number; y: number }) => classify(model(l, sharpness), p.x, p.y);

/** The color the line calls a point: sharpness never changes it. */
export const called = (l: Line, p: { x: number; y: number }): 0 | 1 => (chance(l, 1, p) > 0.5 ? 1 : 0);

/** How many points the line gets wrong, and how many it calls color 1. */
export function tally(points: LabeledPt[], l: Line): { wrong: number; ones: number } {
  let wrong = 0;
  let ones = 0;
  for (const p of points) {
    const c = called(l, p);
    ones += c;
    if (c !== p.label) wrong++;
  }
  return { wrong, ones };
}

/** A line with every point on one side sorts nothing. */
export const splits = (points: LabeledPt[], l: Line) => {
  const { ones } = tally(points, l);
  return ones > 0 && ones < points.length;
};

/** Points the model gives between 20% and 80%: the ones inside the unsure band. */
export const unsure = (points: LabeledPt[], l: Line, sharpness: number) => points.filter((p) => Math.abs(chance(l, sharpness, p) - 0.5) < 0.3).length;

/** Half the width of the unsure band: where the probability passes 80% (ln 4 over the sharpness). */
export const band = (sharpness: number) => Math.log(4) / sharpness;

/** What calling every point one color gets wrong: the smaller of the two groups. */
export function oneColor(points: LabeledPt[]): number {
  const ones = points.filter((p) => p.label === 1).length;
  return Math.min(ones, points.length - ones);
}

/** Every line the controls can make. */
export function* everyLine(): Generator<Line> {
  for (let turn = 0; turn < TURNS; turn++) for (let cx = -REACH; cx <= REACH; cx++) for (let cy = -REACH; cy <= REACH; cy++) yield { cx, cy, turn };
}

/**
 * The fewest mistakes over every line the controls can make (`any`), and over only those that leave
 * points on both sides (`split`). Slow: it is for the tests; a level carries the answer.
 */
export function fewest(points: LabeledPt[]): { any: number; split: number } {
  let any = Infinity;
  let split = Infinity;
  const seen = new Set<string>();
  for (const l of everyLine()) {
    // Many middle beads give the same line: one per offset is enough.
    const key = `${l.turn}:${model(l, 1).offset.toFixed(9)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { wrong, ones } = tally(points, l);
    if (wrong < any) any = wrong;
    if (ones > 0 && ones < points.length && wrong < split) split = wrong;
  }
  return { any, split };
}

/** Keeps the middle bead on the plane. */
export const shifted = (l: Line, dx: number, dy: number): Line => ({
  cx: Math.max(-REACH, Math.min(REACH, l.cx + dx)),
  cy: Math.max(-REACH, Math.min(REACH, l.cy + dy)),
  turn: l.turn,
});

export const turned = (l: Line, by: number): Line => ({ ...l, turn: (((l.turn + by) % TURNS) + TURNS) % TURNS });

/** Where the turning bead sits: ARM along the line from the middle bead, on the end `far` names (1 or -1). */
export function armEnd(l: Line, far: 1 | -1): { x: number; y: number } {
  const a = facing(l);
  return { x: l.cx * SHIFT - Math.sin(a) * ARM * far, y: l.cy * SHIFT + Math.cos(a) * ARM * far };
}

/** The turn that points the line's `far` end from the middle bead toward (x, y). */
export function turnToward(l: Line, far: 1 | -1, x: number, y: number): number {
  const along = Math.atan2((y - l.cy * SHIFT) * far, (x - l.cx * SHIFT) * far);
  const turn = Math.round(((along - Math.PI / 2) * 180) / Math.PI / TURN);
  return ((turn % TURNS) + TURNS) % TURNS;
}

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { LabeledPt, Line } from './logic.ts';

export type Setup = {
  points: LabeledPt[];
  /** The fewest points any line the controls can make leaves on the wrong side (proven in the test). */
  fewest: number;
  start: Line;
};

/** Points as x, y pairs. In the two-group sets the colors alternate; `ones` says which the first `ones` pairs are otherwise. */
const pairs = (flat: number[], label: (i: number) => 0 | 1): LabeledPt[] => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[2 * i], y: flat[2 * i + 1], label: label(i) }));
const alternate = (i: number): 0 | 1 => (i % 2 ? 1 : 0);

// Two groups with clear ground between them: 24 of each.
const APART = pairs([
  -1.21, -0.46, 1.82, 0.41, -0.87, 0, 0.33, -0.22, -2.05, -0.88, 1.54, 0.3, 0.32, -1.17, 1.17, 0.95, -0.5, -0.92, 0.8, 1.2, -2.81, -0.35, 1.73, -0.32, -0.87, -1.48, 0.82, 0.5, -1.39, -0.82, 0.8, 0.88,
  -1.22, 0.3, 1.42, 1.14, -0.76, -1.86, 0.9, 0.5, -0.77, -1.63, 2.19, 0.05, -1.34, -1.05, 1.28, 0.5, -1.3, -1.06, 0.18, -0.34, -2.08, -0.6, 0.67, 1.57, -1.32, -1.15, 1.08, 0.46, -1.28, -0.41, 0.51, 0.56,
  -1.47, -1.1, 1.15, 0.04, -1.35, -1.23, 1.58, 0.86, -1.34, -0.78, 1.71, 0.86, -0.91, 0.04, 1.69, 0.23, -0.87, -0.61, -0.06, 0.89, -0.73, -1.27, 0.87, 0.69, -0.81, -1.37, 2.03, 1.48, -0.85, -0.9, 1.66, 1.55,
], alternate);

// Two groups that run into each other: 28 of each.
const MIXED = pairs([
  -2.03, -0.21, 0.38, 0.75, -2.8, -1.85, -0.67, 1.33, -1.12, -1.04, 1.16, 1.79, -2.35, -0.07, 0.89, -0.61, -0.98, -0.24, 1.74, 1.42, -0.13, -0.52, 0.15, 1.47, -0.75, -0.76, 1.08, 1.74, -1.25, -1.14, 1.37, 0.54,
  -0.26, -1.19, 1.42, -0.42, -0.62, 0.77, 0.49, 1.26, -0.48, -0.24, 0.55, 2.24, 0, -2.02, 1.64, 0.53, -1.39, -0.65, 2.67, 1.92, -0.92, -1.28, 1.81, 0.6, -1.59, 0.16, 0.32, -0.26, -0.85, 1.04, 1.4, 0.74,
  -1.98, -0.97, 1.27, 1.57, 0.09, -1.43, -1.21, 2.53, -0.47, -1.07, 0.78, 0.93, 0.78, -0.57, 0.6, -0.27, -0.7, -1.26, 1.33, 0.39, -1.57, 0.75, 0.9, 1.76, -0.97, 0.08, -0.89, 0.19, -0.81, -1.42, 1.86, -0.67,
  -2.02, -2.85, -0.66, -0.97, -2.23, 0.41, 1.22, 1.33, -0.62, 2.17, 2.85, 1.6, 0.22, 0.72, 1.5, -0.13,
], alternate);

// Sixteen points in the middle (color 1) and forty in a ring round them (color 0).
const RING = pairs([
  -0.03, -0.03, -0.88, -0.15, 0.47, -0.09, -0.58, -0.5, -0.8, 0.4, -0.6, 0.17, 0.37, 0.44, 0.01, 0.35, -0.23, 0.02, -0.62, 0.48, -0.09, 0.38, 0.57, 0.16, -0.68, -0.43, -0.11, 0.39, -0.36, -0.56, 0.02, -0.39,
  2.28, 0.13, 2.44, 0.54, 2.27, 0.79, 1.97, 1.04, 1.74, 1.35, 1.67, 1.71, 1.18, 1.8, 0.92, 1.91, 0.64, 2.36, 0.34, 2.47, -0.13, 2.26, -0.43, 2.33, -0.94, 2.28, -1.24, 2.13, -1.58, 1.9, -1.51, 1.48, -1.88, 1.18, -2.12, 0.9,
  -2.31, 0.57, -2.35, 0.34, -2.15, -0.16, -2.11, -0.5, -2.02, -0.73, -1.95, -1.07, -1.79, -1.45, -1.44, -1.57, -1.31, -2.06, -0.94, -1.95, -0.7, -2.35, -0.29, -2.14, 0.12, -2.32, 0.39, -2.11, 0.68, -2.02, 1.13, -2.09,
  1.35, -1.67, 1.7, -1.57, 1.98, -1.39, 2.25, -1.09, 2.38, -0.58, 2.15, -0.34,
], (i) => (i < 16 ? 1 : 0));

const START: Line = { cx: 0, cy: 0, turn: 30 };

const HOW = 'Drag the middle bead to shift the line and the end bead to turn it. Then press Keep it, or No line can.';

const level = (id: string, name: string, points: LabeledPt[], fewest: number, fair: number, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair,
  goal,
  how,
  hint,
  insight,
  setup: { points, fewest, start: START },
});

const game: GameDef<Setup> = {
  id: 'boundary',
  title: 'Draw the line',
  pitch: 'Turn a line until it separates two colors as well as a line can.',
  track: 'ml-ai',
  unit: 'classification',
  concepts: ['scores-to-probabilities', 'decision-boundaries'],
  minutes: 6,
  counts: ['mistake over the fewest', 'mistakes over the fewest'],
  aim: 'Counts points wrong beyond the fewest a line can leave, plus 2 per wrong No line can. 0 is perfect.',
  levels: [
    level(
      'apart',
      'Apart',
      APART,
      0,
      1,
      'A linear classifier: a straight decision boundary splits two classes of points, shown as two colors. Place it so the fewest points are on the wrong side.',
      HOW,
      'Set the middle bead between the two groups first, then turn the line until the count falls to nothing.',
      'No point was left on the wrong side: one line tells these two groups apart. Sharpening it moved no point across, it only made the model surer of the same answers.',
    ),
    level(
      'overlap',
      'Overlapping',
      MIXED,
      5,
      2,
      'A linear classifier on two overlapping classes, shown as two colors. Place the straight decision boundary to leave as few points wrong as any line can.',
      HOW,
      'Some points sit deep inside the other group: let those go. Turn and shift for the smallest count you can find.',
      'Five points stayed wrong whatever you did: they sit inside the other group, where no line can reach them without losing more. That floor comes from the data, not from the line.',
    ),
    level(
      'ring',
      'A ring',
      RING,
      16,
      2,
      'A linear classifier where one class rings the other. Leave as few points on the wrong side as a line can, or claim no line beats calling every point one class.',
      HOW,
      'Push the line off the points altogether and read the count. Does any line through them do better than that?',
      'Every line that cut through the ring did worse than calling all the points one color: 16 wrong was the floor. A ring is not a shape a line can draw. It takes a curve, or a new feature such as distance from the middle.',
    ),
  ],
  lesson: {
    name: 'Linear classifiers and decision boundaries',
    principle:
      'A linear classifier is a line, and a point\'s score is its distance from that line. The sigmoid turns the score into a probability: a half on the line, close to certain far from it. When the groups overlap even the best line is wrong sometimes, and some shapes, such as a ring, need more than a line.',
    interview:
      'Logistic regression is this picture: z = w x + b, p = sigmoid(z), predict 1 when z is positive. Scaling the weights sharpens the confidence without moving the boundary, which is why accuracy can stand still while log loss changes. When no line works, say what you would add: a feature such as the radius, a kernel, or a hidden layer.',
    code: `// Logistic regression: a line and a squash.
// The score z is the signed distance from the line, scaled;
// the sigmoid turns it into a probability.
double probability(double[] w, double b, double[] x) {
  double z = b;
  for (int i = 0; i < w.length; i++) z += w[i] * x[i];
  return 1.0 / (1.0 + Math.exp(-z));
}

int predict(double[] w, double b, double[] x) {
  return probability(w, b, x) >= 0.5 ? 1 : 0;   // z >= 0
}

// No line splits a ring in (x, y). Add the radius as a
// feature and a flat cut in (x, y, r) does it.
double[] lift(double[] x) {
  double r = Math.sqrt(x[0] * x[0] + x[1] * x[1]);
  return new double[] { x[0], x[1], r };
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

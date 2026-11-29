import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { LossKind, Pt } from './logic.ts';

export type Setup = { points: Pt[]; loss: LossKind };

const pts = (flat: number[]): Pt[] => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[2 * i], y: flat[2 * i + 1] }));

// Ten points close to a line; twelve scattered about one; eight on a trend and one far below it. None sits
// under the middle bead (x between 4.3 and 5.7), so the bead never hides a point.
const CLEAN = pts([0.64, 3.13, 1.39, 2.84, 2.48, 3.89, 3.27, 3.82, 4.15, 4.65, 5.75, 5.29, 6.86, 5.94, 7.65, 6.02, 8.48, 6.79, 9.6, 7.77]);
const NOISY = pts([0.5, 3.33, 1.19, 1.31, 2.08, 3.11, 2.7, 2.25, 3.43, 3.44, 4.11, 3.94, 5.8, 5.4, 6.68, 5.3, 7.38, 4.9, 7.87, 6.54, 8.82, 7.54, 9.41, 7.9]);
const FAR = pts([0.65, 2.69, 1.6, 3.23, 2.47, 3.36, 3.16, 4.39, 4.18, 4.61, 5.75, 5.33, 6.57, 5.89, 7.7, 6.45, 9.4, 1]);

const HINT = 'Slide one bead until the loss stops falling, then the other, then the first again. Stop when a notch either way makes it worse.';

const HOW = 'Drag the middle bead to lift the line and the end bead to tilt it, watching the loss. Press Keep this line to finish.';

const level = (id: string, name: string, points: Pt[], loss: LossKind, goal: string, how: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: 2,
  goal,
  how,
  hint: HINT,
  insight,
  setup: { points, loss },
});

const game: GameDef<Setup> = {
  id: 'linefit',
  title: 'Fit the line',
  pitch: 'Drag a line through points until the loss is as small as it gets.',
  track: 'ml-ai',
  unit: 'fitting',
  concepts: ['fit-a-line', 'loss-functions'],
  minutes: 6,
  counts: ['tenth over the best loss', 'tenths over the best loss'],
  aim: 'Each 10% your kept loss is above the best line\'s loss adds one. None is perfect.',
  levels: [
    level(
      'clean',
      'Clean points',
      CLEAN,
      'mse',
      'Linear regression: fit a straight line to 10 points that lie close to one, by minimizing the mean squared error. Get the loss as low as the best line\'s.',
      HOW,
      'Squared loss, clean points. The line you slid through them left a mean squared miss near 0.07, and a notch away from it showed in the number at once.',
    ),
    level(
      'noisy',
      'Noisy points',
      NOISY,
      'mse',
      'Linear regression on 12 noisy, scattered points: fit the straight line that minimizes the mean squared error. Get the loss as low as the best line\'s.',
      HOW,
      'Squared loss, noisy points. No line gets near zero here: the best leaves 0.54, and about ten of its neighbors come within a twentieth of that. Noise makes the fit a shallow bowl.',
    ),
    level(
      'outlier',
      'One far point',
      FAR,
      'mse',
      'Linear regression on 9 points, one an outlier far from the rest: fit the straight line that minimizes the mean squared error, as low as the best line\'s.',
      HOW,
      'Squared loss. The far point\'s miss counts squared, so at the best line it still weighs more than the other eight together. That line went nearly flat to lean toward it, away from the eight that agree.',
    ),
    level(
      'absolute',
      'The same points',
      FAR,
      'mae',
      'Linear regression on 9 points, one an outlier, scored by mean absolute error: a miss counts once, not squared. Fit the line with the lowest loss.',
      HOW,
      'Absolute loss. The far point\'s miss now counts once, like any other, so the best line stayed with the eight and let the one go. Same points, a different loss, a different best line.',
    ),
  ],
  lesson: {
    name: 'Loss functions: squared and absolute error',
    principle:
      'Fitting is choosing the knobs that make one number, the loss, as small as possible. Squared loss punishes big misses hardest, so one outlier can own the line; absolute loss counts every miss once and stays with the majority. The loss is your definition of wrong, so it decides which line is best.',
    interview:
      'Name the loss before the model. Mean squared error is smooth, has a closed form for a line and suits noise that is roughly normal. Mean absolute error fits the median and shrugs off outliers, at the price of a corner at zero. Huber loss is the usual compromise. If one wild point is added, say which way each fit moves and why.',
    code: `// Least squares for y = w*x + b has a closed form:
// the slope is cov(x, y) / var(x), and the line
// passes through the mean of the points.
double[] fit(double[] x, double[] y) {
  int n = x.length;
  double mx = 0, my = 0;
  for (int i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  double sxy = 0, sxx = 0;
  for (int i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) * (x[i] - mx);
  }
  double w = sxy / sxx;
  return new double[] { w, my - w * mx };
}

double loss(double[] x, double[] y, double w, double b) {
  double sum = 0;
  for (int i = 0; i < x.length; i++) {
    double miss = y[i] - (w * x[i] + b);
    sum += miss * miss;   // Math.abs(miss) for absolute loss
  }
  return sum / x.length;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

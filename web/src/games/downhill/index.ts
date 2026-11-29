import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Curve } from './logic.ts';

export type Setup = Curve & {
  /** Where the step size stands when the level opens: an index into RATES. */
  rate: number;
};

// Pars are the fewest moves found by trying every sequence of step sizes (tests/games/downhill.test.ts);
// fair is one and a half times that.
const HOW = 'Pick a step size, then press Step; only the slope where the bead stands is shown. It ends when the bead rests at the lowest point.';

const level = (id: string, name: string, par: number, setup: Setup, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par,
  fair: Math.ceil(par * 1.5),
  goal,
  how,
  hint,
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'downhill',
  title: 'Downhill in fog',
  pitch: 'Reach the lowest point of a curve you cannot see, by its slope alone.',
  track: 'ml-ai',
  unit: 'gradient-descent',
  concepts: ['gradients', 'learning-rate', 'local-minima-and-sgd'],
  minutes: 8,
  counts: ['step', 'steps'],
  aim: 'A step is one press of Step, or one fresh start from a seat. Fewest steps wins.',
  levels: [
    level(
      'wide',
      'A wide bowl',
      5,
      { surface: 'bowl', scale: 0.1, start: -3.6, noise: 0, seats: [], rate: 0 },
      'Gradient descent on a hidden loss curve, a wide bowl: each step moves the bead by step size times slope, downhill. Bring it to rest at the minimum.',
      HOW,
      'The slope is gentle here, so a small step size barely moves the bead. Slide the step size up.',
      'The slope was gentle all the way down, so a step size of 0.1 crawled: it would have taken 224 steps. At 3 it took five.',
    ),
    level(
      'narrow',
      'A narrow bowl',
      3,
      { surface: 'bowl', scale: 2, start: 3.6, noise: 0, seats: [], rate: 5 },
      'Gradient descent on a hidden loss curve, a steep narrow bowl: each step moves the bead by step size times slope, downhill. Bring it to rest at the minimum.',
      HOW,
      'Watch the empty seat: it is where the next step would land. If it flies past the bottom to the far wall, the step size is too large.',
      'The step size that won the wide bowl throws the bead up the far wall here. A steep slope needs a small step: 0.2 took three, and from 0.5 up the bead bounces from wall to wall and never settles.',
    ),
    level(
      'dips',
      'Two dips',
      3,
      { surface: 'bumpy', scale: 1, start: 3.1, noise: 0, seats: [-3, -1, 0.9], rate: 1 },
      'Gradient descent on a hidden loss curve with two dips: each step moves the bead by step size times slope, downhill. Bring it to rest in the lowest dip.',
      'Pick a step size and press Step, or tap an empty seat to start the bead there. It ends when the bead rests at the lowest point.',
      'A flat slope only says that this is a dip, not that it is the deepest. Leave it: one long step over the hump, or a fresh start from a seat on the other side.',
      'Small, careful steps roll into the nearer dip and stop there: flat, but not lowest. Getting to the deep one took a step long enough to clear the hump, or a fresh start somewhere else. The slope never says which dip is deeper.',
    ),
    level(
      'noisy',
      'A noisy slope',
      3,
      { surface: 'bowl', scale: 0.5, start: -3.5, noise: 0.4, seats: [], rate: 1 },
      'Noisy gradient descent, as with mini-batches: each slope reading on this hidden bowl is off by 0.4, one way or the other. Bring the bead to rest at the minimum.',
      HOW,
      'Near the bottom the reading is mostly error, and a step carries that error with it. Go far with a large step size, then make it smaller.',
      'Each step carries the reading\'s error with it, so a large step size keeps the bead hopping round the bottom. It rests only once the steps shrink: at best 1, then 0.5, then 0.1.',
    ),
  ],
  lesson: {
    name: 'Gradient descent and the learning rate',
    principle:
      'Gradient descent only ever knows the slope where it stands: it steps against it, scaled by a learning rate, and repeats. The learning rate decides whether it crawls, converges or diverges, and a steeper loss needs a smaller one. It stops wherever the slope is zero, which can be a dip that is not the lowest.',
    interview:
      'Expect to be asked what a learning rate that is too high or too low looks like on a loss curve, and what you would change. Mini-batches make each gradient cheap and noisy, which is why schedules start large and decay; the same noise helps a run leave shallow dips. Momentum and Adam are refinements of this one step.',
    code: `// Gradient descent on one weight. grad(w) is the slope of
// the loss at w: the only thing the loop ever looks at.
double descend(double w, double rate, int steps) {
  for (int t = 0; t < steps; t++) {
    double g = grad(w);
    if (Math.abs(rate * g) < 1e-6) break;  // came to rest
    w -= rate * g;                         // step against the slope
  }
  return w;
}

// With noisy gradients (mini-batches) the step must shrink,
// or the noise keeps the weight hopping round the minimum.
double descendNoisy(double w, double rate0, int steps) {
  for (int t = 0; t < steps; t++) {
    double rate = rate0 / (1 + t);         // a 1/t schedule
    w -= rate * noisyGrad(w);
  }
  return w;
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

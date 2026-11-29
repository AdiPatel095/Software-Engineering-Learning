import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Path } from './logic.ts';

export type Setup = Path;

const HINT = 'Find the part that is down the most: nothing in a row can be better than it. Then ask what a second copy of each other part would really add.';

const HOW = 'Tap a part to add a second copy, at the beads shown under it; tap again to remove it. Press Ship it once the target is met.';

const level = (id: string, name: string, fair: number, goal: string, how: string, insight: string, setup: Path): Level<Setup> => ({ id, name, par: 0, fair, goal, how, hint: HINT, insight, setup });

const game: GameDef<Setup> = {
  id: 'nines',
  title: 'Nines',
  pitch: 'Reach an availability target for the fewest parts.',
  track: 'system-design',
  unit: 'sd-reliability',
  concepts: ['sd-availability-failover'],
  minutes: 5,
  counts: ['extra bead', 'extra beads'],
  aim: 'Counts the beads spent beyond the cheapest set of copies that meets the target. None is perfect.',
  levels: [
    level(
      'two',
      'Two parts',
      0,
      'Availability in series: a request needs an app and a database, both up, each 99%. Add redundant copies until the path reaches 99.9%, for the fewest beads.',
      HOW,
      'Two 99% parts in a row gave 98.01%: a chain is worse than its weakest part. Two copies of a 99% part are both down one time in ten thousand, which is 99.99%.',
      { parts: [{ name: 'app', down: 1000, price: 2 }, { name: 'database', down: 1000, price: 3 }], target: 100 },
    ),
    level(
      'weakest',
      'The weakest link',
      2,
      'Availability in series: a request needs a gateway, an app, a cache and a database, all up. Add redundant copies until the path reaches 99.9%, fewest beads.',
      HOW,
      'The database was the only part below the target, so it was the only copy worth buying. A second copy of a 99.99% part moves the figure in the fifth digit.',
      { parts: [{ name: 'gateway', down: 10, price: 2 }, { name: 'app', down: 10, price: 2 }, { name: 'cache', down: 50, price: 2 }, { name: 'database', down: 1000, price: 4 }], target: 100 },
    ),
    level(
      'cheap',
      'Cheap and weak',
      2,
      'Availability in series: five parts must all be up, and a second copy costs more for some parts than others. Add copies to reach 99.95%, for the fewest beads.',
      HOW,
      'The expensive database was already at four nines: a second copy of it buys nothing you can see. The nine you needed was at the cheap, weak parts.',
      { parts: [{ name: 'gateway', down: 10, price: 3 }, { name: 'app', down: 100, price: 1 }, { name: 'queue', down: 10, price: 2 }, { name: 'cache', down: 50, price: 2 }, { name: 'database', down: 10, price: 9 }], target: 50 },
    ),
    level(
      'failover',
      'The failover is a part',
      2,
      'Availability in series: four parts must all be up, and each redundant pair needs a failover in front of it, up 99.95%. Add copies to reach 99.75%, fewest beads.',
      'Tap a part to add a second copy and its failover, at the beads shown under it; tap it again to remove them. Then press Ship it.',
      'A pair behind a 99.95% failover can never be better than 99.95%. That was worth it for the 99% part and it made the 99.99% database worse: the failover is one more part in the row.',
      { parts: [{ name: 'app', down: 1000, price: 2 }, { name: 'cache', down: 100, price: 2 }, { name: 'queue', down: 100, price: 3 }, { name: 'database', down: 10, price: 4 }], target: 250, failover: { down: 50, price: 1 } },
    ),
  ],
  lesson: {
    name: 'Availability math',
    principle:
      'Parts in a row multiply, so a chain is always worse than its weakest part. Copies side by side multiply their failures, so two 99% copies give 99.99%, as long as they do not fail for the same reason. Redundancy helps only where it is applied, and the cheapest nine is always at the weakest link.',
    interview:
      'Know the budgets: 99.9% is about 8.8 hours a year (43 minutes a month) and 99.99% about 53 minutes a year (4 minutes a month), which rules out any manual recovery step. Multiply the chain, add redundancy where it is weakest, then name what failover costs: it is a part in the chain, replicas in one zone fail together, and promoting a database replica can lose writes.',
    code: `// Parts in a row: every one has to work.
static double series(double... parts) {
  double a = 1;
  for (double p : parts) a *= p;
  return a;
}

// Copies side by side: down only when all of them are down.
// True only if they fail independently of each other.
static double parallel(double part, int copies) {
  return 1 - Math.pow(1 - part, copies);
}

static double minutesDownPerYear(double a) {
  return (1 - a) * 365 * 24 * 60;
}

// series(0.9999, 0.999, 0.999)  is 99.79%
// parallel(0.99, 2)             is 99.99%
// 99.9%   8.76 hours a year     99.99%   52.6 minutes a year
// 99.95%  4.38 hours a year     99.999%  5.26 minutes a year`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

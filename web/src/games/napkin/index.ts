import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Factor, Unit } from './logic.ts';

export type Setup = {
  factors: Factor[];
  unit: Unit;
  /** What the product is, said under the figure. */
  what: string;
};

// The service is the one the curriculum's estimation lesson works through: 200 million people a day, each
// posting twice and reading 100 posts, a post of about 300 bytes.
const given = (name: string, ref: number, divide = false): Factor => ({ name, ref, range: [ref, ref], divide });
const PEOPLE = given('people a day', 200_000_000);
const POSTED = given('posts by each', 2);
const READ = given('posts read by each', 100);
const POST: Factor = { name: 'bytes in a post', ref: 300, range: [200, 500] };
const DAY: Factor = { name: 'seconds in a day', ref: 86_400, range: [50_000, 100_000], divide: true };

const HOW = 'Each row is a factor: tap its leading digit, 1, 2 or 5, and slide its rod to set the zeros. Press That is my estimate.';

const level = (id: string, name: string, goal: string, how: string, insight: string, setup: Setup): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: 1,
  goal,
  how,
  hint: 'Round every factor to 1, 2 or 5 and some zeros. When you round one factor up, round the next one down, and count the zeros twice.',
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'napkin',
  title: 'Napkin',
  pitch: "Estimate a system's numbers by sliding powers of ten.",
  track: 'system-design',
  unit: 'sd-framework',
  concepts: ['sd-estimation'],
  minutes: 7,
  counts: ['doubling off', 'doublings off'],
  aim: 'Counts each doubling your estimate is off, beyond a factor of two of the reference. None is perfect.',
  levels: [
    level(
      'reads',
      'Reads a second',
      'Back-of-envelope estimate: 200 million people use a service each day, and each reads 100 posts. Estimate the reads a second, within a factor of two.',
      HOW,
      'About 200,000 reads a second, against a few thousand writes. Reads dominate, so the feed has to be served from a cache: that is what the number was for.',
      { factors: [PEOPLE, READ, DAY], unit: 'a second', what: 'reads' },
    ),
    level(
      'storage',
      'Storage for a year',
      'Back-of-envelope estimate: 200 million people each post twice a day, about 300 bytes a post. Estimate the storage a year of posts takes, within a factor of two.',
      HOW,
      'About 44 TB a year. One database node holds a few TB comfortably, so this outgrows a single node within the year: plan to partition from the start.',
      { factors: [PEOPLE, POSTED, POST, { name: 'days in a year', ref: 365, range: [200, 500] }], unit: 'bytes', what: 'of posts in a year' },
    ),
    level(
      'bandwidth',
      'Bandwidth',
      'Back-of-envelope bandwidth: 200 million people each read 100 posts a day, about 300 bytes a post. Estimate the bytes a second sent out, within a factor of two.',
      HOW,
      'Tens of megabytes a second: a few hundred megabits, which one link carries. Text is not the bandwidth problem, which is why media goes to blob storage and a CDN.',
      { factors: [PEOPLE, READ, POST, DAY], unit: 'bytes a second', what: 'going out' },
    ),
    level(
      'cache',
      'Cache for the hot 20%',
      'Back-of-envelope cache size: hold the hottest fifth of a day of posts in memory; 200 million post twice, 300 bytes each. Estimate it within a factor of two.',
      HOW,
      'About 24 GB: the hot posts of a day fit in the memory of one cache node. You run two or three so that one can fail, not because the data needs them.',
      { factors: [PEOPLE, POSTED, POST, given('one in this many is hot', 5, true)], unit: 'bytes', what: 'of memory' },
    ),
    level(
      'nodes',
      'How many nodes',
      'Capacity estimate: reads average 200,000 a second and peak near 3 times that; a cache node serves about 100,000 a second. Estimate the nodes the peak needs.',
      HOW,
      'Six or so nodes at the peak, and one more so that a failure is survivable. The estimate decided something: not one machine, and not a hundred.',
      { factors: [given('reads a second, on average', 200_000), { name: 'peak over average', ref: 3, range: [2, 5] }, { name: 'reads a second one node serves', ref: 100_000, range: [50_000, 200_000], divide: true }], unit: 'nodes', what: 'at the peak' },
    ),
  ],
  lesson: {
    name: 'Back-of-envelope estimation',
    principle:
      'An estimate is a few rounded factors multiplied together with the units kept straight. Landing within a factor of two is the goal, because the number exists to decide something: one machine or a fleet, one database or shards, a cache or none. If no answer would change the design, skip the math.',
    interview:
      'Carry a handful of numbers: a day is about 100,000 seconds, so a million a day is about 12 a second and a billion a day about 10,000; a million 1 KB items is 1 GB and a billion is 1 TB; peaks run 2 to 3 times the average. Say "roughly", say the conclusion out loud, and do the math only when a choice depends on it.',
    code: `// Requests a second from requests a day: divide by 10^5.
static long perSecond(long perDay) { return perDay / 100_000; }

// Storage for a year: items a day, bytes an item, 365 days.
static long bytesPerYear(long itemsPerDay, long bytesEach) {
  return itemsPerDay * bytesEach * 365;
}

// 200 million people, 2 posts a day, 300 bytes a post:
//   perSecond(400_000_000)            = 4,000 writes a second
//   bytesPerYear(400_000_000, 300)    = 43.8 TB a year
// 200 million people reading 100 posts a day:
//   perSecond(20_000_000_000L)        = 200,000 reads a second
// Reads are 50 times the writes: cache the read path.
// 44 TB is more than one node holds: partition the posts.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

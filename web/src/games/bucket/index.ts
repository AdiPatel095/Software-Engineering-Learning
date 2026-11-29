import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Attack, Day, Settings } from './logic.ts';

export type Setup = { kind: 'day'; day: Day; start: Settings } | { kind: 'attack'; attack: Attack };

const same = (n: number, each: number) => Array.from({ length: n }, () => each);

// The abuser sends six requests every turn. The allowance of each day is what the tightest setting that
// serves the honest client lets the abuser have, so exactly that setting scores nothing (the test searches
// every position of the dials).
const day = (honest: number[], allowed: number, start: Settings): Setup => ({ kind: 'day', day: { honest, flood: same(honest.length, 6), allowed, dials: { capacity: 6, drip: 3 } }, start });
const attack = (limiter: Attack['limiter']): Setup => ({ kind: 'attack', attack: { limiter, limit: 10, minute: 4, slots: 8, requests: 20 } });

// A miss is a wrong call by the limiter (levels 1 to 3), or a request the attack fell short by (levels 4, 5).
const level = (id: string, name: string, setup: Setup, fair: number, goal: string, how: string, hint: string, insight: string, aim?: string): Level<Setup> => ({ id, name, par: 0, fair, goal, how, aim, hint, insight, setup });

const game: GameDef<Setup> = {
  id: 'bucket',
  title: 'Bucket',
  pitch: 'Set up a rate limiter, then attack one.',
  track: 'system-design',
  unit: 'sd-blocks',
  concepts: ['sd-rate-limiting', 'sd-design-rate-limiter'],
  minutes: 9,
  counts: ['miss', 'misses'],
  aim: 'A miss is an honest request refused, or an abuser request let in past the allowance. None is best.',
  levels: [
    level(
      'steady',
      'A steady client',
      day(same(10, 2), 20, { capacity: 4, drip: 1 }),
      2,
      'A token bucket rate limiter, a bucket per client. Set capacity and drip so over 10 turns all 20 honest requests pass and an abuser at 6 a turn gets at most 20.',
      'Slide or tap the beads on the capacity and drip rods, press Run the day, then Keep these settings. Change and rerun freely.',
      'The drip is what a client can keep up turn after turn. The capacity is how many requests it can spend at once.',
      'The honest client asks twice a turn, every turn: that is the drip. A deeper bucket did nothing for it and only handed the abuser a bigger first burst.',
    ),
    level(
      'bursts',
      'A client in bursts',
      day([5, 0, 0, 0, 0, 5, 0, 0, 0, 0, 5, 0], 16, { capacity: 2, drip: 2 }),
      2,
      'A token bucket rate limiter, a bucket per client. Set capacity and drip so over 12 turns 15 honest requests in bursts of 5 pass and an abuser gets at most 16.',
      'Slide or tap the beads on the capacity and drip rods, press Run the day, then Keep these settings. Change and rerun freely.',
      'Count the largest burst: the bucket has to hold all of it. Then count the turns it has to fill up again.',
      'Five at once, then quiet: the bucket has to hold the whole burst, and one token a turn fills it again in time. A faster drip would have let the flood through at twice the rate, and never held a burst of five.',
    ),
    level(
      'both',
      'A real client',
      day([3, 1, 1, 5, 1, 1, 1, 5, 1, 1, 1, 3], 27, { capacity: 3, drip: 1 }),
      2,
      'A token bucket rate limiter per client. Set capacity and drip so over 12 turns 24 honest requests, a trickle with bursts, pass and an abuser gets at most 27.',
      'Slide or tap the beads on the capacity and drip rods, press Run the day, then Keep these settings. Change and rerun freely.',
      'Read the day before you run it. The largest burst gives the capacity; the trickle between the bursts gives the drip.',
      'Capacity is the largest burst you accept, drip is the rate you sustain. Set each from what honest clients do, and an abuser gets exactly that much and no more.',
    ),
    level(
      'window',
      'Break the window',
      attack('fixed'),
      10,
      'Attack a fixed window rate limiter: 10 requests a minute, the count starting again at each whole minute. Get as many of your 20 requests through in one minute.',
      'Tap the time line to place a request in that slot. When all 20 are placed press Send them, then Keep this attack.',
      'The count starts again at 1:00. What is the last moment of one window, and the first moment of the next?',
      'Ten at the very end of the first minute and ten at the very start of the second: each window counted ten, and twenty went through in half a minute. A fixed window leaks up to twice its limit at the boundary.',
      'A miss is one request fewer than the most any attack can get through in one minute. None is best.',
    ),
    level(
      'sliding',
      'Break it again',
      attack('sliding'),
      2,
      'Attack a sliding window rate limiter: 10 requests in the 60 seconds up to each request. Get as many of your 20 requests through in one minute as you can.',
      'Tap the time line to place a request in that slot. When all 20 are placed press Send them, then Keep this attack.',
      'Try what worked on the fixed window, and watch the worst minute.',
      'The same twenty requests, and ten got through in the worst minute. A sliding window counts back from every request, so there is no boundary to stand on: the limit holds in every minute, not just the calendar ones.',
      'A miss is one request fewer than the most any attack can get through in one minute. None is best.',
    ),
  ],
  lesson: {
    name: 'Rate limiting: token bucket, fixed and sliding windows',
    principle:
      'A token bucket allows a burst as large as its capacity and then the steady rate of its drip, so set the capacity from the largest honest burst and the drip from the honest long-run rate. A fixed window counts per calendar minute: a client can spend one minute\'s limit at its end and the next minute\'s at its start, up to twice the limit within seconds. A sliding window counts the last minute before each request and has no such edge.',
    interview:
      'Say where the limiter lives and what it keys on: in the gateway or a middleware, per user id when signed in and per API key or IP otherwise, with the count in a shared store such as Redis so that twenty servers enforce one limit and not twenty. Refill and take must be one atomic step (a Lua script), or two servers both take the last token. Answer a refusal with 429 and Retry-After, and decide ahead whether the limiter fails open or closed.',
    code: `// A token bucket: bursts up to capacity, then the drip rate.
// One bucket per key (user id, API key or IP).
class TokenBucket {
  private final double capacity, perSecond;
  private double tokens;
  private long last;                        // nanoseconds

  TokenBucket(double capacity, double perSecond) {
    this.capacity = capacity;
    this.perSecond = perSecond;
    this.tokens = capacity;                 // starts full
    this.last = System.nanoTime();
  }

  synchronized boolean allow() {
    long now = System.nanoTime();
    tokens = Math.min(capacity, tokens + (now - last) / 1e9 * perSecond);
    last = now;
    if (tokens < 1) return false;           // 429 Too Many Requests, Retry-After
    tokens -= 1;
    return true;
  }
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

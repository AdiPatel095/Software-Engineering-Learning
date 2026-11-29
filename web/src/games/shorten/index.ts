import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { cheapest, cost, naive, play, type Script, type Setup } from './logic.ts';

export type { Setup } from './logic.ts';

/** A level of handing out codes. Par is the cheapest line through the script; fair is given, or the naive line. */
function issue(id: string, name: string, script: Script, goal: string, how: string, hint: string, insight: string, fair?: number): Level<Setup> {
  return { id, name, par: cheapest(script).cost, fair: fair ?? cost(play(script, naive(script))), goal, how, hint, insight, setup: { mode: 'issue', script } };
}

const HOW = 'For each link press Random code, Ask counter, or Take a block (Use its block once one is held). The level ends after link 12.';

const A = 0;
const B = 1;
const C = 2;

const game: GameDef<Setup> = {
  id: 'shorten',
  title: 'Shorten',
  pitch: 'Hand out short codes from three servers without ever handing out the same one.',
  track: 'system-design',
  unit: 'sd-classics',
  concepts: ['sd-design-url-shortener', 'sd-unique-ids'],
  minutes: 9,
  counts: ['trip', 'trips'],
  aim: 'A trip is one call to shared state, the counter or the database. Fewest trips wins.',
  levels: [
    issue(
      'blocks',
      'Twelve links',
      { requests: [A, B, C, A, A, B, C, A, B, C, C, B] },
      'Unique IDs for a URL shortener: 12 new links arrive at three servers, A, B and C. Give each link a code no other link has, in the fewest trips to shared state.',
      HOW,
      'Try each way once and watch what the next link at the same server costs.',
      'Three trips for twelve links: each server took a hundred numbers once and counted through them alone. A random code cost two trips every time, the check and then the collision. Asking the counter cost one trip a link.',
    ),
    issue(
      'outage',
      'The counter goes down',
      { requests: [A, B, C, A, B, A, C, B, C, A, B, C], down: [4, 8] },
      'Unique IDs for a URL shortener: 12 links arrive at three servers, and the shared counter is down for four of them. Every link needs a unique code. Fewest trips.',
      HOW,
      'Look at what each server has in hand when the counter goes quiet.',
      'The counter was down for four links and nothing stopped: every server was counting through numbers it already held. A server that asks the counter for each link has nothing to hand out until the counter comes back.',
    ),
    issue(
      'restart',
      'A restart',
      { requests: [A, B, C, B, A, B, C, B, A, B, C, A], restarts: [{ before: 6, server: B }] },
      'Unique IDs for a URL shortener: 12 links arrive at three servers, and server B restarts partway, forgetting what it held. Keep every code unique. Fewest trips.',
      HOW,
      'B cannot know how far it had counted. What can it safely hand out next?',
      'B came back holding nothing and took a fresh hundred. The 97 numbers it forgot are never handed out: a gap in the sequence costs nothing, while a repeat would send two links to one page. The counter only ever moves forward.',
    ),
    {
      id: 'length',
      name: 'How long a code',
      par: 0,
      fair: 1,
      goal: 'Sizing a short code in base 62: the service takes 100 million new links a month and must last five years. Find the fewest characters whose codes hold them all.',
      how: 'Slide the knob along the stops 1 to 8, then press the button under it, Use n characters, to commit. It ends on the right length.',
      aim: 'Counts each wrong length you commit to. None is perfect.',
      hint: 'Count the links first: 100 million a month for 60 months. Then find the first power of 62 that is larger.',
      insight: 'Six billion links. Five characters hold 916 million, gone in month ten; six hold 56.8 billion. Seven, at 3.5 trillion, is the usual answer because it leaves room to be wrong about growth.',
      setup: { mode: 'length', perMonth: 100_000_000, months: 60, max: 8 },
    },
    {
      id: 'redirect',
      name: 'Count the clicks',
      par: 0,
      fair: 0,
      goal: 'URL shortener redirects: the product must count every click on a short link. Choose the HTTP redirect the server answers; 10 clicks come from 3 browsers.',
      how: 'Press 301 moved permanently or 302 found and watch the clicks play. The level ends once all 10 reach the server.',
      aim: 'Counts every click that never reached the server. None is perfect.',
      hint: 'One of the two answers is kept by the browser, which then stops asking.',
      insight: 'With a 302 every click comes back through the server. A 301 is kept by the browser: each of the three asks once, and seven of the ten clicks are never seen. The 302 costs a request a click, and it keeps the count and lets the link change or expire.',
      setup: { mode: 'redirect', clicks: [A, B, A, C, A, B, C, A, B, C] },
    },
    issue(
      'launch',
      'Launch day',
      { requests: [A, B, A, B, C, A, B, A, C, B, C, B], down: [4, 8], restarts: [{ before: 6, server: B }] },
      'Unique IDs on launch day: 12 links reach three servers, the counter goes down partway, and server B restarts while it is down. Unique codes, fewest trips.',
      HOW,
      'A block in hand needs nobody. A server with no block and no counter still has the database.',
      'A rode its block through the outage. C had none and B lost its own in the restart, and with the counter down neither could get a number: a random code, checked against the database, was the only way left. Eight trips for twelve links, where asking every time spends sixteen.',
      12,
    ),
  ],
  lesson: {
    name: 'Counter ranges and base 62',
    principle:
      'A code is unique when the number behind it is, and one counter written in base 62 never repeats. Asking that counter for every link makes it a hot spot and a single point of failure, so each server takes a range of numbers at a time and hands them out alone. A restart skips what was left of its range, and a skipped number is harmless.',
    interview:
      'Say seven characters and why: 62^7 is about 3.5 trillion. Say that random or hashed codes need a unique index and a retry. Then give the counter, with ranges of 1,000 taken by INCRBY, and its failure story: a short outage is ridden out, a restart skips, a code never repeats. Reads outnumber writes by about a thousand to one, so put a cache in front of the database. Answer with a 302 and say why: a 301 is cached by browsers, so clicks stop being counted and the link can no longer change or expire.',
    code: `// Each server takes a range from the shared counter, then
// hands out numbers from it with no trip at all.
class CodeMinter {
  static final int RANGE = 1000;
  static final String DIGITS = "0123456789"
      + "abcdefghijklmnopqrstuvwxyz"
      + "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  private final Jedis redis;
  private long next = 0, end = 0;          // [next, end) is ours
  CodeMinter(Jedis redis) { this.redis = redis; }

  synchronized String mint() {
    if (next == end) {                     // one trip per 1,000 links
      end = redis.incrBy("url:counter", RANGE) + 1;
      next = end - RANGE;
    }
    return base62(next++);
  }

  static String base62(long n) {
    StringBuilder sb = new StringBuilder();
    do { sb.append(DIGITS.charAt((int) (n % 62))); n /= 62; } while (n > 0);
    return sb.reverse().toString();
  }
}                // a restart forgets [next, end): skipped, never repeated`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

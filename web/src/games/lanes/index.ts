import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { pays, type Plan, type Policy } from './logic.ts';

export type Setup = Plan;

type Words = { id: string; name: string; goal: string; how: string; aim?: string; hint: string; insight: (par: number, robin: number) => string };

// The par is what the named rule of thumb pays, and the levels are chosen so that it is also the least any
// way of playing can pay (the test searches every way). The fair count is what round robin pays, or two over
// the par where round robin is already as good as it gets.
function level(words: Words, plan: Plan, rule: Policy): Level<Setup> {
  const par = pays(plan, rule);
  const robin = plan.sticky ? par : pays(plan, 'robin');
  return { id: words.id, name: words.name, par, fair: robin > par ? robin : par + 2, goal: words.goal, how: words.how, aim: words.aim, hint: words.hint, insight: words.insight(par, robin), setup: plan };
}

const same = (n: number, size: number) => Array.from({ length: n }, () => size);

// Six sessions. Each is asked for before lane 2 goes down, and once more after it.
const COLORS = [4, 1, 6, 2, 5, 3, 1, 6, 2, 5, 1, 3, 6, 2, 4];
const DOWN = { lane: 2, before: 9 };

const game: GameDef<Setup> = {
  id: 'lanes',
  title: 'Lanes',
  pitch: 'Be the load balancer: send each request to a server.',
  track: 'system-design',
  unit: 'sd-blocks',
  concepts: ['sd-load-balancing', 'fn-net-lb'],
  minutes: 8,
  counts: ['turn waited', 'turns waited'],
  aim: 'A turn waited is one turn a request sits queued before work starts on it. Fewest in total wins.',
  levels: [
    level(
      {
        id: 'alike',
        name: 'All alike',
        goal: 'A load balancer: 12 requests of 3 units of work arrive, one a turn. Servers A, B and C each clear 1 unit a turn. Send each so requests wait the least in total.',
        how: 'Tap a server\'s row to send it the request shown at the top. The level ends when all 12 are sent.',
        hint: 'Each server clears one unit of work a turn. Look for the lane with nothing left in it.',
        insight: () => 'Every request was the same size and every server the same speed, so taking turns sent each one to a lane that had just cleared. When that holds, round robin is all a balancer needs.',
      },
      { rates: [1, 1, 1], sizes: same(12, 3) },
      'work',
    ),
    level(
      {
        id: 'mixed',
        name: 'Mixed sizes',
        goal: 'A load balancer: 12 requests of mixed sizes arrive, one a turn; a bead\'s number is its work. A, B and C each clear 1 unit a turn. Keep total waiting lowest.',
        how: 'Tap a server\'s row to send it the request shown at the top. The level ends when all 12 are sent.',
        hint: 'Before each tap, read the work left in every lane. A request starts sooner where less is queued.',
        insight: (par, robin) => `Taking turns puts big requests behind big ones while another lane stands empty: ${robin} turns of waiting. Sending each request to the lane with the least work left paid ${par}.`,
      },
      { rates: [1, 1, 1], sizes: [4, 5, 5, 1, 5, 1, 2, 1, 5, 2, 1, 3] },
      'work',
    ),
    level(
      {
        id: 'slow',
        name: 'A slow server',
        goal: 'A load balancer: 12 requests of 5 units arrive, one a turn. Servers A and B clear 2 units a turn, C only 1. Send each so requests wait the least in total.',
        how: 'Tap a server\'s row to send it the request shown at the top. The level ends when all 12 are sent.',
        hint: 'Two units of work in A or B clear as fast as one in C. Compare how long each lane needs, not how much is in it.',
        insight: (par, robin) => `C clears one unit a turn and the others two, so what counts is the time a lane needs to clear: its work divided by its speed. Taking turns hands C a third of the requests when it can carry a fifth: ${robin} turns of waiting against ${par}.`,
      },
      { rates: [2, 2, 1], sizes: same(12, 5) },
      'time',
    ),
    level(
      {
        id: 'sticky',
        name: 'Sticky, by number',
        goal: 'Sticky sessions by mod n hashing: each of 15 requests must go to lane (session number mod lanes up). Lane 2 goes down before request 10.',
        how: 'Tap lane 0, 1 or 2, the one the rule gives for the request shown at the top. The level ends when all 15 are sent.',
        aim: 'A turn is added per request sent to the wrong lane and per session that starts over. Fewest wins.',
        hint: '7 mod 3 is what is left over when 7 is divided by 3: 1. When a lane goes down, divide by the lanes that are left.',
        insight: (par) => `Only two colors lived on the lane that went down, yet dividing by 2 where it was 3 gave ${par} of the six a new answer, and each had to start its session over. A sticky request cannot go where the room is, and hashing by the number of servers moves nearly everyone when that number changes.`,
      },
      { rates: [1, 1, 1], sizes: same(COLORS.length, 1), sticky: { rule: 'mod', colors: COLORS, down: DOWN } },
      'rule',
    ),
    level(
      {
        id: 'ring',
        name: 'Sticky, on a ring',
        goal: 'Sticky sessions by consistent hashing: each of 15 requests goes to the first lane up, clockwise from its place on the ring. Lane 2 goes down before request 10.',
        how: 'The numbered bead on the ring is the request. Tap lane 0, 1 or 2, the one the rule gives. The level ends when all 15 are sent.',
        aim: 'A turn is added per request sent to the wrong lane and per session that starts over. Fewest wins.',
        hint: 'Find the request on the ring and go round clockwise until you meet a lane that is still up.',
        insight: (par) => `Only the ${par} colors that lived on the dead lane moved, to the next lane round the ring. Everyone else kept their session. That is what consistent hashing buys when a server leaves.`,
      },
      {
        rates: [1, 1, 1],
        sizes: same(COLORS.length, 1),
        // The ring places the six colors on the same lanes as "mod 3" does, so the two levels start alike.
        sticky: { rule: 'ring', colors: COLORS, down: DOWN, ring: { lanes: [120, 240, 360], colors: { 3: 40, 6: 95, 1: 150, 4: 215, 2: 275, 5: 330 } } },
      },
      'rule',
    ),
  ],
  lesson: {
    name: 'Load balancing: round robin, least connections, sticky sessions',
    principle:
      'Round robin is only fair when the requests are alike and the servers are alike. When they are not, send each request where the load really is: to the server with the least in flight, weighted by what each server can do. Sticky sessions take that choice away, and when a server leaves, hashing on a ring moves only its own sessions where hashing by the number of servers moves nearly all of them.',
    interview:
      'Pick the algorithm from the shape of the traffic: round robin for uniform requests, weights for mixed hardware, least connections when durations vary. A balancer cannot see the work left in a request, so open connections stand in for it. Keep services stateless with sessions in a shared store, so any server can take any request; if you must pin, hash consistently so a lost server moves only its own keys.',
    code: `// Weighted least connections: the fewest requests in flight
// for the work a server can do.
Server pick(List<Server> up) {
  Server best = up.get(0);
  for (Server s : up) {
    // s.active / s.weight < best.active / best.weight, without dividing
    if (s.active.get() * best.weight < best.active.get() * s.weight) best = s;
  }
  best.active.incrementAndGet();   // decrement when the response is sent
  return best;
}

// Sticky without a table: hash the session onto a ring of servers.
// When a server leaves, only the keys on its arc find a new home.
Server sticky(String session, TreeMap<Integer, Server> ring) {
  Map.Entry<Integer, Server> at = ring.ceilingEntry(hash(session));
  return (at != null ? at : ring.firstEntry()).getValue();   // wrap around
}`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

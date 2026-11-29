import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { best, type Service } from './logic.ts';

export type Setup =
  | { mode: 'storm'; service: Service; /** What is said of the service above its turns. */ note: string }
  | { mode: 'pay' };

const CAPS = [2, 3, 4, 6, 8];

const HOW = 'Set wait before a retry, spread and tries before giving up, then press Run it. The level ends when the run has played out.';

const storm = (id: string, name: string, service: Service, note: string, goal: string, how: string, hint: string, insight: string): Level<Setup> => {
  const par = best(service).cost;
  return { id, name, par, fair: par + 6, goal, how, hint, insight, setup: { mode: 'storm', service, note } };
};

const game: GameDef<Setup> = {
  id: 'storm',
  title: 'Retry storm',
  pitch: 'Choose how clients retry so that a short outage stays short.',
  track: 'system-design',
  unit: 'sd-reliability',
  concepts: ['sd-resilience-patterns', 'sd-reliable-writes'],
  minutes: 8,
  counts: ['penalty', 'penalties'],
  aim: 'Each retry adds 1, each client that gives up 5, each overloaded turn 3. Fewest penalties wins.',
  levels: [
    storm(
      'blip',
      'A 2-turn outage',
      { arrivals: [12, 3, 3, 3, 3, 3, 3], capacity: 6, down: [0, 2], thrash: false, fixed: 3, caps: CAPS, breaker: false, seed: 1 },
      'takes 6 a turn, down for 2 turns',
      'Retry policy in an outage: 30 clients each send one request to a service that serves 6 a turn and is down for its first 2 turns. Choose how the clients retry.',
      HOW,
      'Count who is at the door on the turn the service comes back: everyone who failed, plus the new arrivals.',
      'With no wait, every client that failed is back the moment the service is, on top of the new arrivals: more than it can take, turn after turn. A wait of a few turns lets it catch up.',
    ),
    storm(
      'outage',
      'A 5-turn outage',
      { arrivals: [30], capacity: 6, down: [0, 5], thrash: false, fixed: 3, caps: CAPS, breaker: false, seed: 1 },
      'takes 6 a turn, down for 5 turns',
      'Retry policy in an outage: all 30 clients send at once to a service that serves 6 a turn and is down for its first 5 turns. Choose how the clients retry.',
      HOW,
      'Thirty clients that failed on the same turn and wait the same time come back on the same turn. Something has to tell them apart.',
      'All thirty failed on one turn, so any wait that is the same for everyone brought all thirty back together, wave after wave. Jitter spread them over the turns in between.',
    ),
    storm(
      'slow',
      'Slow, not down',
      { arrivals: [30], capacity: 6, down: [0, 0], thrash: true, fixed: 3, caps: CAPS, breaker: true, seed: 1 },
      'takes 6 a turn, and each request over 6 costs it one it could have done',
      'Retry policy under overload: 30 clients send at once to a service that serves 6 a turn, but one fewer for each request it is sent over 6. Choose how they retry.',
      'Set wait before a retry, spread, tries before giving up and stop when most calls fail. Press Run it; it ends when the run is over.',
      'While most calls are failing, every extra call makes the next turn worse. One of the four rules is about exactly that.',
      'A struggling service finishes fewer requests the more it is sent, so each retry made the next failure more likely. Stopping when most calls fail, and sending a single probe, gave it room to recover.',
    ),
    {
      id: 'pay',
      name: 'Pay once',
      par: 0,
      fair: 1,
      goal: 'Idempotent retries: one $40 payment, and the reply to the first try will be lost, so the client retries. Place the idempotency key so the card is charged once.',
      how: 'Drag the key to a seat, on the request or in the handler, or tap the seat. Press Send the payment; two charges mean try again.',
      aim: 'Counts every extra charge to the card. None is perfect.',
      hint: 'On the retry, who knows that this is the same payment as before?',
      insight: 'The server cannot tell a retry from a second payment unless the client says so. A key made once by the client and sent with every try lets the server answer the retry with the first result.',
      setup: { mode: 'pay' },
    },
  ],
  lesson: {
    name: 'Backoff, jitter and idempotency',
    principle:
      'Retries turn a short outage into a long one when every client retries at once. Back off exponentially, add jitter so that clients which failed together do not return together, cap the tries, and stop calling a service that is clearly failing (a circuit breaker). A retry is only safe when the operation is idempotent: send a key the server remembers.',
    interview:
      'A timeout does not say whether the call happened, so the retry has to be harmless: an idempotency key on the charge request, or a write that is naturally an upsert. Say which layer retries (one only: three layers of 3 retries turn one request into 64 calls) and what the caller does while the breaker is open.',
    code: `// Full jitter: wait a random time up to an exponential ceiling.
long backoffMs(int attempt) {                 // 0, 1, 2, ...
  long base = 100, cap = 10_000;
  long ceiling = Math.min(cap, base * (1L << attempt));
  return ThreadLocalRandom.current().nextLong(ceiling + 1);
}

// Safe to retry only because the server remembers the key.
Receipt charge(String key, Order order) throws Exception {
  for (int attempt = 0; attempt < MAX_TRIES; attempt++) {
    try {
      return payments.charge(key, order);     // same key every try
    } catch (TimeoutException e) {
      Thread.sleep(backoffMs(attempt));
    }
  }
  throw new GaveUp(order);
}
// Server: INSERT the key under a unique constraint. A duplicate
// returns the stored receipt instead of charging again.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

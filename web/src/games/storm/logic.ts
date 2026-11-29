// Retry storm: clients each want one request done by a service that can take only so many a turn and is
// down (or slow) for a while. The clients all follow one retry rule. The run is played turn by turn and is
// fully determined by the rule: the jitter is random with a fixed seed.
//   cost = attempts beyond one per client + 5 for each client that gave up
//        + 3 for each turn the service was up and was sent more than it can take.
// The last level is a different trap: a payment whose reply is lost, and where the idempotency key goes.

import { rng } from '../kit/rng.ts';

export type Wait = 'none' | 'fixed' | 'doubling';
export type Rule = {
  /** How long a client waits after a failure: no time, the same time every time, or twice as long each time. */
  wait: Wait;
  /** Spread: wait a random part of that time instead of all of it. */
  jitter: boolean;
  /** Tries a client makes before it gives up. */
  cap: number;
  /** Stop trying when most calls fail: after a turn in which most calls failed, only one probe is sent. */
  breaker: boolean;
};

export type Service = {
  /** New clients each turn, from turn 0. */
  arrivals: number[];
  /** Requests it can take a turn. */
  capacity: number;
  /** The turns it is down: from the first, up to but not including the second. */
  down: [number, number];
  /** Slow, not down: sent more than it can take, it loses one request it could have done for each one over. */
  thrash: boolean;
  /** The fixed wait, in turns. */
  fixed: number;
  /** The caps on tries that can be chosen. */
  caps: number[];
  /** Whether "stop trying when most calls fail" can be chosen. */
  breaker: boolean;
  seed: number;
};

export type Turn = {
  up: boolean;
  /** Clients that sent a request this turn, oldest first. */
  sent: number[];
  served: number[];
  bounced: number[];
  /** Clients held back by the open breaker: no request was sent for them. */
  held: number[];
  gaveUp: number[];
  /** Up, and sent more than it can take. */
  over: boolean;
  /** Attempts so far, this turn included. */
  attempts: number;
  /** What this turn added to the cost. */
  cost: number;
};

export type Outcome = { turns: Turn[]; attempts: number; retries: number; gaveUp: number; overTurns: number; cost: number };

/** The longest a doubling wait grows to, in turns. */
export const LONGEST = 8;
const LIMIT = 400;

export const clientsOf = (sv: Service) => sv.arrivals.reduce((a, b) => a + b, 0);

/** The wait after a client's k-th failure (k from 1), before any jitter. */
export function baseWait(sv: Service, rule: Rule, k: number): number {
  if (rule.wait === 'none') return 1;
  if (rule.wait === 'fixed') return sv.fixed;
  return Math.min(LONGEST, 2 ** (k - 1));
}

/** Turns until the next try. With jitter it is a whole number of turns from 1 to the base wait, each as likely. */
export function waitFor(sv: Service, rule: Rule, client: number, k: number): number {
  const base = baseWait(sv, rule, k);
  if (!rule.jitter || base === 1) return base;
  return 1 + Math.floor(rng(sv.seed + client * 7919 + k * 104729)() * base);
}

export function simulate(sv: Service, rule: Rule): Outcome {
  const n = clientsOf(sv);
  const next: number[] = [];
  sv.arrivals.forEach((count, t) => {
    for (let i = 0; i < count; i++) next.push(t);
  });
  const tries = Array.from({ length: n }, () => 0);
  /** Times a client has had to wait again: failures, and turns the breaker held it. It sets how long it waits. */
  const waits = Array.from({ length: n }, () => 0);
  const live = Array.from({ length: n }, () => true);
  const turns: Turn[] = [];
  let left = n;
  let open = false;
  let attempts = 0;
  let gone = 0;
  let overTurns = 0;

  for (let t = 0; left > 0 && t < LIMIT; t++) {
    const due: number[] = [];
    for (let c = 0; c < n; c++) if (live[c] && next[c] === t) due.push(c);
    const up = t < sv.down[0] || t >= sv.down[1];
    // An open breaker lets one probe through and holds the rest back.
    const sent: number[] = rule.breaker && open ? due.slice(0, 1) : due;
    const held: number[] = rule.breaker && open ? due.slice(1) : [];
    const over = up && sent.length > sv.capacity;
    const room = !up ? 0 : !over ? sv.capacity : sv.thrash ? Math.max(0, 2 * sv.capacity - sent.length) : sv.capacity;
    const served: number[] = sent.slice(0, room);
    const bounced: number[] = sent.slice(room);
    const gaveUp: number[] = [];
    let cost = 0;
    for (const c of sent) {
      tries[c]++;
      if (tries[c] > 1) cost++;
    }
    attempts += sent.length;
    for (const c of served) {
      live[c] = false;
      left--;
    }
    for (const c of bounced) {
      waits[c]++;
      if (tries[c] >= rule.cap) {
        live[c] = false;
        left--;
        gaveUp.push(c);
      } else next[c] = t + waitFor(sv, rule, c, waits[c]);
    }
    for (const c of held) {
      waits[c]++;
      next[c] = t + waitFor(sv, rule, c, waits[c]);
    }
    if (sent.length) open = bounced.length * 2 > sent.length;
    if (over) overTurns++;
    gone += gaveUp.length;
    cost += 5 * gaveUp.length + (over ? 3 : 0);
    turns.push({ up, sent, served, bounced, held, gaveUp, over, attempts, cost });
  }
  return { turns, attempts, retries: attempts - n, gaveUp: gone, overTurns, cost: attempts - n + 5 * gone + 3 * overTurns };
}

/** Every rule that can be set on a service. */
export function rulesOf(sv: Service): Rule[] {
  const out: Rule[] = [];
  for (const wait of ['none', 'fixed', 'doubling'] as Wait[])
    for (const jitter of [false, true])
      for (const cap of sv.caps)
        for (const breaker of sv.breaker ? [false, true] : [false]) out.push({ wait, jitter, cap, breaker });
  return out;
}

/** The lowest cost any rule reaches, and the rules that reach it: a search over every setting. */
export function best(sv: Service): { cost: number; rules: Rule[] } {
  let cost = Infinity;
  let rules: Rule[] = [];
  for (const rule of rulesOf(sv)) {
    const c = simulate(sv, rule).cost;
    if (c < cost) {
      cost = c;
      rules = [rule];
    } else if (c === cost) rules.push(rule);
  }
  return { cost, rules };
}

// ---------- pay once ----------

/** Where the idempotency key is: nowhere, made by the client and sent with every try, or made by the server's handler for each request it receives. */
export type Key = 'none' | 'request' | 'handler';

export type PayStep =
  | { kind: 'send'; attempt: number; key: string | null }
  | { kind: 'charge'; attempt: number; key: string | null; total: number }
  | { kind: 'replay'; attempt: number; key: string; total: number }
  | { kind: 'lost'; attempt: number }
  | { kind: 'reply'; attempt: number };

/**
 * One payment, sent until a reply comes back; the reply to the first `lost` tries never arrives. The server
 * charges for every request it has not seen before, and it can only recognize a request by a key the client
 * sent: a key it makes up itself is new every time.
 */
export function pay(key: Key, lost = 1): { steps: PayStep[]; charges: number; double: number } {
  const steps: PayStep[] = [];
  const seen = new Set<string>();
  let charges = 0;
  for (let attempt = 1; attempt <= lost + 1; attempt++) {
    const sent = key === 'request' ? 'k1' : null;
    steps.push({ kind: 'send', attempt, key: sent });
    const known = key === 'request' ? sent : key === 'handler' ? `s${attempt}` : null;
    if (known !== null && seen.has(known)) steps.push({ kind: 'replay', attempt, key: known, total: charges });
    else {
      if (known !== null) seen.add(known);
      charges++;
      steps.push({ kind: 'charge', attempt, key: known, total: charges });
    }
    steps.push(attempt <= lost ? { kind: 'lost', attempt } : { kind: 'reply', attempt });
  }
  return { steps, charges, double: charges - 1 };
}

// Shorten: three app servers hand out short codes for arriving links, and no two links may get the same
// code. A code is unique when the number behind it is, so the question is what it costs to get a number
// nobody else has. Three ways, counted in trips to shared state:
//   random   draw a code and check it against the database: one trip, and one more for the collision. The
//            game is the adversary here: the first draw of every link lands on a code that is taken (a
//            billion are), the second is free.
//   counter  ask the counter service for the next number: one trip a link, and nothing when it is down.
//   block    take a block of 100 numbers from the counter: one trip, then no trip until the block is used
//            up. A block in hand goes on working while the counter is down; a restart forgets it.
// A link that gets no code costs 5. Two short levels follow on the other decisions of the design: how many
// characters a code needs, and which redirect keeps the clicks.

import { rng } from '../kit/rng.ts';

export const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A whole number written in base 62: the short code. */
export function base62(n: number): string {
  if (n <= 0) return '0';
  let out = '';
  for (let rest = n; rest > 0; rest = Math.floor(rest / 62)) out = ALPHABET[rest % 62] + out;
  return out;
}

// ---------- handing out codes ----------

export type Way = 'random' | 'counter' | 'block';
export const WAYS: Way[] = ['random', 'counter', 'block'];

/** Numbers in one block. */
export const BLOCK = 100;
/** What a link that got no code costs. */
export const LOST = 5;
/** The counter's last number when a level opens: a billion links are already stored. */
export const STORED = 1_000_000_000;
/** Characters in a random code. */
export const RANDOM_LENGTH = 6;

export type Script = {
  /** The server each link arrives at, in order: 0, 1 or 2. */
  requests: number[];
  /** The counter service is down from this link up to, and not including, that one. */
  down?: [from: number, to: number];
  /** A server restarts just before this link arrives and forgets the block it held. */
  restarts?: { before: number; server: number }[];
  /** Numbers in a block, when not 100. */
  block?: number;
};

/** A run of numbers the counter handed to one server: a single number, or a block. */
export type Given = { owner: number; from: number; to: number; /** The next number to hand out from it. */ next: number; /** Numbers a restart threw away. */ gone: number };
export type Issue = { server: number; way: Way; number: number | null; code: string | null; trips: number };
export type State = {
  /** The link being served: an index into the script. */
  at: number;
  /** The last number the counter handed out. It only moves forward. */
  counter: number;
  given: Given[];
  /** For each server, the block it holds (an index into `given`), or null. */
  held: (number | null)[];
  issued: Issue[];
  trips: number;
  /** Links that got no code. */
  lost: number;
};

export type Happened =
  | { kind: 'random'; server: number; collided: string; code: string }
  | { kind: 'counter'; server: number; number: number; code: string }
  | { kind: 'took'; server: number; from: number; to: number; number: number; code: string }
  | { kind: 'held'; server: number; number: number; code: string; left: number }
  | { kind: 'lost'; server: number; way: Way };
export type Restarted = { server: number; /** Numbers of its block that were never handed out and never will be. */ gone: number };

export const start = (): State => ({ at: 0, counter: STORED, given: [], held: [null, null, null], issued: [], trips: 0, lost: 0 });

export const done = (script: Script, s: State) => s.at >= script.requests.length;
export const cost = (s: State) => s.trips + LOST * s.lost;
export const counterDown = (script: Script, at: number) => !!script.down && at >= script.down[0] && at < script.down[1];

/** Numbers left in the block a server holds, or null when it holds none. */
export function left(s: State, server: number): number | null {
  const h = s.held[server];
  return h === null ? null : s.given[h].to - s.given[h].next + 1;
}

/** The two codes a server draws for a link: the adversary makes the first one a code that is taken. */
export function draws(at: number): [collided: string, code: string] {
  const random = rng(7919 * (at + 1));
  const code = () => Array.from({ length: RANDOM_LENGTH }, () => ALPHABET[Math.floor(random() * 62)]).join('');
  return [code(), code()];
}

/** Serve the link in hand one of the three ways. Restarts due before the next link have happened when it returns. */
export function serve(script: Script, s: State, way: Way): { state: State; happened: Happened; restarted: Restarted[] } {
  const server = script.requests[s.at];
  const size = script.block ?? BLOCK;
  const given = s.given.map((g) => ({ ...g }));
  const held = [...s.held];
  let { counter, trips, lost } = s;
  let happened: Happened;
  let issue: Issue;
  const holding = held[server];
  const mine = holding === null ? null : given[holding];

  if (way === 'random') {
    // Checked against the database, which is up: a collision, then a free code.
    const [collided, code] = draws(s.at);
    trips += 2;
    happened = { kind: 'random', server, collided, code };
    issue = { server, way, number: null, code, trips: 2 };
  } else if (way === 'block' && mine) {
    const number = mine.next++;
    const remaining = mine.to - mine.next + 1;
    if (remaining === 0) held[server] = null;
    happened = { kind: 'held', server, number, code: base62(number), left: remaining };
    issue = { server, way, number, code: base62(number), trips: 0 };
  } else if (counterDown(script, s.at)) {
    lost += 1;
    happened = { kind: 'lost', server, way };
    issue = { server, way, number: null, code: null, trips: 0 };
  } else if (way === 'counter') {
    counter += 1;
    trips += 1;
    given.push({ owner: server, from: counter, to: counter, next: counter + 1, gone: 0 });
    happened = { kind: 'counter', server, number: counter, code: base62(counter) };
    issue = { server, way, number: counter, code: base62(counter), trips: 1 };
  } else {
    const from = counter + 1;
    counter += size;
    trips += 1;
    given.push({ owner: server, from, to: counter, next: from + 1, gone: 0 });
    held[server] = size > 1 ? given.length - 1 : null;
    happened = { kind: 'took', server, from, to: counter, number: from, code: base62(from) };
    issue = { server, way, number: from, code: base62(from), trips: 1 };
  }

  const at = s.at + 1;
  const restarted: Restarted[] = [];
  for (const r of script.restarts ?? []) {
    if (r.before !== at) continue;
    const h = held[r.server];
    if (h === null) restarted.push({ server: r.server, gone: 0 });
    else {
      given[h].gone = given[h].to - given[h].next + 1;
      held[r.server] = null;
      restarted.push({ server: r.server, gone: given[h].gone });
    }
  }
  return { state: { at, counter, given, held, issued: [...s.issued, issue], trips, lost }, happened, restarted };
}

/** Play a whole line of choices. */
export function play(script: Script, ways: Way[]): State {
  let s = start();
  for (const way of ways) s = serve(script, s, way).state;
  return s;
}

/** The cheapest line through a script. What is still to pay depends only on the link in hand and the blocks held. */
export function cheapest(script: Script): { cost: number; ways: Way[] } {
  const memo = new Map<string, { cost: number; ways: Way[] }>();
  const walk = (s: State): { cost: number; ways: Way[] } => {
    if (done(script, s)) return { cost: 0, ways: [] };
    const key = `${s.at}|${[0, 1, 2].map((i) => left(s, i) ?? 0).join(',')}`;
    const hit = memo.get(key);
    if (hit) return hit;
    let best: { cost: number; ways: Way[] } | null = null;
    for (const way of WAYS) {
      const next = serve(script, s, way).state;
      const rest = walk(next);
      const total = cost(next) - cost(s) + rest.cost;
      if (!best || total < best.cost) best = { cost: total, ways: [way, ...rest.ways] };
    }
    memo.set(key, best!);
    return best!;
  };
  return walk(start());
}

/** The sound, naive line: ask the counter for every link, and fall back to a random code while it is down. */
export function naive(script: Script): Way[] {
  return script.requests.map((_, at) => (counterDown(script, at) ? 'random' : 'counter'));
}

// ---------- how long a code ----------

/** Codes of n characters. Exact up to n = 8. */
export const space = (n: number) => 62 ** n;

/** The fewest characters whose codes hold every link made over the months. */
export function fewest(perMonth: number, months: number): number {
  let n = 1;
  while (space(n) < perMonth * months) n++;
  return n;
}

/** The month in which codes of n characters run out, or null when they last the whole time. */
export function fullIn(n: number, perMonth: number, months: number): number | null {
  const month = Math.floor(space(n) / perMonth) + 1;
  return month > months ? null : month;
}

/** A count the way it is said in the room: 3,844, then "916 million", "56.8 billion", "3.52 trillion". */
export function inWords(v: number): string {
  if (v < 1e6) return Math.round(v).toLocaleString('en-US');
  const [unit, name] = v < 1e9 ? [1e6, 'million'] : v < 1e12 ? [1e9, 'billion'] : [1e12, 'trillion'];
  const x = v / unit;
  // Three figures, cut and never rounded up: 916.13 is "916", 56.80 is "56.8", 3.521 is "3.52".
  const places = x >= 100 ? 0 : x >= 10 ? 1 : 2;
  const cut = Math.floor(x * 10 ** places) / 10 ** places;
  return `${cut.toLocaleString('en-US', { maximumFractionDigits: places })} ${name}`;
}

// ---------- which redirect ----------

export type Answer = 301 | 302;

/**
 * For each click, whether it reaches the server. A browser answered 301 keeps the answer and never asks
 * again; a browser answered 302 asks every time.
 */
export function reaches(clicks: number[], answer: Answer): boolean[] {
  const remembers = new Set<number>();
  return clicks.map((browser) => {
    if (answer === 301 && remembers.has(browser)) return false;
    remembers.add(browser);
    return true;
  });
}

// ---------- a level ----------

export type Setup =
  | { mode: 'issue'; script: Script }
  | { mode: 'length'; perMonth: number; months: number; max: number }
  | { mode: 'redirect'; clicks: number[] };

// Bucket: a rate limiter, first set up and then attacked.
//   A day: time moves in turns. Every client has a bucket of its own with the same two settings: it holds
//   tokens up to a capacity, and a fixed number drip in after each turn. A request passes if it can take a
//   token. An honest client sends bursts, an abuser floods; the limiter's misses are the honest requests it
//   refuses and the abuser's requests it lets through beyond what a client is allowed.
//   An attack: a time line in slots. A limiter allows so many requests a minute, counted in fixed windows or
//   over the last minute, and the attacker places requests to get as many as possible through in one minute.

export type Settings = { capacity: number; drip: number };

export type Day = {
  /** The requests the honest client sends each turn. */
  honest: number[];
  /** The requests the abuser sends each turn. */
  flood: number[];
  /** What a client is entitled to over the day: the abuser's requests let through beyond it are misses. */
  allowed: number;
  /** The top of each dial; both begin at 1. */
  dials: Settings;
};

/** A turn of one client's day: the tokens its bucket held, what it asked for and what passed. */
export type Turn = { had: number; asked: number; passed: number };

/** One client's day through its own bucket. The bucket starts full. */
export function drain(demand: number[], s: Settings): Turn[] {
  let tokens = s.capacity;
  return demand.map((asked) => {
    const had = tokens;
    const passed = Math.min(tokens, asked);
    tokens = Math.min(s.capacity, tokens - passed + s.drip);
    return { had, asked, passed };
  });
}

export type Outcome = {
  honest: Turn[];
  flood: Turn[];
  /** Honest requests refused. */
  refused: number;
  /** The abuser's requests let through, and how many of those are beyond the allowance. */
  through: number;
  over: number;
  /** The misses: refused + over. */
  cost: number;
};

export function runDay(day: Day, s: Settings): Outcome {
  const honest = drain(day.honest, s);
  const flood = drain(day.flood, s);
  const refused = honest.reduce((sum, t) => sum + t.asked - t.passed, 0);
  const through = flood.reduce((sum, t) => sum + t.passed, 0);
  const over = Math.max(0, through - day.allowed);
  return { honest, flood, refused, through, over, cost: refused + over };
}

/** The tokens a bucket holds once the turns before `turn` are played. */
export function tokensAt(turns: Turn[], turn: number, s: Settings): number {
  if (turn <= 0) return s.capacity;
  if (turn < turns.length) return turns[turn].had;
  const last = turns[turns.length - 1];
  return Math.min(s.capacity, last.had - last.passed + s.drip);
}

export type Attack = {
  /** fixed: the count starts again at every whole minute. sliding: the count is over the last minute. */
  limiter: 'fixed' | 'sliding';
  /** Requests allowed in a minute. */
  limit: number;
  /** Slots in a minute, and on the whole time line. */
  minute: number;
  slots: number;
  /** Requests the attacker has to place. */
  requests: number;
};

/** How many of the requests placed in each slot the limiter lets through. */
export function admit(a: Attack, placed: number[]): number[] {
  const passed: number[] = [];
  placed.forEach((n, slot) => {
    const from = a.limiter === 'fixed' ? slot - (slot % a.minute) : Math.max(0, slot - a.minute + 1);
    let used = 0;
    for (let i = from; i < slot; i++) used += passed[i];
    passed.push(Math.min(n, Math.max(0, a.limit - used)));
  });
  return passed;
}

/** The most let through in any one minute, and the slot at which that minute starts. */
export function worstMinute(a: Attack, passed: number[]): { count: number; from: number } {
  let best = { count: 0, from: 0 };
  for (let from = 0; from + a.minute <= Math.max(a.minute, passed.length); from++) {
    let count = 0;
    for (let i = from; i < from + a.minute && i < passed.length; i++) count += passed[i];
    if (count > best.count) best = { count, from };
  }
  return best;
}

/** The most any attack can get through in one minute: twice the limit across a boundary, or the limit. */
export const ceiling = (a: Attack) => Math.min(a.requests, a.limiter === 'fixed' ? 2 * a.limit : a.limit);

/** How far an attack fell short of the best one. */
export const shortfall = (a: Attack, placed: number[]) => ceiling(a) - worstMinute(a, admit(a, placed)).count;

/** "1:15" for the start of a slot. */
export function clock(a: Attack, slot: number): string {
  const seconds = Math.round((slot * 60) / a.minute);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

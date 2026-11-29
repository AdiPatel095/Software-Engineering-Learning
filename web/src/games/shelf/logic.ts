// Shelf: you are the cache. A shelf of k seats stands beside a far warehouse, and requests for lettered beads
// arrive one at a time. A bead that is on the shelf is served for free. A bead that is not costs one fetch,
// and when the shelf is full another bead has to be thrown out to make room for it. Which one to throw out is
// the whole game: the rules below are the ways a cache answers that question.

/** recent: least recently used. often: least often used. oldest: first in, first out. oracle: Belady. */
export type Policy = 'recent' | 'often' | 'oldest' | 'oracle';

/** A bead on the shelf: when it was last asked for, how often since it came, and when it came. */
export type Bead = { item: number; last: number; count: number; arrived: number };

export type State = {
  /** The whole day of requests; the one at hand is seq[at]. */
  seq: number[];
  at: number;
  seats: (Bead | null)[];
  fetches: number;
};

/** What the request at hand calls for: it is on the shelf, it goes into a free seat, or a bead has to go. */
export type Need = 'serve' | 'fetch' | 'evict' | 'done';

export const start = (seq: number[], k: number): State => ({ seq, at: 0, seats: Array.from({ length: k }, () => null), fetches: 0 });

export const wanted = (s: State): number | null => (s.at < s.seq.length ? s.seq[s.at] : null);

export const seatOf = (s: State, item: number) => s.seats.findIndex((b) => b?.item === item);

export function need(s: State): Need {
  const item = wanted(s);
  if (item === null) return 'done';
  if (seatOf(s, item) >= 0) return 'serve';
  return s.seats.includes(null) ? 'fetch' : 'evict';
}

/**
 * Serve the request at hand. `seat` is the bead to throw out; it counts only when the shelf is full and the
 * bead asked for is not on it. Null when the move is not a legal one.
 */
export function serve(s: State, seat?: number): State | null {
  const what = need(s);
  if (what === 'done') return null;
  const item = s.seq[s.at];
  if (what === 'serve') {
    return { ...s, at: s.at + 1, seats: s.seats.map((b) => (b?.item === item ? { ...b, last: s.at, count: b.count + 1 } : b)) };
  }
  const into = what === 'fetch' ? s.seats.indexOf(null) : seat;
  if (into === undefined || !Number.isInteger(into) || into < 0 || into >= s.seats.length) return null;
  // A bead that comes back after being thrown out starts again: the shelf keeps no memory of what left it.
  const bead: Bead = { item, last: s.at, count: 1, arrived: s.at };
  return { ...s, at: s.at + 1, fetches: s.fetches + 1, seats: s.seats.map((b, i) => (i === into ? bead : b)) };
}

/** When `item` is next asked for after the request at `at`, or Infinity if it never is. */
export function nextUse(seq: number[], at: number, item: number): number {
  for (let j = at + 1; j < seq.length; j++) if (seq[j] === item) return j;
  return Infinity;
}

/** What each rule looks at, smallest first; ties go to the bead that has waited longest. */
function rank(s: State, policy: Policy, b: Bead): number[] {
  if (policy === 'recent') return [b.last];
  if (policy === 'often') return [b.count, b.last];
  if (policy === 'oldest') return [b.arrived];
  return [-nextUse(s.seq, s.at, b.item), b.last];
}

function before(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
}

/** The seat a rule would empty for the request at hand. The shelf is full. */
export function victim(s: State, policy: Policy): number {
  let best = -1;
  let low: number[] = [];
  s.seats.forEach((b, i) => {
    if (!b) return;
    const r = rank(s, policy, b);
    if (best < 0 || before(r, low)) {
      best = i;
      low = r;
    }
  });
  return best;
}

/** What a rule pays for a whole day of requests. */
export function pays(seq: number[], k: number, policy: Policy): number {
  let s = start(seq, k);
  for (let what = need(s); what !== 'done'; what = need(s)) s = serve(s, what === 'evict' ? victim(s, policy) : undefined)!;
  return s.fetches;
}

/** A day of requests written as letters ("ABCABD") turned into bead numbers. */
export const beads = (letters: string) => [...letters.replace(/\s+/g, '')].map((c) => c.charCodeAt(0) - 65);

export const letter = (item: number) => String.fromCharCode(65 + item);

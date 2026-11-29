// Window: a strip of beads and a window over it with a left edge and a right edge. Moving an edge one seat
// costs one step, either way. Two kinds of strip:
//   clean: colored beads; find the longest stretch with no color twice.
//   sum:   number beads; find the shortest stretch that adds up to at least `need`.
// The run ends when the player says "that is the best" and is right: the best stretch found so far is the
// best there is, the right edge is on the last bead, and the window has come to rest there (it holds no
// color twice, or it has dropped under `need`). That is exactly where the standard sliding window stops, so
// no line of play is shorter than it: the right edge crosses the strip once and the left edge never goes back.

export type Strip = { kind: 'clean'; beads: number[] } | { kind: 'sum'; beads: number[]; need: number };
export type Edge = 'left' | 'right';

export type State = {
  /** The window covers seats l .. r - 1: 0 <= l <= r <= n. */
  l: number;
  r: number;
  /** The best stretch the window has been on so far, or null. */
  best: [from: number, to: number] | null;
};

export const start = (): State => ({ l: 0, r: 0, best: null });

export const total = (strip: Strip, l: number, r: number) => strip.beads.slice(l, r).reduce((sum, v) => sum + v, 0);

/** The colors the window holds more than once, in the order they first repeat. */
export function twice(strip: Strip, l: number, r: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const c of strip.beads.slice(l, r)) {
    if (seen.has(c) && !out.includes(c)) out.push(c);
    seen.add(c);
  }
  return out;
}

/** True when the window is a stretch of the kind wanted: clean and not empty, or adding up to enough. */
export const counts = (strip: Strip, l: number, r: number) => (strip.kind === 'clean' ? r > l && twice(strip, l, r).length === 0 : total(strip, l, r) >= strip.need);

/** True when the left edge has nothing more to do here: nothing repeats, or the sum has dropped under `need`. */
export const settled = (strip: Strip, l: number, r: number) => (strip.kind === 'clean' ? twice(strip, l, r).length === 0 : total(strip, l, r) < strip.need);

/** Is a stretch of `a` beads better than one of `b`: longer on a clean strip, shorter on a sum strip. */
export const beats = (strip: Strip, a: number, b: number) => (strip.kind === 'clean' ? a > b : a < b);

/** The length of the best stretch there is, by looking at every stretch; 0 if there is none. */
export function optimum(strip: Strip): number {
  let best = 0;
  const n = strip.beads.length;
  for (let l = 0; l < n; l++) for (let r = l + 1; r <= n; r++) if (counts(strip, l, r) && (best === 0 || beats(strip, r - l, best))) best = r - l;
  return best;
}

/** Move one edge one seat. The edges stay on the strip and never cross. */
export function move(strip: Strip, s: State, edge: Edge, by: -1 | 1): { state: State; moved: boolean } {
  const l = edge === 'left' ? s.l + by : s.l;
  const r = edge === 'right' ? s.r + by : s.r;
  if (l < 0 || r > strip.beads.length || l > r) return { state: s, moved: false };
  const found = counts(strip, l, r) && (s.best === null || beats(strip, r - l, s.best[1] - s.best[0]));
  return { state: { l, r, best: found ? [l, r] : s.best }, moved: true };
}

export type Claim = 'right' | 'unseen' | 'open' | 'short';

/**
 * "That is the best." Right only when the right edge is on the last bead, the window has settled there,
 * and the best stretch found is the best there is. Otherwise it says what is missing:
 * `unseen` (beads right of the window), `open` (the window is not settled), `short` (a better one exists).
 */
export function claim(strip: Strip, s: State): Claim {
  if (s.r < strip.beads.length) return 'unseen';
  if (!settled(strip, s.l, s.r)) return 'open';
  return s.best !== null && s.best[1] - s.best[0] === optimum(strip) ? 'right' : 'short';
}

/** The standard sliding window: take one bead on the right, then let go on the left until the window settles. */
export function slide(strip: Strip): { moves: Edge[]; state: State } {
  let s = start();
  const moves: Edge[] = [];
  while (s.r < strip.beads.length) {
    s = move(strip, s, 'right', 1).state;
    moves.push('right');
    while (!settled(strip, s.l, s.r)) {
      s = move(strip, s, 'left', 1).state;
      moves.push('left');
    }
  }
  return { moves, state: s };
}

/** What a wrong claim costs. */
export const PENALTY = 2;

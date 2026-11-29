// Dead ends: a search made one choice at a time, each checked at once, the last one undone when it cannot work.
//   queens: n queens on an n by n board, one in each row from the top, none attacking another.
//   sum:    a rod of numbers, take or skip each from the left, to hit a target exactly. A branch is dead as
//           soon as the total passes the target or what is left cannot reach it.
// Every choice costs one, also one that is refused or leads nowhere. Undoing is free.

// ---------- queens ----------

export type Queens = {
  n: number;
  /** The column of the queen in each row placed so far, from the top. */
  cols: number[];
  /** Per row: the squares a queen was lifted from while the rows above stood as they do now. */
  tried: number[][];
  /** Queens lifted so far. */
  undone: number;
};

export const startQueens = (n: number): Queens => ({ n, cols: [], tried: Array.from({ length: n }, () => []), undone: 0 });

/** The rows whose queen attacks a square: same column, or on a diagonal. */
export const attackers = (cols: number[], row: number, col: number) => cols.map((c, r) => r).filter((r) => r < row && (cols[r] === col || Math.abs(cols[r] - col) === row - r));

export const attacked = (cols: number[], row: number, col: number) => attackers(cols, row, col).length > 0;

/** The squares of a row no standing queen attacks. */
export const free = (q: Queens, row: number) => Array.from({ length: q.n }, (_, c) => c).filter((c) => !attacked(q.cols, row, c));

/** Place a queen in the next row. A square under attack refuses it. */
export function place(q: Queens, col: number): { q: Queens; ok: boolean } {
  const row = q.cols.length;
  if (row >= q.n || col < 0 || col >= q.n || attacked(q.cols, row, col)) return { q, ok: false };
  return { q: { ...q, cols: [...q.cols, col] }, ok: true };
}

/** Lift the last queen: its square is marked as tried, and the marks in the rows below it are forgotten. */
export function lift(q: Queens): Queens {
  if (!q.cols.length) return q;
  const row = q.cols.length - 1;
  const tried = q.tried.map((t, r) => (r < row ? t : r === row ? [...new Set([...t, q.cols[row]])] : []));
  return { ...q, cols: q.cols.slice(0, -1), tried, undone: q.undone + 1 };
}

export const queensDone = (q: Queens) => q.cols.length === q.n;
/** The next row has no free square: the last queen has to come up. */
export const blocked = (q: Queens) => !queensDone(q) && free(q, q.cols.length).length === 0;

/**
 * Depth-first search, squares tried left to right, stopping at the first solution: the placements it makes,
 * the queens it lifts, and the solution it finds.
 */
export function leftToRight(n: number): { placements: number; undone: number; cols: number[] } {
  let placements = 0;
  let undone = 0;
  const cols: number[] = [];
  const go = (): boolean => {
    if (cols.length === n) return true;
    for (let c = 0; c < n; c++) {
      if (attacked(cols, cols.length, c)) continue;
      cols.push(c);
      placements++;
      if (go()) return true;
      cols.pop();
      undone++;
    }
    return false;
  };
  go();
  return { placements, undone, cols };
}

// ---------- take or skip to a sum ----------

export type Sum = {
  beads: number[];
  target: number;
  /** The choices made so far, from the left: true is take. */
  picks: boolean[];
  undone: number;
};

export type Fate = 'open' | 'hit' | 'over' | 'short';

export const startSum = (beads: number[], target: number): Sum => ({ beads, target, picks: [], undone: 0 });

export const taken = (s: Sum) => s.picks.reduce((sum, take, i) => sum + (take ? s.beads[i] : 0), 0);
/** What the beads not yet decided add up to. */
export const left = (s: Sum) => s.beads.slice(s.picks.length).reduce((a, b) => a + b, 0);

/** Where the branch stands: on the target, past it, unable to reach it, or still open. */
export function fate(s: Sum): Fate {
  const total = taken(s);
  if (total === s.target) return 'hit';
  if (total > s.target) return 'over';
  return total + left(s) < s.target ? 'short' : 'open';
}

/** Take or skip the next bead. Nothing can be chosen on a dead branch. */
export const decide = (s: Sum, take: boolean): Sum => (fate(s) !== 'open' ? s : { ...s, picks: [...s.picks, take] });

/** Un-choose the last bead. */
export const undo = (s: Sum): Sum => (s.picks.length ? { ...s, picks: s.picks.slice(0, -1), undone: s.undone + 1 } : s);

/** Depth-first search that tries "take" before "skip": the choices it makes before it hits the target. */
export function takeFirst(beads: number[], target: number): { choices: number; undone: number; picks: boolean[] } | null {
  let s = startSum(beads, target);
  let choices = 0;
  const go = (): boolean => {
    const f = fate(s);
    if (f === 'hit') return true;
    if (f !== 'open') return false;
    for (const take of [true, false]) {
      s = decide(s, take);
      choices++;
      if (go()) return true;
      s = undo(s);
    }
    return false;
  };
  return go() ? { choices, undone: s.undone, picks: s.picks } : null;
}

/** The fewest choices that hit the target: the solution whose last bead taken comes soonest. */
export function fewestChoices(beads: number[], target: number): number | null {
  let best: number | null = null;
  for (let mask = 1; mask < 1 << beads.length; mask++) {
    let sum = 0;
    let last = 0;
    for (let i = 0; i < beads.length; i++) {
      if (!(mask & (1 << i))) continue;
      sum += beads[i];
      last = i + 1;
    }
    if (sum === target && (best === null || last < best)) best = last;
  }
  return best;
}

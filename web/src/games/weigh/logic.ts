// Weigh in: n beads of unknown weight and a scale that compares two. The scale is an adversary: it never
// lies, but among the answers still open to it, it gives the one that leaves the most orders possible. So a
// run is always the worst case, and no method can beat ceil(log2(n!)) weighings.

/** `alive[k][i]` is the rank (0 = lightest) of bead i in the k-th order still possible. */
export type State = { n: number; alive: number[][] };

function permutations(n: number): number[][] {
  const out: number[][] = [];
  const p = Array.from({ length: n }, (_, i) => i);
  const walk = (k: number) => {
    if (k === n) {
      out.push([...p]);
      return;
    }
    for (let i = k; i < n; i++) {
      [p[k], p[i]] = [p[i], p[k]];
      walk(k + 1);
      [p[k], p[i]] = [p[i], p[k]];
    }
  };
  walk(0);
  return out;
}

export const start = (n: number): State => ({ n, alive: permutations(n) });

export const possible = (s: State) => s.alive.length;

/** How the orders still possible divide if i is weighed against j: [i lighter, j lighter]. */
export function split(s: State, i: number, j: number): [number, number] {
  let a = 0;
  for (const p of s.alive) if (p[i] < p[j]) a++;
  return [a, s.alive.length - a];
}

/** Weigh i against j. `learned` is false when the answer was already forced by earlier weighings. */
export function weigh(s: State, i: number, j: number): { state: State; lighter: number; learned: boolean } {
  const [a, b] = split(s, i, j);
  // The adversary keeps the larger side; on a tie, the bead named first is the lighter one.
  const iLighter = a >= b;
  const alive = s.alive.filter((p) => p[i] < p[j] === iLighter);
  return { state: { n: s.n, alive }, lighter: iLighter ? i : j, learned: a > 0 && b > 0 };
}

/** The ranks bead i can still have, lightest first. */
export function ladder(s: State, i: number): boolean[] {
  const out = Array.from({ length: s.n }, () => false);
  for (const p of s.alive) out[p[i]] = true;
  return out;
}

/** The beads from lightest to heaviest, once only one order is left. */
export function order(s: State): number[] | null {
  if (s.alive.length !== 1) return null;
  const p = s.alive[0];
  return Array.from({ length: s.n }, (_, i) => i).sort((x, y) => p[x] - p[y]);
}

/** log2(n!), also between whole numbers so it can be drawn as a curve. */
export function log2Factorial(n: number): number {
  let sum = 0;
  const whole = Math.floor(n);
  for (let k = 2; k <= whole; k++) sum += Math.log2(k);
  return sum + (n - whole) * Math.log2(whole + 1);
}

/** The fewest weighings any method needs in the worst case. */
export const floorFor = (n: number) => Math.ceil(log2Factorial(n) - 1e-9);

/** What merge sort spends in its worst case. */
export const mergeWorst = (n: number) => n * Math.ceil(Math.log2(n)) - 2 ** Math.ceil(Math.log2(n)) + 1;

// Neighbors: beads with the values 1..n on a rod. Under the first rule a bead can only trade places with
// the one next to it, and the fewest swaps that sort the rod is the number of pairs out of order. Under the
// second rule any two may trade, and the fewest is n minus the number of cycles in the arrangement.

export type Rule = 'neighbors' | 'any';

/** Pairs that are out of order: a larger value somewhere to the left of a smaller one. */
export function inversions(a: number[]): number {
  let count = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) count++;
  return count;
}

export const inOrder = (a: number[]) => a.every((v, i) => i === 0 || a[i - 1] <= v);

export function swapped(a: number[], i: number, j: number): number[] {
  const out = [...a];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** How many cycles the arrangement has, reading "the bead in seat i belongs in seat a[i]". */
export function cycles(a: number[]): number {
  const seen = a.map(() => false);
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    if (seen[i]) continue;
    count++;
    for (let k = i; !seen[k]; k = a[k] - 1) seen[k] = true;
  }
  return count;
}

/** The fewest swaps that put the rod in order under a rule. */
export const fewest = (a: number[], rule: Rule) => (rule === 'neighbors' ? inversions(a) : a.length - cycles(a));

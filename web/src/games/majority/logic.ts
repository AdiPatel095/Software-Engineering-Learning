// Majority: n nodes and one rule, "a group may elect a leader when it has at least q nodes". The network
// cuts the nodes into groups to get as many leaders as it can; then nodes fail one at a time until no
// leader can be elected. A rule is safe when no cut gives two leaders, and the best safe rule is the one
// that survives the most failures: a bare majority.

/** More than half: the fewest nodes a group can need without two groups ever both having that many. */
export const majority = (n: number) => Math.floor(n / 2) + 1;

/** The most leaders any cut can produce: as many groups of q as n nodes make. */
export const leadersInWorstCut = (n: number, q: number) => Math.floor(n / q);

/** The cut that produces them: groups of exactly q, and whatever is left over as one last group. */
export function worstCut(n: number, q: number): number[] {
  const groups = Array.from({ length: Math.floor(n / q) }, () => q);
  if (n % q) groups.push(n % q);
  return groups;
}

/** No cut can give two leaders. */
export const safe = (n: number, q: number) => leadersInWorstCut(n, q) < 2;

/** Nodes that can fail, one at a time, with a leader still electable after each. */
export const survives = (n: number, q: number) => n - q;

/** The most failures any safe rule survives. */
export const bestSurvival = (n: number) => survives(n, majority(n));

/** 3 for a rule that allows two leaders; otherwise the failures a better rule would have survived and this one does not. */
export const costOf = (n: number, q: number) => (safe(n, q) ? bestSurvival(n) - survives(n, q) : 3 + Math.max(0, bestSurvival(n) - survives(n, q)));

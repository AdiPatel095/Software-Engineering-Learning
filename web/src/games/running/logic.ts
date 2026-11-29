// Running total: a rod of number beads and a list of questions, each "what do seats i to j add up to?".
// Reading a bead into the sum costs 1. The player may instead write a second rod of running totals, left to
// right, 1 per total written; a total read into the sum stands for every seat up to its own, and a second
// total takes away what it covers, so two reads leave exactly the seats between them. A question is
// answered when the sum holds each asked seat once and no other seat.

/** A question: the first and the last seat asked for, counted from 0, both included. */
export type Question = [from: number, to: number];

/** The running totals: totals[k] is seats 0 .. k added up. */
export function prefix(beads: number[]): number[] {
  const out: number[] = [];
  let sum = 0;
  for (const v of beads) out.push((sum += v));
  return out;
}

export const rangeSum = (beads: number[], [from, to]: Question) => beads.slice(from, to + 1).reduce((sum, v) => sum + v, 0);

/**
 * How many times each seat is in the sum. A bead read directly counts its own seat. One total counts every
 * seat up to its own; two totals count the seats after the earlier one, up to the later one.
 */
export function coverage(n: number, picked: number[], totals: number[]): number[] {
  const out = Array.from({ length: n }, () => 0);
  for (const k of picked) out[k]++;
  if (totals.length === 1) for (let k = 0; k <= totals[0]; k++) out[k]++;
  if (totals.length === 2) for (let k = Math.min(...totals) + 1; k <= Math.max(...totals); k++) out[k]++;
  return out;
}

/** The sum as it stands: the beads read, plus the total read, or the difference of the two totals read. */
export function sumOf(beads: number[], picked: number[], totals: number[]): number {
  return coverage(beads.length, picked, totals).reduce((sum, times, k) => sum + times * beads[k], 0);
}

/** True when the sum holds each asked seat once and nothing else. */
export const answers = (n: number, [from, to]: Question, picked: number[], totals: number[]) => coverage(n, picked, totals).every((times, k) => times === (k >= from && k <= to ? 1 : 0));

/**
 * The fewest reads that answer one question when the first `built` totals are written: read the range bead
 * by bead, or take the total nearest its last seat, read on from there, and subtract the total before its
 * first seat (a range that starts at the first seat has nothing to subtract).
 */
export function cheapest([from, to]: Question, built: number): number {
  const direct = to - from + 1;
  if (built <= from) return direct;
  const reach = Math.min(to, built - 1);
  return Math.min(direct, (from > 0 ? 2 : 1) + (to - reach));
}

/** What the questions cost read bead by bead. */
export const direct = (questions: Question[]) => questions.reduce((sum, [from, to]) => sum + to - from + 1, 0);

/**
 * The fewest reads and writes for the whole list. A total helps every later question and costs the same
 * whenever it is written, so the best run writes `build` totals first and then answers each question the
 * cheapest way; `build` is the smallest count that reaches the lowest cost.
 */
export function fewest(n: number, questions: Question[]): { cost: number; build: number } {
  let best = { cost: Infinity, build: 0 };
  for (let build = 0; build <= n; build++) {
    const cost = build + questions.reduce((sum, q) => sum + cheapest(q, build), 0);
    if (cost < best.cost) best = { cost, build };
  }
  return best;
}

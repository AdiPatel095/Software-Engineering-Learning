import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/running/index.ts';
import { answers, cheapest, coverage, direct, fewest, prefix, rangeSum, sumOf, type Question } from '../../../web/src/games/running/logic.ts';

const beads = [3, 1, 4, 1, 5, 9, 2, 6];

test('running: running totals, and a range as the difference of two of them', () => {
  const totals = prefix(beads);
  assert.deepEqual(totals, [3, 4, 8, 9, 14, 23, 25, 31]);
  for (let from = 0; from < beads.length; from++) {
    for (let to = from; to < beads.length; to++) {
      assert.equal(rangeSum(beads, [from, to]), totals[to] - (from > 0 ? totals[from - 1] : 0));
    }
  }
});

test('running: what the sum holds', () => {
  // Beads read directly hold their own seats.
  assert.deepEqual(coverage(8, [2, 5], []), [0, 0, 1, 0, 0, 1, 0, 0]);
  // One total holds every seat up to its own; a second takes away what it covers, whichever was tapped first.
  assert.deepEqual(coverage(8, [], [5]), [1, 1, 1, 1, 1, 1, 0, 0]);
  assert.deepEqual(coverage(8, [], [5, 1]), [0, 0, 1, 1, 1, 1, 0, 0]);
  assert.deepEqual(coverage(8, [], [1, 5]), [0, 0, 1, 1, 1, 1, 0, 0]);
  // A bead read on top of a total that already holds it is in the sum twice.
  assert.deepEqual(coverage(8, [3], [5, 1]), [0, 0, 1, 2, 1, 1, 0, 0]);
  assert.equal(sumOf(beads, [2, 3, 4, 5], []), 19);
  assert.equal(sumOf(beads, [], [5, 1]), 19);
  assert.equal(sumOf(beads, [6], [5, 1]), 21);
});

test('running: a question is answered only by exactly its seats', () => {
  const q: Question = [2, 5];
  assert.equal(answers(8, q, [2, 3, 4, 5], []), true);
  assert.equal(answers(8, q, [], [5, 1]), true);
  assert.equal(answers(8, q, [5], [4, 1]), true, 'totals for part of it, the rest read directly');
  assert.equal(answers(8, q, [2, 3, 4], []), false, 'a seat is missing');
  assert.equal(answers(8, q, [], [5, 2]), false, 'off by one: the total at the first seat takes that seat away');
  assert.equal(answers(8, q, [], [5]), false, 'nothing subtracted yet');
  assert.equal(answers(8, q, [2, 3, 4, 5, 6], []), false, 'a seat too many');
  // Seats 7 and 8 add up to 8, and so do seats 1 and 5: the sum has to be made of the right seats.
  assert.equal(rangeSum(beads, [6, 7]), 8);
  assert.equal(answers(8, [6, 7], [0, 4], []), false);
  // A range that starts at the first seat is one total.
  assert.equal(answers(8, [0, 3], [], [3]), true);
});

// Every sum that could be made with `built` totals written: any beads read, and no, one or two totals.
function fewestReads(n: number, q: Question, built: number): number {
  const pairs: number[][] = [[]];
  for (let a = 0; a < built; a++) {
    pairs.push([a]);
    for (let b = a + 1; b < built; b++) pairs.push([a, b]);
  }
  let best = Infinity;
  for (let mask = 0; mask < 1 << n; mask++) {
    const picked = Array.from({ length: n }, (_, k) => k).filter((k) => mask & (1 << k));
    for (const totals of pairs) {
      if (picked.length + totals.length < best && answers(n, q, picked, totals)) best = picked.length + totals.length;
    }
  }
  return best;
}

test('running: the cheapest answer to one question, checked against every sum that can be made', () => {
  const n = 8;
  for (let built = 0; built <= n; built++) {
    for (let from = 0; from < n; from++) {
      for (let to = from; to < n; to++) assert.equal(cheapest([from, to], built), fewestReads(n, [from, to], built), `seats ${from}..${to} with ${built} totals`);
    }
  }
  // With every total written: two reads, one if the range starts at the first seat, and a single seat is one read.
  assert.equal(cheapest([2, 6], 8), 2);
  assert.equal(cheapest([0, 6], 8), 1);
  assert.equal(cheapest([4, 4], 8), 1);
  assert.equal(cheapest([3, 4], 8), 2);
});

// The whole run, with writing allowed at any moment: after each question, the cheapest way to have answered
// that many with exactly m totals written. Removing a bead from the sum is free and a read costs 1 whatever
// came before, so a question costs the size of the sum that answers it.
function bestRun(n: number, questions: Question[]): number {
  let row = Array.from({ length: n + 1 }, (_, m) => m);
  for (const q of questions) {
    const next = Array.from({ length: n + 1 }, () => Infinity);
    for (let m = 0; m <= n; m++) {
      for (let more = m; more <= n; more++) next[more] = Math.min(next[more], row[m] + (more - m) + fewestReads(n, q, more));
    }
    row = next;
  }
  return Math.min(...row);
}

test('running: every level\'s par is the cheapest run there is', () => {
  assert.deepEqual(game.levels.map((l) => l.setup.questions.length), [1, 3, 8, 12]);
  for (const level of game.levels) {
    const { beads: rod, questions } = level.setup;
    const n = rod.length;
    assert.ok(questions.every(([from, to]) => from >= 0 && from <= to && to < n), level.id);
    assert.equal(level.par, bestRun(n, questions), level.id);
    assert.equal(level.par, fewest(n, questions).cost, level.id);
    assert.equal(level.fair, level.par + n, level.id);
    assert.equal(level.n, questions.length, level.id);
  }
});

test('running: the totals only pay once there are enough questions', () => {
  const [one, three, eight, twelve] = game.levels.map((l) => {
    const { beads: rod, questions } = l.setup;
    const n = rod.length;
    const all = n + questions.reduce((sum, q) => sum + cheapest(q, n), 0);
    return { par: l.par, read: direct(questions), all, build: fewest(n, questions).build, n };
  });
  // One question: reading it is the par, and writing any total at all costs more.
  assert.deepEqual([one.par, one.read, one.build], [4, 4, 0]);
  assert.equal(one.all, 10);
  // Three questions: still cheaper read bead by bead, by one.
  assert.deepEqual([three.par, three.read, three.all, three.build], [12, 12, 13, 0]);
  // Eight and twelve: every total written, and well under what reading costs.
  assert.deepEqual([eight.par, eight.read, eight.all, eight.build], [21, 50, 21, 8]);
  assert.deepEqual([twelve.par, twelve.read, twelve.all, twelve.build], [26, 48, 26, 8]);
  // In the last level a question about one seat is still read directly.
  const singles = game.levels[3].setup.questions.filter(([from, to]) => from === to);
  assert.equal(singles.length, 3);
});

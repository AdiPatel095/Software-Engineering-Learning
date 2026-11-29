import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/majority/index.ts';
import { bestSurvival, costOf, leadersInWorstCut, majority, safe, survives, worstCut } from '../../../web/src/games/majority/logic.ts';

/** Every way of cutting n nodes into groups, as group sizes largest first. */
function cuts(n: number, largest = n): number[][] {
  if (n === 0) return [[]];
  const out: number[][] = [];
  for (let first = Math.min(n, largest); first >= 1; first--) for (const rest of cuts(n - first, first)) out.push([first, ...rest]);
  return out;
}

/** The most groups of at least q nodes over every cut: found by trying them all. */
const mostLeaders = (n: number, q: number) => Math.max(...cuts(n).map((groups) => groups.filter((g) => g >= q).length));

/** Failures survived, by failing nodes one at a time until fewer than q are left. */
function failuresSurvived(n: number, q: number) {
  let alive = n;
  let failed = 0;
  while (alive - 1 >= q) {
    alive--;
    failed++;
  }
  return failed;
}

/** What a rule costs, from nothing but the two searches above. */
function trueCost(n: number, q: number) {
  const safeRules = Array.from({ length: n }, (_, i) => i + 1).filter((r) => mostLeaders(n, r) < 2);
  const best = Math.max(...safeRules.map((r) => failuresSurvived(n, r)));
  return (mostLeaders(n, q) >= 2 ? 3 : 0) + Math.max(0, best - failuresSurvived(n, q));
}

test('majority: the levels are 3, 5, 7, then the even clusters 4 and 6', () => {
  assert.deepEqual(game.levels.map((l) => l.setup.n), [3, 5, 7, 4, 6]);
});

test('majority: the worst cut and the failures survived match a search over every cut', () => {
  for (let n = 1; n <= 9; n++) {
    for (let q = 1; q <= n; q++) {
      assert.equal(leadersInWorstCut(n, q), mostLeaders(n, q), `${q} of ${n}`);
      const cut = worstCut(n, q);
      assert.equal(cut.reduce((a, b) => a + b, 0), n);
      assert.equal(cut.filter((g) => g >= q).length, mostLeaders(n, q), 'the cut shown is a worst one');
      assert.equal(safe(n, q), mostLeaders(n, q) < 2);
      assert.equal(survives(n, q), failuresSurvived(n, q));
      assert.equal(costOf(n, q), trueCost(n, q), `cost of ${q} of ${n}`);
    }
  }
});

test('majority: every level has par 0, reached by the bare majority and by nothing else', () => {
  for (const level of game.levels) {
    const { n } = level.setup;
    const costs = Array.from({ length: n }, (_, i) => trueCost(n, i + 1));
    assert.equal(Math.min(...costs), level.par, level.id);
    assert.deepEqual(costs.flatMap((c, i) => (c === level.par ? [i + 1] : [])), [majority(n)], level.id);
    // One node more than needed is the fair answer; a rule that splits is never fair.
    assert.equal(level.fair, 1);
    if (majority(n) < n) assert.equal(costs[majority(n)], 1);
    for (let q = 1; q < majority(n); q++) assert.ok(costs[q - 1] > level.fair, `${q} of ${n} splits`);
  }
});

test('majority: any two majorities share a node', () => {
  for (const n of [3, 4, 5, 6, 7]) {
    const m = majority(n);
    const groups: number[] = [];
    for (let mask = 0; mask < 1 << n; mask++) {
      let bits = 0;
      for (let i = 0; i < n; i++) if (mask & (1 << i)) bits++;
      if (bits >= m) groups.push(mask);
    }
    for (const a of groups) for (const b of groups) assert.ok((a & b) !== 0, `two majorities of ${n} with no node in common`);
    // One node fewer and two groups can stand apart.
    assert.ok(2 * (m - 1) <= n);
  }
});

test('majority: 2f + 1 nodes survive f failures, and an even node adds nothing', () => {
  assert.deepEqual([3, 5, 7].map(bestSurvival), [1, 2, 3]);
  assert.equal(bestSurvival(4), bestSurvival(3));
  assert.equal(bestSurvival(6), bestSurvival(5));
  assert.deepEqual([3, 4, 5, 6, 7].map(majority), [2, 3, 3, 4, 4]);
});

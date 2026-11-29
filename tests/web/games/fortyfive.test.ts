import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/fortyfive/index.ts';
import whiteboard from '../../../web/src/games/whiteboard/index.ts';
import { best, compositions, cost, LEVELS, score, type Plan, type RoundLevel } from '../../../web/src/games/fortyfive/logic.ts';

const plan = (units: number[], offer = false): Plan => ({ units, offer });
const has = (plans: Plan[], units: number[], offer = false) => plans.some((p) => p.offer === offer && p.units.join() === units.join());

/** The best total, by a search written here: every way of placing the units, one at a time. */
function search(level: RoundLevel, offers = level.offer ? [false, true] : [false]): number {
  let top = -Infinity;
  const k = level.phases.length;
  const walk = (i: number, left: number, units: number[]) => {
    if (i === k - 1) {
      for (const offer of offers) top = Math.max(top, score(level, plan([...units, left], offer)).total);
      return;
    }
    for (let u = 0; u <= left; u++) walk(i + 1, left - u, [...units, u]);
  };
  walk(0, level.units, []);
  return top;
}

const EXPECTED: Record<string, { total: number; best: number[][]; offer?: boolean; scores: [number[], number][] }> = {
  fair: { total: 11, best: [[1, 1, 1, 1, 4, 1], [1, 1, 2, 1, 3, 1]], scores: [[[1, 1, 1, 0, 5, 1], 8]] },
  twist: { total: 11, best: [[2, 1, 1, 1, 3, 1]], scores: [[[1, 1, 1, 1, 4, 1], 9]] },
  easy: { total: 13, best: [[1, 1, 1, 1, 2, 1, 2]], scores: [] },
  late: { total: 9, best: [[1, 0, 1, 1, 3, 1]], scores: [] },
  hard: { total: 11, best: [[1, 1, 1, 1, 4, 1]], offer: true, scores: [] },
};

test('fortyfive: the levels are the five of the spec, in order, par 0 and fair 2', () => {
  assert.deepEqual(game.levels.map((l) => l.id), ['fair', 'twist', 'easy', 'late', 'hard']);
  for (const l of game.levels) {
    assert.equal(l.par, 0);
    assert.equal(l.fair, 2);
    assert.equal(l.setup, LEVELS[l.id as keyof typeof LEVELS]);
  }
  assert.deepEqual(game.levels.map((l) => l.setup.units), [9, 9, 9, 7, 9]);
});

test("fortyfive: every level's best total is what an exhaustive search finds, and the named plans reach it", () => {
  for (const l of game.levels) {
    const want = EXPECTED[l.id];
    const b = best(l.setup);
    assert.equal(search(l.setup), want.total, `${l.id}: search`);
    assert.equal(b.total, want.total, `${l.id}: best()`);
    for (const u of want.best) assert.ok(has(b.plans, u, !!want.offer), `${l.id}: ${u} is a best plan`);
    for (const [u, s] of want.scores) assert.equal(score(l.setup, plan(u)).total, s, `${l.id}: ${u} scores ${s}`);
  }
});

test('fortyfive: the hard level is reached at its best only with the hint; without it the best is 10', () => {
  const hard = LEVELS.hard;
  assert.ok(best(hard).plans.every((p) => p.offer));
  assert.equal(search(hard, [false]), 10);
  assert.equal(score(hard, plan([1, 1, 1, 1, 4, 1], true)).total, 11);
});

test('fortyfive: a kept best plan costs 0 and a plan one note short costs 1', () => {
  for (const l of game.levels) {
    const b = best(l.setup);
    assert.equal(cost(l.setup, b.plans[0]), 0);
    const short = compositions(l.setup.units, l.setup.phases.length).find((u) => score(l.setup, plan(u)).total === b.total - 1);
    assert.ok(short, `${l.id}: some plan is one short`);
    assert.equal(cost(l.setup, plan(short)), 1);
  }
});

test('every earn table of both round games is non-decreasing and has as many notes as its largest value', () => {
  for (const g of [game, whiteboard]) {
    for (const l of g.levels) {
      for (const p of (l.setup as RoundLevel).phases) {
        for (let u = 1; u < p.earn.length; u++) assert.ok(p.earn[u] >= p.earn[u - 1], `${g.id}/${l.id}/${p.id}`);
        assert.equal(p.notes.length, Math.max(...p.earn), `${g.id}/${l.id}/${p.id}`);
      }
    }
  }
  assert.deepEqual(LEVELS.easy.phases[6].notes, ['Answered the follow-up', 'Extended the solution for it', 'Said what it costs now']);
});

test('fortyfive: steps and rules are exactly the spec', () => {
  assert.deepEqual(LEVELS.fair.phases.map((x) => [x.id, x.name, x.earn]), [
    ['clarify', 'Clarify and examples', [0, 2, 2]],
    ['brute', 'Brute force', [0, 1, 1]],
    ['opt', 'Optimize', [0, 1, 2, 2]],
    ['walk', 'Walk through', [0, 1, 1]],
    ['code', 'Code', [0, 0, 1, 3, 4, 4]],
    ['test', 'Test', [0, 2, 2]],
  ]);
  assert.deepEqual(LEVELS.fair.rules.map((r) => r.kind === 'needs' && [r.phase, r.of, r.units, r.lose]), [['code', 'walk', 1, 2], ['test', 'code', 3, 2]]);
  assert.deepEqual(LEVELS.twist.rules.map((r) => r.kind === 'needs' && [r.phase, r.of, r.units]), [['code', 'clarify', 2], ['code', 'walk', 1], ['test', 'code', 3]]);
  assert.deepEqual(LEVELS.easy.phases.map((x) => x.id), ['clarify', 'brute', 'opt', 'walk', 'code', 'test', 'follow']);
  assert.deepEqual(LEVELS.easy.phases[4].earn, [0, 1, 3, 3]);
  assert.deepEqual(LEVELS.easy.rules.map((r) => r.kind === 'needs' && [r.phase, r.of, r.units]), [['code', 'walk', 1], ['test', 'code', 2]]);
  assert.deepEqual(LEVELS.hard.phases[2].earn, [0, 0, 1, 2, 3]);
  assert.deepEqual(LEVELS.hard.offer, { phase: 'opt', adds: 2, costs: 1, label: 'Ask for a hint', says: 'You asked for a hint: one note less, and ten minutes back.' });
  assert.equal(LEVELS.late.units, 7);
  assert.equal(LEVELS.late.rules, LEVELS.fair.rules);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/whiteboard/index.ts';
import { best, compositions, cost, LEVELS, score, type Plan, type RoundLevel } from '../../../web/src/games/whiteboard/logic.ts';

const plan = (units: number[], offer = false): Plan => ({ units, offer });
const has = (plans: Plan[], units: number[], offer = false) => plans.some((p) => p.offer === offer && p.units.join() === units.join());

/** The best total, by a search written here: every way of placing the units, one at a time. */
function search(level: RoundLevel): number {
  let top = -Infinity;
  const k = level.phases.length;
  const walk = (i: number, left: number, units: number[]) => {
    if (i === k - 1) {
      for (const offer of level.offer ? [false, true] : [false]) top = Math.max(top, score(level, plan([...units, left], offer)).total);
      return;
    }
    for (let u = 0; u <= left; u++) walk(i + 1, left - u, [...units, u]);
  };
  walk(0, level.units, []);
  return top;
}

const EXPECTED: Record<string, { total: number; best: number[][]; scores: [number[], number][] }> = {
  plain: { total: 12, best: [[1, 1, 3, 3, 1], [1, 2, 3, 2, 1], [1, 2, 3, 3, 0]], scores: [] },
  vague: { total: 12, best: [[2, 1, 3, 3, 0]], scores: [[[1, 1, 3, 3, 1], 9]] },
  asked: { total: 12, best: [[1, 1, 3, 3, 1]], scores: [[[1, 2, 3, 2, 1], 8]] },
  late: { total: 10, best: [[1, 1, 3, 2, 0]], scores: [] },
  senior: { total: 16, best: [[1, 1, 3, 3, 1], [1, 2, 3, 3, 0]], scores: [[[1, 2, 3, 2, 1], 15]] },
};

test('whiteboard: the levels are the five of the spec, in order, par 0 and fair 2', () => {
  assert.deepEqual(game.levels.map((l) => l.id), ['plain', 'vague', 'asked', 'late', 'senior']);
  for (const l of game.levels) {
    assert.equal(l.par, 0);
    assert.equal(l.fair, 2);
    assert.equal(l.setup, LEVELS[l.id as keyof typeof LEVELS]);
  }
  assert.deepEqual(game.levels.map((l) => l.setup.units), [9, 9, 9, 7, 9]);
});

test('whiteboard: every level\'s best total is what an exhaustive search finds, and the named plans reach it', () => {
  for (const l of game.levels) {
    const want = EXPECTED[l.id];
    const b = best(l.setup);
    assert.equal(search(l.setup), want.total, `${l.id}: search`);
    assert.equal(b.total, want.total, `${l.id}: best()`);
    assert.equal(b.plans.length, b.plans.filter((p) => score(l.setup, p).total === want.total).length);
    for (const u of want.best) assert.ok(has(b.plans, u), `${l.id}: ${u} is a best plan`);
    for (const [u, s] of want.scores) assert.equal(score(l.setup, plan(u)).total, s, `${l.id}: ${u} scores ${s}`);
  }
  // Where the spec says which plans reach the best, they are all of them.
  assert.equal(best(LEVELS.plain).plans.length, 3);
  assert.equal(best(LEVELS.asked).plans.length, 1);
  assert.equal(best(LEVELS.senior).plans.length, 2);
});

test('whiteboard: a kept best plan costs 0 and a plan one note short costs 1', () => {
  for (const l of game.levels) {
    const b = best(l.setup);
    assert.equal(cost(l.setup, b.plans[0]), 0);
    const short = compositions(l.setup.units, l.setup.phases.length).find((u) => score(l.setup, plan(u)).total === b.total - 1);
    assert.ok(short, `${l.id}: some plan is one short`);
    assert.equal(cost(l.setup, plan(short)), 1);
  }
});

test('whiteboard: every earn table is non-decreasing and has as many notes as its largest value', () => {
  for (const l of game.levels) {
    for (const p of l.setup.phases) {
      for (let u = 1; u < p.earn.length; u++) assert.ok(p.earn[u] >= p.earn[u - 1], `${l.id}/${p.id}`);
      assert.equal(p.notes.length, Math.max(...p.earn), `${l.id}/${p.id}`);
    }
  }
});

test('whiteboard: steps, notes and rules are exactly the spec', () => {
  const p = LEVELS.plain;
  assert.deepEqual(p.phases.map((x) => [x.id, x.name, x.earn]), [
    ['req', 'Requirements', [0, 2, 2]],
    ['api', 'Entities and API', [0, 1, 2, 2]],
    ['hld', 'High-level design', [0, 1, 2, 4, 4]],
    ['deep', 'Deep dives', [0, 1, 3, 4, 4]],
    ['wrap', 'Wrap-up', [0, 1, 1]],
  ]);
  assert.deepEqual(LEVELS.vague.phases[0].earn, [0, 2, 3]);
  assert.equal(LEVELS.vague.phases[0].notes[2], 'Found the requirement nobody stated');
  assert.deepEqual(LEVELS.vague.rules.map((r) => r.kind), ['rework', 'needs', 'needs']);
  assert.deepEqual(LEVELS.asked.rules.map((r) => r.kind), ['cut', 'needs', 'needs']);
  assert.deepEqual(LEVELS.senior.rules.map((r) => r.kind), ['needs', 'needs', 'double']);
  assert.deepEqual(LEVELS.late.rules, p.rules);
});

// ---------- the engine, one rule at a time, on a made-up two-step level ----------

const A = { id: 'a', name: 'A', earn: [0, 1, 2, 3], notes: ['a1', 'a2', 'a3'] };
const B = { id: 'b', name: 'B', earn: [0, 2, 3], notes: ['b1', 'b2', 'b3'] };
const two = (rules: RoundLevel['rules'], offer?: RoundLevel['offer']): RoundLevel => ({ units: 4, phases: [A, B], rules, offer });

test('round: with no rules a step earns its table, and units past the table earn its last value', () => {
  const s = score(two([]), plan([4, 0]));
  assert.deepEqual(s.phases.map((p) => [p.effective, p.earned]), [[4, 3], [0, 0]]);
  assert.equal(s.total, 3);
  assert.equal(score(two([]), plan([2, 2])).total, 2 + 3);
});

test('round: needs takes notes, never below 0, and says why', () => {
  const lvl = two([{ kind: 'needs', phase: 'b', of: 'a', units: 2, lose: 2, says: 'no a' }]);
  assert.deepEqual(score(lvl, plan([1, 3])).phases[1], { id: 'b', effective: 3, earned: 1, said: ['no a'] });
  assert.deepEqual(score(lvl, plan([2, 2])).phases[1], { id: 'b', effective: 2, earned: 3, said: [] });
  const big = two([{ kind: 'needs', phase: 'b', of: 'a', units: 2, lose: 9, says: 'no a' }]);
  assert.equal(score(big, plan([0, 4])).phases[1].earned, 0);
});

test('round: rework takes effective units, never below 0', () => {
  const lvl = two([{ kind: 'rework', unless: { phase: 'a', units: 2 }, from: 'b', units: 1, says: 'redo' }]);
  assert.deepEqual(score(lvl, plan([1, 3])).phases[1], { id: 'b', effective: 2, earned: 3, said: ['redo'] });
  assert.deepEqual(score(lvl, plan([1, 0])).phases[1], { id: 'b', effective: 0, earned: 0, said: ['redo'] });
  assert.deepEqual(score(lvl, plan([2, 2])).phases[1], { id: 'b', effective: 2, earned: 3, said: [] });
});

test('round: cut keeps only the units before its index, laid end to end', () => {
  const lvl = two([{ kind: 'cut', phase: 'b', at: 3, says: 'cut' }]);
  assert.deepEqual(score(lvl, plan([1, 3])).phases[1], { id: 'b', effective: 2, earned: 3, said: ['cut'] });
  assert.deepEqual(score(lvl, plan([3, 1])).phases[1], { id: 'b', effective: 0, earned: 0, said: ['cut'] });
  assert.deepEqual(score(lvl, plan([2, 1])).phases[1], { id: 'b', effective: 1, earned: 2, said: [] });
  const first = two([{ kind: 'cut', phase: 'a', at: 1, says: 'cut' }]);
  assert.equal(score(first, plan([3, 1])).phases[0].effective, 1);
});

test('round: double counts a step twice', () => {
  const s = score(two([{ kind: 'double', phase: 'a' }]), plan([2, 2]));
  assert.equal(s.phases[0].earned, 4);
  assert.equal(s.total, 4 + 3);
});

test('round: the offer adds units to earn by, not to effective, and costs notes off the total', () => {
  const lvl = two([], { phase: 'a', adds: 2, costs: 1, label: 'x', says: 'y' });
  const s = score(lvl, plan([1, 3], true));
  assert.deepEqual(s.phases[0], { id: 'a', effective: 1, earned: 3, said: [] });
  assert.equal(s.total, 3 + 3 - 1);
  assert.equal(s.offer, true);
  assert.equal(score(lvl, plan([1, 3], false)).total, 1 + 3);
});

test('round: the order of scoring: cut before rework, rework before the tables, needs on effective units, double last', () => {
  // The cut leaves a with 1 unit, so the rework (unless a has 2) fires on b.
  const cutThenRework = two([
    { kind: 'rework', unless: { phase: 'a', units: 2 }, from: 'b', units: 1, says: 'redo' },
    { kind: 'cut', phase: 'a', at: 1, says: 'cut' },
  ]);
  assert.deepEqual(score(cutThenRework, plan([2, 2])).phases.map((p) => p.effective), [1, 1]);
  // A rework that drops a below 2 makes a needs on a fire.
  const reworkThenNeeds = two([
    { kind: 'needs', phase: 'a', of: 'b', units: 2, lose: 1, says: 'thin b' },
    { kind: 'rework', unless: { phase: 'a', units: 3 }, from: 'b', units: 1, says: 'redo' },
  ]);
  assert.deepEqual(score(reworkThenNeeds, plan([2, 2])).phases.map((p) => [p.effective, p.earned]), [[2, 1], [1, 2]]);
  // The offer's units do not count toward a needs rule.
  const offerNotEffective = two([{ kind: 'needs', phase: 'b', of: 'a', units: 2, lose: 2, says: 'no a' }], { phase: 'a', adds: 2, costs: 0, label: 'x', says: 'y' });
  assert.equal(score(offerNotEffective, plan([1, 3], true)).phases[1].earned, 1);
  // Needs before double: (3 - 2) x 2, not 3 x 2 - 2.
  const needsThenDouble = two([{ kind: 'double', phase: 'b' }, { kind: 'needs', phase: 'b', of: 'a', units: 2, lose: 2, says: 'no a' }]);
  assert.equal(score(needsThenDouble, plan([1, 3])).phases[1].earned, 2);
  // Needs apply in the order written, each on what is left.
  const both = two([
    { kind: 'needs', phase: 'b', of: 'a', units: 2, lose: 2, says: 'one' },
    { kind: 'needs', phase: 'b', of: 'a', units: 3, lose: 2, says: 'two' },
  ]);
  assert.deepEqual(score(both, plan([1, 3])).phases[1], { id: 'b', effective: 3, earned: 0, said: ['one', 'two'] });
});

test('round: best tries every placement, with and without the offer', () => {
  assert.equal(compositions(9, 5).length, 715);
  assert.equal(compositions(9, 7).length, 5005);
  const lvl = two([], { phase: 'a', adds: 2, costs: 0, label: 'x', says: 'y' });
  const b = best(lvl);
  assert.equal(b.total, 6);
  assert.ok(b.plans.every((p) => p.offer));
});

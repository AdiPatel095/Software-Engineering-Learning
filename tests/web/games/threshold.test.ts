import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/threshold/index.ts';
import { accuracy, bestCuts, counts, deal, distance, f1, precision, recall, worth } from '../../../web/src/games/threshold/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
/** The counts at a level's one best cut. */
const atBest = (id: string) => {
  const { cases, goal } = level(id).setup;
  const cuts = bestCuts(cases, goal);
  assert.equal(cuts.length, 1, `${id}: one best cut`);
  return { cut: cuts[0], flagged: cases.length - cuts[0], c: counts(cases, cuts[0]) };
};

test('threshold: par is the true optimum: the best cut costs nothing and every other cut costs its distance', () => {
  for (const l of game.levels) {
    const { cases, goal } = l.setup;
    const best = bestCuts(cases, goal);
    assert.ok(best.length >= 1, l.id);
    // Search every cut: none serves the goal better than the best ones, and only they are at par.
    const top = worth(goal, counts(cases, best[0]))!;
    for (let cut = 0; cut <= cases.length; cut++) {
      const w = worth(goal, counts(cases, cut));
      assert.ok(w === null || w <= top, `${l.id}: cut ${cut}`);
      const cost = distance(cases, goal, cut);
      assert.ok(Number.isInteger(cost) && cost >= l.par);
      assert.equal(cost === l.par, best.includes(cut), `${l.id}: cut ${cut}`);
      assert.equal(cost, Math.min(...best.map((b) => Math.abs(b - cut))));
    }
    assert.equal(l.par, 0);
    assert.ok(distance(cases, goal, cases.length) > l.fair, `${l.id}: the start, nothing flagged, is far from par`);
  }
});

test('threshold: the counts are the cases on each side of the cut', () => {
  const cases = deal('1101000');
  assert.deepEqual(cases.map((c) => c.label), [0, 0, 0, 1, 0, 1, 1]);
  for (let i = 1; i < cases.length; i++) assert.ok(cases[i].score > cases[i - 1].score);
  assert.deepEqual(counts(cases, 7), { tp: 0, fp: 0, tn: 4, fn: 3 });
  assert.deepEqual(counts(cases, 0), { tp: 3, fp: 4, tn: 0, fn: 0 });
  assert.deepEqual(counts(cases, 4), { tp: 2, fp: 1, tn: 3, fn: 1 });
  for (const l of game.levels) {
    for (let cut = 0; cut <= l.setup.cases.length; cut++) {
      const c = counts(l.setup.cases, cut);
      assert.equal(c.tp + c.fp, l.setup.cases.length - cut);
      assert.equal(c.tp + c.fp + c.tn + c.fn, l.setup.cases.length);
    }
  }
  assert.equal(f1({ tp: 0, fp: 0, tn: 5, fn: 2 }), 0);
  assert.ok(Math.abs(f1({ tp: 2, fp: 3, tn: 35, fn: 0 }) - 4 / 7) < 1e-12);
});

test('threshold: nine in ten costs four false alarms; never accusing lets half walk; accuracy cannot tell the two apart', () => {
  const a = atBest('catch');
  assert.deepEqual(a.c, { tp: 9, fp: 4, tn: 16, fn: 1 });
  assert.equal(Math.round(recall(a.c) * 100), 90);
  assert.equal(Math.round(precision(a.c) * 100), 69);
  // The tenth fraud: three more honest customers flagged.
  const all = bestCuts(level('catch').setup.cases, { kind: 'catch', share: 1 });
  assert.equal(counts(level('catch').setup.cases, all[0]).fp, 7);
  const b = atBest('spare');
  assert.deepEqual(b.c, { tp: 5, fp: 0, tn: 20, fn: 5 });
  assert.deepEqual(level('spare').setup.cases, level('catch').setup.cases);
  assert.equal(accuracy(a.c), accuracy(b.c));
  assert.equal(a.c.tp + a.c.tn, 25);
});

test('threshold: the screen calls back eleven for four', () => {
  const s = atBest('screen');
  assert.equal(s.flagged, 11);
  assert.deepEqual(s.c, { tp: 4, fp: 7, tn: 29, fn: 0 });
  assert.equal(Math.round(precision(s.c) * 100), 36);
});

test('threshold: with 95% negatives, flagging nothing wins on accuracy and loses on F1', () => {
  const { cases, goal } = level('rare').setup;
  const none = counts(cases, cases.length);
  assert.equal(accuracy(none), 0.95);
  assert.equal(none.tp + none.tn, 38);
  assert.equal(f1(none), 0);
  const r = atBest('rare');
  assert.equal(r.flagged, 5);
  assert.deepEqual(r.c, { tp: 2, fp: 3, tn: 35, fn: 0 });
  assert.equal(r.c.tp + r.c.tn, 37);
  assert.ok(accuracy(r.c) < accuracy(none));
  // No cut is more accurate than flagging nothing.
  for (let cut = 0; cut <= cases.length; cut++) assert.ok(accuracy(counts(cases, cut)) <= 0.95);
  assert.equal(goal.kind, 'f1');
});

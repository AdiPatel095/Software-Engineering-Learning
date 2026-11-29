import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bestLine } from '../../../engine/ml/linear.ts';
import game from '../../../web/src/games/linefit/index.ts';
import { best, everyLine, heightAt, lift, loss, NOTCHES, shortfall, slope, START, tilt, weight, type Line } from '../../../web/src/games/linefit/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
const costs = (id: string) => {
  const { points, loss: kind } = level(id).setup;
  const target = best(points, kind);
  return { target, cells: everyLine().map((line) => ({ line, cost: shortfall(loss(points, line, kind), target.loss) })) };
};

test('linefit: every level can be kept at par and no line the knobs can make does better', () => {
  for (const l of game.levels) {
    const { points, loss: kind } = l.setup;
    const target = best(points, kind);
    // Search every line: none has a smaller loss than the one the score is measured against.
    let least = Infinity;
    let atPar = 0;
    for (const line of everyLine()) {
      const v = loss(points, line, kind);
      least = Math.min(least, v);
      const cost = shortfall(v, target.loss);
      assert.ok(cost >= l.par && cost <= 9 && Number.isInteger(cost), `${l.id}: cost ${cost}`);
      if (cost === l.par) atPar++;
    }
    assert.equal(least, target.loss, l.id);
    assert.equal(shortfall(target.loss, target.loss), l.par, l.id);
    assert.ok(atPar >= 1, l.id);
    assert.equal(l.par, 0);
    assert.equal(everyLine().length, (NOTCHES + 1) ** 2);
  }
});

test('linefit: the best the knobs can do is the best any line can do, to within a few percent', () => {
  for (const l of game.levels) {
    const { points, loss: kind } = l.setup;
    const exact = bestLine(points, kind);
    const target = best(points, kind);
    assert.ok(target.loss >= exact.loss - 1e-12, `${l.id}: the knobs cannot beat the exact fit`);
    assert.ok(target.loss <= exact.loss * 1.03, `${l.id}: ${target.loss} against ${exact.loss}`);
  }
});

test('linefit: the knobs reach every line, and the height knob keeps the tilt', () => {
  const l: Line = { h: 30, t: 50 };
  assert.deepEqual(lift(l, 7), { h: 37, t: 57 });
  assert.equal(slope(lift(l, 7)), slope(l));
  assert.deepEqual(lift(l, 99), { h: 60, t: 80 });
  assert.deepEqual(lift(l, -99), { h: 0, t: 20 });
  assert.deepEqual(tilt(l, -99), { h: 30, t: 0 });
  assert.deepEqual(tilt(l, 5), { h: 30, t: 55 });
  // Any line: lift until the pivot is right (tilting first when the arm is in the way), then tilt.
  for (const goal of [{ h: 0, t: 80 }, { h: 80, t: 0 }, { h: 41, t: 57 }, { h: 80, t: 80 }]) {
    let at = START;
    at = tilt(at, at.h - at.t);
    at = lift(at, goal.h - at.h);
    at = tilt(at, goal.t - at.t);
    assert.deepEqual(at, goal);
  }
  assert.equal(heightAt({ h: 40, t: 56 }, 10), 7);
  assert.equal(heightAt({ h: 40, t: 56 }, 0), 3);
});

test('linefit: the start is far from par on every level, and one knob at a time always finds par', () => {
  for (const l of game.levels) {
    const { points, loss: kind } = l.setup;
    const target = best(points, kind);
    assert.equal(shortfall(loss(points, START, kind), target.loss), 9, l.id);
    // No line off par is a dead end: from any line, some single notch on some knob lowers the loss.
    for (const line of everyLine()) {
      const here = loss(points, line, kind);
      if (shortfall(here, target.loss) === 0) continue;
      const next = [lift(line, 1), lift(line, -1), tilt(line, 1), tilt(line, -1)];
      assert.ok(next.some((n) => loss(points, n, kind) < here), `${l.id}: stuck at ${line.h}, ${line.t}`);
    }
  }
});

test('linefit: squared loss lets the far point own the line, absolute loss does not', () => {
  const far = level('outlier').setup.points;
  assert.deepEqual(level('absolute').setup.points, far);
  const squared = best(far, 'mse');
  const absolute = best(far, 'mae');
  const trend = best(far.slice(0, -1), 'mse');
  // The eight agree on a slope near a half. Squared loss flattens the line toward the far point.
  assert.ok(slope(trend.line) > 0.4 && slope(absolute.line) > 0.4);
  assert.ok(slope(squared.line) <= 0.1);
  // Each best line scores badly under the other loss.
  assert.ok(shortfall(loss(far, absolute.line, 'mse'), squared.loss) >= 5);
  assert.ok(shortfall(loss(far, squared.line, 'mae'), absolute.loss) >= 4);
  // At the best squared line the far point alone still weighs more than the other eight together.
  const each = far.map((p) => weight(p.y - heightAt(squared.line, p.x), 'mse'));
  const last = each[each.length - 1];
  assert.ok(last > each.reduce((a, b) => a + b, 0) - last);
});

test('linefit: what the insights say is true', () => {
  assert.equal(costs('clean').target.loss.toFixed(2), '0.07');
  assert.equal(costs('noisy').target.loss.toFixed(2), '0.54');
  // A notch off the best clean line already costs something on at least three of the four sides.
  const clean = costs('clean');
  const b = clean.target.line;
  const around = [lift(b, 1), lift(b, -1), tilt(b, 1), tilt(b, -1)].map((n) => clean.cells.find((c) => c.line.h === n.h && c.line.t === n.t)!.cost);
  assert.ok(around.filter((c) => c > 0).length >= 3, String(around));
  // The noisy bowl is shallow: about ten lines sit within a twentieth of the best.
  const noisy = costs('noisy').cells.filter((c) => c.cost === 0).length;
  assert.ok(noisy >= 8 && noisy <= 12, String(noisy));
  assert.ok(noisy > clean.cells.filter((c) => c.cost === 0).length * 4);
});

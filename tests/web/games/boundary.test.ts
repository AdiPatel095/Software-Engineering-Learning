import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classify } from '../../../engine/ml/logistic.ts';
import game from '../../../web/src/games/boundary/index.ts';
import { ARM, armEnd, band, called, chance, everyLine, facing, fewest, oneColor, REACH, SHARP, SHIFT, shifted, splits, tally, turned, TURNS, turnToward, unsure, type LabeledPt, type Line } from '../../../web/src/games/boundary/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;

// The fewest mistakes of any line at all, not only the ones the controls can make. A best line can always
// be nudged until it passes two points, and those two can then be put on either side: so trying the line
// through every pair, both ways round, and counting the other points finds it.
function exact(points: LabeledPt[]): number {
  let best = oneColor(points);
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const nx = -(points[j].y - points[i].y);
      const ny = points[j].x - points[i].x;
      const off = points[i].x * nx + points[i].y * ny;
      let a = 0;
      let b = 0;
      for (let k = 0; k < points.length; k++) {
        if (k === i || k === j) continue;
        if ((points[k].x * nx + points[k].y * ny - off > 0 ? 1 : 0) !== points[k].label) a++;
        else b++;
      }
      best = Math.min(best, a, b);
    }
  }
  return best;
}

const searched = new Map(game.levels.map((l) => [l.id, fewest(l.setup.points)]));

test('boundary: par is the true optimum: no line the controls can make leaves fewer wrong, and none at all does', () => {
  for (const l of game.levels) {
    const found = searched.get(l.id)!;
    assert.equal(found.any, l.setup.fewest, `${l.id}: the fewest over every line of the controls`);
    assert.equal(exact(l.setup.points), l.setup.fewest, `${l.id}: the fewest over every line there is`);
    assert.equal(l.par, 0);
  }
});

test('boundary: where a line can do the job, keeping the best one costs nothing and saying no line can is wrong', () => {
  for (const id of ['apart', 'overlap']) {
    const { points, fewest: least } = level(id).setup;
    const found = searched.get(id)!;
    assert.equal(found.split, least, `${id}: a line with points on both sides reaches the fewest`);
    assert.ok(least < oneColor(points), `${id}: a line beats calling them all one color`);
  }
  assert.equal(level('apart').setup.fewest, 0);
  assert.equal(level('overlap').setup.fewest, 5);
});

test('boundary: no line can do the ring: every line that sorts anything is worse than one color for all', () => {
  const { points, fewest: least } = level('ring').setup;
  const found = searched.get('ring')!;
  assert.equal(least, 16);
  assert.equal(oneColor(points), 16);
  assert.equal(found.any, oneColor(points));
  assert.ok(found.split >= least + 1, 'keeping any real line costs at least 1: only the claim is at par');
});

test('boundary: the count is the tested classifier, and sharpness never moves a point across', () => {
  const pts = level('overlap').setup.points;
  let n = 0;
  for (const l of everyLine()) {
    if (n++ % 9973) continue;
    const a = facing(l);
    const c = { angleDeg: (a * 180) / Math.PI, offset: l.cx * SHIFT * Math.cos(a) + l.cy * SHIFT * Math.sin(a), sharpness: 1 };
    const wrong = pts.filter((p) => (classify(c, p.x, p.y) > 0.5 ? 1 : 0) !== p.label).length;
    assert.equal(tally(pts, l).wrong, wrong);
    for (const s of SHARP) for (const p of pts.slice(0, 12)) assert.equal(chance(l, s, p) > 0.5 ? 1 : 0, called(l, p));
  }
  // Sharper means a narrower unsure band and fewer points in it.
  const l = level('overlap').setup.start;
  const counts = SHARP.map((s) => unsure(pts, l, s));
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] <= counts[i - 1]);
  assert.ok(counts[0] > counts[counts.length - 1]);
  assert.ok(Math.abs(chance({ cx: 0, cy: 0, turn: 0 }, 2, { x: band(2), y: 0 }) - 0.8) < 1e-9);
});

test('boundary: the controls: shifting stays on the plane, turning wraps, the end bead points the line', () => {
  const l: Line = { cx: 0, cy: 0, turn: 30 };
  assert.deepEqual(shifted(l, 99, -99), { cx: REACH, cy: -REACH, turn: 30 });
  assert.equal(turned(l, -31).turn, TURNS - 1);
  assert.equal(turned(l, TURNS).turn, 30);
  for (const far of [1, -1] as const) {
    for (const turn of [0, 7, 30, 61, 119]) {
      const at = { cx: 4, cy: -9, turn };
      const end = armEnd(at, far);
      assert.equal(turnToward(at, far, end.x, end.y), turn);
      assert.ok(Math.abs(Math.hypot(end.x - at.cx * SHIFT, end.y - at.cy * SHIFT) - ARM) < 1e-9);
    }
  }
  // Turning half way round swaps which side is which (for a line that passes through no point).
  const pts = level('apart').setup.points;
  const tilted: Line = { cx: 1, cy: 2, turn: 7 };
  const a = tally(pts, tilted);
  const b = tally(pts, turned(tilted, TURNS / 2));
  assert.equal(a.wrong + b.wrong, pts.length);
  assert.equal(a.ones + b.ones, pts.length);
  assert.equal(splits(pts, { cx: REACH, cy: REACH, turn: 15 }), false);
  assert.equal(splits(pts, l), true);
  for (const lv of game.levels) assert.ok(tally(lv.setup.points, lv.setup.start).wrong > lv.setup.fewest, `${lv.id}: the start is not the answer`);
});

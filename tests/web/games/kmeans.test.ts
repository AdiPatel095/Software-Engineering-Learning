import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assign, inertia } from '../../../engine/ml/kmeans.ts';
import game from '../../../web/src/games/kmeans/index.ts';
import { bank, begin, cost, placements, press, settle, shortfall, snap, SPARE, total, type Pt } from '../../../web/src/games/kmeans/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
/** The grid each search uses: finer where there are few centers to place, so every search stays quick. */
const SIDE: Record<number, number> = { 2: 9, 3: 9, 4: 7, 5: 5 };

// Every start on the grid, run to the end: the smallest total reached and the smallest cost.
const searched = new Map<string, { least: number; cheapest: number; fewestPresses: number; from: Pt[] }>();
for (const l of game.levels) {
  for (const k of l.setup.ks) {
    let least = Infinity;
    let cheapest = Infinity;
    let fewestPresses = Infinity;
    let from: Pt[] = [];
    for (const start of placements(k, SIDE[k])) {
      const r = settle(l.setup.points, start);
      const dist = total(l.setup.points, r);
      if (dist < least - 1e-9) {
        least = dist;
        from = r.centers;
      }
      cheapest = Math.min(cheapest, cost(l.setup.points, r, l.setup.best, l.setup.elbow));
      fewestPresses = Math.min(fewestPresses, r.presses);
    }
    searched.set(`${l.id}:${k}`, { least, cheapest, fewestPresses, from });
  }
}

test('kmeans: the best total on each level is the smallest any start on the grid settles at', () => {
  for (const l of game.levels) {
    for (const k of l.setup.ks) {
      const found = searched.get(`${l.id}:${k}`)!;
      assert.ok(Math.abs(found.least - l.setup.best[k]) < 0.001, `${l.id} k=${k}: ${found.least} against ${l.setup.best[k]}`);
    }
  }
});

test('kmeans: par is three presses: no start on the grid costs less, and one that costs exactly that exists', () => {
  for (const l of game.levels) {
    assert.equal(l.par, 3);
    assert.equal(l.fair, l.par + 4);
    for (const k of l.setup.ks) {
      const found = searched.get(`${l.id}:${k}`)!;
      // Nothing settles in fewer than Assign, Move, Assign, and a cost is never under its presses.
      assert.ok(found.fewestPresses >= 3 && found.cheapest >= l.par, `${l.id} k=${k}`);
      if (k !== l.setup.elbow) assert.ok(found.cheapest > l.par, `${l.id}: ${k} centers cannot reach par`);
    }
    // The start that reaches par: the centers of the best arrangement, set down on the tenths a drag snaps to.
    const best = searched.get(`${l.id}:${l.setup.elbow}`)!;
    const r = settle(l.setup.points, best.from.map(snap));
    assert.equal(r.presses, 3, l.id);
    assert.equal(cost(l.setup.points, r, l.setup.best, l.setup.elbow), l.par, l.id);
  }
});

test('kmeans: a press is the tested step, the total never rises, and a run ends on an Assign that changes nothing', () => {
  for (const l of game.levels) {
    const k = l.setup.elbow;
    let r = begin(l.setup.start ?? bank(k));
    assert.equal(total(l.setup.points, r), inertia(l.setup.points, assign(l.setup.points, r.centers), r.centers));
    let last = Infinity;
    while (!r.settled) {
      const was = r;
      r = press(l.setup.points, r);
      assert.equal(r.presses, was.presses + 1);
      assert.notEqual(r.next, was.next);
      const now = total(l.setup.points, r);
      assert.ok(now <= last + 1e-9, `${l.id}: the total rose`);
      last = now;
    }
    assert.equal(r.next, 'move', 'it settles on an Assign');
    assert.ok(r.presses >= 3 && r.presses % 2 === 1);
    assert.deepEqual(press(l.setup.points, r), r);
  }
  assert.equal(shortfall(28.241, 28.241), 0);
  assert.equal(shortfall(98.774, 27.26), 9);
  assert.deepEqual(snap({ x: 1.26, y: -9 }), { x: 1.3, y: -3.4 });
});

test('kmeans: one center in each blob settles in three; centers left in the bank take longer', () => {
  const { points, best } = level('blobs').setup;
  const lazy = settle(points, bank(3));
  assert.ok(lazy.presses > 3);
  assert.equal(shortfall(total(points, lazy), best[3]), 0);
  // The wide blob: its visual middle and the small blobs' middles need a second round.
  const sizes = level('sizes').setup;
  const naive = settle(sizes.points, [{ x: -0.6, y: 0.5 }, { x: 2.3, y: -1.6 }, { x: 2.2, y: 2.2 }]);
  assert.equal(naive.presses, 5);
  // The small blobs end with more than their own twelve points: they took the wide blob's fringe.
  const sizesOf = [0, 1, 2].map((c) => naive.labels!.filter((v) => v === c).length);
  assert.ok(sizesOf[1] > 12 || sizesOf[2] > 12, String(sizesOf));
});

test('kmeans: the bad start sticks at more than three times the best total', () => {
  const { points, best, start } = level('stuck').setup;
  const stuck = settle(points, start!);
  assert.ok(total(points, stuck) > 3 * best[3]);
  assert.ok(cost(points, stuck, best, 3) > level('stuck').fair, 'left as it is, it earns one mark');
  // Two of its centers ended in the same blob (the one on the left).
  assert.equal(stuck.centers.filter((c) => c.x < -1).length, 2);
  // One center dragged into an empty blob before the first press reaches par.
  const fixed = settle(points, [start![0], { x: 1.6, y: 1.3 }, { x: 1.6, y: -1.3 }].map(snap));
  assert.equal(cost(points, fixed, best, 3), 3);
});

test('kmeans: the elbow is at four: the total halves or better up to it and barely moves after', () => {
  const { best, elbow, points } = level('elbow').setup;
  assert.equal(elbow, 4);
  assert.ok(best[3] < best[2] * 0.52 && best[4] < best[3] * 0.5);
  assert.ok(best[5] > best[4] * 0.8 && best[5] < best[4]);
  // Too few centers falls far short of what four reach; a fifth is paid for.
  const three = searched.get('elbow:3')!;
  const five = searched.get('elbow:5')!;
  assert.equal(shortfall(three.least, best[4]), 9);
  assert.ok(three.cheapest >= 3 + 9);
  assert.ok(five.cheapest >= 3 + SPARE);
  assert.ok(five.cheapest > level('elbow').par && three.cheapest > level('elbow').fair);
  assert.equal(points.length, 80);
});

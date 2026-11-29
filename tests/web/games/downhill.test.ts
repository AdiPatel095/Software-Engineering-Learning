import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SURFACES } from '../../../engine/ml/descent.ts';
import game from '../../../web/src/games/downhill/index.ts';
import { begin, fewest, flatElsewhere, height, landing, lowest, RATES, reading, reseat, REST, settled, slope, steady, step, type Move, type State } from '../../../web/src/games/downhill/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
const rates = (line: Move[]) => line.map((m) => ('rate' in m ? m.rate : NaN));
const hasSeat = (line: Move[]) => line.some((m) => 'seat' in m);

test('downhill: every par is the fewest moves over every sequence of step sizes and seats', () => {
  for (const l of game.levels) {
    // `fewest` tries every sequence one move longer at a time, so nothing shorter than what it returns works.
    const found = fewest(l.setup, l.par + 1);
    assert.ok(found, `${l.id}: no way to settle`);
    assert.equal(found.moves, l.par, l.id);
    assert.equal(fewest(l.setup, l.par - 1), null, `${l.id}: nothing shorter`);
    assert.equal(l.fair, Math.ceil(l.par * 1.5), l.id);
    // Replaying a best line move by move ends at rest at the lowest point, on its last move and not before.
    for (const line of found.lines) {
      let s = begin(l.setup);
      line.forEach((m, i) => {
        const next = 'rate' in m ? step(l.setup, s, m.rate) : reseat(s, m.seat);
        assert.equal('rate' in m && settled(l.setup, s, next), i === line.length - 1, l.id);
        s = next;
      });
      assert.ok(Math.abs(s.w - lowest(l.setup)) <= 0.05, l.id);
    }
  }
});

test('downhill: a step moves by step size times the reading, downhill, and stops at the walls', () => {
  const c = level('wide').setup;
  const s = begin(c);
  assert.ok(Math.abs(slope(c, s.w) - 0.1 * 2 * (s.w - 1)) < 1e-12);
  assert.ok(Math.abs(landing(c, s, 2) - (s.w - 2 * reading(c, s))) < 1e-12);
  assert.ok(height(c, landing(c, s, 2)) < height(c, s.w));
  const steep = level('narrow').setup;
  const [lo, hi] = SURFACES[steep.surface].domain;
  assert.equal(landing(steep, begin(steep), 3), lo);
  assert.equal(landing(steep, { w: lo, k: 1 }, 3), hi);
  // A seat costs a move but takes no reading.
  assert.deepEqual(reseat({ w: 3.1, k: 2 }, -1), { w: -1, k: 2 });
});

test('downhill: coming to rest means a short last step inside the target', () => {
  const c = level('wide').setup;
  const at = (w: number): State => ({ w, k: 0 });
  assert.equal(settled(c, at(1.08), at(1.04)), true);
  assert.equal(settled(c, at(1.3), at(1.04)), false, 'a long hop that lands at the bottom has not come to rest');
  assert.equal(settled(c, at(1.3), at(1.2)), false);
  assert.equal(REST, 0.1);
});

test('downhill: a wide bowl crawls on small steps', () => {
  const c = level('wide').setup;
  assert.equal(steady(c, 0.1, 1000), 224);
  assert.equal(steady(c, 3, 100), 5);
  const best = fewest(c, 5)!;
  assert.deepEqual(best.lines.map(rates), [[3, 3, 3, 3, 3]]);
  assert.equal(RATES[c.rate], 0.1);
});

test('downhill: a narrow bowl throws large steps up the far wall', () => {
  const c = level('narrow').setup;
  const s = begin(c);
  assert.equal(RATES[c.rate], 3);
  assert.ok(height(c, landing(c, s, 3)) > height(c, s.w) * 3, 'the first big step climbs');
  for (const rate of [0.5, 1, 2, 3]) assert.equal(steady(c, rate, 500), null, `${rate} never settles`);
  assert.equal(steady(c, 0.2, 100), 3);
  assert.deepEqual(fewest(c, 3)!.lines.map(rates), [[0.2, 0.2, 0.2]]);
});

test('downhill: careful steps settle in the wrong dip; a long step or a fresh start reaches the deep one', () => {
  const c = level('dips').setup;
  for (const rate of [0.1, 0.2]) {
    assert.equal(steady(c, rate, 500), null);
    let s = begin(c);
    for (let i = 0; i < 500; i++) s = step(c, s, rate);
    assert.ok(Math.abs(s.w - 1.87) < 0.02, 'it rests in the shallow dip');
    assert.ok(flatElsewhere(c, s.w));
    assert.ok(height(c, s.w) > height(c, lowest(c)) + 1);
  }
  assert.equal(flatElsewhere(c, lowest(c)), false);
  assert.equal(flatElsewhere(c, c.start), false);
  const best = fewest(c, 3)!;
  // Every best line either opens with a step long enough to clear the hump or starts again from a seat.
  for (const line of best.lines) assert.ok(hasSeat(line) || rates(line)[0] >= 1, JSON.stringify(line));
  assert.ok(best.lines.some(hasSeat) && best.lines.some((l) => !hasSeat(l)), 'both ways are at par');
  // Not every seat helps: the one on the near side of the hump rolls back into the shallow dip.
  let s = reseat(begin(c), 0.9);
  for (let i = 0; i < 300; i++) s = step(c, s, 0.1);
  assert.ok(Math.abs(s.w - 1.87) < 0.02);
});

test('downhill: with noisy readings the steps must shrink', () => {
  const c = level('noisy').setup;
  const s = begin(c);
  assert.ok(Math.abs(Math.abs(reading(c, s) - slope(c, s.w)) - 0.4) < 1e-12);
  assert.equal(reading(c, { w: 1, k: 0 }), 0.4);
  assert.equal(reading(c, { w: 1, k: 1 }), -0.4);
  for (const rate of [0.5, 1, 2, 3]) assert.equal(steady(c, rate, 1000), null, `${rate} hops round the bottom for good`);
  assert.equal(steady(c, 0.1, 1000), 40);
  const best = fewest(c, 3)!;
  assert.deepEqual(best.lines.map(rates), [[1, 0.5, 0.1]]);
});

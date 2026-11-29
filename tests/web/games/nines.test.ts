import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/nines/index.ts';
import { availability, cheapest, downtime, minutesDown, percent, priceOf, reaches, SCALE, spent, stage, type Path } from '../../../web/src/games/nines/logic.ts';

const D = BigInt(SCALE);

/** A path's availability as an exact fraction, and whether it meets the target, with no rounding anywhere. */
function exact(path: Path, doubled: boolean[]) {
  let num = 1n;
  let den = 1n;
  path.parts.forEach((part, i) => {
    const u = BigInt(part.down);
    if (!doubled[i]) {
      num *= D - u;
      den *= D;
      return;
    }
    num *= D * D - u * u;
    den *= D * D;
    if (path.failover) {
      num *= D - BigInt(path.failover.down);
      den *= D;
    }
  });
  return { num, den, meets: num * D >= (D - BigInt(path.target)) * den };
}

const designs = (k: number) => Array.from({ length: 1 << k }, (_, mask) => Array.from({ length: k }, (_, i) => (mask & (1 << i)) !== 0));

test('nines: a row multiplies and a pair fails only when both copies fail', () => {
  const path: Path = { parts: [{ name: 'a', down: 1000, price: 1 }, { name: 'b', down: 1000, price: 1 }], target: 100 };
  assert.ok(Math.abs(availability(path, [false, false]) - 0.9801) < 1e-12);
  assert.ok(Math.abs(stage(path, 0, true) - 0.9999) < 1e-12);
  assert.ok(Math.abs(availability(path, [true, true]) - 0.9999 ** 2) < 1e-12);
  // The curriculum's example: gateway 99.99%, service 99.95%, database 99.95% make about 99.89%.
  const chain: Path = { parts: [{ name: 'g', down: 10, price: 1 }, { name: 's', down: 50, price: 1 }, { name: 'd', down: 50, price: 1 }], target: 10 };
  assert.equal(percent(availability(chain, [false, false, false])), '99.89%');
  assert.equal(reaches(chain, [false, false, false]), false);
});

test('nines: the downtime table an interviewer expects', () => {
  assert.equal(downtime(0.999), '8 h 46 min');
  assert.equal(downtime(0.9999), '53 min');
  assert.equal(downtime(0.9995), '4 h 23 min');
  assert.equal(downtime(0.99), '3 days 16 h');
  assert.ok(Math.abs(minutesDown(0.999) / 60 - 8.76) < 1e-9);
  assert.ok(Math.abs(minutesDown(0.9999) - 52.56) < 1e-9);
  assert.equal(percent(0.99949), '99.94%', 'a figure is cut, never rounded up to a target it has not reached');
  assert.equal(percent(0.999), '99.9%');
});

test('nines: every level has par 0: the cheapest design is found by trying every choice of parts, in exact arithmetic', () => {
  for (const level of game.levels) {
    const path = level.setup;
    const all = designs(path.parts.length);
    let min = Infinity;
    const winners: boolean[][] = [];
    for (const doubled of all) {
      const truth = exact(path, doubled);
      assert.equal(reaches(path, doubled), truth.meets, `${level.id}: the board agrees with exact arithmetic on ${doubled}`);
      if (!truth.meets) continue;
      const cost = doubled.reduce((sum, on, i) => sum + (on ? path.parts[i].price + (path.failover?.price ?? 0) : 0), 0);
      assert.equal(spent(path, doubled), cost);
      if (cost < min) {
        min = cost;
        winners.length = 0;
      }
      if (cost === min) winners.push(doubled);
    }
    const found = cheapest(path);
    assert.equal(found.cost, min, level.id);
    assert.deepEqual(found.designs, winners, level.id);
    assert.equal(winners.length, 1, `${level.id}: one cheapest design`);
    // Cost is beads spent beyond the cheapest design, so that design scores exactly par.
    assert.equal(spent(path, winners[0]) - found.cost, level.par);
    assert.equal(level.par, 0);
    // The path as it starts does not meet the target: there is something to do.
    assert.equal(exact(path, path.parts.map(() => false)).meets, false, level.id);
  }
});

test('nines: each level is won where its lesson says', () => {
  const [two, weakest, cheap, failover] = game.levels.map((l) => ({ path: l.setup, best: cheapest(l.setup).designs[0], level: l }));
  // Two 99% parts need both doubled.
  assert.deepEqual(two.best, [true, true]);
  // Four parts: only the weakest link.
  assert.deepEqual(weakest.best, weakest.path.parts.map((p) => p.down === 1000));
  assert.equal(weakest.best.filter(Boolean).length, 1);
  // Five parts: the expensive strong part is left alone, the cheap weak ones are doubled.
  const dear = cheap.path.parts.findIndex((p) => p.price === Math.max(...cheap.path.parts.map((q) => q.price)));
  assert.equal(cheap.best[dear], false);
  assert.deepEqual(cheap.best, cheap.path.parts.map((p) => p.down >= 50));
  // The failover: doubling the strongest part makes that place in the row worse, not better.
  const strong = failover.path.parts.findIndex((p) => p.down === 10);
  assert.ok(stage(failover.path, strong, true) < stage(failover.path, strong, false));
  assert.equal(failover.best[strong], false);
  // And no pair can be better than its failover.
  failover.path.parts.forEach((_, i) => assert.ok(stage(failover.path, i, true) <= 1 - failover.path.failover!.down / SCALE));
  // Adding the strong part to the cheapest design drops it below the target.
  const worse = failover.best.map((on, i) => on || i === strong);
  assert.equal(reaches(failover.path, worse), false);
  // There is a fair design and a poor one on every level past the first: the scoring has room.
  for (const { path, level } of [weakest, cheap, failover]) {
    const over = designs(path.parts.length).filter((d) => reaches(path, d)).map((d) => spent(path, d) - cheapest(path).cost);
    assert.ok(over.some((c) => c > level.fair), level.id);
    assert.equal(priceOf(path, 0), path.parts[0].price + (path.failover?.price ?? 0));
  }
});

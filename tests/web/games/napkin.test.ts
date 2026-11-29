import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/napkin/index.ts';
import { bestCost, bytes, DIALS, doublings, estimate, product, ratio, reference, say, sensible, show, valueOf, ZEROS, type Dial, type Factor } from '../../../web/src/games/napkin/logic.ts';

/** The 1-2-5 value nearest a number, by ratio. */
function nearest(n: number): Dial {
  return DIALS.reduce((best, d) => (ratio(valueOf(d), n) < ratio(valueOf(best), n) ? d : best));
}

test('napkin: doublings off: none within a factor of two, one within four, and so on, the same above and below', () => {
  assert.equal(doublings(100, 100), 0);
  assert.equal(doublings(199, 100), 0);
  assert.equal(doublings(200, 100), 0, 'exactly twice is still within a factor of two');
  assert.equal(doublings(201, 100), 1);
  assert.equal(doublings(400, 100), 1);
  assert.equal(doublings(401, 100), 2);
  assert.equal(doublings(1000, 100), 3);
  for (const k of [1.3, 2.5, 7, 64]) assert.equal(doublings(100 * k, 100), doublings(100 / k, 100));
});

test('napkin: a chain multiplies and divides, and a rod is a digit and its zeros', () => {
  const chain: Factor[] = [{ name: 'a', ref: 6, range: [6, 6] }, { name: 'b', ref: 4, range: [4, 4] }, { name: 'c', ref: 3, range: [3, 3], divide: true }];
  assert.equal(reference(chain), 8);
  assert.equal(product(chain, [5, 2, 10]), 1);
  assert.equal(estimate(chain, [{ digit: 5, zeros: 1 }, { digit: 2, zeros: 0 }, { digit: 1, zeros: 2 }]), 1);
  assert.equal(DIALS.length, 3 * (ZEROS + 1));
  assert.equal(valueOf({ digit: 2, zeros: 8 }), 200_000_000);
});

test('napkin: the references are the numbers the curriculum works out', () => {
  const ref = Object.fromEntries(game.levels.map((l) => [l.id, reference(l.setup.factors)]));
  // 200 million people reading 100 posts a day: about 200,000 a second (231,481 with 86,400 seconds).
  assert.equal(Math.round(ref.reads), 231_481);
  assert.equal(doublings(200_000, ref.reads), 0);
  // 4 x 10^8 posts of 300 bytes for 365 days: about 44 TB.
  assert.equal(bytes(ref.storage), '43.8 TB');
  assert.equal(bytes(ref.bandwidth), '69.4 MB');
  assert.equal(bytes(ref.cache), '24 GB');
  assert.equal(ref.nodes, 6);
  // The facts on the board.
  assert.equal(Math.round(1_000_000 / 86_400), 12);
  assert.equal(doublings(100_000, 86_400), 0);
});

test('napkin: every level can be answered with no doubling off, by sensible rounding, and nothing does better than none', () => {
  for (const level of game.levels) {
    const { factors } = level.setup;
    assert.equal(level.par, 0);
    assert.equal(level.fair, 1);
    assert.equal(bestCost(factors), level.par, level.id);
    for (const f of factors) {
      assert.ok(f.ref >= f.range[0] && f.ref <= f.range[1], `${level.id}: ${f.name} is inside its own range`);
      assert.ok(DIALS.some((d) => sensible(f, d)), `${level.id}: ${f.name} can be set sensibly`);
    }
    // Rounding every factor to its nearest 1-2-5 value is never worse than fair.
    const rounded = factors.map((f) => nearest(f.ref));
    assert.ok(rounded.every((d, i) => sensible(factors[i], d)), level.id);
    assert.ok(doublings(estimate(factors, rounded), reference(factors)) <= level.fair, level.id);
    // And a slip of one zero is always caught: it costs at least two doublings.
    const slipped = rounded.map((d, i) => (i === 0 ? { ...d, zeros: d.zeros - 1 } : d));
    assert.ok(doublings(estimate(factors, slipped), reference(factors)) >= 2, level.id);
  }
});

test('napkin: rounding both loose factors the same way costs a doubling in the storage level', () => {
  const { factors } = game.levels.find((l) => l.id === 'storage')!.setup;
  const at = (post: Dial, days: Dial) => doublings(estimate(factors, [{ digit: 2, zeros: 8 }, { digit: 2, zeros: 0 }, post, days]), reference(factors));
  const two: Dial = { digit: 2, zeros: 2 };
  const five: Dial = { digit: 5, zeros: 2 };
  assert.equal(at(two, five), 0);
  assert.equal(at(five, two), 0);
  assert.equal(at(five, five), 1);
  assert.equal(at(two, two), 1);
});

test('napkin: numbers are said in their unit', () => {
  assert.equal(say(200_000_000), '200 million');
  assert.equal(say(100_000), '100,000');
  assert.equal(say(5_000_000_000), '5 billion');
  assert.equal(bytes(4e13), '40 TB');
  assert.equal(bytes(300), '300 bytes');
  assert.equal(bytes(2.4e10), '24 GB');
  assert.equal(show(200_000, 'a second'), '200,000 a second');
  assert.equal(show(4e7, 'bytes a second'), '40 MB a second');
  assert.equal(show(6, 'nodes'), '6 nodes');
  assert.equal(show(1, 'nodes'), '1 node');
});

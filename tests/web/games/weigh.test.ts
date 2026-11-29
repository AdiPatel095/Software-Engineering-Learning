import assert from 'node:assert/strict';
import { test } from 'node:test';

import { floorFor, ladder, mergeWorst, order, possible, split, start, weigh, type State } from '../../../web/src/games/weigh/logic.ts';

test('weigh: starts with every order possible and each bead able to take any rank', () => {
  const s = start(5);
  assert.equal(possible(s), 120);
  assert.deepEqual(ladder(s, 2), [true, true, true, true, true]);
  assert.deepEqual(split(s, 0, 1), [60, 60]);
});

test('weigh: the scale keeps the larger side and never contradicts itself', () => {
  let s = start(4);
  const first = weigh(s, 0, 1);
  assert.equal(first.learned, true);
  assert.equal(possible(first.state), 12);
  // Asking again teaches nothing and gives the same answer.
  const again = weigh(first.state, 1, 0);
  assert.equal(again.learned, false);
  assert.equal(again.lighter, first.lighter);
  assert.equal(possible(again.state), 12);
  s = first.state;
  for (const p of s.alive) assert.ok(p[first.lighter] < p[first.lighter === 0 ? 1 : 0]);
});

test('weigh: floors and merge sort worst cases', () => {
  assert.deepEqual([3, 4, 5, 6, 7].map(floorFor), [3, 5, 7, 10, 13]);
  assert.deepEqual([3, 4, 5, 6, 7, 8].map(mergeWorst), [3, 5, 8, 11, 14, 17]);
});

// Binary insertion: place each bead into the sorted run by halving. It can never beat the floor against
// this scale, and the run always ends with exactly one order left.
function binaryInsertion(n: number) {
  let s: State = start(n);
  let cost = 0;
  const sorted: number[] = [0];
  for (let b = 1; b < n; b++) {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const r = weigh(s, b, sorted[mid]);
      s = r.state;
      cost++;
      if (r.lighter === b) hi = mid;
      else lo = mid + 1;
    }
    sorted.splice(lo, 0, b);
  }
  return { s, cost, sorted };
}

test('weigh: no method beats the floor, and a full sort leaves exactly one order', () => {
  for (const n of [3, 4, 5, 6, 7]) {
    const { s, cost, sorted } = binaryInsertion(n);
    assert.equal(possible(s), 1);
    assert.deepEqual(order(s), sorted);
    assert.ok(cost >= floorFor(n), `n=${n}: ${cost} weighings is under the floor ${floorFor(n)}`);
  }
});

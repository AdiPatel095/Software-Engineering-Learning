import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/pyramid/index.ts';
import { apply, asks, broken, done, kids, parent, play, start, textbook, type Move, type Setup, type State } from '../../../web/src/games/pyramid/logic.ts';

const key = (s: State) => `${s.at}|${s.loose}|${s.heap.join()}`;

/** Every move that is open in a state, with wrong calls left out: they cost a trade and change nothing. */
function moves(setup: Setup, s: State): Move[] {
  if (s.loose !== null) return [parent(s.loose), ...kids(s.loose, s.heap.length)].filter((i) => i >= 0).map((i) => ({ type: 'trade', with: i }));
  return [{ type: 'next' }, { type: 'pass' }, { type: 'put' }];
}

// Search every line of play, cheapest first: the fewest trades that finish the script with the pyramid in
// order. Operations are free and trades cost 1, so states are kept in buckets by cost.
function fewest(setup: Setup): number {
  const best = new Map<string, number>([[key(start(setup)), 0]]);
  const buckets: State[][] = [[start(setup)]];
  for (let cost = 0; cost < buckets.length; cost++) {
    const bucket = buckets[cost] ?? [];
    for (let i = 0; i < bucket.length; i++) {
      const s = bucket[i];
      if (best.get(key(s)) !== cost) continue;
      if (done(setup, s)) return cost;
      for (const m of moves(setup, s)) {
        const r = apply(setup, s, m);
        if (!r.ok) continue;
        const total = cost + r.cost;
        if ((best.get(key(r.state)) ?? Infinity) <= total) continue;
        best.set(key(r.state), total);
        (buckets[total] ??= []).push(r.state);
      }
    }
  }
  return -1;
}

test('pyramid: the count is of parents larger than a child, and seats are an array', () => {
  assert.equal(broken([1, 3, 2, 7, 4, 5, 6]), 0);
  assert.equal(broken([6, 3, 2, 7, 4, 5]), 1);
  assert.equal(broken([9, 8, 7, 6, 5, 4, 3]), 3);
  assert.deepEqual([parent(0), parent(1), parent(2), parent(6)], [-1, 0, 0, 2]);
  assert.deepEqual([kids(0, 7), kids(2, 6), kids(3, 7)], [[1, 2], [5], []]);
});

test('pyramid: an add lands in the next free seat and only the loose bead trades', () => {
  const setup: Setup = { start: [3, 6, 4, 9], ops: [5, 8] };
  let s = start(setup);
  // Nothing is loose in a pyramid that is in order.
  assert.deepEqual(apply(setup, s, { type: 'trade', with: 0 }), { state: s, ok: false, cost: 0 });
  s = apply(setup, s, { type: 'next' }).state;
  assert.deepEqual([s.heap, s.loose], [[3, 6, 4, 9, 5], 4]);
  // The next operation waits, and a bead that is not next to the loose one cannot trade with it.
  assert.equal(asks(setup, s), null);
  assert.equal(apply(setup, s, { type: 'next' }).ok, false);
  assert.equal(apply(setup, s, { type: 'trade', with: 2 }).ok, false);
  const up = apply(setup, s, { type: 'trade', with: 1 });
  assert.deepEqual([up.state.heap, up.state.loose, up.cost], [[3, 5, 4, 9, 6], null, 1]);
  // A bead larger than its parent needs no trade at all.
  const stay = apply(setup, up.state, { type: 'next' });
  assert.deepEqual([stay.state.heap, stay.state.loose, stay.cost], [[3, 5, 4, 9, 6, 8], null, 0]);
  assert.ok(done(setup, stay.state));
});

test('pyramid: a take lifts the last bead to the top, and the larger child is the wrong one to bring up', () => {
  const setup: Setup = { start: [1, 3, 2, 7, 4, 5, 6], ops: ['take'] };
  const s = apply(setup, start(setup), { type: 'next' }).state;
  assert.deepEqual([s.heap, s.loose, s.gone, broken(s.heap)], [[6, 3, 2, 7, 4, 5], 0, [1], 1]);
  // Bringing up the 3 leaves it above the 2: two parents are now out of order, and it has to be undone.
  const wrong = apply(setup, s, { type: 'trade', with: 1 }).state;
  assert.equal(broken(wrong.heap), 2);
  assert.deepEqual(apply(setup, wrong, { type: 'trade', with: 0 }).state.heap, s.heap);
  const right = apply(setup, s, { type: 'trade', with: 2 }).state;
  assert.equal(broken(right.heap), 1);
  assert.deepEqual(apply(setup, right, { type: 'trade', with: 5 }).state, { heap: [2, 3, 5, 7, 4, 6], loose: null, at: 1, gone: [1] });
});

test('pyramid: a full pyramid makes each newcomer a call, and the wrong call is refused for 1', () => {
  const setup: Setup = { start: [5, 9, 7], ops: [2, 11], keep: 3 };
  const s = start(setup);
  assert.equal(asks(setup, s), 'choose');
  assert.equal(apply(setup, s, { type: 'next' }).ok, false);
  assert.deepEqual(apply(setup, s, { type: 'put' }), { state: s, ok: false, cost: 1 });
  const passed = apply(setup, s, { type: 'pass' });
  assert.deepEqual([passed.state.heap, passed.state.gone, passed.cost], [[5, 9, 7], [2], 0]);
  assert.deepEqual(apply(setup, passed.state, { type: 'pass' }), { state: passed.state, ok: false, cost: 1 });
  const put = apply(setup, passed.state, { type: 'put' }).state;
  assert.deepEqual([put.heap, put.gone, put.loose], [[11, 9, 7], [2, 5], 0]);
});

test('pyramid: every operation has exactly one arrangement that is in order, the one the textbook sift reaches', () => {
  for (const level of game.levels) {
    const setup = level.setup;
    let s = start(setup);
    while (!done(setup, s)) {
      if (s.loose !== null) {
        // Walk the loose bead everywhere it can go: only one place leaves the pyramid in order.
        const seen = new Map([[key(s), s]]);
        const ends: State[] = [];
        for (const at of seen.values()) {
          for (const m of moves(setup, at)) {
            const r = apply(setup, at, m);
            if (!r.ok) continue;
            if (r.state.loose === null) ends.push(r.state);
            else if (!seen.has(key(r.state))) seen.set(key(r.state), r.state);
          }
        }
        let settled = s;
        while (settled.loose !== null) settled = apply(setup, settled, textbook(setup, settled)).state;
        assert.equal(new Set(ends.map((e) => e.heap.join())).size, 1, level.id);
        assert.equal(ends[0].heap.join(), settled.heap.join(), level.id);
        s = settled;
      } else s = apply(setup, s, textbook(setup, s)).state;
    }
  }
});

test('pyramid: every level starts in order with beads that all differ, and its par is the fewest trades there are', () => {
  for (const level of game.levels) {
    const setup = level.setup;
    const beads = [...setup.start, ...setup.ops.filter((op) => op !== 'take')];
    assert.equal(new Set(beads).size, beads.length, `${level.id}: beads differ`);
    assert.equal(broken(setup.start), 0, `${level.id}: starts in order`);
    const played = play(setup);
    assert.equal(played.trades, level.par, level.id);
    assert.equal(fewest(setup), level.par, level.id);
    assert.equal(level.fair, level.par + 2, level.id);
    assert.equal(broken(played.state.heap), 0, level.id);
    assert.ok(played.most <= 15, `${level.id}: the board draws fifteen seats at most`);
  }
  assert.deepEqual(game.levels.map((l) => l.par), [3, 4, 7, 14, 4]);
});

test('pyramid: the last level ends holding the three largest, having held no more than three', () => {
  const setup = game.levels.at(-1)!.setup;
  const played = play(setup);
  const largest = [...setup.ops as number[]].sort((a, b) => b - a).slice(0, 3);
  assert.deepEqual([...played.state.heap].sort((a, b) => b - a), largest);
  assert.equal(played.most, 3);
  assert.equal(played.state.gone.length, setup.ops.length - 3);
});

test('pyramid: on a full pyramid of n beads no add or take costs more than its height', () => {
  for (const n of [3, 7, 15, 31]) {
    const full = Array.from({ length: n }, (_, i) => i + 2);
    const height = Math.floor(Math.log2(n));
    // The worst add is a new smallest into the next row; the worst take sinks the last bead to the bottom.
    assert.equal(play({ start: full.slice(0, -1), ops: [1] }).trades, height);
    assert.ok(play({ start: full, ops: ['take'] }).trades <= height);
    assert.ok(play({ start: full, ops: ['take'] }).trades >= height - 1);
  }
});

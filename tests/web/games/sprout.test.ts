import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/sprout/index.ts';
import { cost, depth, empty, fewest, found, go, grow, inOrder, lookups, middles, next, packed, plant, read, reading, search, seek, size, sorted, turn } from '../../../web/src/games/sprout/logic.ts';

const planting = game.levels.filter((l) => l.setup.mode === 'plant');
const finding = game.levels.filter((l) => l.setup.mode === 'find');
const ordering = game.levels.filter((l) => l.setup.mode === 'order');

/** Every order of the beads 1..n. */
function* orders(n: number): Generator<number[]> {
  const p = sorted(n);
  const c = Array.from({ length: n }, () => 0);
  yield [...p];
  for (let i = 0; i < n; ) {
    if (c[i] < i) {
      const k = i % 2 === 0 ? 0 : c[i];
      [p[k], p[i]] = [p[i], p[k]];
      yield [...p];
      c[i]++;
      i = 0;
    } else c[i++] = 0;
  }
}

test('sprout: a bead walks down, left of anything larger and right of anything smaller', () => {
  let t = empty();
  const first = plant(t, 4);
  assert.deepEqual(first.compared, [], 'the first bead meets nothing: it is the top');
  t = first.tree;
  const second = plant(t, 2);
  assert.deepEqual(second.compared, [4]);
  t = second.tree;
  assert.equal(t.nodes[4].left, 2);
  const third = plant(t, 3);
  assert.deepEqual(third.compared, [4, 2], 'a step for every bead it is compared with');
  t = third.tree;
  assert.equal(t.nodes[2].right, 3);
  assert.equal(t.nodes[3].depth, 2);
  assert.equal(depth(t), 2);
  assert.equal(size(t), 3);
  assert.equal(plant(t, 3).tree, t, 'a bead is planted once');
  assert.deepEqual(inOrder(t), [2, 3, 4]);
  assert.equal(cost([4, 2, 3]), 0 + 1 + 2);
});

test('sprout: sorted order grows a line, middle first grows a bushy tree', () => {
  for (const n of [3, 7, 15]) {
    const line = grow(sorted(n));
    assert.equal(depth(line), n - 1);
    assert.equal(cost(sorted(n)), (n * (n - 1)) / 2);
    const bushy = grow(middles(n));
    assert.equal(depth(bushy), Math.log2(n + 1) - 1);
    assert.deepEqual(inOrder(line), sorted(n));
    assert.deepEqual(inOrder(bushy), sorted(n), 'whatever the shape, in order reads it back sorted');
    assert.deepEqual([...middles(n)].sort((a, b) => a - b), sorted(n));
  }
  assert.deepEqual(middles(7), [4, 2, 6, 1, 3, 5, 7]);
});

test('sprout: planting levels have the fewest steps any order gives as their par', () => {
  assert.deepEqual(planting.map((l) => (l.setup.mode === 'plant' ? l.setup.n : 0)), [3, 7, 15]);
  // Seven or fewer: every order of the beads is planted and counted.
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    let least = Infinity;
    let most = 0;
    let count = 0;
    for (const order of orders(n)) {
      const steps = cost(order);
      least = Math.min(least, steps);
      most = Math.max(most, steps);
      count++;
    }
    assert.equal(count, [1, 1, 2, 6, 24, 120, 720, 5040][n]);
    assert.equal(least, fewest(n), `${n} beads: the search over every shape agrees with the search over every order`);
    assert.equal(least, packed(n), `${n} beads: and with the formula`);
    assert.equal(cost(middles(n)), least, `${n} beads: middle first reaches it`);
    assert.equal(most, (n * (n - 1)) / 2, `${n} beads: nothing is worse than sorted order`);
  }
  // Fifteen: every shape a search tree can take (any shape is some order's tree), and the formula.
  assert.equal(fewest(15), 34);
  assert.equal(packed(15), 34);
  assert.equal(cost(middles(15)), 34);
  assert.equal(cost(sorted(15)), 105);
  for (const l of planting) {
    if (l.setup.mode !== 'plant') continue;
    assert.equal(l.par, fewest(l.setup.n), l.id);
    assert.equal(l.par, cost(middles(l.setup.n)), `${l.id}: par can be reached`);
    assert.equal(l.fair, Math.ceil(l.par * 1.3), l.id);
    assert.ok(cost(sorted(l.setup.n)) >= l.fair, `${l.id}: sorted order costs at least fair`);
    assert.equal(l.n, l.setup.n);
  }
  assert.deepEqual(planting.map((l) => l.par), [2, 10, 34]);
});

test('sprout: a lookup walks from the top to the bead, a step a level', () => {
  const t = grow(middles(7));
  assert.deepEqual(seek(t, 5), [4, 6, 5]);
  assert.deepEqual(seek(t, 4), [4]);
  assert.deepEqual(seek(t, 9), [], 'not in the tree');
  assert.equal(turn(4, 5), 'right');
  assert.equal(turn(6, 5), 'left');
  assert.equal(turn(5, 5), 'here');
  let s = search(t);
  const wanted = [5, 1];
  const wrong = go(t, wanted, s, 'left');
  assert.deepEqual([wrong.moved, wrong.search.on, wrong.search.steps, wrong.search.wrong], [false, 4, 1, 1], 'a wrong turn is refused and still costs a step');
  s = go(t, wanted, wrong.search, 'right').search;
  s = go(t, wanted, s, 'left').search;
  assert.ok(found(wanted, s));
  assert.equal(go(t, wanted, s, 'left').search, s, 'nothing to walk once it is found');
  s = next(t, s);
  assert.deepEqual([s.at, s.on], [1, 4], 'the next lookup starts from the top');
  s = go(t, wanted, go(t, wanted, s, 'left').search, 'left').search;
  assert.ok(found(wanted, s));
  assert.equal(next(t, s).at, 2);
  assert.equal(s.steps, 1 + 2 + 2);
});

test('sprout: the same lookups cost the line its length and the bushy tree its depth', () => {
  assert.equal(finding.length, 2);
  const [line, bushy] = finding.map((l) => (l.setup.mode === 'find' ? l.setup : null)!);
  assert.deepEqual(line.wanted, bushy.wanted, 'the same three beads are looked up in both');
  assert.deepEqual([...line.planted].sort((a, b) => a - b), [...bushy.planted].sort((a, b) => a - b), 'in the same seven');
  assert.equal(depth(grow(line.planted)), 6);
  assert.equal(depth(grow(bushy.planted)), 2);
  for (const l of finding) {
    if (l.setup.mode !== 'find') continue;
    const t = grow(l.setup.planted);
    assert.equal(l.par, lookups(t, l.setup.wanted), `${l.id}: par is how deep the wanted beads sit`);
    // Walked a turn at a time with no wrong turn, it costs exactly that; there is no other way down.
    let s = search(t);
    while (s.at < l.setup.wanted.length) {
      if (found(l.setup.wanted, s)) s = next(t, s);
      else {
        const way = turn(s.on, l.setup.wanted[s.at]);
        assert.notEqual(way, 'here');
        const r = go(t, l.setup.wanted, s, way as 'left' | 'right');
        assert.ok(r.moved);
        s = r.search;
      }
    }
    assert.deepEqual([s.steps, s.wrong], [l.par, 0], l.id);
    assert.ok(l.setup.wanted.every((v) => seek(t, v).length > 1), `${l.id}: no lookup is for the top bead`);
  }
  assert.deepEqual(finding.map((l) => l.par), [15, 5]);
});

test('sprout: in order is left branch, bead, right branch, and the drawing is not to be trusted', () => {
  assert.equal(ordering.length, 1);
  const l = ordering[0];
  if (l.setup.mode !== 'order') throw new Error('not an order level');
  const { planted, at } = l.setup;
  const t = grow(planted);
  const n = planted.length;
  assert.deepEqual(inOrder(t), sorted(n));
  assert.equal(l.par, n, 'one tap a bead');
  // The drawing is an honest tree: a left child is drawn to the left of its bead, a right child to the right, each a level down.
  for (const node of Object.values(t.nodes)) {
    assert.equal(at[node.value][1], node.depth, `bead ${node.value} is drawn at its depth`);
    if (node.left !== null) assert.ok(at[node.left][0] < at[node.value][0]);
    if (node.right !== null) assert.ok(at[node.right][0] > at[node.value][0]);
  }
  assert.equal(new Set(Object.values(at).map(([x, y]) => `${x},${y}`)).size, n, 'no two beads are drawn in one place');
  // But reading it across the page, column by column, is not the sorted order.
  const across = [...planted].sort((a, b) => at[a][0] - at[b][0] || at[a][1] - at[b][1]);
  assert.notDeepEqual(across, sorted(n));
  let r = reading();
  for (const value of across) r = read(t, r, value).reading;
  assert.ok(r.wrong >= 2, 'tapping across the page wastes taps');
  // Tapped in order: nine taps, none wrong. Every bead needs a tap, so nothing beats that.
  r = reading();
  for (const value of inOrder(t)) {
    const result = read(t, r, value);
    assert.ok(result.right);
    r = result.reading;
  }
  assert.deepEqual([r.read, r.steps, r.wrong], [sorted(n), n, 0]);
  const early = read(t, reading(), 2);
  assert.deepEqual([early.right, early.reading.steps, early.reading.wrong, early.reading.read], [false, 1, 1, []], 'a wrong tap costs a step and reads nothing');
  assert.equal(read(t, r, 3).reading, r, 'a bead already read is not read again');
});

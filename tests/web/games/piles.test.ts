import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rng } from '../../../web/src/games/kit/rng.ts';
import game from '../../../web/src/games/piles/index.ts';
import { done, greedy, layout, leastStill, merge, smallestTwo, start, type State } from '../../../web/src/games/piles/logic.ts';

// Every order of merging, by exhaustive search. What is left to pay depends only on which sizes are standing,
// so each set of sizes is solved once.
function fewest(sizes: number[], memo = new Map<string, number>()): number {
  if (sizes.length <= 1) return 0;
  const sorted = [...sizes].sort((x, y) => x - y);
  const key = sorted.join();
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = Infinity;
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const merged = sorted[i] + sorted[j];
      best = Math.min(best, merged + fewest([...sorted.filter((_, k) => k !== i && k !== j), merged], memo));
    }
  }
  memo.set(key, best);
  return best;
}

// The same search without the shortcut, for the small levels: walk every sequence of merges there is.
function everyOrder(sizes: number[]): { best: number; orders: number } {
  if (sizes.length === 1) return { best: 0, orders: 1 };
  let best = Infinity;
  let orders = 0;
  for (let i = 0; i < sizes.length; i++) {
    for (let j = i + 1; j < sizes.length; j++) {
      const merged = sizes[i] + sizes[j];
      const rest = everyOrder([...sizes.filter((_, k) => k !== i && k !== j), merged]);
      best = Math.min(best, merged + rest.best);
      orders += rest.orders;
    }
  }
  return { best, orders };
}

const playGreedy = (sizes: number[]) => {
  let s = start(sizes);
  while (!done(s)) s = merge(s, ...smallestTwo(s));
  return s;
};

test('piles: a merge costs the size of the pile it makes, and the new pile stands where the first one stood', () => {
  let s = start([2, 3, 4]);
  s = merge(s, 2, 0);
  assert.deepEqual(s.piles[3], { id: 3, size: 6, kids: [0, 2] });
  assert.deepEqual([s.roots, s.moved], [[1, 3], 6]);
  // A pile that is no longer standing cannot be merged, nor a pile with itself.
  assert.equal(merge(s, 0, 1), s);
  assert.equal(merge(s, 1, 1), s);
  s = merge(s, 1, 3);
  assert.deepEqual([s.roots, s.moved, done(s)], [[4], 15, true]);
});

test('piles: the beads moved are each first pile times the merges it was part of', () => {
  const random = rng(11);
  for (let round = 0; round < 200; round++) {
    const sizes = Array.from({ length: 2 + Math.floor(random() * 7) }, () => 1 + Math.floor(random() * 20));
    let s: State = start(sizes);
    while (!done(s)) {
      const a = s.roots[Math.floor(random() * s.roots.length)];
      const b = s.roots.filter((r) => r !== a)[Math.floor(random() * (s.roots.length - 1))];
      s = merge(s, a, b);
      const places = layout(s);
      assert.equal(s.moved, sizes.reduce((sum, size, id) => sum + size * places[id].depth, 0));
    }
  }
});

test('piles: the tree is drawn without crossings, each merged pile midway above its two halves', () => {
  const random = rng(5);
  for (let round = 0; round < 200; round++) {
    const n = 2 + Math.floor(random() * 7);
    let s: State = start(Array.from({ length: n }, (_, i) => i + 1));
    while (!done(s)) {
      const a = s.roots[Math.floor(random() * s.roots.length)];
      s = merge(s, a, s.roots.filter((r) => r !== a)[Math.floor(random() * (s.roots.length - 1))]);
    }
    const places = layout(s);
    assert.deepEqual(places.slice(0, n).map((p) => p.x).sort((x, y) => x - y), Array.from({ length: n }, (_, i) => i));
    // The first piles under any merged pile stand in one unbroken run, left half then right half.
    const under = (id: number): number[] => (s.piles[id].kids ? s.piles[id].kids!.flatMap(under) : [places[id].x]);
    for (const pile of s.piles) {
      if (!pile.kids) continue;
      const xs = under(pile.id);
      assert.deepEqual(xs, Array.from({ length: xs.length }, (_, i) => xs[0] + i));
      assert.ok(places[pile.kids[0]].x < places[pile.id].x && places[pile.id].x < places[pile.kids[1]].x);
      assert.equal(places[pile.id].height, Math.max(places[pile.kids[0]].height, places[pile.kids[1]].height) + 1);
    }
  }
});

test('piles: merging the two smallest is never beaten, on every set of up to six small piles', () => {
  let checked = 0;
  const walk = (sizes: number[], from: number) => {
    if (sizes.length >= 2) {
      assert.equal(greedy(sizes), fewest(sizes), sizes.join());
      checked++;
    }
    if (sizes.length < 6) for (let v = from; v <= 5; v++) walk([...sizes, v], v);
  };
  walk([], 1);
  assert.equal(checked, 15 + 35 + 70 + 126 + 210);
});

test('piles: every level has the par the search finds, and playing the two smallest reaches it', () => {
  for (const level of game.levels) {
    const { piles } = level.setup;
    assert.equal(fewest(piles), level.par, level.id);
    assert.equal(playGreedy(piles).moved, level.par, level.id);
    assert.equal(level.fair, Math.round(level.par * 1.2), level.id);
    // With six piles or fewer, every sequence of merges is walked one by one.
    if (piles.length <= 6) assert.equal(everyOrder(piles).best, level.par, level.id);
  }
  assert.deepEqual(game.levels.map((l) => l.par), [14, 24, 96, 78, 185]);
  assert.equal(everyOrder([1, 2, 3, 9]).orders, 6 * 3);
});

test('piles: the least the job can still come to never falls, and stays at par along the two smallest', () => {
  const random = rng(3);
  for (const level of game.levels) {
    let s: State = start(level.setup.piles);
    assert.equal(leastStill(s), level.par);
    while (!done(s)) {
      s = merge(s, ...smallestTwo(s));
      assert.equal(leastStill(s), level.par, level.id);
    }
    // Any other order: the figure is what the search says is still possible, and it only goes up.
    s = start(level.setup.piles);
    while (!done(s)) {
      const before = leastStill(s);
      const a = s.roots[Math.floor(random() * s.roots.length)];
      s = merge(s, a, s.roots.filter((r) => r !== a)[Math.floor(random() * (s.roots.length - 1))]);
      assert.equal(leastStill(s), s.moved + fewest(s.roots.map((r) => s.piles[r].size)));
      assert.ok(leastStill(s) >= before);
    }
    assert.equal(leastStill(s), s.moved);
  }
});

test('piles: equal piles make a balanced tree, and piles that grow like the last two make a chain', () => {
  const equal = playGreedy([4, 4, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(layout(equal).slice(0, 8).map((p) => p.depth), [3, 3, 3, 3, 3, 3, 3, 3]);
  const chain = playGreedy([1, 1, 2, 3, 5, 8, 13]);
  assert.deepEqual(layout(chain).slice(0, 7).map((p) => p.depth), [6, 6, 5, 4, 3, 2, 1]);
  // Carrying the largest pile from the start is the worst there is.
  let worst = start([1, 2, 3, 9]);
  for (const [a, b] of [[3, 2], [4, 1], [5, 0]]) worst = merge(worst, a, b);
  assert.equal(worst.moved, 41);
});

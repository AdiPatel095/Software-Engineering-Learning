import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/pages/index.ts';
import {
  bestCompaction, childFor, compact, compactCost, compactNow, compactedCost, down, flush, flushNow, fromMemory, handCost, handOf, heightOf, holds, mixOf, onLsm, onTree, overfull, parOf, pathTo, put, readRun,
  runNext, runsRead, split, splitHere, store, treeOf, workloadCost, write, writeHere, CAP, type Hand, type Mix, type Setup, type Tree,
} from '../../../web/src/games/pages/logic.ts';

const setupOf = <M extends Setup['mode']>(id: string) => game.levels.find((l) => l.id === id)!.setup as Extract<Setup, { mode: M }>;
/** Every key under a page, left to right. */
const keysOf = (tree: Tree, id = tree.root): number[] => (tree.pages[id].leaf ? tree.pages[id].keys : tree.pages[id].kids.flatMap((k) => keysOf(tree, k)));

test('pages: a tree walks down by its separators and stays sorted through splits', () => {
  let tree = treeOf([[5, 11, 14], [20, 23, 29]]);
  assert.deepEqual(tree.pages[tree.root].keys, [20]);
  assert.equal(childFor(tree.pages[tree.root], 19), 0);
  assert.equal(childFor(tree.pages[tree.root], 20), 1);
  assert.deepEqual(pathTo(tree, 23), [tree.root, 1]);
  assert.equal(holds(tree, 23), true);
  assert.equal(holds(tree, 24), false);
  // A fourth key in a page of three: it splits, and the page above takes the key between the halves.
  tree = write(tree, 8);
  assert.equal(overfull(tree), 0);
  tree = split(tree);
  assert.equal(overfull(tree), -1);
  assert.deepEqual(tree.pages[tree.root].keys, [11, 20]);
  assert.deepEqual(tree.pages[tree.root].kids.map((k) => tree.pages[k].keys), [[5, 8], [11, 14], [20, 23, 29]]);
  // Many more keys: the root itself splits, the tree grows a level, and nothing is lost or out of order.
  const keys = [50, 2, 35, 17, 44, 26, 8, 41, 32, 47, 38, 53, 59, 62];
  for (const key of keys) tree = onTree(tree, { kind: 'put', key }).tree;
  assert.equal(heightOf(tree), 3);
  assert.deepEqual(keysOf(tree), [...new Set([5, 11, 14, 20, 23, 29, 8, ...keys])].sort((a, b) => a - b));
  assert.ok(tree.pages.every((p) => p.keys.length <= CAP && (p.leaf || p.kids.length === p.keys.length + 1)));
  for (const key of keysOf(tree)) assert.equal(holds(tree, key), true);
});

test('pages: what an operation costs the tree', () => {
  const tree = treeOf([[5, 11, 14], [20, 23, 29]]);
  // The root is in memory: a lookup reads the leaf.
  assert.equal(onTree(tree, { kind: 'find', key: 23 }).cost, 1);
  assert.equal(onTree(tree, { kind: 'find', key: 24 }).cost, 1);
  // A write reads the leaf and writes it. A key that is already there is changed in place.
  assert.equal(onTree(treeOf([[5, 11], [20, 23]]), { kind: 'put', key: 8 }).cost, 2);
  assert.equal(onTree(tree, { kind: 'put', key: 23 }).cost, 2);
  assert.equal(onTree(tree, { kind: 'put', key: 23 }).tree, tree);
  // An overflow adds the new sibling and the page above.
  assert.equal(onTree(tree, { kind: 'put', key: 8 }).cost, 4);
});

test('pages: what an operation costs the LSM tree', () => {
  let lsm = { mem: [] as number[], runs: [] as number[][] };
  for (const key of [9, 3, 7]) {
    const r = onLsm(lsm, { kind: 'put', key });
    assert.equal(r.cost, 0);
    lsm = r.lsm;
  }
  assert.deepEqual(lsm.mem, [3, 7, 9]);
  // The fourth key fills the memory table: it is flushed as one sorted run.
  const flushed = onLsm(lsm, { kind: 'put', key: 5 });
  assert.equal(flushed.cost, 1);
  assert.deepEqual(flushed.lsm, { mem: [], runs: [[3, 5, 7, 9]] });
  // A lookup reads runs from the newest down to the one that holds the key, or all of them.
  const three = { mem: [1], runs: [[14, 20, 32, 47], [5, 29, 38, 56], [11, 23, 41, 50]] };
  assert.deepEqual([1, 47, 38, 23, 26].map((key) => runsRead(three, key)), [0, 1, 2, 3, 3]);
  // Compacting writes the merged run, four keys a page, and leaves one run to read.
  assert.equal(compactCost(three), 3);
  assert.deepEqual([47, 38, 23, 26].map((key) => runsRead(compact(three), key)), [1, 1, 1, 1]);
  // A key written again is kept once.
  assert.equal(compactCost({ mem: [], runs: [[1, 2, 3, 4], [1, 2, 3, 5]] }), 2);
  assert.deepEqual(flush(put({ mem: [3], runs: [] }, 3)), { mem: [], runs: [[3]] });
});

/** Every move a hand level allows from a position. */
function moves(h: Hand): Hand[] {
  const pages = h.tree.pages.map((_, i) => down(h, i));
  const runs = h.lsm.runs.map((_, r) => readRun(h, r));
  return [...pages, ...runs, writeHere(h), splitHere(h), fromMemory(h), store(h), flushNow(h)].filter((n) => n !== h);
}

/** Every way of playing a hand level, searched in order of pages spent: the fewest that finish it. */
function fewest(start: Hand, limit: number) {
  const key = (h: Hand) => JSON.stringify([h.i, h.side, h.at, h.seen, h.next, h.tree.pages.length, h.lsm]);
  const layers: Hand[][] = [[start]];
  const done = new Set<string>();
  for (let cost = 0; cost <= limit; cost++) {
    const layer = layers[cost] ?? [];
    // A move that costs nothing joins the layer it came from.
    for (let i = 0; i < layer.length; i++) {
      const h = layer[i];
      if (done.has(key(h))) continue;
      done.add(key(h));
      if (h.next === 'done') return cost;
      for (const n of moves(h)) (layers[handCost(n)] ??= []).push(n);
    }
  }
  return Infinity;
}

/** Do a hand level the right way: straight down the tree, the runs in order. */
function byHand(setup: Extract<Setup, { mode: 'hand' }>) {
  let h = handOf(setup.tree, setup.lsm, setup.ops);
  for (let guard = 0; h.next !== 'done' && guard < 200; guard++) {
    const { key } = h.ops[h.i];
    if (h.next === 'walk') h = down(h, h.tree.pages[h.at].kids[childFor(h.tree.pages[h.at], key)]);
    else if (h.next === 'write') h = writeHere(h);
    else if (h.next === 'split') h = splitHere(h);
    else if (h.next === 'put') h = store(h);
    else if (h.next === 'flush') h = flushNow(h);
    else h = h.lsm.mem.includes(key) ? fromMemory(h) : readRun(h, h.seen.length);
    assert.equal(h.ok, true);
  }
  return h;
}

test('pages: done by hand without a wasted read, a level costs its par, and nothing costs less', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [13, 15, 19, 17]);
  for (const l of game.levels) {
    assert.equal(l.par, parOf(l.setup), l.id);
    assert.ok(l.fair > l.par, l.id);
    if (l.setup.mode !== 'hand') continue;
    const h = byHand(l.setup);
    assert.equal(handCost(h), l.par, l.id);
    assert.equal(heightOf(h.tree), 2, `${l.id}: the tree stays two levels`);
    assert.equal(fewest(handOf(l.setup.tree, l.setup.lsm, l.setup.ops), l.par + 2), l.par, `${l.id}: searched`);
  }
  assert.deepEqual(byHand(setupOf<'hand'>('lookups')).spent, { tree: 4, lsm: 9 });
  assert.deepEqual(byHand(setupOf<'hand'>('inserts')).spent, { tree: 14, lsm: 1 });
});

test('pages: a wrong page costs a read, and an older run cannot be read before a newer one', () => {
  const setup = setupOf<'hand'>('lookups');
  let h = handOf(setup.tree, setup.lsm, setup.ops);
  // 47 belongs in the last leaf.
  const wrong = down(h, 0);
  assert.equal(wrong.ok, false);
  assert.deepEqual([handCost(wrong), wrong.at, wrong.next], [1, h.at, 'walk']);
  h = down(h, 3);
  assert.deepEqual([h.side, h.next, handCost(h)], ['lsm', 'look', 1]);
  const skipped = readRun(h, 2);
  assert.equal(skipped.ok, false);
  assert.equal(handCost(skipped), 1, 'refused, and nothing was read');
  h = readRun(h, 0);
  assert.deepEqual([h.i, h.side, handCost(h)], [1, 'tree', 2]);
});

test('pages: each workload is cheapest on the structure built for it', () => {
  const s = setupOf<'choose'>('which');
  const cost = (kind: 'tree' | 'lsm', load: number) => workloadCost(kind, s.tree, s.lsm, s.loads[load].ops);
  // Mostly writes, then mostly lookups.
  assert.deepEqual([cost('tree', 0), cost('lsm', 0)], [18, 7]);
  assert.deepEqual([cost('tree', 1), cost('lsm', 1)], [12, 20]);
  const all = [cost('lsm', 0) + cost('tree', 1), cost('lsm', 0) + cost('lsm', 1), cost('tree', 0) + cost('tree', 1), cost('tree', 0) + cost('lsm', 1)];
  assert.deepEqual(all, [19, 27, 30, 38]);
  const l = game.levels.find((x) => x.id === 'which')!;
  assert.equal(l.par, Math.min(...all));
  assert.equal(l.fair, 27);
});

test('pages: the best time to compact, by trying every one', () => {
  const s = setupOf<'compact'>('compact');
  const best = bestCompaction(s.lsm, s.ops);
  assert.deepEqual(best, { cost: 17, before: [5] });
  assert.equal(compactedCost(s.lsm, s.ops, []), 27, 'never');
  assert.equal(compactedCost(s.lsm, s.ops, [0]), 19, 'at the start');
  assert.equal(game.levels.at(-1)!.fair, 20);

  // The same search over the moves the board makes: run the next operation, or compact.
  const key = (m: Mix) => JSON.stringify([m.i, m.lsm]);
  const cheapest = new Map<string, number>();
  let least = Infinity;
  const walk = (m: Mix) => {
    if ((cheapest.get(key(m)) ?? Infinity) <= m.spent) return;
    cheapest.set(key(m), m.spent);
    if (m.i === m.ops.length) {
      least = Math.min(least, m.spent);
      return;
    }
    walk(runNext(m));
    const c = compactNow(m);
    if (c !== m) walk(c);
  };
  walk(mixOf(s.lsm, s.ops));
  assert.equal(least, 17);

  // The par line: five operations, compact, the rest.
  let m = mixOf(s.lsm, s.ops);
  for (let i = 0; i < 5; i++) m = runNext(m);
  assert.equal(m.lsm.runs.length, 4);
  m = compactNow(m);
  assert.equal(m.lsm.runs.length, 1);
  while (m.i < m.ops.length) m = runNext(m);
  assert.equal(m.spent, 17);
});

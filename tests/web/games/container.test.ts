import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/container/index.ts';
import { apply, CAN, empty, fresh, parFor, play, sortSmall, totals, type Kind, type Op, type State } from '../../../web/src/games/container/logic.ts';

const jobs = game.levels.flatMap((l) => l.setup.jobs);
const run = (s: State, ops: Op[]) => ops.reduce((at, op) => apply(at, op).state, s);
const cost = (s: State, op: Op) => apply(s, op).cost;
const list = (kind: Kind, values: number[]) => run(empty(kind, 12), values.map((v): Op => ({ op: kind === 'ArrayList' || kind === 'LinkedList' || kind === 'ArrayDeque' ? 'addLast' : kind === 'TreeMap' || kind === 'HashMap' || kind === 'SortedList' ? 'put' : 'add', v })));

test('container: every par is the cheapest way through the level, found by running every choice', () => {
  for (const level of game.levels) {
    // One collection per job, every combination, each simulated call by call.
    let sums = [0];
    for (const job of level.setup.jobs) sums = sums.flatMap((sum) => job.offers.map((kind) => sum + play(kind, job).cost));
    const best = Math.min(...sums);
    assert.equal(level.par, best, `${level.id}: par`);
    assert.ok(sums.includes(level.par), `${level.id}: the par is reachable`);
    const worse = sums.filter((s) => s > best);
    assert.equal(level.fair, Math.min(...worse), `${level.id}: fair is the next best total`);
    assert.ok(level.fair > level.par, `${level.id}: a worse choice costs more`);
    assert.deepEqual(parFor(level.setup.jobs), { par: level.par, fair: level.fair });
    assert.equal(totals(level.setup.jobs)[0], level.par);
  }
});

test('container: the collection each job is about is its cheapest, and the only one except where two tie', () => {
  const want: Kind[][] = [['ArrayDeque', 'LinkedList'], ['HashSet'], ['PriorityQueue'], ['TreeMap'], ['LinkedHashMap'], ['ArrayList'], ['ArrayDeque', 'LinkedList'], ['PriorityQueue'], ['HashSet']];
  jobs.forEach((job, i) => {
    const costs = job.offers.map((kind) => play(kind, job).cost);
    const best = job.offers.filter((_, k) => costs[k] === Math.min(...costs));
    assert.deepEqual(best.sort(), want[i].sort(), job.name);
  });
});

test('container: every collection offered can make every call, and all of them return the same things', () => {
  for (const job of jobs) {
    const outs = job.offers.map((kind) => {
      for (const op of job.script) assert.ok(CAN[kind].includes(op.op), `${job.name}: ${kind} cannot ${op.op}`);
      return play(kind, job).outs.join('|');
    });
    assert.equal(new Set(outs).size, 1, `${job.name}: ${outs.join('  /  ')}`);
  }
});

test('container: a call costs as many steps as it shows, and each frame is a picture that fits', () => {
  for (const job of jobs)
    for (const kind of job.offers) {
      let s = fresh(kind, job);
      for (const op of job.script) {
        const r = apply(s, op);
        assert.equal(r.cost, r.frames.reduce((sum, f) => sum + f.cost, 0));
        for (const f of r.frames) {
          for (const id of f.lit) assert.ok(f.view.beads.some((b) => b.id === id), `${job.name} ${kind} ${op.op}: lit bead ${id} is not drawn`);
          for (const b of f.view.beads) assert.ok(b.x > 0 && b.x < f.view.w && b.y > 0 && b.y < f.view.h, `${job.name} ${kind}: bead ${b.id} outside the picture`);
          assert.equal(new Set(f.view.beads.map((b) => b.id)).size, f.view.beads.length);
        }
        s = r.state;
      }
    }
});

test('container: ArrayList reads a position in one step and shifts every bead at the front', () => {
  const s = list('ArrayList', [5, 6, 7, 8, 9]);
  assert.equal(cost(s, { op: 'getAt', i: 3 }), 1);
  assert.equal(cost(s, { op: 'addLast', v: 1 }), 1);
  assert.equal(cost(s, { op: 'addFirst', v: 1 }), 6, 'five shifts and a write');
  assert.equal(cost(s, { op: 'takeFirst' }), 5, 'a read and four shifts');
  assert.equal(cost(s, { op: 'has', v: 7 }), 3);
  assert.equal(cost(s, { op: 'has', v: 2 }), 5);
  assert.deepEqual(apply(s, { op: 'addFirst', v: 1 }).state.row, [1, 5, 6, 7, 8, 9]);
  assert.deepEqual(apply(s, { op: 'takeFirst' }).state.row, [6, 7, 8, 9]);
});

test('container: ArrayDeque works both ends in one step, wraps, and never fills its eight slots', () => {
  let s = list('ArrayDeque', [1, 2, 3, 4, 5]);
  for (const op of [{ op: 'takeFirst' }, { op: 'addLast', v: 6 }, { op: 'addFirst', v: 7 }, { op: 'addLast', v: 8 }] as Op[]) {
    assert.equal(cost(s, op), 1);
    s = apply(s, op).state;
  }
  s = run(s, [{ op: 'takeFirst' }, { op: 'takeFirst' }, { op: 'addLast', v: 9 }]);
  assert.equal(s.tail, 0, 'the tail came round to slot 0');
  assert.deepEqual(s.row, [null, null, 3, 4, 5, 6, 8, 9]);
  for (const job of jobs)
    if (job.offers.includes('ArrayDeque')) {
      let d = fresh('ArrayDeque', job);
      for (const op of job.script) {
        d = apply(d, op).state;
        assert.ok(d.row.filter((v) => v !== null).length < 8, `${job.name}: the deque would have grown`);
      }
    }
});

test('container: LinkedList walks to a position from the nearer end', () => {
  const s = list('LinkedList', [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => cost(s, { op: 'getAt', i })), [1, 2, 3, 4, 4, 3, 2, 1]);
  assert.equal(cost(s, { op: 'addFirst', v: 9 }), 1);
  assert.equal(cost(s, { op: 'takeFirst' }), 1);
});

test('container: a hash table of eight buckets finds a key with one hash, and never holds more than six', () => {
  const s = list('HashSet', [12, 5, 9, 14, 6]);
  assert.deepEqual(s.buckets, [[], [9], [], [], [12], [5], [14, 6], []]);
  assert.equal(cost(s, { op: 'has', v: 9 }), 2, 'a hash and a comparison');
  assert.equal(cost(s, { op: 'has', v: 7 }), 1, 'an empty bucket');
  assert.equal(cost(s, { op: 'has', v: 6 }), 3, 'second in its bucket');
  assert.equal(cost(s, { op: 'add', v: 3 }), 2);
  assert.equal(cost(s, { op: 'add', v: 22 }), 4, 'a hash, two comparisons and a write');
  for (const job of jobs)
    for (const kind of job.offers) {
      let h = fresh(kind, job);
      for (const op of [null, ...job.script]) {
        if (op) h = apply(h, op).state;
        assert.ok(h.buckets.flat().length <= 6, `${job.name} ${kind}: the table would have resized`);
      }
    }
});

/** Red-black rules as TreeMap keeps them: a black root, no red node under a red one, equal black counts. */
function blackHeight(s: State, i: number): number {
  if (i < 0) return 1;
  const n = s.tree[i];
  if (n.l >= 0) assert.ok(s.tree[n.l].key < n.key && s.tree[n.l].p === i);
  if (n.r >= 0) assert.ok(s.tree[n.r].key > n.key && s.tree[n.r].p === i);
  if (n.red) assert.ok(!(n.l >= 0 && s.tree[n.l].red) && !(n.r >= 0 && s.tree[n.r].red), 'red under red');
  const [a, b] = [blackHeight(s, n.l), blackHeight(s, n.r)];
  assert.equal(a, b, 'black heights differ');
  return a + (n.red ? 0 : 1);
}

test('container: the tree stays a red-black tree, and floorKey is the largest key at or below', () => {
  for (const keys of [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], [13, 9, 6, 11, 4, 2], [5, 1, 9, 3, 7, 2, 8, 4, 10, 6]]) {
    let s = empty('TreeMap', 12);
    for (const v of keys) {
      s = apply(s, { op: 'put', v }).state;
      assert.equal(s.tree[s.root].red, false);
      blackHeight(s, s.root);
    }
    assert.equal(apply(s, { op: 'inOrder' }).out, `[${[...keys].sort((a, b) => a - b).join(', ')}]`);
    for (let x = 0; x <= 14; x++) {
      const below = keys.filter((k) => k <= x);
      const want = below.length ? String(Math.max(...below)) : 'null';
      for (const kind of ['TreeMap', 'SortedList', 'HashMap'] as Kind[]) {
        if (kind === 'HashMap' && keys.length > 6) continue;
        assert.equal(apply(list(kind, keys), { op: 'floor', v: x }).out, want, `${kind} floor(${x})`);
      }
    }
  }
  // Ten keys in rising order: a plain search tree would be ten deep. This one is never deeper than
  // 2 log2(n + 1), so any key is found in six looks at most (here five).
  const s = list('TreeMap', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const looks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => cost(s, { op: 'has', v } as Op));
  assert.ok(Math.max(...looks) <= Math.floor(2 * Math.log2(11)));
  assert.equal(Math.max(...looks), 5);
});

test('container: the heap is java.util.PriorityQueue: always the smallest, the same array after each call', () => {
  // offer 5, 1, 8, 3, 2 then poll, traced by hand from siftUp and siftDown.
  let s = empty('PriorityQueue', 12);
  const arrays: number[][] = [];
  for (const v of [5, 1, 8, 3, 2]) {
    s = apply(s, { op: 'add', v }).state;
    arrays.push([...s.heap]);
  }
  assert.deepEqual(arrays, [[5], [1, 5], [1, 5, 8], [1, 3, 8, 5], [1, 2, 8, 5, 3]]);
  const r = apply(s, { op: 'takeMin' });
  assert.equal(r.out, '1');
  assert.deepEqual(r.state.heap, [2, 3, 8, 5]);
  assert.equal(r.cost, 4, 'a read, two comparisons at the top, one on the level below');
  s = list('PriorityQueue', [8, 3, 12, 6, 10, 1, 9, 5, 14, 7, 2, 11, 4, 13]);
  const out: number[] = [];
  while (s.heap.length) {
    const p = apply(s, { op: 'takeMin' });
    out.push(Number(p.out));
    s = p.state;
    s.heap.forEach((v, i) => i > 0 && assert.ok(s.heap[(i - 1) >> 1] <= v, 'a parent is larger than its child'));
  }
  assert.deepEqual(out, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
});

test('container: sorting a short list is binary insertion, as TimSort does under 32 elements', () => {
  for (const input of [[9, 2, 11, 4, 13, 6], [1, 2, 3, 4], [4, 3, 2, 1], [3, 1, 2], [2, 2, 1, 3, 1]]) {
    const a = [...input];
    let compares = 0;
    sortSmall(a, (kind) => kind === 'compare' && compares++);
    assert.deepEqual(a, [...input].sort((x, y) => x - y));
    assert.ok(compares >= input.length - 1, 'every bead is compared at least once');
  }
  // A list already in order costs n - 1 comparisons and no moves.
  let moves = 0;
  let compares = 0;
  sortSmall([1, 2, 3, 4, 5], (kind) => (kind === 'compare' ? compares++ : moves++));
  assert.deepEqual([compares, moves], [4, 0]);
});

test('container: a LinkedHashMap in access order is an LRU cache at a few steps a call', () => {
  const job = jobs.find((j) => j.holds)!;
  let s = fresh('LinkedHashMap', job);
  assert.deepEqual(s.row, job.init, 'eldest first');
  const hit = apply(s, { op: 'use', v: job.init[1] });
  assert.equal(hit.cost, 3, 'a hash, a comparison, a write');
  assert.equal(hit.state.row.at(-1), job.init[1]);
  assert.equal(apply(s, { op: 'use', v: job.init.at(-1)! }).cost, 2, 'already the newest: nothing to move');
  const miss = apply(s, { op: 'use', v: 15 });
  assert.equal(miss.out, `miss, ${job.init[0]} dropped`);
  assert.equal(miss.state.row.length, job.holds);
  assert.ok(!miss.state.buckets.flat().includes(job.init[0]));
  for (const op of job.script) {
    const r = apply(s, op);
    assert.ok(r.cost <= 7, 'never a walk');
    s = r.state;
    assert.deepEqual([...s.row].sort(), s.buckets.flat().sort());
  }
});

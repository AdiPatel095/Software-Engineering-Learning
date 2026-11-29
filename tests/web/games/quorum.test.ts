import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/quorum/index.ts';
import { answers, calls, certain, cheapest, couldBeStale, holders, majority, missed, needed, trial, verdict, type Design } from '../../../web/src/games/quorum/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;

/** Every set of `size` replicas out of n. */
function sets(n: number, size: number): number[][] {
  const out: number[][] = [];
  const go = (from: number, picked: number[]) => {
    if (picked.length === size) {
      out.push(picked);
      return;
    }
    for (let i = from; i < n; i++) go(i + 1, [...picked, i]);
  };
  go(0, []);
  return out;
}

const overlap = (a: number[], b: number[]) => a.some((x) => b.includes(x));

test('quorum: the adversary keeps every replica asked stale for as long as it can', () => {
  // 5 replicas, the write on 3: two can be stale, so the latest turns up on the third answer.
  assert.deepEqual(answers(5, 3, [4, 0, 2]), [false, false, true]);
  assert.deepEqual(answers(5, 3, [1, 3]), [false, false]);
  assert.deepEqual(answers(5, 3, [0, 1, 2, 3, 4]), [false, false, true, true, true]);
  assert.deepEqual(holders(5, 3, [1, 3]), [0, 2, 4]);
  assert.deepEqual(holders(5, 3, [4, 0, 2]), [1, 2, 3]);
  assert.deepEqual(answers(5, 1, [0, 1, 2, 3]), [false, false, false, false]);
  assert.deepEqual(answers(5, 5, [3]), [true]);
  assert.equal(missed(5, 3), 2);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((k) => couldBeStale(5, 3, k)), [0, 1, 2, 2, 2, 2]);
});

test('quorum: the adversary never lies: the write is always on exactly w replicas, whatever is asked', () => {
  for (const [n, w] of [[3, 2], [5, 3], [5, 1], [5, 5]]) {
    for (let k = 0; k <= n; k++) {
      for (const asked of sets(n, k)) {
        const has = holders(n, w, asked);
        assert.equal(new Set(has).size, w);
        assert.ok(has.every((i) => i >= 0 && i < n));
        assert.deepEqual(answers(n, w, asked), asked.map((i) => has.includes(i)));
        // A read sees the latest exactly when it asked more replicas than could all be stale.
        assert.equal(overlap(asked, has), certain(n, w, k), `n=${n} w=${w} asked=${asked}`);
      }
    }
  }
});

test('quorum: the par of each read is the fewest replicas that make it certain, and nothing less will do', () => {
  const pars: Record<string, number> = {};
  for (const l of game.levels) {
    if (l.setup.kind !== 'read') continue;
    const { n, w } = l.setup;
    const writes = sets(n, w);
    // The fewest replicas such that every way of asking them meets every place the write could be.
    let fewest = -1;
    for (let k = 1; k <= n && fewest < 0; k++) {
      if (sets(n, k).every((asked) => writes.every((write) => overlap(asked, write)))) fewest = k;
    }
    assert.equal(fewest, needed(n, w), l.id);
    assert.equal(l.par, fewest, l.id);
    // One fewer, and whichever replicas are asked the write fits on the rest.
    for (const asked of sets(n, fewest - 1)) assert.ok(writes.some((write) => !overlap(asked, write)), l.id);
    // Asking everything is the fair count.
    assert.equal(l.fair, n, l.id);
    pars[l.id] = l.par;
  }
  assert.deepEqual(pars, { three: 2, five: 3, one: 5, all: 1 });
});

test('quorum: a setting never reads stale exactly when r + w > n, and survives one replica down when both are under n', () => {
  for (const n of [3, 5]) {
    for (let r = 1; r <= n; r++) {
      for (let w = 1; w <= n; w++) {
        const always = sets(n, r).every((read) => sets(n, w).every((write) => overlap(read, write)));
        assert.equal(always, r + w > n, `n=${n} r=${r} w=${w}`);
        // With one replica down, n - 1 can answer: an operation that needs more never finishes.
        const up = n - 1;
        const expected = !always ? 'stale' : w > up ? 'write blocked' : r > up ? 'read blocked' : 'ok';
        assert.equal(verdict(n, r, w), expected, `n=${n} r=${r} w=${w}`);
        // The trial the board plays shows the stale read when there is one.
        const t = trial(n, r, w);
        assert.deepEqual([t.wrote.length, t.asked.length], [w, r]);
        assert.equal(overlap(t.wrote, t.asked), always);
      }
    }
  }
});

test('quorum: the design levels are scored against the cheapest legal setting, found by trying them all', () => {
  const found: Record<string, unknown> = {};
  for (const l of game.levels) {
    if (l.setup.kind !== 'design') continue;
    const d: Design = l.setup.design;
    let least = Infinity;
    const at: number[][] = [];
    for (let r = 1; r <= d.n; r++) {
      for (let w = 1; w <= d.n; w++) {
        if (r + w <= d.n || r > d.n - 1 || w > d.n - 1) continue;
        const c = d.reads * r + d.writes * w;
        if (c < least) {
          least = c;
          at.length = 0;
        }
        if (c === least) at.push([r, w]);
      }
    }
    assert.deepEqual(cheapest(d), { calls: least, at }, l.id);
    assert.equal(l.par, 0, l.id);
    const m = majority(d.n);
    assert.equal(verdict(d.n, m, m), 'ok', l.id);
    assert.equal(l.fair, calls(d, m, m) - least, l.id);
    // The dials begin on a legal setting that is not the cheapest.
    const [r, w] = l.setup.start;
    assert.equal(verdict(d.n, r, w), 'ok', l.id);
    assert.ok(calls(d, r, w) > least, l.id);
    found[l.id] = { least, at, fair: l.fair };
  }
  assert.deepEqual(found, {
    reads: { least: 22, at: [[2, 4]], fair: 8 },
    writes: { least: 24, at: [[4, 2]], fair: 6 },
  });
  // The tempting settings fail the way the lesson says.
  assert.equal(verdict(5, 1, 5), 'write blocked');
  assert.equal(verdict(5, 5, 1), 'read blocked');
  assert.equal(verdict(5, 2, 3), 'stale');
  assert.equal(verdict(5, 1, 1), 'stale');
});

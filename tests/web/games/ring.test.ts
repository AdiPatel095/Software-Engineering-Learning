import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/ring/index.ts';
import { dealt, evened, evenly, join, loads, mayPlace, middle, owners, reshuffled, seats, spread, survivors, type Even, type Point, type Ring } from '../../../web/src/games/ring/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
const ringOf = (id: string) => (level(id).setup as { ring: Ring; start: number }).ring;

test('ring: a key belongs to the first server clockwise from it', () => {
  // Eight places; servers in the gaps after places 1 and 5.
  const ring: Ring = { slots: 8, servers: [1, 5], keys: [0, 1, 2, 5, 6, 7] };
  const own = owners(ring.slots, ring.keys, seats(ring));
  // A key on the place just before a server is that server's; past the last server the ring wraps round.
  assert.deepEqual(own, [0, 0, 1, 1, 0, 0]);
  assert.deepEqual(loads(own, [0, 1]), [4, 2]);
  assert.equal(spread([4, 2]), 2);
});

test('ring: the old way moves most keys when a server is added', () => {
  assert.deepEqual(dealt(12, 3), [1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0]);
  assert.deepEqual(reshuffled(12, 3, 4), [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  // Four servers to five: sixteen of twenty, the 80% the curriculum quotes.
  assert.equal(reshuffled(20, 4, 5).length, 16);
  const mod = level('mod');
  assert.deepEqual([mod.par, mod.fair], [9, 9]);
  assert.deepEqual(mod.setup, { kind: 'table', keys: 12, from: 3, to: 4 });
});

test('ring: a server that joins takes only the keys between it and the server before it', () => {
  const ring = ringOf('halve');
  const before = owners(ring.slots, ring.keys, seats(ring));
  assert.deepEqual(loads(before, [0, 1, 2]), [3, 6, 3]);
  const j = join(ring, 8)!;
  // The keys on places 6, 7 and 8 leave server 1 for the new server; nobody else is touched.
  assert.deepEqual(j.moved.map((i) => ring.keys[i]), [6, 7, 8]);
  assert.ok(j.moved.every((i) => before[i] === 1 && j.own[i] === 3));
  assert.ok(j.own.every((o, i) => o === before[i] || j.moved.includes(i)));
  assert.deepEqual(j.held, [3, 3, 3, 3]);
  assert.deepEqual([j.spread, j.cost], [0, 3]);
  // Right after another server it takes nothing, and a gap that holds a server is not a place for it.
  assert.equal(join(ring, 13)!.moved.length, 0);
  assert.equal(join(ring, 12), null);
  assert.equal(join(ring, 24), null);
});

test('ring: every position is tried, and the par of each ring level is the cheapest of them', () => {
  const found: Record<string, { par: number; at: number[]; fair: number }> = {};
  for (const id of ['halve', 'uneven', 'enough']) {
    const { ring, start } = level(id).setup as { ring: Ring; start: number };
    const costs: [number, number][] = [];
    for (let gap = 0; gap < ring.slots; gap++) {
      const j = join(ring, gap);
      if (!j) continue;
      // The cost is what it says: keys moved plus twice the busiest minus the idlest.
      assert.equal(j.cost, j.moved.length + 2 * (Math.max(...j.held) - Math.min(...j.held)));
      assert.equal(j.held.reduce((a, b) => a + b, 0), ring.keys.length);
      costs.push([gap, j.cost]);
    }
    assert.equal(costs.length, ring.slots - ring.servers.length, id);
    const par = Math.min(...costs.map(([, c]) => c));
    found[id] = { par, at: costs.filter(([, c]) => c === par).map(([g]) => g), fair: join(ring, middle(ring))!.cost };
    assert.equal(level(id).par, par, id);
    assert.equal(level(id).fair, found[id].fair, id);
    // The new server waits in a gap where it takes nothing, well away from the answer.
    assert.equal(join(ring, start)!.moved.length, 0, id);
    assert.ok(join(ring, start)!.cost > level(id).fair, id);
    assert.equal(new Set(ring.keys).size, ring.keys.length, id);
  }
  assert.deepEqual(found, {
    halve: { par: 3, at: [8], fair: 6 },
    uneven: { par: 7, at: [16], fair: 11 },
    enough: { par: 8, at: [18], fair: 10 },
  });
});

test('ring: when a server dies its keys land on the next one, and markers can bring every server level', () => {
  const e = (level('dies').setup as { even: Even }).even;
  assert.deepEqual(survivors(e), [0, 1, 3]);
  const before = owners(e.ring.slots, e.ring.keys, seats(e.ring));
  assert.deepEqual(loads(before, [0, 1, 2, 3]), [3, 3, 3, 3]);
  const dead = evened(e, []);
  // The three keys of the dead server all moved, and all to the server after it.
  assert.deepEqual(dead.held, [3, 3, 6]);
  assert.deepEqual(dead.moved.map((i) => e.ring.keys[i]), [12, 14, 16]);
  assert.ok(dead.moved.every((i) => dead.own[i] === 3));

  // A marker goes in a free gap, three to a server, and never for the dead server.
  assert.equal(mayPlace(e, [], { gap: 12, server: 0 }), true);
  assert.equal(mayPlace(e, [], { gap: 5, server: 1 }), false);
  assert.equal(mayPlace(e, [], { gap: 12, server: 2 }), false);
  assert.equal(mayPlace(e, [{ gap: 12, server: 0 }], { gap: 12, server: 1 }), false);
  assert.equal(mayPlace(e, [], { gap: 17, server: 1 }), true); // the dead server's seat is free again
  const three: Point[] = [0, 1, 2].map((gap) => ({ gap, server: 0 }));
  assert.equal(mayPlace(e, three, { gap: 3, server: 0 }), false);

  // The par: nothing is lower than level, and here is a placing of all nine markers that reaches it.
  const level4: Point[] = [
    { gap: 12, server: 0 }, { gap: 0, server: 0 }, { gap: 2, server: 0 },
    { gap: 14, server: 1 }, { gap: 6, server: 1 }, { gap: 9, server: 1 },
    { gap: 18, server: 3 }, { gap: 20, server: 3 }, { gap: 21, server: 3 },
  ];
  const placed: Point[] = [];
  for (const p of level4) {
    assert.equal(mayPlace(e, placed, p), true);
    placed.push(p);
  }
  const done = evened(e, placed);
  assert.deepEqual(done.held, [4, 4, 4]);
  assert.equal(done.spread, 0);
  assert.equal(level('dies').par, 0);
  // Evenly spaced markers are the naive way, and they leave the ring uneven.
  const naive = evenly(e);
  assert.equal(naive.length, 9);
  assert.equal(evened(e, naive).spread, level('dies').fair);
  assert.ok(level('dies').fair > 0);
});

test('ring: with markers, a dead server\'s keys scatter instead of landing on one neighbor', () => {
  // Two points each, in a different order on each lap as hashing would leave them: A B C, then B A C.
  const ring: Ring = { slots: 12, servers: [1, 3, 5], keys: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
  const extra: Point[] = [{ gap: 7, server: 1 }, { gap: 9, server: 0 }, { gap: 11, server: 2 }];
  const all = [...seats(ring), ...extra];
  assert.deepEqual(loads(owners(ring.slots, ring.keys, all), [0, 1, 2]), [4, 4, 4]);
  const without = all.filter((p) => p.server !== 1);
  // B's four keys go two to C and two to A.
  assert.deepEqual(loads(owners(ring.slots, ring.keys, without), [0, 2]), [6, 6]);
  // With one point each they would all have gone to C.
  assert.deepEqual(loads(owners(ring.slots, ring.keys, seats(ring).filter((p) => p.server !== 1)), [0, 2]), [8, 4]);
});

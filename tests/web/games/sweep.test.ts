import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/sweep/index.ts';
import { crossing, incoming, inPlay, live, reachable, remembered, SIZE, starts, sweep, WIDE, type Heap } from '../../../web/src/games/sweep/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const heapOf = (id: string) => byId(id).setup.heap;
const sorted = (ids: Iterable<string>) => [...ids].sort().join(' ');

test('sweep: alive means a root can reach it, whatever points at it', () => {
  const heap = heapOf('tree');
  assert.equal(sorted(reachable(heap)), 'a b c d e f');
  assert.equal(sorted(live(heap)), 'a b c d e f');
  // i points at the live b and is garbage; h is pointed at, by garbage, and is garbage.
  assert.ok(heap.links.some(([from, to]) => from === 'i' && to === 'b'));
  assert.equal(incoming(heap, 'h'), 1);
  assert.ok(!live(heap).has('i') && !live(heap).has('h'));
});

test('sweep: a ring that no root reaches is garbage though every count in it is 1', () => {
  const heap = heapOf('island');
  assert.equal(sorted(live(heap)), 'a b c d e f g');
  for (const id of ['p', 'q', 'r']) {
    assert.equal(incoming(heap, id), 1, id);
    assert.ok(!live(heap).has(id), id);
  }
  // What reference counting would do: free what has a count of 0, lower the counts of what that pointed at, repeat.
  const count = new Map(heap.objects.map((o) => [o.id, incoming(heap, o.id)]));
  const freed = new Set<string>();
  for (let again = true; again; ) {
    again = false;
    for (const o of heap.objects) {
      if (freed.has(o.id) || count.get(o.id) !== 0) continue;
      freed.add(o.id);
      again = true;
      for (const [from, to] of heap.links) if (from === o.id) count.set(to, count.get(to)! - 1);
    }
  }
  assert.equal(sorted(freed), 'z'); // the island stays for ever
  assert.equal(sorted(heap.objects.map((o) => o.id).filter((id) => !live(heap).has(id))), 'p q r z');
  assert.equal(byId('island').setup.counts, true);
});

test('sweep: a young collection starts from the roots and the remembered set, and never walks the old area', () => {
  const heap = heapOf('young');
  assert.deepEqual(remembered(heap), [['o1', 'y3'], ['o3', 'y5']]);
  assert.equal(sorted(starts(heap)), 'y1 y3 y5');
  assert.equal(sorted(live(heap)), 'y1 y2 y3 y4 y5');
  // It agrees with the whole truth: the live young objects are the young objects a root can reach.
  assert.equal(sorted([...reachable(heap)].filter((id) => inPlay(heap, id))), sorted(live(heap)));
  // Every old object is itself alive, so nothing is kept only because dead old garbage points at it.
  for (const o of heap.objects.filter((x) => x.area === 'old')) assert.ok(reachable(heap).has(o.id), o.id);
  // Old objects are not in play: marks on them do not count and they are never freed.
  const all = sweep(heap, new Set(heap.objects.map((o) => o.id)));
  assert.ok(!all.freed.includes('o1') && !all.kept.includes('o1'));
  // More than half of the young area is garbage.
  const young = heap.objects.filter((o) => inPlay(heap, o.id));
  assert.equal(young.length, 11);
  assert.ok(live(heap).size * 2 < young.length);
  // A ring of garbage in the young area is freed too.
  assert.ok(['g2', 'g3', 'g4'].every((id) => incoming(heap, id) === 1 && !live(heap).has(id)));
});

test('sweep: sweeping what is in use crashes, keeping garbage costs a mark more', () => {
  const heap = heapOf('tree');
  const must = live(heap);
  assert.deepEqual(sweep(heap, new Set(must)), { crashed: [], kept: [], freed: ['g', 'h', 'i', 'j'], cost: 6 });
  const short = new Set(must);
  short.delete('d');
  assert.deepEqual(sweep(heap, short).crashed, ['d']);
  const extra = sweep(heap, new Set([...must, 'g', 'h']));
  assert.deepEqual([extra.crashed, extra.kept, extra.cost], [[], ['g', 'h'], 10]);
});

test('sweep: every par is the number of objects that have to be kept, and no set of marks does better', () => {
  for (const level of game.levels) {
    const heap = level.setup.heap;
    const must = live(heap);
    assert.equal(level.par, must.size, level.id);
    assert.equal(sweep(heap, must).cost, level.par, level.id);
    assert.ok(level.fair >= level.par, level.id);
    // Every set of marks there is: the cheapest one that does not crash the program costs the par.
    const ids = heap.objects.map((o) => o.id).filter((id) => inPlay(heap, id));
    let cheapest = Infinity;
    let ways = 0;
    for (let mask = 0; mask < 1 << ids.length; mask++) {
      const r = sweep(heap, new Set(ids.filter((_, i) => mask & (1 << i))));
      if (r.crashed.length) continue;
      if (r.cost < cheapest) {
        cheapest = r.cost;
        ways = 0;
      }
      if (r.cost === cheapest) ways++;
    }
    assert.equal(cheapest, level.par, level.id);
    assert.equal(ways, 1, `${level.id}: marking exactly what is alive is the only way to par`);
  }
  assert.deepEqual(game.levels.map((l) => l.par), [6, 7, 5]);
});

// The picture: nothing overlaps and no reference runs under an object it has nothing to do with.
function toSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

test('sweep: the heaps are drawn without collisions', () => {
  for (const level of game.levels) {
    const heap: Heap = level.setup.heap;
    const at = new Map(heap.objects.map((o) => [o.id, o]));
    for (const o of heap.objects) {
      assert.ok(o.x - SIZE / 2 >= 1 && o.x + SIZE / 2 <= WIDE - 1 && o.y - SIZE / 2 >= 14 && o.y + SIZE / 2 <= 98, `${level.id}: ${o.id} is off the heap`);
      for (const other of heap.objects) if (other.id < o.id) assert.ok(Math.hypot(o.x - other.x, o.y - other.y) >= SIZE + 2, `${level.id}: ${o.id} touches ${other.id}`);
      if (heap.rod !== undefined) assert.ok(Math.abs(o.x - heap.rod) >= SIZE / 2 + 3, `${level.id}: ${o.id} sits on the rod`);
    }
    const segments: [string, { x: number; y: number }, string, { x: number; y: number }][] = [
      ...heap.links.map(([from, to]) => [from, at.get(from)!, to, at.get(to)!] as [string, { x: number; y: number }, string, { x: number; y: number }]),
      ...heap.roots.flatMap((r) => r.to.map((to) => [r.id, { x: r.x, y: 7 }, to, at.get(to)!] as [string, { x: number; y: number }, string, { x: number; y: number }])),
    ];
    for (const [from, a, to, b] of segments) {
      // Between the two beads at least 6 units of the needle show (a root is a smaller bead, 8 across).
      const hidden = SIZE / 2 + (heap.roots.some((r) => r.id === from) ? 4 : SIZE / 2);
      assert.ok(Math.hypot(b.x - a.x, b.y - a.y) - hidden >= 6, `${level.id}: ${from} to ${to} is too short to read`);
      for (const o of heap.objects) if (o.id !== from && o.id !== to) assert.ok(toSegment(o, a, b) >= SIZE / 2 + 1.5, `${level.id}: ${from} to ${to} runs under ${o.id}`);
    }
    // No two objects point at each other: two needles would lie on top of one another.
    for (const [from, to] of heap.links) assert.ok(!heap.links.some(([f, t]) => f === to && t === from), `${level.id}: ${from} and ${to} point at each other`);
    // The beads of the remembered set stand apart on their rod, clear of the roots.
    const ys = remembered(heap).map(([from, to]) => crossing(heap, from, to)).sort((p, q) => p - q);
    ys.forEach((y, i) => assert.ok(y > 16 && y < 96 && (i === 0 || y - ys[i - 1] > 9), `${level.id}: the rod is crowded`));
    // Areas keep to their side of the rod.
    if (heap.rod !== undefined) for (const o of heap.objects) assert.equal(o.x > heap.rod, o.area === 'old', `${level.id}: ${o.id} is on the wrong side`);
  }
});

test('sweep: the numbers the levels quote are the ones the heaps hold', () => {
  assert.match(byId('tree').insight!, /kept 6 objects and freed 4/);
  assert.match(byId('young').insight!, /marked 5 objects/);
  assert.match(byId('young').insight!, /two references on the rod/);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rng } from '../../../web/src/games/kit/rng.ts';
import game from '../../../web/src/games/overlap/index.ts';
import { assign, depth, fits, lanesUsed, merged, open, overlap, routes, settled, sort, sortCost, start, sure, test as tap, type Bar, type State } from '../../../web/src/games/overlap/logic.ts';

const bars = (...ends: [number, number][]): Bar[] => ends.map(([s, e]) => ({ start: s, end: e }));

const key = (s: State) => `${s.sorted ? 's' : 'u'}|${s.groups.map((g) => [...g.members].sort().join('+')).sort().join(' ')}|${[...s.before].sort().join()}`;

// Search every line of play, cheapest first: any two standing bars can be tested for 1, and the sort can be
// bought once. The fewest it takes before "nothing overlaps" can be said.
function fewest(list: Bar[], limit = Infinity): number {
  const first = start(list);
  const price = sortCost(list.length);
  const best = new Map<string, number>([[key(first), 0]]);
  const buckets: State[][] = [[first]];
  for (let cost = 0; cost < buckets.length && cost <= limit; cost++) {
    const bucket = buckets[cost] ?? [];
    for (let i = 0; i < bucket.length; i++) {
      const s = bucket[i];
      if (best.get(key(s)) !== cost) continue;
      if (sure(s)) return cost;
      const next: [State, number][] = s.sorted ? [] : [[sort(s), cost + price]];
      for (const a of s.groups) for (const b of s.groups) if (a.id < b.id) next.push([tap(s, a.id, b.id).state, cost + 1]);
      for (const [to, total] of next) {
        if (total > limit || (best.get(key(to)) ?? Infinity) <= total) continue;
        best.set(key(to), total);
        (buckets[total] ??= []).push(to);
      }
    }
  }
  return -1;
}

test('overlap: bars overlap when neither ends before the other starts, and fusing spans both', () => {
  assert.equal(overlap({ start: 1, end: 5 }, { start: 4, end: 9 }), true);
  assert.equal(overlap({ start: 1, end: 5 }, { start: 6, end: 9 }), false);
  // A bar inside another: the fused end is the larger end, not the later bar's.
  assert.deepEqual(merged(bars([40, 70], [48, 55], [62, 78], [82, 86])), bars([40, 78], [82, 86]));
  assert.deepEqual([4, 7, 10, 14].map(sortCost), [8, 20, 34, 54]);
});

test('overlap: a test fuses bars that overlap and settles bars that do not', () => {
  let s = start(bars([55, 70], [10, 30], [78, 92], [22, 45]));
  assert.equal(open(s).length, 6);
  const fuse = tap(s, 1, 3);
  assert.deepEqual([fuse.fused, fuse.state.groups.map((g) => g.id), fuse.state.groups[1].members, fuse.state.groups[1].start, fuse.state.groups[1].end], [true, [0, 1, 2], [1, 3], 10, 45]);
  s = fuse.state;
  assert.equal(open(s).length, 3);
  const apart = tap(s, 0, 2);
  assert.deepEqual([apart.fused, apart.known, open(apart.state).length], [false, false, 2]);
  // Asking again teaches nothing.
  assert.deepEqual([tap(apart.state, 2, 0).known, open(tap(apart.state, 2, 0).state).length], [true, 2]);
  s = tap(tap(apart.state, 0, 1).state, 1, 2).state;
  assert.equal(sure(s), true);
});

test('overlap: a fused bar is settled with a third only when every bar inside it was', () => {
  // 0 and 1 overlap; 2 stands apart from both.
  let s = start(bars([10, 30], [22, 45], [60, 70]));
  s = tap(s, 0, 2).state;
  s = tap(s, 0, 1).state;
  const [both, third] = s.groups;
  assert.equal(settled(s, both, third), false);
  s = tap(s, both.id, third.id).state;
  assert.equal(sure(s), true);
  // Tested against both halves before they fused: nothing more to ask.
  let t = start(bars([10, 30], [22, 45], [60, 70]));
  t = tap(tap(tap(t, 0, 2).state, 1, 2).state, 0, 1).state;
  assert.equal(sure(t), true);
});

test('overlap: once sorted only neighbors count, and a long bar still catches the one after next', () => {
  let s = sort(start(bars([62, 78], [48, 55], [40, 70], [82, 86])));
  assert.deepEqual(s.groups.map((g) => g.start), [40, 48, 62, 82]);
  assert.equal(open(s).length, 3);
  // The middle pair is apart, but the long first bar reaches past it.
  s = tap(s, s.groups[1].id, s.groups[2].id).state;
  assert.equal(open(s).length, 2);
  s = tap(s, s.groups[0].id, s.groups[1].id).state;
  assert.deepEqual([s.groups.length, s.groups[0].end, open(s).length], [3, 70, 2]);
  s = tap(s, s.groups[0].id, s.groups[1].id).state;
  assert.deepEqual([s.groups.length, s.groups[0].end], [2, 78]);
  s = tap(s, s.groups[0].id, s.groups[1].id).state;
  assert.equal(sure(s), true);
  // A bar that grows to the right stays settled with the bar before it; one that grows to the left does not.
  let grow = sort(start(bars([1, 4], [10, 20], [15, 30], [40, 50])));
  grow = tap(grow, 0, 1).state;
  grow = tap(grow, 1, 2).state;
  assert.deepEqual([grow.groups.length, open(grow).length], [3, 1]);
  let reach = sort(start(bars([1, 12], [5, 8], [10, 20])));
  reach = tap(reach, 1, 2).state;
  reach = tap(reach, 0, 2).state;
  assert.deepEqual([reach.groups.map((g) => g.members), sure(reach)], [[[0, 2], [1]], false]);
  // Going down the line in order never has to ask twice: n - 1 tests.
  let line = sort(start(bars([62, 78], [48, 55], [40, 70], [82, 86])));
  let tests = 0;
  for (let i = 0; i + 1 < line.groups.length; ) {
    const r = tap(line, line.groups[i].id, line.groups[i + 1].id);
    line = r.state;
    tests++;
    if (!r.fused) i++;
  }
  assert.deepEqual([tests, sure(line)], [3, true]);
});

test('overlap: on every small set of bars, no line of play beats the cheaper of the two routes', () => {
  const random = rng(29);
  let checked = 0;
  for (let round = 0; round < 260; round++) {
    // Up to five bars at random, and every tenth board six.
    const n = round % 10 === 9 ? 6 : 2 + Math.floor(random() * 4);
    // Ends that all differ, so that no two bars only touch.
    const ends = Array.from({ length: 40 }, (_, i) => i).sort(() => random() - 0.5).slice(0, 2 * n);
    const list = Array.from({ length: n }, (_, i) => ({ start: Math.min(ends[2 * i], ends[2 * i + 1]), end: Math.max(ends[2 * i], ends[2 * i + 1]) }));
    const { pairs, sorted } = routes(list);
    assert.equal(fewest(list), Math.min(pairs, sorted), JSON.stringify(list));
    checked++;
  }
  assert.equal(checked, 260);
});

test('overlap: with the sort bought, n - 1 tests are needed and enough', () => {
  const random = rng(7);
  for (let round = 0; round < 200; round++) {
    const n = 2 + Math.floor(random() * 5);
    const ends = Array.from({ length: 40 }, (_, i) => i).sort(() => random() - 0.5).slice(0, 2 * n);
    const list = Array.from({ length: n }, (_, i) => ({ start: Math.min(ends[2 * i], ends[2 * i + 1]), end: Math.max(ends[2 * i], ends[2 * i + 1]) }));
    // Search from the sorted board only.
    const first = sort(start(list));
    const seen = new Set([key(first)]);
    let frontier = [first];
    let found = -1;
    for (let depthNow = 0; frontier.length && found < 0; depthNow++) {
      const next: State[] = [];
      for (const s of frontier) {
        if (sure(s)) {
          found = depthNow;
          break;
        }
        for (const a of s.groups) for (const b of s.groups) {
          if (a.id >= b.id) continue;
          const to = tap(s, a.id, b.id).state;
          if (!seen.has(key(to))) {
            seen.add(key(to));
            next.push(to);
          }
        }
      }
      frontier = next;
    }
    assert.equal(found, n - 1, JSON.stringify(list));
  }
});

test('overlap: every level to merge has the par of its cheaper route, and no two of its bars only touch', () => {
  for (const level of game.levels) {
    if (level.setup.mode !== 'merge') continue;
    const list = level.setup.bars;
    const ends = list.flatMap((b) => [b.start, b.end]);
    assert.equal(new Set(ends).size, ends.length, `${level.id}: ends differ`);
    assert.ok(list.every((b) => b.start < b.end && b.start >= 0 && b.end <= 100), level.id);
    const { pairs, sorted } = routes(list);
    assert.equal(level.par, Math.min(pairs, sorted), level.id);
    assert.equal(level.fair, Math.max(pairs, sorted), level.id);
    // The pairs route: fuse everything that overlaps, then test every pair that is left.
    let s = start(list);
    let tests = 0;
    for (let again = true; again; ) {
      again = false;
      for (const a of s.groups) for (const b of s.groups) {
        if (!again && a.id < b.id && overlap(a, b)) {
          s = tap(s, a.id, b.id).state;
          tests++;
          again = true;
        }
      }
    }
    for (const [a, b] of open(s)) {
      s = tap(s, a, b).state;
      tests++;
    }
    assert.deepEqual([tests, sure(s), s.groups.length], [pairs, true, merged(list).length], level.id);
    // The sorted route: one pass down the line.
    let line = sort(start(list));
    let passes = 0;
    for (let i = 0; i + 1 < line.groups.length; ) {
      const r = tap(line, line.groups[i].id, line.groups[i + 1].id);
      line = r.state;
      passes++;
      if (!r.fused) i++;
    }
    assert.deepEqual([sortCost(list.length) + passes, sure(line)], [sorted, true], level.id);
  }
  assert.deepEqual(game.levels.map((l) => [l.par, l.fair]), [[4, 11], [9, 26], [24, 43], [67, 79], [0, 1]]);
  // The smallest level is searched outright. The larger ones rest on the count that the search above confirms
  // on every small board: a fusion takes a test, and so does each pair of bars left standing (or, once the
  // sort is bought, each bar after the first).
  assert.equal(fewest(game.levels[0].setup.bars), 4);
});

test('overlap: rooms need as many lanes as meetings are open at once, and no fewer will do', () => {
  const level = game.levels.at(-1)!;
  const list = level.setup.bars;
  assert.equal(depth(list), 3);
  const lanes = assign(list);
  assert.equal(lanesUsed(lanes), depth(list));
  assert.ok(list.every((_, i) => fits(list, lanes, i, lanes[i])));
  // Every way of putting the meetings in one lane fewer leaves two that overlap in some lane.
  const fewer = depth(list) - 1;
  for (let code = 0; code < fewer ** list.length; code++) {
    const tryLanes = list.map((_, i) => Math.floor(code / fewer ** i) % fewer);
    assert.equal(list.every((_, i) => fits(list, tryLanes, i, tryLanes[i])), false);
  }
  // Bars that only touch count as overlapping, in the sweep as in a test.
  assert.equal(depth(bars([1, 5], [5, 9])), 2);
  assert.equal(overlap({ start: 1, end: 5 }, { start: 5, end: 9 }), true);
  assert.equal(depth(bars([1, 5], [6, 9])), 1);
  const random = rng(3);
  for (let round = 0; round < 200; round++) {
    const some = Array.from({ length: 2 + Math.floor(random() * 8) }, () => {
      const s = Math.floor(random() * 80);
      return { start: s, end: s + 1 + Math.floor(random() * 30) };
    });
    assert.ok(lanesUsed(assign(some)) <= Math.max(depth(some), 1) + 0, JSON.stringify(some));
  }
});

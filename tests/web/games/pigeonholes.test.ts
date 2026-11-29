import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/pigeonholes/index.ts';
import { canPair, chains, compare, drop, everyPair, fewest, holeOf, longest, passed, possible, ranked, runCost, start, type Find } from '../../../web/src/games/pigeonholes/logic.ts';
import { rng } from '../../../web/src/games/kit/rng.ts';

test('pigeonholes: every pair is open at the start and a comparison rules out one', () => {
  const s = start(5);
  assert.equal(possible(s), 10);
  const r = compare(s, 3, 1);
  assert.deepEqual([r.same, r.learned, possible(r.state)], [false, true, 9]);
  assert.equal(canPair(r.state, 1, 3), false);
  // Asking again costs a move and teaches nothing.
  const again = compare(r.state, 1, 3);
  assert.deepEqual([again.same, again.learned, possible(again.state)], [false, false, 9]);
});

test('pigeonholes: comparing costs every pair, and "same" is said only of the last one left', () => {
  for (const n of [5, 8, 12]) {
    let s = start(n);
    let cost = 0;
    for (let i = 0; i < n && !s.found; i++) {
      for (let j = i + 1; j < n && !s.found; j++) {
        const before = possible(s);
        const r = compare(s, i, j);
        cost++;
        assert.equal(r.same, before === 1, `n=${n}: ${i},${j}`);
        s = r.state;
      }
    }
    assert.deepEqual(s.found, [n - 2, n - 1]);
    assert.equal(cost, everyPair(n));
  }
});

test('pigeonholes: the rack costs n: the k-th bead dropped rules out k - 1 pairs and the last falls on its twin', () => {
  for (const n of [5, 8, 12]) {
    let s = start(n);
    for (let b = 0; b < n - 1; b++) {
      const r = drop(s, b);
      assert.equal(r.twin, null);
      assert.equal(r.ruledOut, b);
      s = r.state;
    }
    // Every value so far has a hole to itself, and the rack is full.
    assert.equal(new Set(s.hole.slice(0, n - 1)).size, n - 1);
    assert.equal(possible(s), n - 1);
    const last = drop(s, n - 1);
    assert.equal(last.twin, 0);
    assert.equal(last.state.hole[n - 1], last.state.hole[0]);
    assert.deepEqual(last.state.found, [0, n - 1]);
    assert.equal(last.state.rack.length, n);
  }
});

test('pigeonholes: a bead that was compared before it was dropped gains nothing from the comparison', () => {
  let s = start(5);
  s = compare(s, 0, 1).state;
  s = drop(s, 0).state;
  const r = drop(s, 1);
  assert.equal(r.ruledOut, 0);
  assert.equal(possible(r.state), 9);
});

// Every position the rules allow, searched breadth first: comparisons of any two beads, drops of any bead.
function shortest(n: number) {
  const key = (s: Find) => s.open.map((o) => (o ? 1 : 0)).join('') + '|' + [...s.rack].sort((a, b) => a - b).join(',');
  let frontier = [start(n)];
  const seen = new Set(frontier.map(key));
  for (let depth = 0; frontier.length; depth++) {
    const next: Find[] = [];
    for (const s of frontier) {
      if (s.found) return depth;
      const moves: Find[] = [];
      for (let i = 0; i < n; i++) {
        moves.push(drop(s, i).state);
        for (let j = i + 1; j < n; j++) moves.push(compare(s, i, j).state);
      }
      for (const m of moves) {
        if (m === s) continue;
        // Once the twins are shown, how they were shown does not matter.
        const k = m.found ? 'found' : key(m);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push(m);
      }
    }
    frontier = next;
  }
  return -1;
}

test('pigeonholes: searching every line of play, nothing shows the twins in fewer than n moves', () => {
  for (const n of [3, 4, 5, 6]) assert.equal(shortest(n), fewest(n), `n=${n}`);
});

test('pigeonholes: the bound that carries the par to 8 and 12 beads', () => {
  // A pair with a bead that never enters the rack is only ruled out, or shown, by its own comparison. So a
  // run that drops d beads costs at least d plus the pairs that have a bead outside the rack.
  for (const n of [3, 4, 5, 6, 8, 12]) {
    const bound = Math.min(...Array.from({ length: n + 1 }, (_, d) => d + everyPair(n) - everyPair(d)));
    assert.equal(bound, fewest(n), `n=${n}`);
  }
});

test('pigeonholes: whatever is played, the row never contradicts itself', () => {
  const random = rng(11);
  for (let game = 0; game < 300; game++) {
    const n = 4 + Math.floor(random() * 6);
    let s = start(n);
    for (let move = 0; !s.found; move++) {
      assert.ok(move < 4 * n * n, 'the run ends');
      const i = Math.floor(random() * n);
      const j = Math.floor(random() * n);
      const before = s;
      s = random() < 0.4 ? drop(s, i).state : compare(s, i, j).state;
      assert.ok(possible(s) >= 1, 'a pair is always left');
      if (s.found) {
        // The pair shown was still open, no two other beads share a hole, and the twins do if both were dropped.
        assert.ok(canPair(before, s.found[0], s.found[1]));
        const [a, b] = s.found;
        const holes = s.rack.filter((r) => r !== b).map((r) => s.hole[r]);
        assert.equal(new Set(holes).size, holes.length);
        if (s.hole[a] >= 0 && s.hole[b] >= 0) assert.equal(s.hole[a], s.hole[b]);
      }
    }
  }
});

test('pigeonholes: chains hang in the order the beads were dropped, and a lookup passes all above the one it wants', () => {
  const beads = [4, 8, 12, 16, 20, 24];
  assert.deepEqual(chains(beads, 4), [[4, 8, 12, 16, 20, 24], [], [], []]);
  assert.deepEqual(chains(beads, 8), [[8, 16, 24], [], [], [], [4, 12, 20], [], [], []]);
  assert.equal(holeOf(20, 8), 4);
  assert.equal(passed(beads, 8, 20), 3);
  assert.equal(passed(beads, 7, 20), 1);
  assert.equal(passed(beads, 8, 28), 3, 'a bead that is not there costs the whole chain');
  assert.equal(longest(beads, 6), 2);
  assert.equal(runCost(beads, 4, beads), 21);
});

// A hash table written out plainly, to check the pars against.
function simulate(beads: number[], holes: number, lookups: number[]) {
  const table: number[][] = Array.from({ length: holes }, () => []);
  for (const v of beads) table[v % holes].push(v);
  let count = 0;
  for (const v of lookups) {
    for (const b of table[v % holes]) {
      count++;
      if (b === v) break;
    }
  }
  return count;
}

test('pigeonholes: each level\'s par is the true fewest', () => {
  for (const level of game.levels) {
    const setup = level.setup;
    if (setup.mode === 'find') {
      assert.equal(level.par, setup.n, level.id);
      assert.equal(level.par, fewest(setup.n), level.id);
      assert.ok(level.fair <= everyPair(setup.n), `${level.id}: comparing every pair is never better than fair`);
      continue;
    }
    // Every bead is looked up once, and the par is the best rack on offer, by trying each.
    assert.deepEqual([...setup.lookups].sort((a, b) => a - b), [...setup.beads].sort((a, b) => a - b), level.id);
    const costs = setup.sizes.map((m) => simulate(setup.beads, m, setup.lookups)).sort((a, b) => a - b);
    assert.equal(level.par, costs[0], level.id);
    assert.equal(level.fair, costs[1], level.id);
    assert.ok(costs[0] < costs[1], `${level.id}: one rack is the best`);
    assert.deepEqual(ranked(setup.beads, setup.sizes, setup.lookups).map((r) => r.cost), costs, level.id);
    assert.ok(setup.sizes.includes(setup.first), level.id);
  }
  // In the last level the best rack is neither the largest nor the smallest: room alone does not do it.
  const clump = game.levels.find((l) => l.id === 'clump')!.setup;
  assert.ok(clump.mode === 'chains');
  const best = ranked(clump.beads, clump.sizes, clump.lookups)[0].holes;
  assert.ok(best < Math.max(...clump.sizes) && best > Math.min(...clump.sizes));
});

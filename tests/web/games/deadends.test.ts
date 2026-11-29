import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/deadends/index.ts';
import { attacked, attackers, blocked, decide, fate, fewestChoices, free, left, leftToRight, lift, place, queensDone, startQueens, startSum, takeFirst, taken, undo, type Queens, type Sum } from '../../../web/src/games/deadends/logic.ts';

const queenLevels = game.levels.filter((l) => l.setup.kind === 'queens');
const sumLevel = game.levels.find((l) => l.setup.kind === 'sum')!;

const valid = (cols: number[]) => cols.every((c, r) => !attacked(cols.slice(0, r), r, c));

test('deadends: a queen attacks its column and both diagonals in the rows below', () => {
  assert.equal(attacked([1], 1, 1), true);
  assert.equal(attacked([1], 1, 0), true);
  assert.equal(attacked([1], 1, 2), true);
  assert.equal(attacked([1], 1, 3), false);
  assert.equal(attacked([1], 2, 3), true); // two rows down, two columns over
  assert.deepEqual(attackers([0, 2], 2, 2), [0, 1]);
  assert.deepEqual(free(place(startQueens(4), 0).q, 1), [2, 3]);
});

test('deadends: a square under attack refuses the queen; lifting marks the square and counts', () => {
  let q = place(startQueens(4), 0).q;
  const refused = place(q, 1);
  assert.equal(refused.ok, false);
  assert.equal(refused.q, q);
  q = place(q, 2).q;
  assert.equal(blocked(q), true); // row 3 has no free square
  q = lift(q);
  assert.deepEqual(q.cols, [0]);
  assert.deepEqual(q.tried[1], [2]);
  assert.equal(q.undone, 1);
  // Lifting the queen above forgets the marks below it.
  q = lift(q);
  assert.deepEqual(q.tried, [[0], [], [], []]);
  assert.equal(lift(q), q);
});

/** Play the plain search through the game's own moves: squares left to right, lift when a row runs out. */
function playLeftToRight(n: number) {
  let q = startQueens(n);
  let cost = 0;
  const from = Array.from({ length: n }, () => 0);
  while (!queensDone(q)) {
    const row = q.cols.length;
    const col = free(q, row).find((c) => c >= from[row]);
    if (col === undefined) {
      from[row] = 0;
      from[row - 1] = q.cols[row - 1] + 1;
      q = lift(q);
      continue;
    }
    q = place(q, col).q;
    cost++;
  }
  return { q, cost };
}

/** Every position the moves can reach, breadth first: the fewest placements that stand n queens. */
function fewestPlacements(n: number) {
  let frontier: Queens[] = [startQueens(n)];
  const seen = new Set(['']);
  for (let cost = 0; frontier.length; cost++) {
    const next: Queens[] = [];
    // Lifting is free: positions reached by lifting belong to this same round.
    for (let i = 0; i < frontier.length; i++) {
      const q = frontier[i];
      if (queensDone(q)) return cost;
      const lifted = lift(q);
      if (lifted !== q && !seen.has(lifted.cols.join())) {
        seen.add(lifted.cols.join());
        frontier.push(lifted);
      }
      for (let c = 0; c < n; c++) {
        const placed = place(q, c);
        if (!placed.ok || seen.has(placed.q.cols.join())) continue;
        seen.add(placed.q.cols.join());
        next.push(placed.q);
      }
    }
    frontier = next;
  }
  return null;
}

test('deadends: the plain search makes 8, 5, 31 and 113 placements, and that is the fair count', () => {
  assert.deepEqual([4, 5, 6, 8].map((n) => leftToRight(n).placements), [8, 5, 31, 113]);
  for (const level of queenLevels) {
    const n = (level.setup as { n: number }).n;
    const search = leftToRight(n);
    assert.equal(search.cols.length, n);
    assert.ok(valid(search.cols));
    assert.equal(level.fair, search.placements, level.id);
    // The same search, played with the game's own moves, costs the same.
    const played = playLeftToRight(n);
    assert.equal(played.cost, search.placements, level.id);
    assert.equal(played.q.undone, search.undone, level.id);
    assert.deepEqual(played.q.cols, search.cols);
  }
});

test('deadends: queens pars are the true fewest: one placement a queen, no dead end', () => {
  for (const level of queenLevels) {
    const n = (level.setup as { n: number }).n;
    assert.equal(level.par, n, level.id);
    assert.equal(fewestPlacements(n), n, level.id);
    // A clean run: the search's own solution, placed straight down.
    let q = startQueens(n);
    for (const c of leftToRight(n).cols) {
      const placed = place(q, c);
      assert.equal(placed.ok, true);
      q = placed.q;
    }
    assert.equal(queensDone(q), true);
    assert.equal(q.undone, 0);
    assert.ok(level.par <= level.fair);
  }
});

test('deadends: a branch of the sum dies when it passes the target or cannot reach it', () => {
  let s = startSum([5, 4, 3], 7);
  assert.equal(fate(s), 'open');
  s = decide(decide(s, true), true); // 9
  assert.equal(fate(s), 'over');
  assert.equal(decide(s, false), s); // nothing can be chosen on a dead branch
  s = undo(s);
  assert.equal(s.undone, 1);
  s = decide(s, false); // 5, with 3 left
  assert.equal(taken(s), 5);
  assert.equal(left(s), 3);
  assert.equal(fate(s), 'open');
  s = decide(s, false); // 5, nothing left
  assert.equal(fate(s), 'short');
  s = decide(undo(undo(undo(s))), false); // skip the 5
  assert.equal(fate(decide(decide(s, true), true)), 'hit');
});

/** Every position the sum's moves can reach, breadth first: the fewest choices that hit the target. */
function fewestBySearch(beads: number[], target: number) {
  let frontier: Sum[] = [startSum(beads, target)];
  const seen = new Set(['']);
  const key = (s: Sum) => s.picks.map((p) => (p ? 't' : 's')).join('');
  for (let cost = 0; frontier.length; cost++) {
    const next: Sum[] = [];
    for (let i = 0; i < frontier.length; i++) {
      const s = frontier[i];
      if (fate(s) === 'hit') return cost;
      const back = undo(s);
      if (back !== s && !seen.has(key(back))) {
        seen.add(key(back));
        frontier.push(back);
      }
      for (const take of [true, false]) {
        const after = decide(s, take);
        if (after === s || seen.has(key(after))) continue;
        seen.add(key(after));
        next.push(after);
      }
    }
    frontier = next;
  }
  return null;
}

test('deadends: the sum level: par is the fewest choices, fair is what take-first spends', () => {
  const { beads, target } = sumLevel.setup as { beads: number[]; target: number };
  assert.equal(fewestChoices(beads, target), 5);
  assert.equal(fewestBySearch(beads, target), 5);
  assert.equal(sumLevel.par, 5);
  const plain = takeFirst(beads, target)!;
  assert.equal(plain.choices, 16);
  assert.equal(plain.undone, 11);
  assert.equal(sumLevel.fair, 16);
  // The clean line: take 9, take 4, skip 7, take 6, take 2.
  let s = startSum(beads, target);
  for (const take of [true, true, false, true, true]) s = decide(s, take);
  assert.equal(fate(s), 'hit');
  assert.equal(s.undone, 0);
});

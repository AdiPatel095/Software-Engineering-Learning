import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/pinch/index.ts';
import { beam, hasPair, held, open, solved, spent, start, step, walk, type Hand, type State } from '../../../web/src/games/pinch/logic.ts';
import { rng } from '../../../web/src/games/kit/rng.ts';

const pairsBetween = (s: State) => ((s.right - s.left + 1) * (s.right - s.left)) / 2;

test('pinch: the hands start on the end beads and the beam weighs them against the target', () => {
  const s = start([1, 3, 8, 11, 12, 17], 19);
  assert.deepEqual([s.left, s.right, held(s), beam(s), open(s)], [0, 5, 18, 'light', 15]);
  assert.equal(beam(start([1, 3, 8, 11, 12, 17], 18)), 'level');
  assert.equal(beam(start([1, 3, 8, 11, 12, 17], 17)), 'heavy');
});

test('pinch: a step that follows the beam rules out a row of pairs, any other step rules out nothing', () => {
  const s = start([1, 3, 8, 11, 12, 17], 19);
  // Too light: the left bead is too small for everything, so the left hand moving in rules out its 5 pairs.
  const good = step(s, 'left', 1);
  assert.deepEqual([good.moved, good.ruled, open(good.state), good.state.left], [true, 5, 10, 1]);
  assert.equal(spent(good.state, 0), true);
  // The right hand moving in is a legal step, but the beam did not call for it.
  const bad = step(s, 'right', -1);
  assert.deepEqual([bad.moved, bad.ruled, open(bad.state), bad.state.right], [true, 0, 15, 4]);
  assert.equal(spent(bad.state, 5), false);
  // Moving back out rules out nothing and forgets nothing.
  const back = step(good.state, 'left', -1);
  assert.deepEqual([back.moved, back.ruled, open(back.state), back.state.left], [true, 0, 10, 0]);
});

test('pinch: the hands stay on the rod and never pass each other', () => {
  const s = start([2, 4, 9], 100);
  assert.equal(step(s, 'left', -1).moved, false);
  assert.equal(step(s, 'right', 1).moved, false);
  const met = step(step(s, 'left', 1).state, 'left', 1).state;
  assert.deepEqual([met.left, met.right, beam(met)], [2, 2, 'met']);
  assert.equal(step(met, 'left', 1).moved, false);
  assert.equal(step(met, 'right', -1).moved, false);
});

test('pinch: whatever is played, the beam never rules out a pair that makes the target', () => {
  const random = rng(3);
  for (let round = 0; round < 400; round++) {
    const n = 4 + Math.floor(random() * 8);
    const set = new Set<number>();
    while (set.size < n) set.add(1 + Math.floor(random() * 40));
    const beads = [...set].sort((a, b) => a - b);
    const target = beads[Math.floor(random() * n)] + beads[Math.floor(random() * n)];
    let s = start(beads, target);
    for (let move = 0; move < 40; move++) {
      const hand: Hand = random() < 0.5 ? 'left' : 'right';
      s = step(s, hand, random() < 0.5 ? -1 : 1).state;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (s.out[i * n + j]) assert.notEqual(beads[i] + beads[j], target);
    }
  }
});

test('pinch: following the beam, the pairs left are exactly the pairs between the hands', () => {
  for (const level of game.levels) {
    let s = start(level.setup.beads, level.setup.target);
    for (const hand of walk(level.setup.beads, level.setup.target).moves) {
      const before = open(s);
      const r = step(s, hand, hand === 'left' ? 1 : -1);
      assert.equal(r.ruled, s.right - s.left, `${level.id}: a whole row`);
      assert.equal(open(r.state), before - r.ruled);
      s = r.state;
      assert.equal(open(s), pairsBetween(s), level.id);
    }
    assert.ok(solved(s), level.id);
  }
});

// Every way of moving the hands, searched breadth first, with all that the beam has ruled out kept as part
// of the position.
function shortest(beads: number[], target: number) {
  const key = (s: State) => `${s.left},${s.right},${s.out.map((o) => (o ? 1 : 0)).join('')}`;
  let frontier = [start(beads, target)];
  const seen = new Set(frontier.map(key));
  for (let depth = 0; frontier.length; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      if (solved(s)) return depth;
      for (const hand of ['left', 'right'] as const) {
        for (const by of [-1, 1] as const) {
          const r = step(s, hand, by);
          if (!r.moved) continue;
          const k = key(r.state);
          if (seen.has(k)) continue;
          seen.add(k);
          next.push(r.state);
        }
      }
    }
    frontier = next;
  }
  return -1;
}

test('pinch: every level\'s par is the fewest steps of any way of moving the hands, and the walk takes it', () => {
  assert.deepEqual(game.levels.map((l) => l.setup.beads.length), [6, 8, 10, 12, 10]);
  for (const level of game.levels) {
    const { beads, target } = level.setup;
    assert.deepEqual([...beads].sort((a, b) => a - b), beads, `${level.id}: the rod is sorted`);
    assert.equal(new Set(beads).size, beads.length, `${level.id}: no bead twice`);
    const w = walk(beads, target);
    assert.equal(level.par, w.steps, level.id);
    assert.equal(level.fair, level.par + 2, level.id);
    assert.equal(shortest(beads, target), level.par, level.id);
    if (w.pair) {
      const [i, j] = w.pair;
      assert.equal(beads[i] + beads[j], target, level.id);
      assert.equal(w.steps, i + (beads.length - 1 - j), level.id);
      // The beam is needed: both hands have to move, and more than once each.
      assert.ok(w.moves.filter((m) => m === 'left').length >= 2 && w.moves.filter((m) => m === 'right').length >= 2, level.id);
    }
  }
});

test('pinch: the first four rods hold exactly one pair, the last holds none and costs n - 1', () => {
  const count = (beads: number[], target: number) => beads.flatMap((a, i) => beads.slice(i + 1).map((b) => a + b)).filter((sum) => sum === target).length;
  for (const level of game.levels.slice(0, 4)) assert.equal(count(level.setup.beads, level.setup.target), 1, level.id);
  const last = game.levels[4];
  assert.equal(hasPair(last.setup.beads, last.setup.target), false);
  assert.equal(last.par, last.setup.beads.length - 1);
});

test('pinch: on a rod with no pair, meeting is not enough: every pair has to have been ruled out', () => {
  const { beads, target } = game.levels[4].setup;
  // One hand slid all the way across reads the beam nine times and proves almost nothing.
  let s = start(beads, target);
  for (let k = 0; k < beads.length - 1; k++) s = step(s, 'left', 1).state;
  assert.equal(beam(s), 'met');
  assert.ok(open(s) > 0);
  assert.equal(solved(s), false);
});

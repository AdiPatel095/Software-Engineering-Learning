import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/window/index.ts';
import { claim, counts, move, optimum, PENALTY, settled, slide, start, total, twice, type State, type Strip } from '../../../web/src/games/window/logic.ts';

const colors: Strip = { kind: 'clean', beads: [0, 1, 0, 2, 3, 2] };
const numbers: Strip = { kind: 'sum', beads: [4, 4, 6, 3, 6, 9, 1, 9, 2], need: 12 };

/** Play a line of moves: r and l move that edge a seat right, R and L a seat left. */
function play(strip: Strip, line: string): State {
  let s = start();
  for (const c of line) {
    const r = move(strip, s, c === 'r' || c === 'R' ? 'right' : 'left', c === 'r' || c === 'l' ? 1 : -1);
    assert.ok(r.moved, `${c} in ${line}`);
    s = r.state;
  }
  return s;
}

test('window: what the window holds', () => {
  assert.deepEqual(twice(colors, 0, 2), []);
  assert.deepEqual(twice(colors, 0, 3), [0]);
  assert.deepEqual(twice(colors, 0, 6), [0, 2]);
  assert.equal(counts(colors, 1, 5), true);
  assert.equal(counts(colors, 2, 2), false, 'an empty window is no stretch');
  assert.equal(total(numbers, 4, 6), 15);
  assert.equal(counts(numbers, 4, 6), true);
  assert.equal(counts(numbers, 5, 7), false);
  // Settled is where the left edge stops: nothing repeats, or the sum has dropped under what is needed.
  assert.equal(settled(colors, 1, 5), true);
  assert.equal(settled(colors, 0, 3), false);
  assert.equal(settled(numbers, 4, 6), false);
  assert.equal(settled(numbers, 5, 6), true);
});

test('window: the edges stay on the strip and never cross, and the best stretch seen is kept', () => {
  const s = start();
  assert.equal(move(colors, s, 'left', 1).moved, false);
  assert.equal(move(colors, s, 'left', -1).moved, false);
  assert.equal(move(colors, s, 'right', -1).moved, false);
  assert.equal(move(colors, play(colors, 'rrrrrr'), 'right', 1).moved, false);
  // A B is found, then A B A repeats; B A C D is the longest, and it is still remembered at the end.
  assert.deepEqual(play(colors, 'rr').best, [0, 2]);
  assert.deepEqual(play(colors, 'rrr').best, [0, 2]);
  assert.deepEqual(play(colors, 'rrrlrr').best, [1, 5]);
  assert.deepEqual(play(colors, 'rrrlrrrlll'), { l: 4, r: 6, best: [1, 5] });
  // On a sum strip, shorter is better.
  assert.deepEqual(play(numbers, 'rrr').best, [0, 3]);
  assert.deepEqual(play(numbers, 'rrrlrlrlrl').best, [4, 6]);
});

test('window: a claim is right only at the end of the sweep, and says what is missing before', () => {
  assert.equal(claim(colors, play(colors, 'rrrlrr')), 'unseen');
  assert.equal(claim(colors, play(colors, 'rrrlrrr')), 'open');
  assert.equal(claim(colors, play(colors, 'rrrlrrrll')), 'open');
  assert.equal(claim(colors, play(colors, 'rrrlrrrlll')), 'right');
  // The lazy sweep: the right edge run to the end, then the left edge pulled in. It never sees B A C D.
  assert.equal(claim(colors, play(colors, 'rrrrrrllll')), 'short');
  assert.equal(claim(numbers, play(numbers, 'rrrlrlrlrllrrlr')), 'open');
  assert.equal(claim(numbers, play(numbers, 'rrrlrlrlrllrrlrl')), 'right');
  assert.equal(PENALTY, 2);
});

test('window: the standard slide never moves an edge back and stops where a claim is right', () => {
  for (const level of game.levels) {
    const { strip } = level.setup;
    const n = strip.beads.length;
    const { moves, state } = slide(strip);
    assert.equal(moves.filter((m) => m === 'right').length, n, `${level.id}: the right edge crosses the strip once`);
    assert.equal(moves.filter((m) => m === 'left').length, state.l, level.id);
    assert.ok(moves.length <= 2 * n, `${level.id}: at most 2n steps`);
    assert.equal(claim(strip, state), 'right', level.id);
    assert.equal(level.par, moves.length, level.id);
  }
});

// Every way of moving the two edges, searched breadth first. A position is the two edges and the length
// of the best stretch seen. A wrong claim costs two steps and changes nothing, so it is never on a shortest line.
function shortest(strip: Strip) {
  const key = (s: State) => `${s.l},${s.r},${s.best ? s.best[1] - s.best[0] : 0}`;
  let frontier = [start()];
  const seen = new Set(frontier.map(key));
  for (let depth = 0; frontier.length; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      if (claim(strip, s) === 'right') return depth;
      for (const edge of ['left', 'right'] as const) {
        for (const by of [-1, 1] as const) {
          const r = move(strip, s, edge, by);
          if (!r.moved || seen.has(key(r.state))) continue;
          seen.add(key(r.state));
          next.push(r.state);
        }
      }
    }
    frontier = next;
  }
  return -1;
}

test('window: every level\'s par is the fewest steps of any way of moving the edges', () => {
  for (const level of game.levels) assert.equal(shortest(level.setup.strip), level.par, level.id);
});

test('window: the levels grow, the best stretch is in the middle, and the lazy sweep misses it', () => {
  assert.deepEqual(game.levels.map((l) => [l.setup.strip.kind, l.setup.strip.beads.length]), [['clean', 6], ['clean', 9], ['clean', 12], ['sum', 9], ['sum', 12]]);
  for (const level of game.levels) {
    const { strip } = level.setup;
    const n = strip.beads.length;
    assert.equal(level.fair, level.par + Math.ceil(n / 2), level.id);
    // One best stretch, touching neither end of the strip.
    const best = optimum(strip);
    const where: [number, number][] = [];
    for (let l = 0; l < n; l++) for (let r = l + 1; r <= n; r++) if (counts(strip, l, r) && r - l === best) where.push([l, r]);
    assert.equal(where.length, 1, `${level.id}: one best stretch`);
    assert.ok(where[0][0] > 0 && where[0][1] < n, `${level.id}: not at an end`);
    assert.deepEqual(slide(strip).state.best, where[0], level.id);
    // Run the right edge to the end, then pull the left edge in until the window settles: the claim fails.
    let s = start();
    for (let k = 0; k < n; k++) s = move(strip, s, 'right', 1).state;
    while (!settled(strip, s.l, s.r)) s = move(strip, s, 'left', 1).state;
    assert.equal(claim(strip, s), 'short', level.id);
    // What makes the window work on a sum: every bead is positive, and none reaches the sum alone.
    if (strip.kind === 'sum') assert.ok(strip.beads.every((v) => v > 0 && v < strip.need), level.id);
  }
});

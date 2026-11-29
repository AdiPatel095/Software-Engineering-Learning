import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/neighbors/index.ts';
import { cycles, fewest, inOrder, inversions, swapped } from '../../../web/src/games/neighbors/logic.ts';

test('neighbors: pairs out of order, and what a swap of neighbors does to them', () => {
  assert.equal(inversions([5, 4, 3, 2, 1]), 10);
  assert.equal(inversions([1, 2, 3]), 0);
  // A neighbor swap changes the count by exactly one.
  const a = [4, 1, 6, 2, 7, 3, 5];
  for (let i = 0; i < a.length - 1; i++) assert.equal(Math.abs(inversions(swapped(a, i, i + 1)) - inversions(a)), 1);
});

test('neighbors: cycles give the fewest long swaps', () => {
  assert.equal(cycles([1, 2, 3]), 3);
  assert.equal(fewest([7, 6, 5, 4, 3, 2, 1], 'any'), 3);
  assert.equal(fewest([3, 7, 1, 6, 2, 4, 5], 'any'), 4);
});

// Search every way of swapping: the par in the level list is the true fewest.
function shortest(start: number[], rule: 'neighbors' | 'any') {
  const seen = new Set([start.join()]);
  let frontier = [start];
  for (let depth = 0; frontier.length; depth++) {
    const next: number[][] = [];
    for (const a of frontier) {
      if (inOrder(a)) return depth;
      for (let i = 0; i < a.length; i++) {
        for (let j = i + 1; j < (rule === 'neighbors' ? Math.min(a.length, i + 2) : a.length); j++) {
          const b = swapped(a, i, j);
          if (!seen.has(b.join())) {
            seen.add(b.join());
            next.push(b);
          }
        }
      }
    }
    frontier = next;
  }
  return -1;
}

test('neighbors: every level can be solved for its par and for nothing less', () => {
  for (const level of game.levels) assert.equal(shortest(level.setup.beads, level.setup.rule), level.par, level.id);
});

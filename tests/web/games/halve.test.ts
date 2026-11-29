import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/halve/index.ts';
import { fewest, left, look, start, type Mode } from '../../../web/src/games/halve/logic.ts';

// Always look at the middle of what is left.
function halving(n: number, mode: Mode) {
  let s = start(n, mode);
  let looks = 0;
  while (s.found === null) {
    const at = mode === 'find' ? Math.floor((s.lo + s.hi) / 2) : Math.floor((s.lo + s.hi - 1) / 2);
    const r = look(s, at);
    assert.equal(r.learned, true);
    s = r.state;
    looks++;
    assert.ok(looks < 64);
  }
  return looks;
}

// Open the lids one after another from the left.
function walking(n: number, mode: Mode) {
  let s = start(n, mode);
  let looks = 0;
  for (let at = 1; s.found === null; at++) {
    s = look(s, at).state;
    looks++;
  }
  return looks;
}

test('halve: looking at the middle meets the par at every size, in both modes', () => {
  for (const n of [1, 2, 3, 7, 8, 31, 64, 100, 1000, 1_000_000]) {
    assert.equal(halving(n, 'find'), fewest(n, 'find'), `find ${n}`);
    if (n > 1) assert.equal(halving(n, 'first'), fewest(n, 'first'), `first ${n}`);
  }
});

test('halve: the row keeps the answer on the larger side, so walking it costs the whole row', () => {
  assert.equal(walking(31, 'find'), 31);
  assert.equal(walking(64, 'first'), 63);
});

test('halve: a look outside what is left teaches nothing', () => {
  let s = start(15, 'find');
  s = look(s, 8).state;
  assert.equal(left(s), 7);
  const again = look(s, 8);
  assert.equal(again.learned, false);
  assert.equal(left(again.state), 7);
});

test('halve: level pars are the true fewest', () => {
  for (const level of game.levels) assert.equal(level.par, fewest(level.setup.n, level.setup.mode), level.id);
});

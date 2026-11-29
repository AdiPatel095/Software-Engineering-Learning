import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/rings/index.ts';
import { byRings, byWalking, cheapest, done, fewestTaps, floor, offer, stale, staleNow, start, steps, tap, waiting, type State } from '../../../web/src/games/rings/logic.ts';
import { rng } from '../../../web/src/games/kit/rng.ts';

const SQUARE = ['+---+---+', '  D   . |', '+   +   +', '| .   . |', '+---+---+'];
// Two rooms deep, with the short way to the far room walled off... except by the long way round.
const LOOP = ['+---+---+---+', '  D   .   . |', '+   +---+   +', '| .   .   . |', '+---+---+---+'];

test('rings: a drawing becomes rooms, doorways and walls', () => {
  const f = floor(SQUARE);
  assert.equal(f.cols, 2);
  assert.equal(f.rows, 2);
  assert.deepEqual(f.rooms, [0, 1, 2, 3]);
  assert.equal(f.door, 0);
  assert.equal(f.entry, 3, 'the doorway is the gap in the west wall');
  assert.deepEqual(f.onto[0].sort(), [1, 2]);
  // The outer wall is 8 cell sides, less the doorway: four lines once the pieces are joined up.
  assert.equal(f.walls.length, 4);
  assert.equal(f.walls.reduce((sum, [x1, y1, x2, y2]) => sum + (x2 - x1) + (y2 - y1), 0), 7);
  for (const l of game.levels) {
    const g = floor(l.setup.plan);
    assert.equal(g.rooms.filter((room) => g.kind[room] === 'door').length, 1, `${l.id}: one door`);
    assert.ok(g.entry >= 0, `${l.id}: the door opens to the outside`);
    assert.ok(g.rooms.every((room) => Number.isFinite(steps(g)[room])), `${l.id}: every room can be reached`);
    for (const a of g.rooms) for (const b of g.onto[a]) assert.ok(g.onto[b].includes(a), `${l.id}: a doorway works both ways`);
  }
});

test('rings: a tap writes one more than the lowest numbered neighbor', () => {
  const f = floor(LOOP);
  let s = start(f);
  assert.equal(offer(f, s, 1), 1);
  assert.equal(offer(f, s, 2), null, 'a room with no numbered neighbor cannot be numbered');
  assert.equal(tap(f, s, 2).did, null);
  assert.equal(tap(f, s, 0).did, null, 'the door keeps its 0');
  // Walk the long way round: 1, 2, 3, 4 ...
  for (const room of [1, 2, 5, 4]) s = tap(f, s, room).state;
  assert.deepEqual(s.label, [0, 1, 2, null, 4, 3]);
  // ... then the room under the door: it is 1, and the 4 beside it is now too high.
  s = tap(f, s, 3).state;
  assert.equal(s.label[3], 1);
  assert.ok(stale(f, s, 4));
  assert.equal(done(f, s), false, 'not solved while a label is stale');
  assert.equal(tap(f, s, 5).did, null, 'a label that is right is left alone');
  const fixed = tap(f, s, 4);
  assert.equal(fixed.did, 'redo');
  assert.equal(fixed.state.label[4], 2);
  assert.equal(fixed.state.redone, 1);
  assert.ok(done(f, fixed.state));
});

test('rings: a stale label can make its neighbor stale in turn', () => {
  const f = floor(game.levels[2].setup.plan);
  let s = start(f);
  // Round the outside of the spiral and back along the second arm, to the room under the hole.
  const walk = [1, 2, 3, 4, 5, 11, 17, 23, 29, 35, 34, 33, 32, 31, 30, 24, 18, 12, 6, 7, 8, 9];
  for (const room of walk) s = tap(f, s, room).state;
  assert.equal(s.label[9], 4, 'the hole in the wall');
  assert.equal(s.label[8], 21);
  assert.equal(staleNow(f, s), 1, 'only the room next to it is stale at first');
  let fixes = 0;
  for (let w = waiting(f, s).find((x) => x.stale); w; w = waiting(f, s).find((x) => x.stale)) {
    s = tap(f, s, w.room).state;
    fixes++;
  }
  assert.equal(fixes, 8, 'and mending it runs back along the corridor');
});

test('rings: however a floor is played, it ends on the true distances', () => {
  for (const l of game.levels) {
    const f = floor(l.setup.plan);
    const truth = steps(f);
    assert.deepEqual(cheapest(f), truth, `${l.id}: every step costs 1`);
    const random = rng(7);
    for (let game = 0; game < 20; game++) {
      let s = start(f);
      let taps = 0;
      while (!done(f, s)) {
        const open = waiting(f, s);
        s = tap(f, s, open[Math.floor(random() * open.length)].room).state;
        taps++;
      }
      assert.deepEqual(f.rooms.map((room) => s.label[room]), f.rooms.map((room) => truth[room]), l.id);
      assert.ok(taps >= l.par, `${l.id}: nothing beats par`);
      assert.equal(taps, f.rooms.length - 1 + s.redone);
    }
  }
});

test('rings: every level can be solved for its par and for nothing less', () => {
  for (const l of game.levels) {
    const f = floor(l.setup.plan);
    assert.equal(l.par, f.rooms.length - 1, `${l.id}: par is one label a room`);
    assert.equal(fewestTaps(f), l.par, `${l.id}: the search finds nothing cheaper`);
    assert.equal(byRings(f), l.par, `${l.id}: ring by ring, nothing is written twice`);
    assert.ok(byWalking(f) > l.par, `${l.id}: depth first has labels to redo`);
    assert.ok(l.fair > l.par && l.fair <= byWalking(f), `${l.id}: fair sits between par and walking depth first`);
  }
});

test('rings: the search is a real one', () => {
  // On a floor too small to go wrong by accident, try every order of tapping outright.
  const f = floor(LOOP);
  let best = Infinity;
  const walk = (s: State, taps: number) => {
    if (taps >= best) return;
    if (done(f, s)) {
      best = taps;
      return;
    }
    for (const w of waiting(f, s)) walk(tap(f, s, w.room).state, taps + 1);
  };
  walk(start(f), 0);
  assert.equal(best, 5);
  assert.equal(fewestTaps(f), 5);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/tolls/index.ts';
import { PRICE, byRings, byRoute, cheapest, cheapestFirst, done, fewestTaps, floor, lowest, offer, stale, start, steps, tap, waiting, type State } from '../../../web/src/games/tolls/logic.ts';
import { rng } from '../../../web/src/games/kit/rng.ts';

// Door, mud, plain along the top; plain all the way round underneath.
const DITCH = ['+---+---+---+', '  D   m   . |', '+   +   +   +', '| .   .   . |', '+---+---+---+'];
// Door, water, a slide running east, then two plain rooms; the plain way round runs underneath.
const CHUTE = ['+---+---+---+---+---+', '  D   w   >   .   . |', '+   +---+---+   +   +', '| .   .   .   .   . |', '+---+---+---+---+---+'];

const plain = game.levels.filter((l) => floor(l.setup.plan).slides.length === 0);
const sliding = game.levels.filter((l) => floor(l.setup.plan).slides.length > 0);

test('tolls: a label is the cheapest way in through the rooms labeled so far', () => {
  assert.deepEqual([PRICE.plain, PRICE.mud, PRICE.water, PRICE.slide], [1, 3, 6, -5]);
  const f = floor(DITCH);
  let s = start(f);
  assert.equal(offer(f, s, 1), 3, 'mud costs 3 to step into');
  assert.equal(offer(f, s, 3), 1);
  // Through the mud: 3, then 4 on the room past it.
  s = tap(f, s, 1).state;
  s = tap(f, s, 2).state;
  assert.equal(s.label[2], 4);
  // Round underneath: 1, 2, 3. The room past the mud could now be 4 from below as well: no change.
  for (const room of [3, 4, 5]) s = tap(f, s, room).state;
  assert.equal(stale(f, s, 2), false);
  assert.ok(done(f, s));
  assert.deepEqual(cheapest(f), [0, 3, 4, 1, 2, 3]);
});

test('tolls: the rod holds every room that could be written on, the cheapest first', () => {
  const f = floor(game.levels[0].setup.plan);
  let s = start(f);
  assert.deepEqual(waiting(f, s).map((w) => [w.room, w.offer]), [[4, 1], [1, 3]]);
  s = tap(f, s, 1).state;
  s = tap(f, s, 2).state;
  s = tap(f, s, 3).state;
  s = tap(f, s, 7).state;
  assert.equal(s.label[7], 8, 'written by way of the mud');
  for (const room of [4, 8, 9, 10, 11]) s = tap(f, s, room).state;
  // The plain way round has arrived: the 8 is stale, and waits on the rod as the 6 it should be.
  assert.ok(stale(f, s, 7));
  assert.deepEqual(waiting(f, s).find((w) => w.room === 7), { room: 7, offer: 6, stale: true });
  const line = waiting(f, s).map((w) => w.offer);
  assert.deepEqual(line, [...line].sort((a, b) => a - b));
});

test('tolls: a slide lets in on one side and out on the other, and pays', () => {
  const f = floor(CHUTE);
  assert.deepEqual(f.slides, [{ at: 2, side: 1 }]);
  assert.deepEqual(f.into[2], [1], 'it is stepped onto from the west only');
  assert.deepEqual(f.onto[2], [3], 'and lets out to the east only');
  assert.ok(!f.onto[3].includes(2) && !f.into[1].includes(2), 'no way back up it');
  assert.deepEqual(cheapest(f), [0, 6, 1, 2, 3, 1, 2, 3, 3, 4]);
  for (const l of sliding) {
    const g = floor(l.setup.plan);
    assert.equal(g.slides.length, 1, `${l.id}: one slide`);
    assert.ok(lowest(cheapest(g), g) >= 0, `${l.id}: no total goes below zero`);
  }
});

test('tolls: however a floor is played, it ends on the true totals', () => {
  for (const l of game.levels) {
    const f = floor(l.setup.plan);
    const truth = cheapest(f);
    const random = rng(11);
    for (let round = 0; round < 20; round++) {
      let s = start(f);
      let taps = 0;
      while (!done(f, s)) {
        const line = waiting(f, s);
        s = tap(f, s, line[Math.floor(random() * line.length)].room).state;
        taps++;
      }
      assert.deepEqual(f.rooms.map((room) => s.label[room]), f.rooms.map((room) => truth[room]), l.id);
      assert.ok(taps >= l.par, `${l.id}: nothing beats par`);
    }
  }
});

test('tolls: every level can be solved for its par and for nothing less', () => {
  for (const l of game.levels) {
    const f = floor(l.setup.plan);
    assert.ok(f.rooms.every((room) => Number.isFinite(steps(f)[room])), `${l.id}: every room can be reached`);
    assert.equal(fewestTaps(f), l.par, `${l.id}: the search finds nothing cheaper`);
    assert.equal(byRoute(f), l.par, `${l.id}: along the cheapest routes, nothing is written twice`);
    assert.equal(l.par, f.rooms.length - 1, `${l.id}: which is one label a room`);
    assert.ok(l.fair > l.par, `${l.id}: fair is above par`);
  }
});

test('tolls: with no price below zero, cheapest first never writes a label twice', () => {
  assert.equal(plain.length, 3);
  for (const l of plain) {
    const f = floor(l.setup.plan);
    assert.deepEqual(cheapestFirst(f), { least: l.par, most: l.par }, `${l.id}: whichever way the ties fall`);
    assert.ok(byRings(f) > l.par, `${l.id}: ring by ring does, because fewest steps is not cheapest`);
    assert.ok(l.fair <= Math.max(l.par + 2, byRings(f)), `${l.id}: fair is no more than going ring by ring, with two to spare at least`);
  }
});

test('tolls: with a slide, cheapest first goes wrong whichever way its ties fall', () => {
  assert.equal(sliding.length, 1);
  for (const l of sliding) {
    const f = floor(l.setup.plan);
    const { least, most } = cheapestFirst(f);
    assert.equal(least, l.par + 3, `${l.id}: at least three labels redone`);
    assert.equal(most, l.fair, `${l.id}: fair is the worst that cheapest first does`);
    assert.equal(l.n, undefined, `${l.id}: kept off the growth chart`);
  }
});

test('tolls: the search is a real one', () => {
  // On a floor small enough, try every order of tapping outright.
  for (const [plan, least] of [[DITCH, 5], [CHUTE, 9]] as const) {
    const f = floor([...plan]);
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
    assert.equal(best, least);
    assert.equal(fewestTaps(f), least);
  }
});

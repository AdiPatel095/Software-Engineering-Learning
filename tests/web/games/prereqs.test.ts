import assert from 'node:assert/strict';
import { test } from 'node:test';

import game, { reading } from '../../../web/src/games/prereqs/index.ts';
import { done, fewest, free, graph, kahn, left, loop, missing, name, order, start, stuck, sweep, take, type State } from '../../../web/src/games/prereqs/logic.ts';

// Socks before shoes, shirt before jacket, shoes and jacket before leaving.
const DRESS = graph(5, [[0, 1], [2, 3], [1, 4], [3, 4]]);
// 0 can go; 1, 2 and 3 wait on each other; 4 waits behind them.
const KNOT = graph(5, [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]]);

test('prereqs: a task is taken only when everything it waits for has been', () => {
  let s = start();
  assert.deepEqual(free(DRESS, s), [0, 2]);
  const early = take(DRESS, s, 4);
  assert.equal(early.took, false);
  assert.deepEqual(early.blocking, [1, 3], 'the links that hold it');
  assert.equal(early.state.wasted, 1, 'a refused tap is still a tap');
  assert.deepEqual(early.state.taken, []);
  s = take(DRESS, early.state, 0).state;
  assert.deepEqual(missing(DRESS, s, 1), [], 'taking a task lowers the count of what it points at');
  assert.deepEqual(missing(DRESS, s, 4), [1, 3]);
  for (const t of [1, 2, 3, 4]) s = take(DRESS, s, t).state;
  assert.deepEqual(s.taken, [0, 1, 2, 3, 4]);
  assert.ok(done(DRESS, s));
  assert.equal(take(DRESS, s, 2).state, s, 'a task is taken once');
});

test('prereqs: "there is a loop" is right exactly when tasks are left and none can be taken', () => {
  let s = start();
  const soon = name(KNOT, s);
  assert.equal(soon.right, false, 'task 0 can still be taken');
  assert.equal(soon.state.wasted, 1);
  s = take(KNOT, soon.state, 0).state;
  assert.deepEqual(left(KNOT, s).map((t) => missing(KNOT, s, t).length), [1, 1, 1, 1], 'no zero among what is left');
  assert.ok(stuck(KNOT, s));
  const said = name(KNOT, s);
  assert.ok(said.right && done(KNOT, said.state));
  // With no loop it is never right: when nothing is free, nothing is left.
  const all = (state: State): void => {
    assert.equal(stuck(DRESS, state), false);
    for (const t of free(DRESS, state)) all(take(DRESS, state, t).state);
  };
  all(start());
});

test("prereqs: Kahn's algorithm gives an order, and finds the loop when there is none", () => {
  assert.deepEqual(order(DRESS), [0, 2, 1, 3, 4]);
  assert.equal(order(KNOT), null);
  assert.deepEqual(kahn(KNOT), [0]);
  assert.deepEqual([...loop(KNOT)].sort(), [1, 2, 3], 'the loop itself, not the task waiting behind it');
  const round = loop(KNOT);
  for (const [i, t] of round.entries()) assert.ok(KNOT.feeds[t].includes(round[(i + 1) % round.length]), 'each task on the loop points at the next');
  assert.deepEqual(loop(DRESS), []);
});

test('prereqs: the levels are what they say', () => {
  const [five, eight, counted, twelve, knot] = game.levels;
  assert.deepEqual(game.levels.map((l) => l.setup.n), [5, 8, 8, 12, 9]);
  assert.deepEqual(game.levels.map((l) => l.setup.counts), [false, false, true, true, true]);
  assert.deepEqual(game.levels.map((l) => l.setup.loop), [false, false, false, false, true]);
  assert.deepEqual(counted.setup.links, eight.setup.links, 'the same eight, with counts');
  assert.deepEqual(counted.setup.at, eight.setup.at);
  for (const l of [five, eight, counted, twelve]) assert.ok(order(graph(l.setup.n, l.setup.links)), `${l.id}: an order exists`);
  const g = graph(knot.setup.n, knot.setup.links);
  assert.equal(order(g), null);
  assert.equal(kahn(g).length, 5, 'five can be taken');
  assert.equal(loop(g).length, 3, 'three wait in a circle');
  for (const l of game.levels) {
    const keys = l.setup.links.map(([a, b]) => `${a}>${b}`);
    assert.equal(new Set(keys).size, keys.length, `${l.id}: no link twice`);
    assert.ok(l.setup.links.every(([a, b]) => a !== b && a >= 0 && b >= 0 && a < l.setup.n && b < l.setup.n), `${l.id}: links join two tasks`);
    assert.equal(l.setup.at.length, l.setup.n);
  }
});

// How near a point comes to the stretch between two others.
function clearance(p: [number, number], a: [number, number], b: [number, number]) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const along = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - dx * along, p[1] - a[1] - dy * along);
}

test('prereqs: no link runs through a bead that is not its own, and no two beads touch', () => {
  for (const l of game.levels) {
    const { n, at, links } = l.setup;
    // A bead is this wide as a fraction of the field (see the board), so this is half of it.
    const radius = (n > 9 ? 0.118 : 0.138) / 2;
    for (let a = 0; a < n; a++) {
      assert.ok(at[a].every((v) => v >= radius && v <= 1 - radius), `${l.id}: bead ${a} is inside the field`);
      for (let b = a + 1; b < n; b++) assert.ok(Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]) > 2 * radius + 0.05, `${l.id}: beads ${a} and ${b} stand apart`);
    }
    for (const [a, b] of links) for (let c = 0; c < n; c++) if (c !== a && c !== b) assert.ok(clearance(at[c], at[a], at[b]) > radius + 0.03, `${l.id}: the link ${a} to ${b} clears bead ${c}`);
  }
});

test('prereqs: every level can be finished for its par and for nothing less', () => {
  for (const l of game.levels) {
    const g = graph(l.setup.n, l.setup.links);
    assert.equal(fewest(g), l.par, `${l.id}: the search over every set of taken tasks`);
    assert.equal(l.par, l.setup.loop ? kahn(g).length + 1 : l.setup.n, `${l.id}: one tap a task, and one to name the loop`);
    // Kahn's order, tapped out, spends exactly that and wastes nothing.
    let s = start();
    for (const t of kahn(g)) s = take(g, s, t).state;
    if (l.setup.loop) s = name(g, s).state;
    assert.ok(done(g, s), l.id);
    assert.equal(s.wasted, 0, l.id);
    assert.equal(s.taken.length + (s.named ? 1 : 0), l.par, l.id);
    assert.ok(l.fair > l.par, `${l.id}: fair is above par`);
  }
});

test('prereqs: trial and error wastes taps that the counts save', () => {
  for (const l of game.levels) {
    const g = graph(l.setup.n, l.setup.links);
    const round = reading(l.setup.at);
    assert.equal(sweep(g, round, true), l.par, `${l.id}: tapping only zeros is par`);
    assert.ok(sweep(g, round) > l.par, `${l.id}: tapping blind wastes taps`);
    if (!l.setup.counts) assert.ok(l.fair <= sweep(g, round), `${l.id}: fair is no more than tapping blind`);
  }
});

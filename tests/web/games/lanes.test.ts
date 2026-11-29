import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/lanes/index.ts';
import { colorAt, done, home, pays, send, start, turn, waitIn, work, type Plan, type State } from '../../../web/src/games/lanes/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
const play = (s: State, lane: number) => turn(send(s, lane)!.state);

test('lanes: a request waits one turn for every full turn of work queued ahead of it', () => {
  let s = start({ rates: [1, 2], sizes: [3, 3, 4, 1, 1] });
  // An empty lane: no wait, and the server starts on it in the same turn.
  let r = send(s, 0)!;
  assert.deepEqual([r.ok, r.wait], [true, 0]);
  s = turn(r.state);
  assert.equal(work(s.lanes[0]), 2);
  // Two units ahead at one a turn: two turns.
  r = send(s, 0)!;
  assert.equal(r.wait, 2);
  s = turn(r.state);
  assert.deepEqual([s.waited, s.longest, work(s.lanes[0])], [2, 2, 4]);
  // The fast server: four units, two a turn.
  s = play(s, 1);
  assert.equal(work(s.lanes[1]), 2);
  // Two units ahead at two a turn: the server gets to the new request only next turn.
  assert.equal(waitIn(s.lanes[1]), 1);
  s = play(s, 1);
  assert.deepEqual([s.waited, work(s.lanes[1])], [3, 1]);
  // One unit ahead at two a turn: it is reached this turn, so no wait, and both are finished.
  assert.equal(waitIn(s.lanes[1]), 0);
  s = play(s, 1);
  assert.deepEqual([s.waited, work(s.lanes[1]), done(s)], [3, 0, true]);
  assert.equal(send(s, 0), null);
});

test('lanes: a request is sent once a turn, and only to a lane that exists', () => {
  const s = start({ rates: [1, 1], sizes: [2, 2] });
  assert.equal(send(s, 2), null);
  const sent = send(s, 0)!.state;
  assert.equal(send(sent, 1), null);
  assert.equal(turn(s), s);
});

// The least waiting any way of playing can reach: try every lane for every request.
function fewest(plan: Plan): number {
  const memo = new Map<string, number>();
  const go = (t: number, queued: number[]): number => {
    if (t === plan.sizes.length) return 0;
    const key = `${t}:${queued.join()}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    let best = Infinity;
    plan.rates.forEach((rate, lane) => {
      const after = queued.map((q, i) => Math.max(0, q + (i === lane ? plan.sizes[t] : 0) - plan.rates[i]));
      best = Math.min(best, Math.floor(queued[lane] / rate) + go(t + 1, after));
    });
    memo.set(key, best);
    return best;
  };
  return go(0, plan.rates.map(() => 0));
}

// The most a player can pay who follows a rule of thumb to the letter but breaks its ties any way they like.
function worst(plan: Plan, score: (work: number, rate: number) => number): number {
  const memo = new Map<string, number>();
  const go = (s: State): number => {
    if (done(s)) return s.waited;
    const key = `${s.at}:${s.lanes.map(work).join()}`;
    const known = memo.get(key);
    if (known !== undefined) return s.waited + known;
    const scores = s.lanes.map((lane) => score(work(lane), lane.rate));
    const low = Math.min(...scores);
    const most = Math.max(...scores.flatMap((v, lane) => (v === low ? [go(play(s, lane))] : [])));
    memo.set(key, most - s.waited);
    return most;
  };
  return go(start(plan));
}

test('lanes: the free levels can be played for their par and for nothing less', () => {
  for (const id of ['alike', 'mixed', 'slow']) assert.equal(fewest(level(id).setup), level(id).par, id);
  assert.deepEqual(['alike', 'mixed', 'slow'].map((id) => level(id).par), [0, 4, 0]);
});

test('lanes: the rule of thumb of each free level reaches the par however its ties are broken', () => {
  // The least work left, where the servers are alike.
  assert.equal(worst(level('alike').setup, (w) => w), 0);
  assert.equal(worst(level('mixed').setup, (w) => w), 4);
  // The lane that is clear soonest, where one server is slow.
  assert.equal(worst(level('slow').setup, (w, rate) => w / rate), 0);
  // Reading only the work left there can go wrong: the slow lane looks as good as a fast one.
  assert.ok(worst(level('slow').setup, (w) => w) > 0);
});

test('lanes: the fair count is what round robin pays, where round robin is not already the best', () => {
  assert.equal(pays(level('alike').setup, 'robin'), 0);
  assert.equal(level('alike').fair, 2);
  assert.equal(pays(level('mixed').setup, 'robin'), 13);
  assert.equal(level('mixed').fair, 13);
  assert.equal(pays(level('slow').setup, 'robin'), 12);
  assert.equal(level('slow').fair, 12);
});

// Play a sticky level by its rule, noting which lane every color was on when the lane went down and after.
function sticky(id: string) {
  const plan = level(id).setup;
  let s = start(plan);
  let before: Record<number, number> = {};
  const homes = (st: State) => Object.fromEntries(st.lanes.flatMap((lane, i) => lane.holds.map((c) => [c, i])));
  while (!done(s)) {
    if (s.at === plan.sticky!.down.before) before = homes(s);
    const color = colorAt(s)!;
    const to = home(s, color);
    // Every other lane turns the request away: it costs a turn and nothing else changes.
    for (let lane = 0; lane < s.lanes.length; lane++) {
      if (lane === to) continue;
      const r = send(s, lane)!;
      assert.equal(r.ok, false);
      assert.deepEqual(r.state, { ...s, waited: s.waited + 1 });
    }
    const r = send(s, to)!;
    assert.equal(r.ok, true);
    s = turn(r.state);
  }
  return { s, before, after: homes(s) };
}

test('lanes: by number, most colors move when a lane goes down', () => {
  const { s, before, after } = sticky('sticky');
  assert.deepEqual(before, { 1: 1, 2: 2, 3: 0, 4: 1, 5: 2, 6: 0 });
  assert.deepEqual(after, { 1: 1, 2: 0, 3: 1, 4: 0, 5: 1, 6: 0 });
  assert.deepEqual([...s.moved].sort(), [2, 3, 4, 5]);
  assert.equal(s.lanes[2].up, false);
  // No request ever queues behind another here, so the cost is the colors that moved and nothing else.
  assert.equal(s.waited, 4);
  assert.equal(level('sticky').par, 4);
  assert.equal(level('sticky').fair, 6);
});

test('lanes: on a ring, only the colors of the dead lane move', () => {
  const { s, before, after } = sticky('ring');
  // The ring starts with every color on the lane that "mod 3" gives it.
  assert.deepEqual(before, { 1: 1, 2: 2, 3: 0, 4: 1, 5: 2, 6: 0 });
  assert.deepEqual(after, { 1: 1, 2: 0, 3: 0, 4: 1, 5: 0, 6: 0 });
  assert.deepEqual([...s.moved].sort(), [2, 5]);
  assert.equal(s.waited, 2);
  assert.equal(level('ring').par, 2);
  assert.equal(level('ring').fair, 4);
  assert.deepEqual(level('ring').setup.sticky!.colors, level('sticky').setup.sticky!.colors);
});

test('lanes: sticky levels ask for every color before the lane goes down and after it', () => {
  for (const id of ['sticky', 'ring']) {
    const { colors, down } = level(id).setup.sticky!;
    assert.deepEqual([...new Set(colors.slice(0, down.before))].sort(), [1, 2, 3, 4, 5, 6], id);
    assert.deepEqual([...colors.slice(down.before)].sort(), [1, 2, 3, 4, 5, 6], id);
    assert.equal(colors.length, level(id).setup.sizes.length);
  }
});

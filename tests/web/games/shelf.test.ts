import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/shelf/index.ts';
import { beads, need, nextUse, pays, serve, start, victim, wanted, type Bead, type State } from '../../../web/src/games/shelf/logic.ts';

test('shelf: a bead on the shelf is free, a bead that is not costs one fetch', () => {
  let s = start(beads('ABAC'), 2);
  assert.equal(need(s), 'fetch');
  s = serve(s)!;
  s = serve(s)!;
  assert.equal(s.fetches, 2);
  assert.equal(need(s), 'serve');
  s = serve(s)!;
  assert.equal(s.fetches, 2);
  assert.deepEqual(s.seats[0], { item: 0, last: 2, count: 2, arrived: 0 });
  // The shelf is full and C is not on it: nothing happens until a bead is named.
  assert.equal(need(s), 'evict');
  assert.equal(serve(s), null);
  assert.equal(serve(s, 5), null);
  s = serve(s, 1)!;
  assert.equal(s.fetches, 3);
  assert.deepEqual(s.seats.map((b) => b?.item), [0, 2]);
  assert.equal(need(s), 'done');
  assert.equal(wanted(s), null);
  assert.equal(serve(s), null);
});

test('shelf: a bead that comes back after being thrown out starts counting again', () => {
  let s = start(beads('AABA'), 1);
  s = serve(serve(s)!)!;
  assert.equal(s.seats[0]!.count, 2);
  s = serve(s, 0)!;
  s = serve(s, 0)!;
  assert.deepEqual(s.seats[0], { item: 0, last: 3, count: 1, arrived: 3 });
});

test('shelf: what each rule throws out', () => {
  // A came first and is asked for most; B has waited longest; C came last.
  let s = start(beads('ABACAD CA'), 3);
  for (let i = 0; i < 5; i++) s = serve(s)!;
  assert.equal(need(s), 'evict');
  assert.equal(victim(s, 'recent'), 1);
  assert.equal(victim(s, 'oldest'), 0);
  assert.equal(victim(s, 'often'), 1); // B and C were both asked for once: the tie goes to the one that waited longest
  assert.equal(victim(s, 'oracle'), 1); // B never comes again
  assert.equal(nextUse(s.seq, s.at, 2), 6);
  assert.equal(nextUse(s.seq, s.at, 1), Infinity);
});

// Every way of playing a day: at each full shelf, try throwing out each bead in turn.
function fewest(seq: number[], k: number): number {
  const memo = new Map<string, number>();
  const go = (at: number, shelf: number[]): number => {
    if (at === seq.length) return 0;
    const key = `${at}:${shelf.join()}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    let cost: number;
    if (shelf.includes(seq[at])) cost = go(at + 1, shelf);
    else if (shelf.length < k) cost = 1 + go(at + 1, [...shelf, seq[at]].sort());
    else cost = 1 + Math.min(...shelf.map((out) => go(at + 1, [...shelf.filter((x) => x !== out), seq[at]].sort())));
    memo.set(key, cost);
    return cost;
  };
  return go(0, []);
}

// The most a player can pay who follows a rule to the letter but breaks its ties any way they like.
function worst(seq: number[], k: number, among: (s: State) => number[]): number {
  const go = (s: State): number => {
    const what = need(s);
    if (what === 'done') return s.fetches;
    if (what !== 'evict') return go(serve(s)!);
    return Math.max(...among(s).map((seat) => go(serve(s, seat)!)));
  };
  return go(start(seq, k));
}

const lowest = (s: State, by: (b: Bead) => number) => {
  const all = s.seats.map((b) => by(b!));
  return all.flatMap((v, i) => (v === Math.min(...all) ? [i] : []));
};

test('shelf: every level can be played for its par and for nothing less', () => {
  for (const level of game.levels) {
    const { requests, k } = level.setup;
    assert.equal(fewest(requests, k), level.par, level.id);
    assert.equal(pays(requests, k, 'oracle'), level.par, `${level.id}: the oracle`);
  }
});

test('shelf: the par is what the rule of the level pays, and the fair count is first in, first out', () => {
  const paid = Object.fromEntries(game.levels.map((l) => [l.id, Object.fromEntries((['recent', 'often', 'oldest', 'oracle'] as const).map((p) => [p, pays(l.setup.requests, l.setup.k, p)]))]));
  assert.deepEqual(paid, {
    loop: { recent: 7, often: 7, oldest: 11, oracle: 7 },
    strangers: { recent: 19, often: 11, oldest: 19, oracle: 11 },
    shift: { recent: 8, often: 15, oldest: 10, oracle: 8 },
    ahead: { recent: 18, often: 19, oldest: 19, oracle: 10 },
  });
  const [loop, strangers, shift, ahead] = game.levels;
  assert.deepEqual([loop.par, loop.fair], [7, 11]);
  assert.deepEqual([strangers.par, strangers.fair], [11, 19]);
  assert.deepEqual([shift.par, shift.fair], [8, 10]);
  assert.deepEqual([ahead.par, ahead.fair], [10, 19]);
  for (const level of game.levels) assert.ok(level.fair > level.par, `${level.id}: first in, first out pays more than the par`);
});

test('shelf: the par can be reached from what the board shows', () => {
  const [loop, strangers, shift, ahead] = game.levels;
  // Least recently used has no ties: it is one line of play.
  assert.equal(worst(loop.setup.requests, loop.setup.k, (s) => lowest(s, (b) => b.last)), loop.par);
  assert.equal(worst(shift.setup.requests, shift.setup.k, (s) => lowest(s, (b) => b.last)), shift.par);
  // Least often used, with equal counts broken any way at all.
  assert.equal(worst(strangers.setup.requests, strangers.setup.k, (s) => lowest(s, (b) => b.count)), strangers.par);
  // Seeing eight ahead: throw out the bead that comes up last in view, or any bead that is not in view.
  const { requests, k, sees } = ahead.setup;
  assert.equal(sees, 8);
  const farthest = (s: State) =>
    lowest(s, (b) => {
      const next = nextUse(s.seq, s.at, b.item);
      return next - s.at <= sees ? -next : -Infinity;
    });
  assert.equal(worst(requests, k, farthest), ahead.par);
});

test('shelf: levels begin on an empty shelf and only the last one sees ahead', () => {
  for (const level of game.levels) {
    const { requests, k, sees } = level.setup;
    assert.ok(new Set(requests).size > k, `${level.id}: more beads than seats`);
    assert.ok(requests.every((x) => Number.isInteger(x) && x >= 0 && x < 8), level.id);
    assert.equal(sees, level.id === 'ahead' ? 8 : 0, level.id);
  }
});

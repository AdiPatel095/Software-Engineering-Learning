import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/recouple/index.ts';
import { apply, floyd, HANDS, lost, plan, race, reach, solved, start, steps, stillOld, tick, wanted, wantedOrder, type Act, type Link, type State } from '../../../web/src/games/recouple/logic.ts';

type Turn = { n: number; from: number; to: number };

const key = (s: State) => `${s.next.join()}|${[...s.hands].sort().join()}`;

/** Every move open in a state: any hand to any bead, any bead at any bead or at nothing. */
function acts(n: number): Act[] {
  const out: Act[] = [];
  for (let hand = 0; hand < HANDS; hand++) for (let to = 0; to < n; to++) out.push({ type: 'move', hand, to });
  for (let from = 0; from < n; from++) for (const to of [null, ...Array.from({ length: n }, (_, i) => i)]) out.push({ type: 'point', from, to });
  return out;
}

// Search every line of play, cheapest first: hand moves are free and a re-pointing costs 1. With `guided`, a
// line is dropped once its cost plus the couplings still wrong passes the limit, which can only drop lines
// that could not have finished within it (a re-pointing fixes one coupling at most).
function fewest(setup: Turn, limit: number, guided: boolean): number {
  const want = wanted(setup);
  const all = acts(setup.n);
  const best = new Map<string, number>([[key(start(setup.n)), 0]]);
  const buckets: State[][] = [[start(setup.n)]];
  for (let cost = 0; cost <= limit; cost++) {
    const bucket = buckets[cost] ?? [];
    for (let i = 0; i < bucket.length; i++) {
      const s = bucket[i];
      if (best.get(key(s)) !== cost) continue;
      if (solved(s, want)) return cost;
      for (const act of all) {
        const r = apply(s, act);
        if (!r.ok || lost(r.state)) continue;
        const total = cost + r.cost;
        if (total > limit || (guided && total + stillOld(r.state, want) > limit)) continue;
        if ((best.get(key(r.state)) ?? Infinity) <= total) continue;
        best.set(key(r.state), total);
        (buckets[total] ??= []).push(r.state);
      }
    }
  }
  return -1;
}

const run = (s: State, ...list: Act[]) => list.reduce((at, act) => apply(at, act).state, s);

test('recouple: a hand goes only where couplings lead from the head or from a held bead', () => {
  let s = start(4);
  // From the head every bead can be reached, so any hand can go anywhere at the start.
  assert.deepEqual([...reach(s)], [0, 1, 2, 3]);
  s = run(s, { type: 'move', hand: 0, to: 0 }, { type: 'move', hand: 1, to: 1 }, { type: 'point', from: 0, to: null });
  assert.deepEqual([s.next, s.hands, lost(s)], [[null, 2, 3, null], [0, 1, null], false]);
  // Bead 0 now leads nowhere, but beads 2 and 3 are still reached through the hand on bead 1.
  assert.equal(apply(s, { type: 'move', hand: 2, to: 3 }).ok, true);
  // Pointing takes two hands: the bead and what it is pointed at must both be held, and not be the same bead.
  assert.equal(apply(s, { type: 'point', from: 2, to: 0 }).ok, false);
  assert.equal(apply(s, { type: 'point', from: 1, to: 3 }).ok, false);
  assert.equal(apply(s, { type: 'point', from: 1, to: 1 }).ok, false);
  assert.deepEqual(apply(s, { type: 'point', from: 1, to: 0 }).cost, 1);
});

test('recouple: cutting before the next bead is held, or stepping off the only hold, sets the rest adrift', () => {
  // Cut bead 0 loose with no hand beyond it.
  let s = run(start(4), { type: 'move', hand: 0, to: 0 }, { type: 'point', from: 0, to: null });
  assert.deepEqual([s.adrift, lost(s)], [[1, 2, 3], true]);
  assert.equal(apply(s, { type: 'move', hand: 1, to: 0 }).ok, false);
  // Hold bead 1, cut, then walk that hand on: bead 1 has nothing left holding it.
  s = run(start(4), { type: 'move', hand: 0, to: 0 }, { type: 'move', hand: 1, to: 1 }, { type: 'point', from: 0, to: null }, { type: 'move', hand: 1, to: 2 });
  assert.deepEqual(s.adrift, [1]);
});

test('recouple: what is wanted, for a whole train and for its middle', () => {
  assert.deepEqual(wanted({ n: 4, from: 0, to: 3 }), [null, 0, 1, 2]);
  assert.deepEqual(wantedOrder({ n: 7, from: 1, to: 4 }), [0, 4, 3, 2, 1, 5, 6]);
  assert.deepEqual(wanted({ n: 7, from: 1, to: 4 }), [4, 5, 1, 2, 3, 6, null]);
  assert.equal(stillOld(start(7), wanted({ n: 7, from: 1, to: 4 })), 5);
});

test('recouple: the three-hand method never loses a bead and spends one re-pointing for each coupling that changes', () => {
  for (let n = 2; n <= 8; n++) {
    for (let from = 0; from < n; from++) {
      for (let to = from + 1; to < n; to++) {
        const setup = { n, from, to };
        const want = wanted(setup);
        let s = start(n);
        let cost = 0;
        for (const act of plan(setup)) {
          const r = apply(s, act);
          assert.equal(r.ok, true, `${n} ${from} ${to}: ${JSON.stringify(act)}`);
          assert.equal(lost(r.state), false, `${n} ${from} ${to}: ${JSON.stringify(act)}`);
          cost += r.cost;
          s = r.state;
        }
        assert.ok(solved(s, want), `${n} ${from} ${to}`);
        assert.equal(cost, stillOld(start(n), want));
      }
    }
  }
});

test('recouple: on small trains, every line of play there is cannot beat it', () => {
  // No shortcut here: the whole space of pointers and hands is walked.
  for (const setup of [{ n: 2, from: 0, to: 1 }, { n: 3, from: 0, to: 2 }, { n: 4, from: 0, to: 3 }, { n: 4, from: 1, to: 2 }, { n: 4, from: 1, to: 3 }, { n: 4, from: 0, to: 2 }]) {
    const need = stillOld(start(setup.n), wanted(setup));
    assert.equal(fewest(setup, need + 2, false), need, JSON.stringify(setup));
    assert.equal(fewest(setup, need + 2, true), need, JSON.stringify(setup));
  }
});

test('recouple: every level to turn around has the par the search finds', () => {
  for (const level of game.levels) {
    const setup = level.setup;
    if (setup.mode !== 'reverse') continue;
    const need = stillOld(start(setup.n), wanted(setup));
    assert.equal(level.par, need, level.id);
    // Nothing finishes for less, and something finishes for exactly this.
    assert.equal(fewest(setup, need - 1, true), -1, level.id);
    assert.equal(fewest(setup, need, true), need, level.id);
    assert.equal(plan(setup).filter((act) => act.type === 'point').length, level.par, level.id);
    assert.equal(level.fair, level.par + 2, level.id);
  }
  assert.deepEqual(game.levels.map((l) => l.par), [3, 5, 7, 5, 8]);
});

test('recouple: two runners meet in a loop and nowhere else', () => {
  for (let n = 1; n <= 14; n++) {
    for (const back of [null, ...Array.from({ length: n }, (_, i) => i)] as Link[]) {
      const setup = { n, back };
      const { ticks, loops } = floyd(setup);
      assert.equal(loops, back !== null, `${n} ${back}`);
      if (back === null) {
        // The fast runner covers two beads a tick and runs off when it has no two steps left.
        assert.equal(ticks, Math.floor((n + 1) / 2), `${n}`);
      } else {
        // They meet on the first tick that is a whole number of laps, once the slow one is in the loop.
        const lap = n - back;
        assert.equal(ticks, Math.max(1, Math.ceil(back / lap)) * lap, `${n} ${back}`);
      }
    }
  }
});

test('recouple: the last level, tick by tick', () => {
  const setup = game.levels.at(-1)!.setup;
  assert.ok(setup.mode === 'loop');
  let r = race();
  const seen: [number, Link][] = [];
  while (!r.met) {
    r = tick(setup, r);
    seen.push([r.slow, r.fast]);
  }
  assert.deepEqual(seen, [[1, 2], [2, 4], [3, 6], [4, 8], [5, 2], [6, 4], [7, 6], [8, 8]]);
  assert.equal(r.ticks, game.levels.at(-1)!.par);
  // Once the fast runner has come round, it is behind the slow one and gains a bead a tick.
  assert.deepEqual([steps(setup, 2, 5), steps(setup, 4, 6), steps(setup, 6, 7), steps(setup, 8, 8)], [3, 2, 1, 0]);
  // On a train that ends, nothing moves once the fast runner is off.
  const ends = { n: 5, back: null };
  let off = race();
  for (let i = 0; i < 3; i++) off = tick(ends, off);
  assert.deepEqual([off.fast, off.ticks, off.met], [null, 3, false]);
  assert.equal(tick(ends, off), off);
});

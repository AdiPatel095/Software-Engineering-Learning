import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/obvious/index.ts';
import { rng } from '../../../web/src/games/kit/rng.ts';
import { add, clash, clashes, fewestCoins, fits, follow, largestFirst, most, rows, sum, toggle, type Meeting } from '../../../web/src/games/obvious/logic.ts';

type DaySetup = { kind: 'day'; meetings: Meeting[] };
type CoinSetup = { kind: 'coins'; coins: number[]; amount: number };
const days = game.levels.filter((l) => l.setup.kind === 'day').map((l) => ({ level: l, meetings: (l.setup as DaySetup).meetings }));
const tills = game.levels.filter((l) => l.setup.kind === 'coins').map((l) => ({ level: l, ...(l.setup as CoinSetup) }));

test('obvious: meetings clash when they overlap, not when one starts as another ends', () => {
  assert.equal(clash({ start: 0, end: 4 }, { start: 3, end: 6 }), true);
  assert.equal(clash({ start: 0, end: 4 }, { start: 4, end: 6 }), false);
  assert.equal(clash({ start: 2, end: 3 }, { start: 0, end: 9 }), true);
  const meetings = [{ start: 0, end: 4 }, { start: 3, end: 6 }, { start: 6, end: 8 }];
  assert.deepEqual(clashes(meetings, 1), [0]);
  assert.equal(fits(meetings, [0], 2), true);
  const refused = toggle(meetings, [0], 1);
  assert.equal(refused.ok, false);
  assert.deepEqual(refused.kept, [0]);
  assert.deepEqual(toggle(meetings, [0, 2], 0).kept, [2]);
});

test('obvious: taking whatever ends earliest always keeps the true most', () => {
  const random = rng(11);
  for (let trial = 0; trial < 300; trial++) {
    const meetings = Array.from({ length: 3 + Math.floor(random() * 9) }, () => {
      const start = Math.floor(random() * 14);
      return { start, end: start + 1 + Math.floor(random() * 6) };
    });
    assert.equal(follow(meetings, 'end').length, most(meetings));
    assert.equal(follow(meetings, 'end', true).length, most(meetings));
  }
});

type Naive = 'start' | 'short' | 'clashes' | 'live' | 'end';

/**
 * The fewest and the most meetings a rule can end with, over every way of breaking its ties. 'live' is
 * "fewest clashes" with the clashes recounted among the meetings still open, instead of once on the whole day.
 */
function range(meetings: Meeting[], rule: Naive): [number, number] {
  let lo = Infinity;
  let hi = 0;
  const seen = new Set<string>();
  const go = (kept: number[]) => {
    const key = [...kept].sort((a, b) => a - b).join();
    if (seen.has(key)) return;
    seen.add(key);
    const open = meetings.map((_, i) => i).filter((i) => !kept.includes(i) && fits(meetings, kept, i));
    if (!open.length) {
      lo = Math.min(lo, kept.length);
      hi = Math.max(hi, kept.length);
      return;
    }
    const m = (i: number) => meetings[i];
    const rank = (i: number) => (rule === 'start' ? m(i).start : rule === 'short' ? m(i).end - m(i).start : rule === 'end' ? m(i).end : rule === 'clashes' ? clashes(meetings, i).length : open.filter((j) => j !== i && clash(m(i), m(j))).length);
    const best = Math.min(...open.map(rank));
    for (const i of open) if (rank(i) === best) go([...kept, i]);
  };
  go([]);
  return [lo, hi];
}

test('obvious: each day traps the rule it was built for, however that rule breaks its ties', () => {
  const [early, short, few, twelve] = days.map((d) => d.meetings);
  // A long early meeting: starting earliest keeps 2 of 4.
  assert.equal(most(early), 4);
  assert.deepEqual(range(early, 'start'), [2, 2]);
  assert.equal(clashes(early, 0).length, 4);
  // A short one across two: shortest first keeps 3 of 4.
  assert.equal(most(short), 4);
  assert.deepEqual(range(short, 'short'), [3, 3]);
  // One meeting with the fewest clashes of all, across two the best day needs: 3 of 4, recounted or not.
  assert.equal(most(few), 4);
  assert.deepEqual(range(few, 'clashes'), [3, 3]);
  assert.deepEqual(range(few, 'live'), [3, 3]);
  assert.equal(Math.min(...few.map((_, i) => clashes(few, i).length)), clashes(few, 4).length);
  assert.equal(few.filter((_, i) => clashes(few, i).length === 2).length, 1);
  // Twelve meetings: every obvious rule keeps 4 of 5.
  assert.equal(twelve.length, 12);
  assert.equal(most(twelve), 5);
  for (const rule of ['start', 'short', 'clashes', 'live'] as const) assert.deepEqual(range(twelve, rule), [4, 4], rule);
  // On the three small days the other rules do find the most: each day traps one rule only.
  for (const rule of ['short', 'clashes', 'live'] as const) assert.deepEqual(range(early, rule), [4, 4], rule);
  for (const rule of ['start', 'clashes', 'live'] as const) assert.deepEqual(range(short, rule), [4, 4], rule);
  for (const rule of ['start', 'short'] as const) assert.deepEqual(range(few, rule), [4, 4], rule);
  // Ends earliest finds the most on every day, whichever way its ties fall.
  for (const meetings of [early, short, few, twelve]) assert.deepEqual(range(meetings, 'end'), [most(meetings), most(meetings)]);
  // What the level text says a rule keeps is what following it keeps.
  assert.deepEqual([follow(early, 'start').length, follow(short, 'short').length, follow(few, 'clashes').length], [2, 3, 3]);
});

test('obvious: on a day, par is nothing short of the most and no set of meetings beats it', () => {
  for (const { level, meetings } of days) {
    assert.equal(level.par, 0);
    // Keep the best day with taps: every tap is accepted, and it costs nothing.
    let kept: number[] = [];
    for (const i of follow(meetings, 'end')) {
      const next = toggle(meetings, kept, i);
      assert.equal(next.ok, true);
      kept = next.kept;
    }
    assert.equal(most(meetings) - kept.length, 0);
    // Whatever taps can keep is a set with no clash, and it is never more than the most.
    for (let mask = 0; mask < 1 << meetings.length; mask++) {
      let any: number[] = [];
      for (let i = 0; i < meetings.length; i++) if (mask & (1 << i)) any = toggle(meetings, any, i).kept;
      assert.ok(any.every((a) => any.every((b) => a === b || !clash(meetings[a], meetings[b]))));
      assert.ok(most(meetings) - any.length >= 0);
    }
  }
  assert.deepEqual(days.map(({ level }) => level.fair), [2, 1, 1, 1]);
});

test('obvious: meetings drawn on the same rod never overlap, and a day fits on five rods', () => {
  for (const { meetings } of days) {
    const lane = rows(meetings);
    for (let a = 0; a < meetings.length; a++) for (let b = a + 1; b < meetings.length; b++) if (lane[a] === lane[b]) assert.equal(clash(meetings[a], meetings[b]), false);
    assert.ok(Math.max(...lane) < 5);
    assert.ok(meetings.every((m) => m.start >= 0 && m.end <= 16 && m.end - m.start >= 2));
  }
});

/** The fewest coins, by breadth-first search over amounts. */
function fewestBySearch(coins: number[], amount: number) {
  let frontier = [0];
  const seen = new Set([0]);
  for (let used = 0; frontier.length; used++) {
    if (frontier.includes(amount)) return used;
    frontier = frontier.flatMap((a) => coins.map((c) => a + c)).filter((a) => a <= amount && !seen.has(a) && seen.add(a));
  }
  return Infinity;
}

test('obvious: largest first is right for 25, 10, 5, 1 and wrong for 4, 3, 1', () => {
  const [easy, trap] = tills;
  for (let amount = 1; amount <= 100; amount++) {
    assert.equal(fewestCoins(easy.coins, amount), fewestBySearch(easy.coins, amount));
    assert.equal(largestFirst(easy.coins, amount).length, fewestCoins(easy.coins, amount), `${amount}`);
  }
  assert.deepEqual(largestFirst(easy.coins, easy.amount), [25, 25, 10, 5, 1, 1]);
  assert.equal(fewestCoins(trap.coins, trap.amount), 2);
  assert.equal(fewestBySearch(trap.coins, trap.amount), 2);
  assert.deepEqual(largestFirst(trap.coins, trap.amount), [4, 1, 1]);
});

test('obvious: with coins, par is the fewest and a coin that passes the amount is refused', () => {
  for (const { level, coins, amount } of tills) {
    assert.equal(level.par, 0);
    assert.equal(level.fair, largestFirst(coins, amount).length - fewestCoins(coins, amount));
    // No pile that makes the amount uses fewer coins than the fewest: breadth-first search says so.
    assert.equal(fewestBySearch(coins, amount), fewestCoins(coins, amount));
  }
  assert.deepEqual(tills.map(({ level }) => level.fair), [0, 1]);
  let pile: number[] = [];
  for (const coin of [3, 3]) pile = add(pile, coin, 6);
  assert.equal(sum(pile), 6);
  assert.equal(pile.length - fewestCoins([4, 3, 1], 6), 0);
  assert.equal(add(pile, 1, 6), pile);
  const four = [4];
  assert.equal(add(four, 3, 6), four); // 4 + 3 passes 6
  assert.deepEqual(add(four, 1, 6), [4, 1]);
});

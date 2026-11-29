import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/bucket/index.ts';
import { admit, ceiling, clock, drain, runDay, shortfall, tokensAt, worstMinute, type Attack, type Day, type Settings } from '../../../web/src/games/bucket/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;
const dayOf = (id: string) => {
  const setup = level(id).setup;
  assert.equal(setup.kind, 'day');
  return (setup as { day: Day; start: Settings }).day;
};
const attackOf = (id: string) => (level(id).setup as { attack: Attack }).attack;

test('bucket: a bucket starts full, a request takes a token, and the drip never overfills it', () => {
  const s = { capacity: 3, drip: 1 };
  const turns = drain([2, 0, 4, 0, 0, 0, 1], s);
  assert.deepEqual(turns.map((t) => t.had), [3, 2, 3, 1, 2, 3, 3]);
  assert.deepEqual(turns.map((t) => t.passed), [2, 0, 3, 0, 0, 0, 1]);
  assert.equal(tokensAt(turns, 0, s), 3);
  assert.equal(tokensAt(turns, 3, s), 1);
  assert.equal(tokensAt(turns, 7, s), 3);
  // A flood gets the capacity once and the drip ever after.
  assert.equal(drain([9, 9, 9, 9, 9], { capacity: 4, drip: 2 }).reduce((sum, t) => sum + t.passed, 0), 4 + 4 * 2);
});

test('bucket: the misses of a day are honest requests refused plus abuse let through beyond the allowance', () => {
  const day: Day = { honest: [3, 0, 3], flood: [6, 6, 6], allowed: 5, dials: { capacity: 6, drip: 3 } };
  const tight = runDay(day, { capacity: 2, drip: 1 });
  assert.deepEqual([tight.refused, tight.through, tight.over, tight.cost], [2, 4, 0, 2]);
  const loose = runDay(day, { capacity: 6, drip: 3 });
  assert.deepEqual([loose.refused, loose.through, loose.over, loose.cost], [0, 12, 7, 7]);
});

// Every position of the two dials.
function search(day: Day) {
  const all: { s: Settings; cost: number }[] = [];
  for (let capacity = 1; capacity <= day.dials.capacity; capacity++) for (let drip = 1; drip <= day.dials.drip; drip++) all.push({ s: { capacity, drip }, cost: runDay(day, { capacity, drip }).cost });
  const least = Math.min(...all.map((x) => x.cost));
  return { least, at: all.filter((x) => x.cost === least).map((x) => [x.s.capacity, x.s.drip]) };
}

test('bucket: each day has a setting with no misses, the search over the dials finds it, and the level starts away from it', () => {
  assert.deepEqual(search(dayOf('steady')), { least: 0, at: [[2, 2], [2, 3]] }); // a drip of 3 into a bucket of 2 is a drip of 2
  assert.deepEqual(search(dayOf('bursts')), { least: 0, at: [[5, 1]] });
  assert.deepEqual(search(dayOf('both')), { least: 0, at: [[5, 2]] });
  for (const id of ['steady', 'bursts', 'both']) {
    const setup = level(id).setup as { day: Day; start: Settings };
    assert.equal(level(id).par, 0, id);
    assert.equal(level(id).fair, 2, id);
    assert.ok(runDay(setup.day, setup.start).cost > 2, `${id}: the dials start on a setting that misses`);
    // The abuser asks for more than any bucket can hold, every turn.
    assert.ok(setup.day.flood.every((n) => n >= setup.day.dials.capacity), id);
    assert.equal(setup.day.flood.length, setup.day.honest.length, id);
  }
});

test('bucket: the allowance is what the tightest setting that serves the honest client gives the abuser', () => {
  for (const id of ['steady', 'bursts', 'both']) {
    const day = dayOf(id);
    let least = Infinity;
    for (let capacity = 1; capacity <= day.dials.capacity; capacity++) {
      for (let drip = 1; drip <= day.dials.drip; drip++) {
        const out = runDay(day, { capacity, drip });
        if (out.refused === 0) least = Math.min(least, out.through);
      }
    }
    assert.equal(day.allowed, least, id);
  }
});

test('bucket: a fixed window lets twice its limit through across the boundary', () => {
  const a = attackOf('window');
  assert.deepEqual([a.limiter, a.limit, a.minute, a.slots, a.requests], ['fixed', 10, 4, 8, 20]);
  // Spread out: each window counts ten and no minute holds more.
  let passed = admit(a, [10, 0, 0, 0, 10, 0, 0, 0]);
  assert.deepEqual(passed, [10, 0, 0, 0, 10, 0, 0, 0]);
  assert.equal(worstMinute(a, passed).count, 10);
  // All at once: ten pass.
  assert.deepEqual(admit(a, [20, 0, 0, 0, 0, 0, 0, 0]), [10, 0, 0, 0, 0, 0, 0, 0]);
  // Astride the boundary: twenty pass within one minute.
  passed = admit(a, [0, 0, 0, 10, 10, 0, 0, 0]);
  assert.deepEqual(passed, [0, 0, 0, 10, 10, 0, 0, 0]);
  assert.deepEqual(worstMinute(a, passed), { count: 20, from: 1 });
  assert.equal(shortfall(a, [0, 0, 0, 10, 10, 0, 0, 0]), 0);
  assert.equal(shortfall(a, [5, 0, 0, 5, 5, 0, 0, 5]), 10);
  assert.equal(clock(a, 3), '0:45');
  assert.equal(clock(a, 4), '1:00');
});

test('bucket: a sliding window holds its limit in every minute', () => {
  const a = attackOf('sliding');
  assert.deepEqual([a.limiter, a.limit, a.minute, a.slots, a.requests], ['sliding', 10, 4, 8, 20]);
  const passed = admit(a, [0, 0, 0, 10, 10, 0, 0, 0]);
  assert.deepEqual(passed, [0, 0, 0, 10, 0, 0, 0, 0]);
  assert.equal(worstMinute(a, passed).count, 10);
  // Ten now and ten a full minute later both pass: that is the rate the limit promises.
  assert.deepEqual(admit(a, [10, 0, 0, 0, 10, 0, 0, 0]), [10, 0, 0, 0, 10, 0, 0, 0]);
  assert.equal(shortfall(a, [0, 0, 0, 10, 10, 0, 0, 0]), 0);
});

// Every way of placing the requests on the time line.
function everyAttack(a: Attack, visit: (placed: number[]) => void) {
  const placed = Array.from({ length: a.slots }, () => 0);
  const go = (slot: number, left: number) => {
    if (slot === a.slots - 1) {
      placed[slot] = left;
      visit(placed);
      return;
    }
    for (let n = 0; n <= left; n++) {
      placed[slot] = n;
      go(slot + 1, left - n);
    }
  };
  go(0, a.requests);
}

test('bucket: no attack does better than the par of the two attack levels, and some attack reaches it', () => {
  for (const id of ['window', 'sliding']) {
    const a = attackOf(id);
    let most = 0;
    let count = 0;
    everyAttack(a, (placed) => {
      count++;
      most = Math.max(most, worstMinute(a, admit(a, placed)).count);
    });
    assert.equal(count, 888030, id);
    assert.equal(most, ceiling(a), id);
    assert.equal(level(id).par, 0, id);
  }
  assert.equal(ceiling(attackOf('window')), 20);
  assert.equal(ceiling(attackOf('sliding')), 10);
  // Spreading the requests evenly is the naive attack on the fixed window: it gets the limit and no more.
  assert.equal(shortfall(attackOf('window'), [3, 3, 2, 2, 3, 3, 2, 2]), level('window').fair);
});

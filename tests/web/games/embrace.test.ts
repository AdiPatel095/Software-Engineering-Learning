import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/embrace/index.ts';
import { deadlocked, fewestFlips, fixCost, loop, order, program, round, shortest, verdict, wants } from '../../../web/src/games/embrace/logic.ts';
import { apply, endings, outcome, replay, start, tap, witness } from '../../../web/src/games/lostupdate/engine.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const taps = (p: ReturnType<typeof program>, line: number[]) => line.reduce((s, t) => apply(p, s, tap(p, s, t)!), start(p));
const subsets = (n: number) => Array.from({ length: 1 << n }, (_, mask) => Array.from({ length: n }, (_, i) => !!(mask & (1 << i))));

test('embrace: a thread takes its two locks in order, works, and gives both back', () => {
  const { table } = byId('two').setup;
  const p = program(table);
  assert.deepEqual(p.threads.map((t) => t.steps.map((s) => s.label)), [
    ['take A', 'take B', 'work', 'release'],
    ['take B', 'take A', 'work', 'release'],
  ]);
  assert.deepEqual(order(table, 1), [1, 0]);
  assert.deepEqual(order(table, 1, [false, true]), [0, 1]);
  // One thread alone runs to its end and leaves both locks free.
  const s = taps(p, [0, 0, 0, 0]);
  assert.deepEqual(s.held, [-1, -1]);
});

test('embrace: each holding one lock and wanting the other is a loop, and nothing can run', () => {
  const p = program(byId('two').setup.table);
  const s = taps(p, [0, 1]);
  assert.equal(outcome(p, s), 'stuck');
  assert.equal(wants(p, s, 0), 1);
  assert.equal(wants(p, s, 1), 0);
  assert.deepEqual(loop(p, s).sort(), [0, 1]);
  assert.equal(tap(p, s, 0), null);
  // Without a loop there is nobody in it.
  assert.deepEqual(loop(p, taps(p, [0, 0])), []);
});

test('embrace: break levels have their par as the shortest schedule into a deadlock', () => {
  const lines: Record<string, number[]> = { two: [0, 1], table: [0, 1, 2, 3, 4] };
  for (const [id, line] of Object.entries(lines)) {
    const level = byId(id);
    const p = program(level.setup.table);
    // Breadth first over every schedule: no deadlock is nearer than this.
    assert.equal(shortest(p), level.par, id);
    const path = witness(p, start(p), deadlocked(p))!;
    assert.equal(path.length, level.par, id);
    assert.equal(outcome(p, replay(p, path)), 'stuck', id);
    // And the line a player would tap gets there in as many steps.
    const end = taps(p, line);
    assert.equal(outcome(p, end), 'stuck', id);
    assert.equal(loop(p, end).length, level.setup.table.threads.length, id);
    assert.ok(level.fair >= level.par, id);
  }
  assert.deepEqual(verdict(program(byId('two').setup.table)), { total: 4, bad: 2 });
  assert.deepEqual(verdict(program(round(5))), { total: 13712800, bad: 120 });
});

test('embrace: every schedule ends with all threads finished or in a deadlock', () => {
  for (const level of game.levels) {
    const p = program(level.setup.table);
    for (const s of endings(p)) assert.ok(outcome(p, s) === 'done' || outcome(p, s) === 'stuck', level.id);
  }
});

test('embrace: three threads are safe only once the odd one takes its locks like the others', () => {
  const level = byId('order');
  const { table, fewest } = level.setup;
  assert.deepEqual(fewestFlips(table), { fewest: 1, ways: 1 });
  assert.equal(fewest, 1);
  // Every way of swapping lock steps, each searched over every schedule.
  for (const flipped of subsets(3)) {
    const agree = new Set(table.threads.map((_, t) => order(table, t, flipped).join())).size === 1;
    const v = verdict(program(table, flipped));
    assert.equal(v.bad === 0, agree, `${flipped}`);
    if (v.bad > 0) continue;
    const cost = fixCost(0, flipped.filter(Boolean).length, 1);
    assert.equal(cost === level.par, flipped.join() === 'false,true,false', `${flipped}`);
  }
  assert.equal(level.par, 0);
  assert.equal(fixCost(1, 1, 1), 1);
  assert.deepEqual(verdict(program(table)), { total: 14, bad: 8 });
  assert.deepEqual(verdict(program(table, [false, true, false])), { total: 6, bad: 0 });
});

test('embrace: round the table one changed philosopher is enough, and none or all is a deadlock', () => {
  const level = byId('lefty');
  const { table, fewest } = level.setup;
  assert.deepEqual(fewestFlips(table), { fewest: 1, ways: 5 });
  assert.equal(fewest, 1);
  for (const flipped of subsets(5)) {
    const count = flipped.filter(Boolean).length;
    const v = verdict(program(table, flipped));
    assert.equal(v.bad > 0, count === 0 || count === 5, `${flipped}`);
    if (v.bad === 0) assert.equal(fixCost(0, count, 1) === level.par, count === 1, `${flipped}`);
    if (count === 1) assert.equal(v.total, 10625504, `${flipped}`);
  }
  assert.equal(level.par, 0);
});

test('embrace: a search that fails comes with a schedule that shows the deadlock', () => {
  const { table } = byId('order').setup;
  const p = program(table, [true, false, false]);
  const path = witness(p, start(p), deadlocked(p));
  assert.ok(path);
  const end = replay(p, path);
  assert.equal(outcome(p, end), 'stuck');
  assert.ok(loop(p, end).length >= 2);
  const fixed = program(table, [false, true, false]);
  assert.equal(witness(fixed, start(fixed), deadlocked(fixed)), null);
});

test('embrace: the numbers the levels quote are the ones the search finds', () => {
  assert.match(byId('two').insight!, /2 of the 4 schedules/);
  assert.match(byId('order').insight!, /0 of 6 schedules/);
  assert.match(byId('table').insight!, /120 of 13,712,800/);
  assert.match(byId('lefty').insight!, /0 of 10,625,504/);
});

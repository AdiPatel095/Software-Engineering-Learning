import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apply, endings, explore, moves, outcome, replay, start, tap, witness, type Move } from '../../../web/src/games/lostupdate/engine.ts';
import game from '../../../web/src/games/lostupdate/index.ts';
import { BASE, column, fewestLocked, fixCost, lockedSteps, lost, lowest, program, verdict } from '../../../web/src/games/lostupdate/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
/** Run threads by name: 'T1 T2 T1' taps T1, then T2, then T1. */
const taps = (p: ReturnType<typeof program>, order: number[]) => order.reduce((s, t) => apply(p, s, tap(p, s, t)!), start(p));

test('engine: two threads of three steps have 20 schedules, and 18 of them lose an update', () => {
  const p = program('plain', 2);
  assert.deepEqual(verdict(p), { total: 20, bad: 18 });
  // The two that do not: one thread runs to its end before the other reads.
  assert.equal(taps(p, [0, 0, 0, 1, 1, 1]).x, 2);
  assert.equal(taps(p, [1, 1, 1, 0, 0, 0]).x, 2);
  assert.equal(taps(p, [0, 1, 0, 0, 1, 1]).x, 1);
});

test('engine: every schedule runs every step, and the count of schedules is the count of orders', () => {
  const p = program('plain', 3);
  assert.equal(verdict(p).total, 1680); // 9! / (3! 3! 3!)
  for (const s of endings(p)) {
    assert.equal(outcome(p, s), 'done');
    assert.ok(s.x >= 1 && s.x <= 3);
  }
});

test('engine: a lock held by one thread puts the other to sleep until it is given back', () => {
  const p = program('lockwrite', 2);
  let s = taps(p, [0, 0, 0]); // T1: read, add, lock
  s = taps(p, [0, 0, 0, 1, 1]);
  assert.equal(tap(p, s, 1), null, 'T2 cannot take the lock T1 holds');
  assert.deepEqual(moves(p, s).map((m) => m.t), [0]);
  s = apply(p, apply(p, s, { t: 0 }), { t: 0 }); // T1: write, unlock
  assert.ok(tap(p, s, 1));
});

test('engine: a refused compare-and-swap sends the thread back to its read', () => {
  const p = program('cas', 2);
  let s = taps(p, [0, 1, 0, 0]); // both read 0; T1 adds and swaps
  assert.equal(s.x, 1);
  s = taps(p, [0, 1, 0, 0, 1, 1]); // T2 adds, then its swap is refused
  assert.equal(s.x, 1);
  assert.equal(s.pc[1], 0);
  assert.equal(s.retries[1], 1);
  s = [1, 1, 1].reduce((st, t) => apply(p, st, tap(p, st, t)!), s);
  assert.equal(s.x, 2);
  assert.equal(outcome(p, s), 'done');
});

test('lostupdate: columns take the lock before each run of marked steps and give it back after', () => {
  const ops = (inside: boolean[]) => column('padded', inside).map((c) => c.step.op).join(' ');
  assert.equal(ops([false, true, true, true, false]), 'work lock read add write unlock work');
  assert.equal(ops([false, true, false, true, false]), 'work lock read unlock add lock write unlock work');
  assert.equal(ops([false, false, false, false, false]), 'work read add write work');
  assert.deepEqual(column('lockwrite').map((c) => c.inside), [false, false, false, true, false]);
});

test('lostupdate: break levels can reach the value they ask for in one run, and nothing lower exists', () => {
  const lines: Record<string, number[]> = {
    two: [0, 1, 0, 0, 1, 1],
    three: [0, 1, 2, 0, 0, 1, 1, 2, 2],
    lockwrite: [0, 1, 0, 1, 0, 0, 0, 1, 1, 1],
  };
  for (const [id, line] of Object.entries(lines)) {
    const level = byId(id);
    const { shape, threads } = level.setup;
    const p = program(shape, threads);
    // Every schedule there is: none ends below 1, so a run that ends at 1 cannot be bettered, and a run is
    // the least a level can cost.
    assert.equal(lowest(p), 1, id);
    assert.equal(Math.min(...endings(p).map((s) => s.x)), 1, id);
    const end = taps(p, line);
    assert.equal(outcome(p, end), 'done', id);
    assert.equal(end.x, 1, id);
    assert.equal(level.par, 1, id);
    assert.ok(level.fair >= level.par, id);
  }
  assert.deepEqual(verdict(program('plain', 3)), { total: 1680, bad: 1674 });
  assert.deepEqual(verdict(program('lockwrite', 2)), { total: 42, bad: 36 });
});

test('lostupdate: the only cheapest safe lock holds read, add and write in both threads', () => {
  const level = byId('fix');
  const { shape, threads, fewest } = level.setup;
  // Every way of marking steps in both threads (1,024 of them), each searched over every schedule.
  assert.deepEqual(fewestLocked(shape, threads), { fewest: 6, ways: 1 });
  assert.equal(fewest, 6);
  const best = [false, true, true, true, false];
  assert.deepEqual(verdict(program(shape, threads, [best, best])), { total: 100, bad: 0 });
  assert.equal(fixCost(0, lockedSteps([best, best]), 6), level.par);
  assert.equal(level.par, 0);

  // Anything else costs: a lock that leaves a step of the read-modify-write outside still loses an update...
  const n = BASE[shape].length;
  const rows = Array.from({ length: 1 << n }, (_, mask) => Array.from({ length: n }, (_, i) => !!(mask & (1 << i))));
  let safe = 0;
  for (const a of rows) {
    for (const b of rows) {
      const covers = [a, b].every((row) => row[1] && row[2] && row[3]);
      const ok = verdict(program(shape, threads, [a, b])).bad === 0;
      assert.equal(ok, covers, `${a} / ${b}`);
      if (!ok) continue;
      safe++;
      // ...and a safe lock that holds more costs a bead for every step beyond the six.
      const cost = fixCost(0, lockedSteps([a, b]), 6);
      assert.equal(cost === 0, a.join() === best.join() && b.join() === best.join());
    }
  }
  assert.equal(safe, 16);
  assert.equal(fixCost(1, 6, 6), 2);
  assert.equal(fixCost(0, 8, 6), 2);
  assert.deepEqual(verdict(program(shape, threads)), { total: 252, bad: 200 });
});

test('lostupdate: a search that fails comes with a schedule that shows it', () => {
  const writeOnly = [false, false, false, true, false];
  const p = program('padded', 2, [writeOnly, writeOnly]);
  const path = witness(p, start(p), lost(p));
  assert.ok(path);
  const end = replay(p, path);
  assert.equal(outcome(p, end), 'done');
  assert.equal(end.x, 1);
  const best = [false, true, true, true, false];
  const fixed = program('padded', 2, [best, best]);
  assert.equal(witness(fixed, start(fixed), lost(fixed)), null);
});

test('lostupdate: compare-and-swap never loses an update, and a refused swap can be had in one run', () => {
  const level = byId('cas');
  const p = program(level.setup.shape, level.setup.threads);
  assert.deepEqual(verdict(p), { total: 20, bad: 0 });
  for (const s of endings(p)) assert.equal(s.x, 2);
  // 18 of the 20 schedules refuse a swap; the other two run one thread to its end first.
  assert.deepEqual(explore(p, start(p), (s) => s.retries.some((r) => r > 0)), { total: 20, bad: 18 });
  const line: Move[] = [];
  let s = start(p);
  for (const t of [0, 1, 0, 0, 1, 1, 1, 1, 1]) {
    const m = tap(p, s, t)!;
    line.push(m);
    s = apply(p, s, m);
  }
  assert.equal(outcome(p, s), 'done');
  assert.equal(s.retries[1], 1);
  assert.equal(level.par, 1);
  assert.match(level.insight!, /0 of 20/);
});

test('lostupdate: the numbers the levels quote are the ones the search finds', () => {
  assert.match(byId('two').insight!, /20 orders.*18/);
});

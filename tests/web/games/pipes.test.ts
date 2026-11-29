import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apply, endings, moves, outcome, replay, start, tap, type Program } from '../../../web/src/games/lostupdate/engine.ts';
import game from '../../../web/src/games/pipes/index.ts';
import { blocked, changed, ending, failing, NOTHING, plan, stepsToFinish, use, verdict, type Choice, type Place } from '../../../web/src/games/pipes/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const taps = (p: Program, line: number[]) => line.reduce((s, t) => apply(p, s, tap(p, s, t)!), start(p));
const withChoice = (c: Partial<Choice>): Choice => ({ ...NOTHING, ...c });

test('pipes: an unbuffered channel passes a value only when sender and receiver both stand at it', () => {
  const p = plan('handoff').program;
  let s = taps(p, [0]); // main: go worker
  assert.equal(tap(p, s, 0), null, 'main cannot send: the worker is not at the receive yet');
  assert.equal(blocked(p, s), 1);
  s = taps(p, [0, 1]); // worker: warm up
  assert.equal(blocked(p, s), 0);
  // The handoff is one step, whichever of the two is tapped, and it moves both.
  for (const who of [0, 1]) {
    const after = apply(p, s, tap(p, s, who)!);
    assert.deepEqual(after.pc, [2, 2]);
    assert.equal(after.got[1], 1);
  }
  assert.equal(moves(p, s).length, 1);
});

test('pipes: the first level takes five turns, and no schedule takes fewer', () => {
  const level = byId('handoff');
  const p = plan('handoff').program;
  // Every schedule finishes, and every one of them runs the same five steps.
  assert.deepEqual(verdict(p), { total: 1, bad: 0 });
  assert.equal(stepsToFinish(p), 5);
  const end = taps(p, [0, 1, 0, 1, 1]);
  assert.equal(outcome(p, end), 'done');
  assert.equal(level.par, 5);
  assert.ok(level.fair >= level.par);
});

test('pipes: a seat lets a send go ahead with nobody receiving, until the seat is taken', () => {
  const p = plan('early', withChoice({ seat: true })).program;
  let s = taps(p, [0]);
  assert.deepEqual(s.buf, [1]);
  s = taps(p, [0, 0, 1]);
  assert.deepEqual(s.buf, [0]);
  assert.equal(s.got[1], 1);
});

test('pipes: main sending first sleeps for ever, and either change wakes it', () => {
  const level = byId('early');
  const broken = plan('early').program;
  assert.deepEqual(verdict(broken), { total: 1, bad: 1 });
  assert.deepEqual(failing(broken), []);
  assert.equal(ending(broken, start(broken)), 'all goroutines are asleep');
  for (const c of [{ seat: true }, { first: true }, { seat: true, first: true }]) assert.equal(verdict(plan('early', withChoice(c)).program).bad, 0, JSON.stringify(c));
  // Par 0: a change that works on the first search costs nothing; the program as given cannot pass.
  assert.equal(level.par, 0);
});

test('pipes: the leak ends only when the sends watch done and the caller closes it', () => {
  const level = byId('leak');
  for (const seat of [false, true]) {
    for (const watch of [false, true]) {
      for (const signal of [false, true]) {
        const p = plan('leak', withChoice({ seat, watch, signal })).program;
        const v = verdict(p);
        assert.equal(v.bad === 0, watch && signal, `seat ${seat} watch ${watch} signal ${signal}`);
        if (v.bad === 0) continue;
        // Every way it goes wrong is the worker left asleep after the caller has gone.
        for (const s of endings(p)) assert.equal(ending(p, s), 'worker can never end: leaked');
      }
    }
  }
  assert.equal(level.par, 0);
  // A seat alone only moves the leak: the worker gets one send further.
  const plain = plan('leak').program;
  const seated = plan('leak', withChoice({ seat: true })).program;
  assert.equal(replay(plain, failing(plain)!).pc[1], 1);
  assert.equal(replay(seated, failing(seated)!).pc[1], 2);
});

test('pipes: a goroutine that sees done closed returns without running its other steps', () => {
  const p = plan('leak', withChoice({ watch: true, signal: true })).program;
  const s = taps(p, [0, 0, 0, 1]); // go, handoff, close done, worker takes the done arm
  assert.equal(outcome(p, s), 'done');
  assert.equal(s.gone[1], true);
  assert.equal(s.pc[1], 2);
});

test('pipes: the range over results ends only when the goroutine that waits for the workers closes it', () => {
  const level = byId('fanin');
  const how = (close: Place | null) => {
    const p = plan('fanin', withChoice({ close })).program;
    return { v: verdict(p), ends: [...new Set(endings(p).map((s) => ending(p, s) || 'done'))].sort() };
  };
  assert.deepEqual(how(null), { v: { total: 90, bad: 90 }, ends: ['all goroutines are asleep'] });
  assert.deepEqual(how('after'), { v: { total: 90, bad: 90 }, ends: ['all goroutines are asleep'] });
  assert.deepEqual(how('before').ends, ['panic: send on closed channel']);
  assert.deepEqual(how('worker').ends, ['panic: close of closed channel', 'panic: send on closed channel']);
  assert.ok(how('before').v.bad === how('before').v.total && how('worker').v.bad === how('worker').v.total);
  assert.deepEqual(how('waiter'), { v: { total: 90, bad: 0 }, ends: ['done'] });
  assert.equal(level.par, 0);
  assert.match(level.insight!, /all 90 schedules/);
});

test('pipes: one close exists, and tapping where it is takes it out again', () => {
  let c = use(NOTHING, 'worker');
  assert.equal(c.close, 'worker');
  c = use(c, 'waiter');
  assert.equal(c.close, 'waiter');
  c = use(c, 'waiter');
  assert.equal(c.close, null);
  assert.equal(changed(c), false);
  assert.equal(changed(use(c, 'swap')), true);
});

test('pipes: every level starts from a program whose columns and pipes line up', () => {
  for (const level of game.levels) {
    const { program, cols, pipes } = plan(level.setup.kind);
    assert.equal(program.threads.length, cols.length, level.id);
    assert.equal(program.seats!.length, pipes.length, level.id);
    cols.forEach((col, t) => assert.equal(col.filter((sl) => sl.step).length, program.threads[t].steps.length, level.id));
    // Ids are what keeps a step in place on the board while the program is changed.
    for (const col of cols) assert.equal(new Set(col.map((sl) => sl.id)).size, col.length, level.id);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/probe/index.ts';
import { CAP, failAt, parOf, runTo, stepTo, traceOf } from '../../../web/src/games/probe/logic.ts';

test('probe: the methods, tests and wrong lines are the spec\'s, every line 46 characters or fewer', () => {
  assert.deepEqual(game.levels.map((l) => [l.id, l.name, l.setup.test, l.setup.failure, l.setup.wrong]), [
    ['last', 'One short', 'sum([2, 4, 6]) should be 12', 'It returned 6.', [3]],
    ['round', 'Round and round', 'find([1, 3, 5, 7], 7) should be 3', 'It is going round with the same values.', [5]],
    ['big', 'Too big', 'total([2000000000, 2000000000]) should be 4000000000', 's went negative.', [1, 2]],
    ['boxed', 'The same, twice', 'same([5, 200], [5, 200]) should be true', 'It returned false.', [4]],
  ]);
  for (const l of game.levels) for (const line of l.setup.code) assert.ok(line.length <= 46, `${l.id}: ${line}`);
  assert.equal(game.levels[1].setup.code[4], '    if (a[mid] < t) lo = mid;');
});

test('probe: each trace is made by stepping and ends as Java would', () => {
  assert.equal(traceOf('sum').returned, 6);
  const find = traceOf('find');
  assert.equal(find.returned, undefined);
  assert.equal(find.states.length, CAP);
  assert.equal(traceOf('total').returned, -294967296);
  assert.equal(traceOf('same').returned, false);
  // One state per line executed.
  assert.deepEqual(traceOf('sum').states.map((s) => s.line), [2, 3, 4, 3, 4, 3, 5]);
  assert.deepEqual(traceOf('total').states.map((s) => s.line), [2, 3, 3, 3, 4]);
  assert.deepEqual(traceOf('same').states.map((s) => s.line), [3, 4, 3, 4, 5]);
  assert.deepEqual(find.states.slice(0, 11).map((s) => s.line), [2, 3, 4, 5, 3, 4, 5, 3, 4, 5, 3]);
});

test('probe: the failure first shows at the state its condition names', () => {
  const at = (m: 'sum' | 'find' | 'total' | 'same') => {
    const { states } = traceOf(m);
    return { states, k: failAt(m, states) };
  };
  const sum = at('sum');
  assert.equal(sum.states[sum.k].line, 5);
  assert.equal(sum.states[sum.k].vars.s, 6);
  const find = at('find');
  assert.equal(find.k, 10);
  assert.deepEqual([find.states[10].vars.lo, find.states[10].vars.hi], [2, 3]);
  assert.deepEqual([find.states[7].vars.lo, find.states[7].vars.hi], [2, 3]);
  const total = at('total');
  assert.equal(total.k, 3);
  assert.equal(total.states[total.k].vars.s, -294967296);
  assert.ok(total.states.slice(0, total.k).every((s) => s.vars.s === undefined || s.vars.s >= 0));
  const same = at('same');
  assert.equal(same.states[same.k].line, 5);
  assert.equal(same.states[same.k].vars['a.get(i)'], 200);
});

test('probe: par is the fewest Step and Run-to-here actions to the failure, by breadth-first search', () => {
  for (const l of game.levels) {
    assert.equal(parOf(l.setup.method, l.setup.code.length), 1, l.id);
    assert.equal(l.par, 1, l.id);
    assert.equal(l.fair, 4, l.id);
  }
});

test('probe: the optimal line, run to the return line, brings the failure on screen in one action', () => {
  const returns: Record<string, number> = { last: 5, round: 8, big: 4, boxed: 6 };
  for (const l of game.levels) {
    const { states } = traceOf(l.setup.method);
    const fail = failAt(l.setup.method, states);
    const to = runTo(states, 0, returns[l.id], fail);
    assert.ok(to >= fail, l.id);
  }
});

test('probe: Step stops at the end of the trace', () => {
  const { states } = traceOf('sum');
  assert.equal(stepTo(states, states.length - 1), null);
  assert.equal(stepTo(states, 0), 1);
});

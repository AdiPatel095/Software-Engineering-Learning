import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/futures/index.ts';
import { best, choices, cost, lanes, plan, SETTINGS, simulate, STARVED, type LevelId, type Plan } from '../../../web/src/games/futures/logic.ts';

const finishes = (id: LevelId) => choices(id).map((c) => simulate(plan(id, c)).finish);

test('futures: every setting of every level finishes as the spec says', () => {
  assert.deepEqual(finishes('apart'), [9, 4]);
  assert.deepEqual(finishes('common'), [8, 4]);
  assert.deepEqual(finishes('combine'), [7, 5]);
  // get()/get(), get()/thenApply, thenApply/get(), thenApply/thenApply
  assert.deepEqual(finishes('starve'), [null, 8, 8, 5]);
  assert.deepEqual(finishes('virtual'), [null, 5]);
});

test('futures: par 0 is the least finish over every setting, and the second way reaches it', () => {
  assert.deepEqual(game.levels.map((l) => l.id), ['apart', 'common', 'combine', 'starve', 'virtual']);
  for (const l of game.levels) {
    const id = l.setup.plan;
    const finite = finishes(id).filter((f): f is number => f !== null);
    assert.equal(best(id), Math.min(...finite));
    for (const c of choices(id)) {
      const k = cost(id, c);
      if (k !== null) assert.ok(k >= 0, `${id} ${c}: no setting beats the best`);
    }
    assert.equal(l.par, 0);
    assert.equal(l.fair, 0);
  }
  assert.equal(cost('apart', [1]), 0);
  assert.equal(cost('apart', [0]), 5, 'as dealt, five turns late');
  assert.equal(cost('common', [1]), 0);
  assert.equal(cost('combine', [1]), 0);
  assert.equal(cost('starve', [1, 1]), 0);
  assert.equal(cost('starve', [0, 0]), null);
  assert.equal(cost('virtual', [1]), 0);
  assert.equal(cost('virtual', [0]), null);
  assert.equal(STARVED, 'Nothing finished: every thread was waiting.');
});

test('futures: a get() task holds its thread while it waits, a composed one holds none', () => {
  const one = (wait: 'get' | 'compose'): Plan => ({
    pools: [{ id: 't', lane: 'thread', threads: 2 }],
    tasks: [
      { name: 'Z', len: 3, needs: [], pool: 't', wait: 'get' },
      { name: 'X', len: 1, needs: ['Z'], pool: 't', wait },
      { name: 'W', len: 2, needs: [], pool: 't', wait: 'get' },
    ],
  });
  // With get(), X takes the second thread at turn 0 and waits on it, so W cannot start until Z ends.
  const held = simulate(one('get'));
  assert.deepEqual(held.bars.find((b) => b.task === 'X' && b.kind === 'wait'), { task: 'X', pool: 't', lane: 1, from: 0, to: 3, kind: 'wait' });
  assert.equal(held.bars.find((b) => b.task === 'W')!.from, 3);
  // Composed, X takes nothing until Z is done: W runs at once.
  const free = simulate(one('compose'));
  assert.equal(free.bars.some((b) => b.kind === 'wait'), false);
  assert.equal(free.bars.find((b) => b.task === 'W')!.from, 0);
  assert.ok(free.finish! < held.finish!);
});

test('futures: a virtual pool is never starved by waiting, and starving is when every thread waits', () => {
  // However many get() tasks wait in a virtual pool, the awaited one runs.
  for (let n = 1; n <= 6; n++) {
    const p: Plan = {
      pools: [{ id: 'v', lane: 'virtual', threads: 'virtual' }],
      tasks: [...Array.from({ length: n }, (_, i) => ({ name: `G${i}`, len: 1, needs: ['Z'], pool: 'v', wait: 'get' as const })), { name: 'Z', len: 2, needs: [], pool: 'v', wait: 'get' as const }],
    };
    const r = simulate(p);
    assert.equal(r.finish, 3, `${n} waiting`);
    assert.equal(r.bars.some((b) => b.kind === 'wait'), false, 'a waiting virtual thread holds no lane');
    assert.equal(lanes(p).length, n + 1);
  }
  // The same in a platform pool as small as the waiters starves.
  const r = simulate(plan('starve', [0, 0]));
  assert.equal(r.finish, null);
  assert.equal(r.starvedAt, 0);
  assert.deepEqual(r.bars.map((b) => [b.task, b.lane, b.kind, b.to]), [['X', 0, 'wait', Infinity], ['Y', 1, 'wait', Infinity]]);
});

test('futures: the pools and lanes the levels draw', () => {
  assert.deepEqual(lanes(plan('common', [0])).map((l) => l.label), ['common 1', 'common 2']);
  assert.deepEqual(lanes(plan('common', [1])).map((l) => l.label), ['common 1', 'common 2', 'own 1', 'own 2', 'own 3']);
  assert.deepEqual(lanes(plan('apart', [0])).map((l) => l.label), ['thread 1', 'thread 2', 'thread 3']);
  assert.deepEqual(lanes(plan('virtual', [1])).map((l) => l.label), ['virtual', 'virtual', 'virtual', 'virtual']);
  // The stream work is always on the common pool.
  for (const c of choices('common')) for (const t of plan('common', c).tasks.filter((x) => x.name.startsWith('P'))) assert.equal(t.pool, 'common');
  // Level 3 composes everything; level 5 fixes X and Y on get().
  for (const c of choices('combine')) assert.ok(plan('combine', c).tasks.every((t) => t.wait === 'compose'));
  for (const c of choices('virtual')) assert.deepEqual(plan('virtual', c).tasks.filter((t) => 'XY'.includes(t.name)).map((t) => t.wait), ['get', 'get']);
  assert.deepEqual(SETTINGS.starve.map((s) => [s.name, s.ways]), [['X waits with', ['get()', 'thenApply']], ['Y waits with', ['get()', 'thenApply']]]);
});

test('futures: the lesson code lines are 46 characters at most', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

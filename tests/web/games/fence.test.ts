import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/fence/index.ts';
import { believers, census, parFor, play, settled, shortest, start, stepsOf, worst, type Check, type Move, type Rules, type State } from '../../../web/src/games/fence/logic.ts';

function runAll(rules: Rules, moves: Move[]) {
  let s: State = start();
  const kinds: string[] = [];
  for (const m of moves) {
    const r = play(rules, s, m);
    s = r.state;
    kinds.push(r.happened.kind);
  }
  return { s, kinds };
}

test('fence: one worker after the other leaves the store in order', () => {
  const rules: Rules = { ttl: 1, check: 'none' };
  const { s } = runAll(rules, [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
  assert.equal(s.corrupt, false);
  assert.deepEqual(s.writes.map((w) => [w.who, w.lease, w.landed, w.late]), [[0, 1, true, false], [1, 2, true, false]]);
  assert.equal(believers(s), 0);
  assert.equal(s.holder, null);
  assert.equal(settled(rules, s), true);
});

test('fence: a second worker cannot get the lease while the lock is held, and a holder that is awake never loses it', () => {
  const rules: Rules = { ttl: 1, check: 'none' };
  let { s } = runAll(rules, [0, 0, 1]);
  const blocked = play(rules, s, 1);
  assert.equal(blocked.changed, false);
  assert.equal(blocked.happened.kind, 'blocked');
  for (let i = 0; i < 5; i++) {
    const r = play(rules, s, 'tick');
    assert.equal(r.changed, false);
    assert.equal(r.happened.kind, 'renewed');
    s = r.state;
  }
  assert.equal(s.holder, 0);
  // Paused, the same lease runs out in one tick and the holder goes on believing.
  s = play(rules, s, 0).state;
  const tick = play(rules, s, 'tick');
  assert.equal(tick.happened.kind, 'expired');
  assert.equal(tick.state.holder, null);
  assert.equal(tick.state.workers[0].believes, true);
});

test('fence: with nothing checking, the par is the shortest schedule that lands a late write', () => {
  for (const level of game.levels.filter((l) => l.setup.mode === 'break')) {
    const rules: Rules = { ttl: level.setup.ttl, check: 'none' };
    const found = shortest(rules);
    assert.ok(found, level.id);
    assert.equal(found.length, level.par, level.id);
    assert.equal(level.par, parFor(level.setup.ttl));
    // The search's schedule does corrupt the store, with both workers sure they hold the lock.
    const { s } = runAll(rules, found);
    assert.equal(s.corrupt, true);
    assert.equal(believers(s), 2);
    assert.equal(s.writes.at(-1)!.late, true);
    // The game's own schedule is one of the shortest.
    const own = runAll(rules, worst(rules));
    assert.equal(worst(rules).length, level.par);
    assert.equal(own.s.corrupt, true);
  }
});

test('fence: no schedule one move shorter than par corrupts the store', () => {
  for (const ttl of [1, 2, 3, 4]) {
    const rules: Rules = { ttl, check: 'none' };
    const limit = parFor(ttl) - 1;
    let hit = false;
    const seen = new Set<string>();
    const walk = (s: State, depth: number) => {
      if (s.corrupt) hit = true;
      if (hit || depth === limit) return;
      const k = JSON.stringify(s) + depth;
      if (seen.has(k)) return;
      seen.add(k);
      for (const m of [0, 1, 'tick'] as Move[]) {
        const r = play(rules, s, m);
        if (r.changed) walk(r.state, depth + 1);
      }
    };
    walk(start(), 0);
    assert.equal(hit, false, `ttl ${ttl}`);
  }
});

test('fence: only a check made by the store stops the late write', () => {
  const level = game.levels.find((l) => l.setup.mode === 'place')!;
  assert.equal(level.par, 0);
  for (const check of ['none', 'service', 'worker'] as Check[]) {
    const rules: Rules = { ttl: level.setup.ttl, check };
    const found = shortest(rules);
    assert.ok(found, `${check} can be broken`);
    assert.ok(census(rules).corrupt > 0, check);
    // The schedule the game plays against it is a shortest one, and the old write lands.
    const own = runAll(rules, worst(rules));
    assert.equal(own.s.corrupt, true, check);
    assert.equal(worst(rules).length, found.length, check);
    assert.equal(own.kinds.at(-1), 'late');
  }
  for (const ttl of [1, 2, 3, 4]) {
    const rules: Rules = { ttl, check: 'store' };
    assert.equal(shortest(rules), null, `store, ttl ${ttl}`);
    const all = census(rules);
    assert.ok(all.schedules > 0);
    assert.equal(all.corrupt, 0);
    // The same schedule that broke the others ends with the write refused and the worker told.
    const own = runAll(rules, worst(rules));
    assert.equal(own.kinds.at(-1), 'refused');
    assert.equal(own.s.corrupt, false);
    assert.equal(own.s.workers[0].believes, false);
    assert.deepEqual(own.s.writes.map((w) => w.landed), [true, false]);
  }
});

test('fence: the last level holds whatever the schedule, and the count it shows is every schedule', () => {
  const level = game.levels.find((l) => l.setup.mode === 'holds')!;
  assert.equal(level.par, 0);
  const fenced = census({ ttl: level.setup.ttl, check: 'store' });
  const open = census({ ttl: level.setup.ttl, check: 'none' });
  assert.equal(fenced.corrupt, 0);
  // The check changes no step, so the same schedules exist with and without it.
  assert.equal(fenced.schedules, open.schedules);
  assert.ok(open.corrupt > 0 && open.corrupt < open.schedules);
  // The numbers the level's insight quotes are the search's own.
  assert.ok(level.insight!.includes(`${open.corrupt} of the same ${open.schedules.toLocaleString('en-US')} schedules`));
  // Both workers can still believe they hold the lock at once: the check does not change that.
  const { s } = runAll({ ttl: 1, check: 'store' }, [0, 0, 0, 'tick', 1, 1]);
  assert.equal(believers(s), 2);
});

test('fence: a check adds a step to each worker only when the worker makes it', () => {
  assert.equal(stepsOf({ ttl: 1, check: 'none' }).length, 6);
  assert.equal(stepsOf({ ttl: 1, check: 'store' }).length, 6);
  assert.equal(stepsOf({ ttl: 1, check: 'service' }).length, 7);
  assert.equal(stepsOf({ ttl: 1, check: 'worker' }).length, 7);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/delivered/index.ts';
import { CHOICES, choiceFigure, LINE, NAME, note, PLACES, ROUTES, shown, startWalk, tapPlace, walked, type WalkLevel } from '../../../web/src/games/delivered/logic.ts';

const WALKS: WalkLevel[] = ['online', 'offline', 'back'];

test('delivered: places, names and lines are as written', () => {
  assert.deepEqual(PLACES, ['server', 'store', 'registry', 'phone', 'push', 'inbox']);
  assert.deepEqual(NAME, { server: 'chat server', store: 'message store', registry: 'connection registry', inbox: 'inbox', push: 'push service', phone: 'phone' });
  assert.equal(LINE.phone, 'The phone shows what reaches it.');
  assert.deepEqual(ROUTES, {
    online: ['server', 'store', 'registry', 'server', 'phone'],
    offline: ['server', 'store', 'registry', 'inbox', 'push'],
    back: ['server', 'inbox', 'phone', 'server', 'inbox'],
  });
  assert.deepEqual(game.levels.map((l) => [l.par, l.fair]), [[0, 2], [0, 2], [0, 2], [0, 0], [0, 0]]);
});

test('delivered: each route walks at cost 0, and at every point each other place costs 1 and moves nothing', () => {
  for (const level of WALKS) {
    const route = ROUTES[level];
    let s = startWalk(level);
    for (const next of route) {
      const others = PLACES.filter((p) => p !== next);
      assert.equal(others.length, 5);
      for (const p of others) {
        const r = tapPlace(route, s, p);
        assert.equal(r.right, false);
        assert.equal(r.state.spent, s.spent + 1);
        assert.equal(r.state.done, s.done);
        assert.equal(r.state.at, s.at);
        assert.deepEqual(r.state.visited, s.visited);
      }
      const r = tapPlace(route, s, next);
      assert.equal(r.right, true);
      assert.equal(r.state.at, next);
      s = r.state;
    }
    assert.ok(walked(route, s));
    assert.equal(s.spent, 0, `${level}: the route costs nothing`);
  }
});

test('delivered: what the phone shows, and the notes', () => {
  const end = (level: WalkLevel) => ROUTES[level].reduce((s, p) => tapPlace(ROUTES[level], s, p).state, startWalk(level));
  assert.equal(shown('online', ROUTES.online, end('online')), 1);
  assert.equal(shown('offline', ROUTES.offline, end('offline')), 0);
  assert.equal(shown('back', ROUTES.back, end('back')), 2);
  assert.equal(startWalk('back').at, 'phone');
  assert.equal(startWalk('online').at, 'sender');
  assert.equal(note('offline', ROUTES.offline, end('offline'), 'registry'), 'no socket');
  assert.equal(note('back', ROUTES.back, startWalk('back'), 'inbox'), '42, 43');
  assert.equal(note('back', ROUTES.back, end('back'), 'inbox'), 'empty');
});

test('delivered: Show it costs 3 and Copy it into every inbox costs 2', () => {
  assert.deepEqual(CHOICES.lostack.map((c) => [c.id, c.label, c.right, c.cost, c.status]), [
    ['show', 'Show it', false, 3, 'the user sees 42 twice'],
    ['drop', 'Drop it: same id', true, 0, ''],
  ]);
  assert.deepEqual(CHOICES.group.map((c) => [c.id, c.label, c.right, c.cost, c.status]), [
    ['copy', 'Copy it into every inbox', false, 2, '200 writes for one message'],
    ['once', 'Write it once, members pull', true, 0, '1 write'],
  ]);
  assert.equal(choiceFigure('lostack', null), 1);
  assert.equal(choiceFigure('lostack', 'show'), 2);
  assert.equal(choiceFigure('group', 'copy'), 200);
  assert.equal(choiceFigure('group', 'once'), 1);
});

test('delivered: the lesson code lines are 46 characters or fewer', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

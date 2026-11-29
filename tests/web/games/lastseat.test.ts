import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/lastseat/index.ts';
import { fewestToDouble, LATE, play, RATES, REMEDY_LABEL, rush, rushPar, schedules, seatWords, worst } from '../../../web/src/games/lastseat/logic.ts';

test('lastseat: level 1 par is 8 by search, and fair is 13', () => {
  assert.equal(fewestToDouble(), 8);
  assert.equal(game.levels[0].par, 8);
  assert.equal(game.levels[0].fair, 13);
  assert.deepEqual(game.levels.map((l) => [l.par, l.fair]), [[8, 13], [0, 1], [0, 1], [0, 2]]);
});

test('lastseat: the driven lines of level 1', () => {
  const twice = play('plain', [0, 1, 0, 0, 0, 1, 1, 1]);
  assert.equal(twice.tickets, 2);
  assert.equal(seatWords(twice), 'sold twice');
  const once = play('plain', [0, 0, 0, 0, 1]);
  assert.equal(once.tickets, 1);
  assert.ok(once.buyers[1].stopped, 'B saw it sold and stopped');
});

test('lastseat: a plain checkout can end with two tickets; hold and guard never can; relook can', () => {
  const most = (r: Parameters<typeof schedules>[0]) => Math.max(...schedules(r).map((sc) => play(r, sc).tickets));
  assert.equal(most('plain'), 2);
  assert.equal(most('hold'), 1);
  assert.equal(most('guard'), 1);
  assert.equal(most('relook'), 2);
  assert.equal(worst('hold').tickets, 1);
  assert.equal(worst('guard').tickets, 1);
  const r = worst('relook');
  assert.equal(r.tickets, 2);
  assert.equal(r.schedule.length, 10);
  assert.equal(play('relook', r.schedule).tickets, 2);
});

test('lastseat: remedies and the late payment, in words', () => {
  assert.deepEqual(REMEDY_LABEL, { hold: 'Hold the seat when it is chosen', guard: 'Book only if it is still free', relook: 'Look again before paying' });
  assert.deepEqual(LATE.map((c) => [c.id, c.label, c.right, c.status]), [
    ['both', 'Give A a ticket as well', false, 'two tickets for one seat'],
    ['takeback', 'Take the seat back from B', false, 'B already holds a ticket'],
    ['refund', 'Refuse A and refund', true, ''],
  ]);
});

test('lastseat: the waiting room costs 15, 10, 5, 0, 0, 6, 5, 4', () => {
  assert.deepEqual(RATES.map((r) => rush(r).cost), [15, 10, 5, 0, 0, 6, 5, 4]);
  assert.equal(rushPar(), 0);
  assert.equal(rush(25).left, 0);
  assert.equal(rush(25).over, 0);
  assert.equal(rush(30).over, 6);
});

test('lastseat: the lesson code lines are 46 characters or fewer', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

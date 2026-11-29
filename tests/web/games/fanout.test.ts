import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/fanout/index.ts';
import { allPlans, bestCost, costOf, describe, isRight, parFor, totalCost, verdict, waysOf, wrongCalls, type Way } from '../../../web/src/games/fanout/logic.ts';

const setups = game.levels.map((l) => l.setup);
const pushAll = (i: number): Way[] => setups[i].authors.map(() => 'push');
const pullAll = (i: number): Way[] => setups[i].authors.map(() => 'pull');

test('fanout: par is 0 on every level, by trying every plan, and fair is 1', () => {
  for (const [i, s] of setups.entries()) {
    assert.equal(allPlans(s).length, waysOf(s).length ** s.authors.length);
    assert.equal(parFor(s), 0);
    assert.equal(game.levels[i].par, 0);
    assert.equal(game.levels[i].fair, 1);
  }
});

test('fanout: the best plans are the ones named, with the tie on level 4 C', () => {
  const best = (i: number) => allPlans(setups[i]).filter((p) => wrongCalls(setups[i], p) === 0);
  assert.deepEqual(best(0), [['push', 'push', 'push', 'push', 'push']]);
  assert.deepEqual(best(1), [['pull', 'pull', 'pull', 'pull', 'push']]);
  assert.deepEqual(best(2), [['push', 'push', 'push', 'push', 'pull']]);
  assert.deepEqual(best(3), [
    ['active', 'active', 'push', 'pull', 'active'],
    ['active', 'active', 'active', 'pull', 'active'],
  ]);
});

test('fanout: the totals in the insights are what the rules compute', () => {
  assert.equal(totalCost(setups[0], pushAll(0)), 112);
  assert.equal(totalCost(setups[0], pullAll(0)), 425);
  assert.equal(totalCost(setups[1], ['pull', 'pull', 'pull', 'pull', 'push']), 142);
  assert.equal(totalCost(setups[1], pushAll(1)), 340);
  assert.equal(totalCost(setups[2], ['push', 'push', 'push', 'push', 'pull']), 20151);
  assert.equal(totalCost(setups[2], pushAll(2)), 50151);
  assert.equal(totalCost(setups[3], ['active', 'active', 'push', 'pull', 'active']), 688);
  assert.equal(totalCost(setups[3], pushAll(3)), 9160);
});

test('fanout: pushing everyone has 0, 4, 1 and 4 wrong calls', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => wrongCalls(setups[i], pushAll(i))), [0, 4, 1, 4]);
});

test('fanout: costs of the ways, and level 3 as dealt', () => {
  const s = setups[2].authors[4];
  assert.equal(costOf(s, 'push'), 50000);
  assert.equal(costOf(s, 'pull'), 20000);
  assert.equal(bestCost(s, ['push', 'pull']), 20000);
  assert.equal(isRight(s, 'push', ['push', 'pull']), false);
  assert.deepEqual(setups.map((x) => x.start), ['pull', 'push', 'push', 'push']);
});

test('fanout: words on the board', () => {
  assert.equal(verdict(0), 'Every author went the cheap way');
  assert.equal(verdict(1), '1 author sent the dear way');
  assert.equal(verdict(4), '4 authors sent the dear way');
  assert.equal(describe(setups[0].authors[0], false), '8 followers, 1 post, 40 feed opens');
  assert.equal(describe(setups[2].authors[4], false), '5,000 followers, 10 posts, 20,000 feed opens');
  assert.equal(describe(setups[3].authors[3], true), '1,000 followers, 100 active, 8 posts, 500 feed opens');
});

test('fanout: the lesson code lines are 46 characters or fewer', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

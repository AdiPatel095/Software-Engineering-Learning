import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/proxy/index.ts';
import { allScenes, meets, outcome, rows, SAYS, sceneOf, type Scene } from '../../../web/src/games/proxy/logic.ts';

// The rules of the spec written a second way: a table of facts per scene, worked from the writes.
function expected(s: Scene) {
  // Did a transaction begin? Only on a call through the proxy to a method it can wrap.
  let tx = false;
  if (s.via === 'proxy') tx = s.visibility === 'public';
  // What came out of the method, as the proxy saw it.
  const escaped = s.caught ? null : s.throws;
  const rollsBack = escaped === 'unchecked' || (escaped === 'checked' && s.rollbackFor);
  const rolledBack = tx ? rollsBack : false;
  // The writes, and what a rollback takes away: everything that joined the transaction.
  const table = new Set<string>(['report']);
  if (s.audit !== 'none') table.add('audit');
  if (rolledBack) {
    table.delete('report');
    if (s.audit === 'self') table.delete('audit');
  }
  const order: [boolean, string][] = [
    [s.via === 'self', SAYS.self],
    [s.via === 'proxy' && s.visibility === 'private', SAYS.private],
    [s.caught, SAYS.caught],
    [s.throws === 'checked' && !s.rollbackFor, SAYS.checked],
    [rolledBack && s.audit === 'self', SAYS.auditSelf],
    [rolledBack && s.audit === 'bean', SAYS.auditBean],
    [rolledBack, SAYS.rolledBack],
  ];
  const says = order.find(([when]) => when)?.[1];
  return { tx, rolledBack, report: table.has('report'), audit: table.has('audit'), says };
}

test('proxy: outcome agrees with the rules on all 96 scenes', () => {
  const scenes = allScenes();
  assert.equal(scenes.length, 96);
  assert.equal(new Set(scenes.map((s) => JSON.stringify(s))).size, 96);
  for (const s of scenes) assert.deepEqual(outcome(s), expected(s), JSON.stringify(s));
});

test('proxy: the rules as the spec states them', () => {
  for (const s of allScenes()) {
    const o = outcome(s);
    assert.equal(o.tx, s.via === 'proxy' && s.visibility === 'public');
    if (!o.tx) assert.equal(o.report, true, 'with no transaction every write stays');
    if (s.audit === 'bean') assert.equal(o.audit, true, 'an audit through its own bean always stays');
    if (s.audit === 'self') assert.equal(o.audit, o.report, 'an audit with this shares the report row\'s fate');
    if (s.audit === 'none') assert.equal(o.audit, false);
    if (s.caught) assert.equal(o.rolledBack, false, 'a caught exception is never seen');
    assert.equal(rows(o), +o.report + +o.audit);
  }
});

test('proxy: on every level the first way misses the target and the second meets it, so par is one call', () => {
  assert.deepEqual(game.levels.map((l) => l.id), ['self', 'checked', 'private', 'audit', 'swallowed']);
  for (const l of game.levels) {
    const first = outcome(sceneOf(l.setup, 0));
    const second = outcome(sceneOf(l.setup, 1));
    assert.equal(meets(first, l.setup.target), false, `${l.id}: first way`);
    assert.equal(meets(second, l.setup.target), true, `${l.id}: second way`);
    // One call is the least that can solve a level, and the second way does it in one.
    assert.equal(l.par, 1);
    assert.equal(l.fair, 2);
    assert.equal(l.hint, 'A transaction begins when a call passes the proxy, and ends by what the proxy sees come back out.');
  }
});

test('proxy: the scenes the levels fix', () => {
  const byId = (id: string) => game.levels.find((l) => l.id === id)!.setup;
  const base = { via: 'proxy', visibility: 'public', throws: 'unchecked', rollbackFor: false, caught: false, audit: 'none' };
  assert.deepEqual(sceneOf(byId('self'), 0), { ...base, via: 'self' });
  assert.deepEqual(sceneOf(byId('self'), 1), base);
  assert.deepEqual(sceneOf(byId('checked'), 0), { ...base, throws: 'checked' });
  assert.deepEqual(sceneOf(byId('checked'), 1), { ...base, throws: 'checked', rollbackFor: true });
  assert.deepEqual(sceneOf(byId('private'), 0), { ...base, visibility: 'private' });
  assert.deepEqual(sceneOf(byId('audit'), 0), { ...base, audit: 'self' });
  assert.deepEqual(sceneOf(byId('audit'), 1), { ...base, audit: 'bean' });
  assert.deepEqual(byId('audit').target, { report: false, audit: true });
  assert.deepEqual(sceneOf(byId('swallowed'), 0), { ...base, caught: true });
  assert.deepEqual(sceneOf(byId('swallowed'), 1), base);
  assert.deepEqual(game.levels.map((l) => l.setup.ways.map((w) => w.label)), [
    ['this.submit()', 'reports.submit()'],
    ['@Transactional', '@Transactional(rollbackFor = ...)'],
    ['private', 'public'],
    ['this.audit()', 'audit.record()'],
    ['caught and logged', 'left to leave the method'],
  ]);
  // The sentence each first call says, shown before the second.
  assert.deepEqual(game.levels.map((l) => outcome(sceneOf(l.setup, 0)).says), [SAYS.self, SAYS.checked, SAYS.private, SAYS.auditSelf, SAYS.caught]);
});

test('proxy: the lesson code fits the board', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

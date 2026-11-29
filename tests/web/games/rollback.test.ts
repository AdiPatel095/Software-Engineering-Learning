import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/rollback/index.ts';
import { copyAll, optimal, parRule, play, press, search, shown, step, start, unsaved, type Action } from '../../../web/src/games/rollback/logic.ts';

test('rollback: the levels are the spec\'s stores and scripts', () => {
  assert.deepEqual(game.levels.map((l) => [l.id, l.name, l.par, l.fair]), [
    ['one', 'One transaction', 2, 4],
    ['same', 'The same key', 1, 2],
    ['inside', 'A transaction inside', 4, 6],
    ['hands', 'The inner one commits', 2, 4],
    ['absent', 'A key that was not there', 2, 3],
  ]);
  assert.deepEqual(game.levels[4].setup.store, { a: 1, b: 2, e: null });
  assert.deepEqual(game.levels[2].setup.script.map(shown), ['BEGIN', 'SET a 5', 'BEGIN', 'SET a 6', 'SET b 9', 'the transaction ends', 'SET c 8', 'the transaction ends']);
  assert.equal(press(game.levels[0].setup.script[3]), 'Run the end');
  assert.equal(press(game.levels[0].setup.script[1]), 'Run SET a 5');
});

test('rollback: par is the search over every sequence of saves, and the pair rule agrees on every level', () => {
  for (const l of game.levels) {
    const { script, store } = l.setup;
    assert.equal(search(script, store), l.par, `${l.id}: search`);
    // The spec's rule: one save for each (transaction, key) the transaction itself sets.
    assert.equal(parRule(script), l.par, `${l.id}: rule`);
    const r = play(script, store, optimal(script));
    assert.equal(r.state.failed, false, l.id);
    assert.equal(r.state.pc, script.length, l.id);
    assert.equal(r.cost, parRule(script), l.id);
  }
});

test('rollback: on "inside" the driven line reaches the end at par, and without the save of c it fails', () => {
  const { script, store } = game.levels[2].setup;
  const run: Action = { kind: 'run' };
  const save = (key: string): Action => ({ kind: 'save', key });
  // BEGIN; save a; SET a 5; BEGIN; save a; SET a 6; save b; SET b 9; END; save c; SET c 8; END.
  const line: Action[] = [run, save('a'), run, run, save('a'), run, save('b'), run, run, save('c'), run, run];
  const r = play(script, store, line);
  assert.equal(r.cost, 4);
  assert.equal(r.state.failed, false);
  assert.equal(r.state.pc, script.length);
  assert.deepEqual(r.state.store, { a: 1, b: 2, c: 3 });
  const noC = play(script, store, line.filter((a) => !(a.kind === 'save' && a.key === 'c')));
  assert.equal(noC.state.failed, true);
});

test('rollback: skipping any one save of the optimal line fails at a rollback, on every level', () => {
  for (const l of game.levels) {
    const { script, store } = l.setup;
    const line = optimal(script);
    line.forEach((a, i) => {
      if (a.kind !== 'save') return;
      const r = play(script, store, [...line.slice(0, i), ...line.slice(i + 1)]);
      assert.equal(r.state.failed, true, `${l.id}: without save ${i}`);
    });
  }
});

test('rollback: a save made after the first SET of that key fails at the rollback, on every level', () => {
  for (const l of game.levels) {
    const { script, store } = l.setup;
    const line = optimal(script);
    line.forEach((a, i) => {
      if (a.kind !== 'save') return;
      // Move the save to just after the SET it was meant to come before.
      const moved: Action[] = [...line.slice(0, i), line[i + 1], a, ...line.slice(i + 2)];
      assert.equal(play(script, store, moved).state.failed, true, `${l.id}: late save ${i}`);
    });
  }
});

test('rollback: copying the whole store at every BEGIN reaches the end at exactly fair', () => {
  for (const l of game.levels) {
    const r = play(l.setup.script, l.setup.store, copyAll(l.setup.script));
    assert.equal(r.state.failed, false, l.id);
    assert.equal(r.cost, l.fair, l.id);
  }
});

test('rollback: an END becomes a rollback when a changed key was not saved, whatever the default', () => {
  const l = game.levels[3];
  // Save a in the outer transaction but never save b in the inner one: the inner END(commit) rolls back,
  // b is not handed on, and the outer rollback cannot put it back.
  const line: Action[] = [{ kind: 'run' }, { kind: 'save', key: 'a' }, { kind: 'run' }, { kind: 'run' }, { kind: 'run' }, { kind: 'run' }, { kind: 'run' }];
  const r = play(l.setup.script, l.setup.store, line);
  assert.equal(r.state.ended[4], 'rollback');
  assert.equal(r.state.failed, true);
});

test('rollback: saves cost one each, a second save of a key is paid for and discarded, and saving needs an open transaction', () => {
  const { script, store } = game.levels[1].setup;
  let s = start(store);
  const none = step(script, s, { kind: 'save', key: 'a' });
  assert.equal(none.refused, true);
  assert.equal(none.cost, 0);
  s = step(script, s, { kind: 'run' }).state;
  const first = step(script, s, { kind: 'save', key: 'a' });
  assert.equal(first.cost, 1);
  s = first.state;
  s = step(script, s, { kind: 'run' }).state;
  const again = step(script, s, { kind: 'save', key: 'a' });
  assert.equal(again.cost, 1);
  assert.equal(again.wasted, true);
  assert.deepEqual(again.state.open[0].row, { a: 1 });
  // Copy is only allowed on the first command after a BEGIN.
  assert.equal(step(script, s, { kind: 'copy' }).refused, true);
  // The figure: a changed key with no saved value.
  const bare = step(script, step(script, start(store), { kind: 'run' }).state, { kind: 'run' }).state;
  assert.equal(unsaved(bare), 1);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/chunks/index.ts';
import { ALL, CHOICES, compare, done, lacksFor, missing, parFor, readout, refusedLine, setCut, start, upload, type State, type Sync } from '../../../web/src/games/chunks/logic.ts';

const syncOf = (i: number) => game.levels[i].setup as Sync & { kind: 'sync' };

test('chunks: pars by search are 2, 4, 2, 4 and 0; fair is 8 on the sync levels', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [2, 4, 2, 4, 0]);
  for (let i = 0; i < 4; i++) {
    assert.equal(parFor(syncOf(i)), game.levels[i].par);
    assert.equal(game.levels[i].fair, 8);
  }
  assert.equal(game.levels[4].fair, 0);
});

test('chunks: level data is as written', () => {
  assert.deepEqual(syncOf(0).lacks, [5]);
  assert.deepEqual(syncOf(1).lacks, [2, 5, 7]);
  assert.deepEqual(lacksFor(syncOf(2), 'fixed'), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(lacksFor(syncOf(2), 'content'), [1]);
  assert.deepEqual(syncOf(3).lacks, [3, 6, 8]);
});

test('chunks: on level 3 the fixed cutting cannot do better than 8', () => {
  assert.equal(parFor(syncOf(2), ['fixed']), 8);
  assert.equal(parFor(syncOf(2), ['content']), 2);
});

/** Play a line through the rules, as the board does, and return the cost and whether it ended solved. */
function play(sync: Sync, line: (number | 'compare' | 'done' | 'content')[]): { cost: number; solved: boolean; s: State } {
  let s = start(sync);
  let solved = false;
  for (const step of line) {
    if (step === 'compare') s = compare(s) ?? s;
    else if (step === 'content') s = setCut(sync, s, 'content');
    else if (step === 'done') {
      const r = done(s);
      s = r.state;
      solved = r.solved;
    } else s = upload(s, step).state;
  }
  return { cost: s.spent, solved, s };
}

test('chunks: the optimal lines reach par, and uploading everything without looking costs 8', () => {
  const one = play(syncOf(0), ['compare', 5, 'done']);
  assert.equal(one.cost, 2);
  assert.ok(one.solved);
  assert.equal(play(syncOf(1), ['compare', 2, 5, 7, 'done']).cost, 4);
  assert.equal(play(syncOf(2), ['content', 'compare', 1, 'done']).cost, 2);
  assert.equal(play(syncOf(3), ['compare', 3, 6, 8, 'done']).cost, 4);
  for (let i = 0; i < 4; i++) {
    const r = play(syncOf(i), [...ALL, 'done']);
    assert.ok(r.solved);
    assert.equal(r.cost, 8);
  }
});

test('chunks: a wasted upload costs 1 and changes nothing else', () => {
  const s = start(syncOf(0));
  const r = upload(s, 3);
  assert.equal(r.wasted, true);
  assert.equal(r.state.spent, 1);
  assert.deepEqual(r.state.has, s.has);
  assert.equal(missing(r.state), missing(s));
  const fresh = upload(s, 5);
  assert.equal(fresh.wasted, false);
  assert.equal(missing(fresh.state), 0);
});

test('chunks: Done refused costs 1 and says how many are missing', () => {
  const s = start(syncOf(0));
  const r = done(s);
  assert.equal(r.solved, false);
  assert.equal(r.state.spent, 1);
  assert.deepEqual(r.state.has, s.has);
  assert.equal(refusedLine(r.missing), '1 block is still missing');
  assert.equal(refusedLine(3), '3 blocks are still missing');
});

test('chunks: comparing happens once; the cutting is fixed once anything is spent', () => {
  const s = compare(start(syncOf(0)))!;
  assert.equal(s.spent, 1);
  assert.equal(compare(s), null);
  const shift = syncOf(2);
  const spent = upload(start(shift), 1).state;
  assert.equal(setCut(shift, spent, 'content'), spent);
});

test('chunks: before comparing the readout cannot tell blocks apart', () => {
  const a = start(syncOf(0));
  assert.deepEqual(readout(a), { value: 8, label: 'blocks the server may lack' });
  assert.deepEqual(readout(upload(a, 3).state), { value: 7, label: 'blocks the server may lack' });
  assert.deepEqual(readout(compare(a)!), { value: 1, label: 'blocks the server lacks' });
});

test('chunks: the two-edit choices', () => {
  assert.deepEqual(CHOICES.map((c) => [c.id, c.label, c.right, c.cost]), [
    ['last', 'Last save wins', false, 5],
    ['both', 'Keep both, mark the conflict', true, 0],
  ]);
  assert.equal(CHOICES[0].status, 'the other edit is gone');
});

test('chunks: the lesson code lines are 46 characters or fewer', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

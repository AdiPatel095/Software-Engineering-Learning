import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareEnvelopes, mergeLog, replay, sortLog, type Envelope } from '../../../web/src/core/engine.ts';
import game from '../../../web/src/games/twologs/index.ts';
import { agreeing, alone, at, bead, deviceNow, face, fold, judge, merged, patched, replayNeeded, sameFold, stamp, truth } from '../../../web/src/games/twologs/logic.ts';

const by = (id: string) => game.levels.find((l) => l.id === id)!.setup;
const ids = (log: Envelope[]) => log.map((x) => x.id);

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest]));
}

test('twologs: the one log is SEL\'s own merge: every id once, by time and then by id', () => {
  for (const level of game.levels) {
    const s = level.setup;
    const all = [...s.rod, ...s.phone, ...s.laptop];
    const log = merged(s);
    assert.deepEqual(ids(log), ids(sortLog([...new Map(all.map((x) => [x.id, x])).values()])), level.id);
    assert.equal(new Set(ids(log)).size, log.length);
    for (let i = 1; i < log.length; i++) assert.ok(compareEnvelopes(log[i - 1], log[i]) < 0);
    assert.equal(level.n, all.length, `${level.id}: n is the number of beads`);
    for (const x of all) assert.ok(face(x.e), `${level.id}: ${x.id} has a face`);
  }
  assert.deepEqual(ids(merged(by('apart'))), ['ph-1', 'web-1', 'ph-2', 'web-2', 'ph-3', 'web-3']);
  assert.deepEqual(ids(merged(by('overlap'))), ['ph-1', 'web-1', 'ph-2', 'web-2', 'ph-3']);
  assert.deepEqual(ids(merged(by('late'))), ['web-1', 'ph-1', 'ph-2', 'ph-3', 'web-2', 'web-3']);
});

test('twologs: par 0 is the true optimum: only the merged log costs nothing', () => {
  for (const level of game.levels) {
    const s = level.setup;
    const log = merged(s);
    assert.equal(level.par, 0);
    assert.equal(judge(s, log).cost, 0, level.id);
    // Every other order of the same events costs at least one, and exactly the fewest beads that must move.
    for (const p of permutations(log)) {
      const v = judge(s, p);
      const sorted = p.every((x, i) => i === 0 || compareEnvelopes(p[i - 1], x) < 0);
      assert.equal(v.cost === 0, sorted, `${level.id}: ${ids(p).join()}`);
      assert.equal(v.out, v.bad.filter(Boolean).length);
      // Taking the faulty beads away leaves a log in order.
      const rest = p.filter((_, i) => !v.bad[i]);
      assert.ok(rest.every((x, i) => i === 0 || compareEnvelopes(rest[i - 1], x) < 0));
    }
    // Leaving an event out, or keeping a copy, costs one each.
    for (let i = 0; i < log.length; i++) {
      assert.deepEqual(judge(s, [...log.slice(0, i), ...log.slice(i + 1)]).cost, 1);
      const withCopy = judge(s, [...log.slice(0, i + 1), log[i], ...log.slice(i + 1)]);
      assert.equal(withCopy.copies, 1);
      assert.equal(withCopy.cost, 1);
    }
  }
});

test('twologs: beads out of place are the fewest that have to move', () => {
  const s = by('apart');
  const log = merged(s);
  const swap = [log[1], log[0], ...log.slice(2)];
  assert.equal(judge(s, swap).out, 1);
  assert.equal(judge(s, [...log].reverse()).out, log.length - 1);
  // One bead carried from the front to the back is one bead out of place, not five.
  assert.equal(judge(s, [...log.slice(1), log[0]]).out, 1);
});

test('twologs: the numbers on the board are what SEL\'s reducer computes', () => {
  // A right first answer is 10 points, a finished lesson 25, and a reset wipes everything before it.
  assert.equal(replay([bead('ph-1', at(0, 9, 0), '+10')]).xp, 10);
  assert.equal(replay([bead('ph-1', at(0, 9, 0), '+25')]).xp, 25);
  assert.equal(replay([bead('ph-1', at(0, 9, 0), '+10'), bead('web-1', at(0, 9, 5), 'reset')]).xp, 0);

  const apart = by('apart');
  assert.deepEqual(truth(apart), { points: 75, streak: 2 });
  assert.deepEqual(alone(apart, 'phone'), { points: 45, streak: 2 });
  assert.deepEqual(alone(apart, 'laptop'), { points: 30, streak: 2 });

  // Overlap: counted once it is 65; with both copies kept it would be 85.
  const overlap = by('overlap');
  assert.deepEqual(truth(overlap), { points: 65, streak: 2 });
  assert.equal(fold(sortLog([...overlap.phone, ...overlap.laptop])).points, 85);
  assert.equal(mergeLog(mergeLog([], overlap.phone).log, overlap.laptop).added.length, 1);
});

test('twologs: a tie in time is broken by id, the same way on every device', () => {
  const tie = by('tie');
  const log = merged(tie);
  assert.equal(log[2].at, log[3].at);
  assert.deepEqual([log[2].id, log[3].id], ['ph-2', 'web-2']);
  assert.ok('ph-2' < 'web-2');
  assert.deepEqual(truth(tie), { points: 35, streak: 1 });
  // The other way round the answer survives the reset: 45 points, and one bead out of place.
  const other = [log[0], log[1], log[3], log[2], log[4], log[5]];
  assert.equal(fold(other).points, 45);
  assert.equal(judge(tie, other).cost, 1);
  // Whichever device's events arrive first, the merged order is the same.
  assert.deepEqual(ids(mergeLog(mergeLog([], tie.laptop).log, tie.phone).log), ids(mergeLog(mergeLog([], tie.phone).log, tie.laptop).log));
});

test('twologs: an old event that arrives late means replay, not patching', () => {
  const late = by('late');
  assert.equal(replayNeeded(late), true);
  assert.deepEqual(patched(late), { points: 75, streak: 1 });
  assert.deepEqual(truth(late), { points: 75, streak: 3 });
  // Left at the end of the log, in arrival order, both late beads are out of place.
  assert.equal(judge(late, [...late.rod, ...late.phone]).cost, 2);
  assert.equal(agreeing(late, late.rod, false), 1);
  assert.equal(agreeing(late, merged(late), true), 2);
  assert.ok(sameFold(deviceNow(late, 'laptop', late.rod, false), patched(late)));
  // Events that sort after everything applied need no replay.
  assert.equal(replayNeeded(by('apart')), false);
});

test('twologs: devices agree once they hold the same events, whatever the order on the rod', () => {
  for (const id of ['apart', 'overlap', 'tie']) {
    const s = by(id);
    assert.equal(agreeing(s, [], false), 0, `${id}: alone, neither device has the whole state`);
    const log = merged(s);
    assert.equal(agreeing(s, log, false), 2);
    assert.equal(agreeing(s, [...log].reverse(), false), 2);
    // With only the laptop's events exchanged, the phone has everything and the laptop does not.
    assert.equal(agreeing(s, s.laptop, false), 1, id);
  }
});

test('twologs: a bead shows its day and time in the device\'s own time', () => {
  assert.equal(stamp(at(0, 8, 10)), 'Mon 8:10');
  assert.equal(stamp(at(1, 7, 5)), 'Tue 7:05');
  assert.equal(stamp(at(2, 19, 45)), 'Wed 19:45');
  assert.equal(face(bead('ph-1', at(0, 9, 0), 'reset').e), 'reset');
});

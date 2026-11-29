import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/anomalies/index.ts';
import { LADDER, begin, committed, explained, finished, happened, lowest, peek, replay, run, safe, type Db, type Iso, type Setup } from '../../../web/src/games/anomalies/logic.ts';

const setupOf = (id: string) => game.levels.find((l) => l.id === id)!.setup;
const NEXT: Record<string, Iso> = { dirty: 'rc', again: 'rr', phantom: 'si', lost: 'rr', skew: 'ser' };

/** A position, without the programs. */
const key = (db: Db) => JSON.stringify([db.rows, db.txns, db.flags, db.clock]);

/**
 * Every way of scheduling the two transactions at a level, searched in order of steps taken (a step that
 * waits is free): the fewest steps after which the anomaly has happened, and the taps that get there.
 */
function shortest(setup: Setup, iso: Iso = setup.iso): { steps: number; taps: number[] } | null {
  let layer: { db: Db; taps: number[] }[] = [{ db: begin(setup, iso), taps: [] }];
  const seen = new Set([key(layer[0].db)]);
  for (let steps = 0; layer.length && steps < 20; steps++) {
    const next: typeof layer = [];
    for (let i = 0; i < layer.length; i++) {
      const { db, taps } = layer[i];
      if (happened(setup, db)) return { steps, taps };
      for (const t of [0, 1]) {
        const r = run(db, t);
        if (r.did === 'nothing' || seen.has(key(r.db))) continue;
        seen.add(key(r.db));
        (r.did === 'waits' ? layer : next).push({ db: r.db, taps: [...taps, t] });
      }
    }
    layer = next;
  }
  return null;
}

/** Every finished run of the two transactions at a level. */
function outcomes(setup: Setup, iso: Iso): Db[] {
  const out: Db[] = [];
  const seen = new Set<string>();
  const walk = (db: Db) => {
    if (seen.has(key(db))) return;
    seen.add(key(db));
    if (finished(db)) {
      out.push(db);
      return;
    }
    for (const t of [0, 1]) {
      const r = run(db, t);
      if (r.did !== 'nothing') walk(r.db);
    }
  };
  walk(begin(setup, iso));
  return out;
}

test('anomalies: one transaction after the other is always clean', () => {
  for (const l of game.levels) {
    for (const order of [[0, 1], [1, 0]]) {
      for (const iso of LADDER) {
        let db = begin(l.setup, iso);
        for (const t of order) while (run(db, t).did !== 'nothing') db = run(db, t).db;
        assert.equal(finished(db), true);
        assert.equal(db.flags.length, 0, `${l.id} ${iso}`);
        assert.equal(explained(l.setup, db), true, `${l.id} ${iso}`);
      }
    }
  }
});

test('anomalies: each level allows exactly the anomalies the curriculum says it does', () => {
  const allowed = (id: string) => LADDER.filter((iso) => shortest(setupOf(id), iso) !== null);
  assert.deepEqual(allowed('dirty'), ['ru']);
  assert.deepEqual(allowed('again'), ['ru', 'rc']);
  // Repeatable read as the standard defines it lets a new row in; a snapshot does not.
  assert.deepEqual(allowed('phantom'), ['ru', 'rc', 'rr']);
  assert.deepEqual(allowed('lost'), ['ru', 'rc']);
  // Under snapshot isolation the two write different rows and nothing conflicts; only serializable stops it.
  assert.equal(shortest(setupOf('skew'), 'si') !== null, true);
  assert.equal(shortest(setupOf('skew'), 'ser'), null);
});

test('anomalies: at serializable every run of every pair is explained by one transaction after the other', () => {
  for (const l of game.levels) {
    for (const db of outcomes(l.setup, 'ser')) {
      assert.equal(db.flags.length, 0, l.id);
      assert.equal(explained(l.setup, db), true, `${l.id}: ${JSON.stringify(committed(db))}`);
    }
  }
});

test('anomalies: par is the shortest schedule that produces the anomaly', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [3, 4, 4, 6, 6, 0]);
  for (const l of game.levels.filter((x) => !x.setup.given)) {
    const found = shortest(l.setup);
    assert.ok(found, l.id);
    assert.equal(found.steps, l.par, l.id);
    assert.equal(l.fair, l.par + l.setup.programs[0].length + l.setup.programs[1].length, l.id);
  }
});

test('anomalies: the schedules that break, step by step', () => {
  const play = (id: string, taps: number[]) => taps.reduce((db, t) => run(db, t).db, begin(setupOf(id)));
  // Transaction 1 writes, transaction 2 reads the open change.
  let db = play('dirty', [0, 0, 1]);
  assert.deepEqual(db.flags.map((f) => [f.anomaly, f.txn, f.value]), [['dirty', 1, 50]]);
  assert.equal(run(db, 0).db.rows.balance.at(-1)!.value, 100, 'and then it is rolled back');
  // A commit between two reads.
  db = play('again', [1, 0, 0, 1]);
  assert.deepEqual([db.txns[1].marks[0].value, db.txns[1].marks[1].value], [10, 12]);
  // At read committed a read waits for an open write: tapping transaction 2 first changes nothing.
  assert.equal(run(play('again', [1, 0]), 1).did, 'waits');
  // A row added between two counts.
  db = play('phantom', [1, 0, 0, 1]);
  assert.deepEqual([db.txns[1].marks[0].value, db.txns[1].marks[1].value], [2, 3]);
  // Both read 10, both write 11.
  db = play('lost', [0, 1, 0, 0, 1, 1]);
  assert.deepEqual(committed(db), { likes: 11 });
  assert.equal(happened(setupOf('lost'), db), true);
  // Both count 2, each takes its own doctor off.
  db = play('skew', [0, 1, 0, 1, 0, 1]);
  assert.deepEqual(committed(db), { Alice: 0, Bob: 0 });
  assert.equal(happened(setupOf('skew'), db), true);
  // One after the other, the second doctor stays.
  db = play('skew', [0, 0, 0, 1, 1, 1]);
  assert.deepEqual(committed(db), { Alice: 0, Bob: 1 });
  assert.equal(db.txns[1].marks[1].state, 'skipped');
});

test('anomalies: raised by one level, the same schedule waits or aborts and the anomaly is gone', () => {
  for (const l of game.levels.filter((x) => !x.setup.given)) {
    const { taps } = shortest(l.setup)!;
    const frames = replay(l.setup, NEXT[l.id], taps);
    const end = frames.at(-1)!.db;
    assert.equal(finished(end), true, l.id);
    assert.equal(frames.some((f) => happened(l.setup, f.db)), false, l.id);
    assert.equal(safe(l.setup, NEXT[l.id], taps), true, l.id);
    assert.equal(safe(l.setup, l.setup.iso, taps), false, l.id);
    const did = frames.map((f) => f.did);
    // A lock makes a step wait, a deadlock or a refused commit aborts; a snapshot does neither.
    if (l.id === 'dirty' || l.id === 'again') assert.ok(did.includes('waits') && !did.includes('aborted'), l.id);
    if (l.id === 'phantom') assert.ok(!did.includes('waits') && !did.includes('aborted'), l.id);
    if (l.id === 'lost') assert.ok(did.includes('waits') && end.txns.some((t) => t.why === 'deadlock'), l.id);
    if (l.id === 'skew') assert.ok(end.txns.some((t) => t.why === 'serialization failure'), l.id);
  }
  // The dirty read at read committed: the read waits, and then sees 100.
  const frames = replay(setupOf('dirty'), 'rc', [0, 0, 1]);
  assert.equal(frames[2].did, 'waits');
  assert.equal(frames.at(-1)!.db.txns[1].marks[0].value, 100);
  // The phantom under a snapshot: the second count says 2 again.
  assert.equal(replay(setupOf('phantom'), 'si', [1, 0, 0, 1]).at(-1)!.db.txns[1].marks[1].value, 2);
});

test('anomalies: the given schedule is safe from repeatable read up, and not below', () => {
  const setup = setupOf('lowest');
  assert.deepEqual(LADDER.map((iso) => safe(setup, iso, setup.given!)), [false, false, true, true, true]);
  assert.equal(lowest(setup, setup.given!), 'rr');
  // At read committed the report adds a row from before the transfer to one from after it.
  const end = replay(setup, 'rc', setup.given!).at(-1)!.db;
  assert.deepEqual(end.txns[1].seen, { savings: 100, checking: 150 });
  // At repeatable read the transfer waits for the report's lock, and the money is still all there after.
  const held = replay(setup, 'rr', setup.given!);
  assert.equal(held[1].did, 'waits');
  assert.deepEqual(held.at(-1)!.db.txns[1].seen, { savings: 100, checking: 100 });
  assert.deepEqual(committed(held.at(-1)!.db), { savings: 50, checking: 150 });
});

test('anomalies: the readout is what transaction 2 would be shown', () => {
  // Read uncommitted shows an open change; read committed does not.
  const dirty = setupOf('dirty');
  let db = run(run(begin(dirty), 0).db, 0).db;
  assert.equal(peek(dirty, db), 50);
  db = run(run(begin(dirty, 'rc'), 0).db, 0).db;
  assert.equal(peek(dirty, db), 100);
  // A snapshot keeps showing two on call after the other has committed.
  const skew = setupOf('skew');
  db = [1, 0, 0, 0].reduce((d, t) => run(d, t).db, begin(skew));
  assert.deepEqual(committed(db), { Alice: 0, Bob: 1 });
  assert.equal(peek(skew, db), 2);
});

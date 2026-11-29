import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/belt/index.ts';
import { best, cost, length, open, play, settings, step, totalJobs, workTurns, type Load, type Settings } from '../../../web/src/games/belt/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const total = (load: Load, set: Settings) => cost(load, set, play(load, set)).total;

test('belt: a job goes straight to a free worker, onto the belt, or is held or dropped', () => {
  const load: Load = { producers: [[3, 0, 0, 0]], work: 2, full: 'wait', target: 9, maxBelt: 6, maxWorkers: 6 };
  // One worker, one seat: of three jobs at once, one is worked on, one waits on the belt, one stays in hand.
  const set = { belt: 1, workers: 1 };
  let s = step(load, set, open(load, set));
  assert.deepEqual([s.busy[0], s.belt, s.hands[0], s.blocked], [0, [1], [2], 1]);
  s = step(load, set, s); // the worker is still busy: nothing moves, and the producer is blocked again
  assert.deepEqual([s.busy[0], s.belt, s.hands[0], s.blocked], [0, [1], [2], 2]);
  s = step(load, set, s); // the job is done; the head of the belt is taken, and the held job gets the seat
  assert.deepEqual([s.busy[0], s.belt, s.hands[0], s.blocked, s.finished], [1, [2], [], 2, 1]);
  assert.equal(s.jobs[1].taken! - s.jobs[1].placed!, 2);

  // The same load where a full belt drops: the third job is gone and nobody is blocked.
  const dropping: Load = { ...load, full: 'drop' };
  const d = step(dropping, set, open(dropping, set));
  assert.deepEqual([d.busy[0], d.belt, d.hands[0], d.blocked, d.dropped], [0, [1], [], 0, 1]);
  assert.equal(d.jobs[2].dropped, true);
});

test('belt: every job is finished or dropped, the belt is never over its length, and the queue is first in first out', () => {
  for (const level of game.levels) {
    const { load } = level.setup;
    for (const set of settings(load)) {
      let s = open(load, set);
      for (let guard = 0; !s.over; guard++) {
        assert.ok(guard < 2000, `${level.id}: the shift never ends`);
        s = step(load, set, s);
        assert.ok(s.belt.length <= set.belt, `${level.id}: ${s.belt.length} on a belt of ${set.belt}`);
        assert.ok(s.busy.length === set.workers);
      }
      assert.equal(s.jobs.length, totalJobs(load), level.id);
      assert.equal(s.finished + s.dropped, totalJobs(load), `${level.id} b${set.belt} w${set.workers}`);
      assert.ok(s.turn >= length(load));
      // First in, first out: no job is taken in an earlier turn than one that was placed before it.
      const taken = s.jobs.filter((j) => j.taken !== null).sort((a, b) => a.taken! - b.taken! || a.placed! - b.placed!);
      for (let i = 1; i < taken.length; i++) assert.ok(taken[i - 1].placed! <= taken[i].placed!, `${level.id}: a job jumped the queue`);
      // The longest wait is the largest gap between getting on the belt and being taken.
      assert.equal(s.longest, Math.max(0, ...taken.map((j) => j.taken! - j.placed!)), level.id);
      if (load.full === 'wait') assert.equal(s.dropped, 0);
      else assert.equal(s.blocked, 0);
    }
  }
});

test('belt: the cost is workers, blocked turns, three a dropped job, and the wait beyond the target', () => {
  const load = byId('bursts').setup.load;
  // No belt and two workers: of each burst of four, two are dropped.
  const none = { belt: 0, workers: 2 };
  assert.deepEqual(cost(load, none, play(load, none)), { workers: 2, blocked: 0, dropped: 6, late: 0, total: 20 });
  // One worker and a long belt: nothing dropped at first, but the wait runs far past the target.
  const one = { belt: 6, workers: 1 };
  const c = cost(load, one, play(load, one));
  assert.equal(c.total, c.workers + c.blocked + 3 * c.dropped + c.late);
  assert.ok(c.late > 0);
});

test('belt: every par is the cheapest shift over every setting, and the level can be played for it', () => {
  const expected: Record<string, { par: number; ways: string }> = {
    steady: { par: 3, ways: 'any belt, 3 workers' },
    bursts: { par: 2, ways: 'belt of 2 or more, 2 workers' },
    overload: { par: 4, ways: 'any belt, 4 workers' },
    slow: { par: 3, ways: 'belt of 2 or more, 3 workers' },
  };
  for (const level of game.levels) {
    const { load } = level.setup;
    // Every belt length (and no end, where the level has it) with every count of workers.
    const all = settings(load);
    assert.equal(all.length, (load.maxBelt + 1 + (load.endless ? 1 : 0)) * load.maxWorkers, level.id);
    const b = best(load);
    assert.equal(b.total, Math.min(...all.map((set) => total(load, set))), level.id);
    assert.equal(level.par, b.total, level.id);
    assert.equal(level.par, expected[level.id].par, level.id);
    for (const set of b.ways) assert.equal(total(load, set), level.par, level.id);
    assert.ok(level.fair >= level.par, level.id);
    // Where the level opens costs more than par: there is something to find.
    assert.ok(total(load, level.setup.start) > level.par, `${level.id}: the level opens solved`);
  }
  const ways = (id: string) => best(byId(id).setup.load).ways.map((w) => `b${w.belt}w${w.workers}`).join(' ');
  assert.equal(ways('steady'), 'b0w3 b1w3 b2w3 b3w3 b4w3 b5w3 b6w3');
  assert.equal(ways('bursts'), 'b2w2 b3w2 b4w2 b5w2 b6w2');
  assert.equal(ways('overload'), 'b0w4 b1w4 b2w4 b3w4 b4w4 b5w4 b6w4 bInfinityw4');
  assert.equal(ways('slow'), 'b2w3 b3w3 b4w3 b5w3 b6w3');
});

test('belt: producers take turns at going first, so a short belt blocks them evenly', () => {
  const load = byId('overload').setup.load;
  const set = { belt: 2, workers: 2 };
  let s = open(load, set);
  const blocked = [0, 0];
  while (!s.over) {
    s = step(load, set, s);
    s.hands.forEach((h, p) => (blocked[p] += h.length ? 1 : 0));
  }
  assert.equal(blocked[0] + blocked[1], s.blocked);
  assert.ok(Math.abs(blocked[0] - blocked[1]) <= 2, `${blocked}`);
});

test('belt: bursts need the belt, not more workers', () => {
  const load = byId('bursts').setup.load;
  // Two workers keep up on average; without the seats the burst is dropped.
  assert.equal(total(load, { belt: 2, workers: 2 }), 2);
  assert.equal(total(load, { belt: 1, workers: 2 }), 11);
  // Hiring for the peak works and costs twice as much.
  assert.equal(total(load, { belt: 0, workers: 4 }), 4);
  assert.equal(byId('bursts').fair, 4);
});

test('belt: under sustained overload no belt length helps, and an endless belt turns it into a wait that keeps climbing', () => {
  const load = byId('overload').setup.load;
  for (const workers of [1, 2, 3]) {
    // Too few workers: every belt, long, short or endless, costs more than hiring enough.
    for (const set of settings(load).filter((x) => x.workers === workers)) assert.ok(total(load, set) > 4, `b${set.belt} w${workers}`);
  }
  // With a finite belt the producers are blocked; with no end nobody is blocked and the wait grows turn by turn.
  const finite = { belt: 6, workers: 2 };
  assert.ok(play(load, finite).blocked > 0);
  const endless = { belt: Infinity, workers: 2 };
  let s = open(load, endless);
  const waits: number[] = [];
  while (!s.over) {
    s = step(load, endless, s);
    waits.push(s.longest);
  }
  assert.equal(s.blocked, 0);
  assert.equal(s.dropped, 0);
  for (let i = 1; i < waits.length; i++) assert.ok(waits[i] >= waits[i - 1]);
  assert.ok(waits[length(load) - 1] >= 8, `the wait reached ${waits[length(load) - 1]}`);
  assert.ok(s.longest > 3 * load.target);
  // Twice as long a shift, twice the wait: it has no ceiling.
  const longer: Load = { ...load, producers: load.producers.map((p) => [...p, ...p]) };
  assert.ok(play(longer, endless).longest >= 2 * s.longest - 2);
});

test('belt: a slow worker counts for less than one', () => {
  const load = byId('slow').setup.load;
  assert.deepEqual([0, 1, 2].map((w) => workTurns(load, w)), [6, 2, 2]);
  // Two quick workers would do it; with the slow one among them, two are not enough at any belt length.
  const quick: Load = { ...load, slow: undefined };
  assert.equal(best(quick).total, 2);
  for (const set of settings(load).filter((x) => x.workers === 2)) assert.ok(total(load, set) > 3);
  assert.equal(total(load, { belt: 2, workers: 3 }), 3);
});

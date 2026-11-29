import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apply, endings, explore, moves, outcome, replay, start, type Move, type State } from '../../../web/src/games/lostupdate/engine.ts';
import { lost, lowest, verdict } from '../../../web/src/games/lostupdate/logic.ts';
import game from '../../../web/src/games/staleflag/index.ts';
import { counter, DECLARED, FLAG_MOVES, finished, flagPlay, flagReplay, flagStart, flagStates, mostStale, refusals, rightCall, shortfall, turns, type Fix, type FlagMove } from '../../../web/src/games/staleflag/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const A: FlagMove = { act: 'run', who: 0 };
const B: FlagMove = { act: 'run', who: 1 };
const flushB: FlagMove = { act: 'flush', who: 1 };
const reloadA: FlagMove = { act: 'reload', who: 0 };

test('staleflag: a write stays in its thread\'s copy until it is flushed, and a copy is stale until it is reloaded', () => {
  let s = flagReplay(false, [A, B]);
  assert.equal(s.set, true);
  assert.equal(s.mem, false, 'the write is in the copy of B, not in memory');
  assert.deepEqual(s.copy, [false, true]);
  assert.equal(s.dirty, true);
  s = flagPlay(false, s, flushB).state;
  assert.equal(s.mem, true);
  assert.equal(s.dirty, false);
  // Memory has it; A still looks at its own copy.
  const spin = flagPlay(false, s, A);
  assert.deepEqual(spin.happened, { kind: 'spun', stale: true });
  assert.equal(spin.state.spun, 1);
  assert.equal(spin.state.stopped, false);
  s = flagPlay(false, spin.state, reloadA).state;
  assert.equal(s.copy[0], true);
  const out = flagPlay(false, s, A);
  assert.equal(out.happened.kind, 'left');
  assert.equal(out.state.stopped, true);
  assert.equal(out.state.spun, 1);
});

test('staleflag: moves that copy nothing change nothing', () => {
  const s = flagStart();
  assert.equal(flagPlay(false, s, { act: 'flush', who: 0 }).happened.kind, 'clean');
  assert.equal(flagPlay(false, s, flushB).happened.kind, 'clean');
  // A turn before the flag is set counts for nothing.
  assert.deepEqual(flagPlay(false, s, A).happened, { kind: 'spun', stale: false });
  assert.equal(flagPlay(false, s, A).state.spun, 0);
  const wrote = flagPlay(false, s, B).state;
  // A thread never loses sight of its own write.
  assert.equal(flagPlay(false, wrote, { act: 'reload', who: 1 }).happened.kind, 'ahead');
  assert.equal(flagPlay(false, wrote, B).happened.kind, 'ended');
  for (const m of FLAG_MOVES.filter((x) => x.act !== 'run')) {
    const r = flagPlay(true, s, m);
    assert.equal(r.changed, false);
    assert.equal(r.happened.kind, 'wired');
  }
});

test('staleflag: level 1, the machine can keep A spinning for all ten turns, so nothing short of that is par', () => {
  const level = byId('stale');
  assert.ok(level.setup.mode === 'stale');
  const { target, volatile } = level.setup;
  assert.equal(volatile, false);
  assert.equal(target, 10);
  // Every state the machine can reach: the most stale turns is the target, so a shortfall of 0 exists and
  // a shortfall cannot be less than 0.
  assert.equal(mostStale(false, target), target);
  assert.equal(level.par, 0);
  // Two lines that get there: the write never leaves the copy of B, or it reaches memory and A never reloads.
  for (const line of [[B, ...Array<FlagMove>(target).fill(A)], [A, B, flushB, ...Array<FlagMove>(target).fill(A)]]) {
    const end = flagReplay(false, line);
    assert.equal(end.spun, target);
    assert.equal(end.stopped, false);
    assert.equal(shortfall(end, target), level.par);
  }
  // Flushing and reloading is the only way to stop A, and it costs the turns not spun.
  const early = flagReplay(false, [B, A, A, A, flushB, reloadA, A]);
  assert.equal(early.stopped, true);
  assert.equal(shortfall(early, target), 7);
  assert.ok(level.fair >= level.par);
  // A stops only once the write has reached memory and its copy has been refreshed.
  for (const s of flagStates(false, target)) if (s.stopped) assert.ok(s.mem && s.copy[0] && !s.dirty);
});

test('staleflag: level 2, declared volatile no schedule gets a single stale turn', () => {
  const level = byId('volatile');
  assert.ok(level.setup.mode === 'holds');
  assert.equal(level.setup.volatile, true);
  const states = flagStates(true, level.setup.target);
  assert.equal(mostStale(true, level.setup.target), 0);
  for (const s of states) {
    assert.equal(s.spun, 0);
    assert.equal(s.dirty, false);
    // Memory and the flag are the same thing: once B has run, memory holds it.
    assert.equal(s.mem, s.set);
  }
  // From any state where the flag is set, the next turn of A leaves the loop.
  for (const s of states.filter((x) => x.set && !x.stopped)) assert.equal(flagPlay(true, s, A).happened.kind, 'left');
  assert.equal(flagReplay(true, [A, A, B, A]).stopped, true);
  assert.equal(level.par, 0);
  assert.equal(level.fair, 0);
});

test('staleflag: level 3, volatile count++ loses an update in one run, and in 18 of its 20 schedules', () => {
  const level = byId('count');
  assert.ok(level.setup.mode === 'break');
  assert.equal(level.setup.fix, 'volatile');
  const p = counter('volatile');
  assert.deepEqual(p.threads[0].steps.map((s) => s.op), ['read', 'add', 'write']);
  assert.deepEqual(verdict(p), { total: 20, bad: 18 });
  assert.equal(lowest(p), 1);
  const line: Move[] = [0, 1, 0, 0, 1, 1].map((t) => ({ t }));
  const end = replay(p, line);
  assert.equal(outcome(p, end), 'done');
  assert.equal(end.x, 1);
  // The first run can lose the update, so no run need be wasted.
  assert.equal(level.par, 0);
  assert.match(level.insight!, /18 of the 20/);
});

test('staleflag: level 4, only synchronized and AtomicInteger survive every schedule', () => {
  const found = Object.fromEntries((['plain', 'volatile', 'synchronized', 'atomic'] as Fix[]).map((f) => [f, verdict(counter(f))]));
  assert.deepEqual(found, {
    plain: { total: 20, bad: 18 },
    volatile: { total: 20, bad: 18 },
    synchronized: { total: 2, bad: 0 },
    atomic: { total: 20, bad: 0 },
  });
  for (const f of ['synchronized', 'atomic'] as Fix[]) for (const s of endings(counter(f))) assert.equal(s.x, 2, f);
  // The schedule the game plays (threads in turns) loses an update against three bare steps and against nothing else.
  const after = (f: Fix) => replay(counter(f), turns(counter(f)));
  for (const f of ['plain', 'volatile', 'synchronized', 'atomic'] as Fix[]) assert.equal(finished(counter(f), after(f)), true, f);
  assert.equal(after('volatile').x, 1);
  assert.equal(after('synchronized').x, 2);
  assert.equal(after('atomic').x, 2);
  // Against the lock the second thread has to wait; against the atomic its write is refused once.
  assert.deepEqual(turns(counter('synchronized')).map((m) => m.t), [0, 0, 0, 0, 0, 1, 1, 1, 1, 1]);
  assert.equal(refusals(after('atomic')), 1);
  // Two safe declarations and one that is not: picking the two costs nothing.
  const level = byId('fix');
  assert.equal(level.par, 0);
  assert.equal(level.fair, 1);
  assert.match(level.insight!, /2 schedules/);
  assert.match(level.insight!, /0 of 20/);
  assert.equal(DECLARED.atomic, 'AtomicInteger count');
});

test('staleflag: level 5, each compare-and-swap has one right call, and a run with a refusal needs no wrong one', () => {
  const p = counter('atomic');
  // Walk every schedule making the right call each time (the engine's own rule) and check what the call is.
  const seen = new Set<string>();
  let calls = 0;
  const walk = (s: State) => {
    const k = JSON.stringify(s);
    if (seen.has(k)) return;
    seen.add(k);
    for (const m of moves(p, s)) {
      const call = rightCall(p, s, m.t);
      const next = apply(p, s, m);
      if (call) {
        calls++;
        // Write exactly when count still holds what the thread read; otherwise refuse and go round again.
        assert.equal(call === 'swap', s.x === s.seen[m.t]);
        assert.equal(next.x, call === 'swap' ? s.reg[m.t] : s.x);
        assert.equal(next.retries[m.t], s.retries[m.t] + (call === 'refuse' ? 1 : 0));
        if (call === 'refuse') assert.equal(next.pc[m.t], 0);
      } else assert.equal(rightCall(p, s, m.t), null);
      walk(next);
    }
  };
  walk(start(p));
  assert.ok(calls > 0);
  // Made right, no schedule loses an update, and 18 of the 20 refuse a write.
  assert.deepEqual(verdict(p), { total: 20, bad: 0 });
  assert.deepEqual(explore(p, start(p), (s) => refusals(s) > 0), { total: 20, bad: 18 });
  assert.equal(explore(p, start(p), lost(p)).bad, 0);
  // One run that ends with a refusal: both read, T1 swaps, T2 is refused and goes round.
  let s = start(p);
  const called: string[] = [];
  for (const t of [0, 1, 0, 0, 1, 1, 1, 1, 1]) {
    const call = rightCall(p, s, t);
    if (call) called.push(`T${t + 1} ${call}`);
    s = apply(p, s, { t });
  }
  assert.deepEqual(called, ['T1 swap', 'T2 refuse', 'T2 swap']);
  assert.equal(finished(p, s), true);
  assert.equal(s.x, 2);
  assert.equal(refusals(s), 1);
  const level = byId('cas');
  assert.equal(level.par, 0);
  assert.equal(level.fair, 0);
});

test('staleflag: the levels are the five the design names, in order', () => {
  assert.deepEqual(game.levels.map((l) => l.setup.mode), ['stale', 'holds', 'break', 'choose', 'cas']);
  assert.deepEqual(game.concepts, ['fn-os-atomics']);
});

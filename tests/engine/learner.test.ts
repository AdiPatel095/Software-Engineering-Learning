import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Lens, Unit } from '../../engine/content/types.ts';
import {
  BOX_MINUTES,
  apply,
  currentStreak,
  dailyMinutes,
  dayKey,
  dueQuestions,
  duePlays,
  isValidEvent,
  dueRehearsals,
  initialState,
  pickChecks,
  plan,
  projection,
  rankLenses,
  readiness,
  replay,
  trackMastery,
  type Event,
  type LearnerState,
  type MathComfort,
} from '../../engine/learner/model.ts';
import { envelope, mergeLog, sortLog } from '../../engine/sync/log.ts';
import { WAYS, type Way } from '../../engine/content/types.ts';
import { LATER_MS, SESSIONS_KEPT, conceptMastery, dueIdeas, wayValue } from '../../engine/learner/model.ts';

const DAY = 24 * 3600 * 1000;
const T0 = new Date(2026, 10, 3, 12).getTime();
const run = (events: Event[], s: LearnerState = initialState(), now = T0) => events.reduce((acc, e) => apply(acc, e, now), s);
const onboard = (clicked: Lens[] = ['story'], mathComfort: MathComfort = 'some'): Event => ({ type: 'onboard', name: 'Sam', level: 'mid', mathComfort, dailyMinutes: 60, self: { coding: 2 }, clicked });
const answer = (questionId: string, correct: boolean, extra: Partial<Event & { type: 'answer' }> = {}): Event => ({ type: 'answer', questionId, correct, firstTry: true, lens: null, mode: 'lesson', combo: 0, ...extra });

const q = (id: string, level: 1 | 2 | 3 = 1) => ({ id, kind: 'choice' as const, level, prompt: id, options: [{ text: 'a', correct: true, why: 'because it is' }, { text: 'b', why: 'because it is not' }] });
const concept = (id: string) => ({ id, title: id, hook: '', explain: { story: { body: ['x'] } }, checks: [q(`${id}-1`), q(`${id}-2`, 2), q(`${id}-3`, 3)], minutes: 20 });
const UNITS: Unit[] = [
  { id: 'u-code', track: 'coding', title: 'Code', icon: 'CD', blurb: '', concepts: [concept('c1'), concept('c2')], boss: [q('b1'), q('b2')] },
  { id: 'u-beh', track: 'behavioral', title: 'Beh', icon: 'BH', blurb: '', concepts: [concept('b-1'), concept('b-2')], boss: [q('bb1'), q('bb2')] },
  { id: 'u-sd', track: 'system-design', title: 'SD', icon: 'SD', blurb: '', concepts: [concept('s-1')], boss: [q('sb1')] },
];
const title = (t: string) => t;

test('onboarding picks become the first lens; low math comfort pushes math down', () => {
  assert.equal(rankLenses(run([onboard(['example'])]), ['visual', 'story', 'math', 'example'])[0], 'example');
  assert.equal(rankLenses(run([onboard(['math', 'story'], 'low')]), ['visual', 'story', 'math', 'example'])[0], 'story');
});

test('spaced repetition: correct moves up a box, a miss resets and is due soon', () => {
  let s = run([answer('x', true)]);
  assert.equal(s.questions.x.box, 1);
  assert.equal(s.questions.x.due, T0 + BOX_MINUTES[1] * 60_000);
  s = apply(s, answer('x', false), T0 + DAY);
  assert.equal(s.questions.x.box, 0);
  assert.deepEqual(dueQuestions(s, T0 + DAY + 11 * 60_000), ['x']);
});

test('difficulty adapts: strong recent accuracy asks fewer, harder checks', () => {
  const c = concept('cx');
  let s = initialState();
  for (let i = 0; i < 6; i++) s = apply(s, answer(`w${i}`, true), T0);
  const picked = pickChecks(s, c);
  assert.ok(picked.every((x) => x.level >= 2));
});

test('study time accumulates per day and area, and 10 minutes counts toward the streak', () => {
  const day = dayKey(T0);
  let s = run([{ type: 'time', day, area: 'coding', seconds: 300 }]);
  assert.equal(currentStreak(s, T0).count, 0);
  s = apply(s, { type: 'time', day, area: 'tutor', seconds: 400 }, T0);
  assert.equal(currentStreak(s, T0).count, 1);
  assert.equal(dailyMinutes(s, T0, 1)[0].minutes, 12);
  assert.equal(dailyMinutes(s, T0, 1)[0].areas.coding, 5);
  const next = apply(s, { type: 'time', day: dayKey(T0 + DAY), area: 'coding', seconds: 700 }, T0 + DAY);
  assert.equal(currentStreak(next, T0 + DAY).count, 2);
});

test('rehearsals: strong runs space out, weak runs come back soon', () => {
  let s = run([{ type: 'rehearse', id: 'r1', prompt: 'TMAY', hit: 5, total: 5, seconds: 60 }]);
  assert.equal(s.rehearsals.r1.box, 1);
  s = apply(s, { type: 'rehearse', id: 'r1', prompt: 'TMAY', hit: 1, total: 5, seconds: 60 }, T0 + DAY);
  assert.equal(s.rehearsals.r1.box, 0);
  assert.deepEqual(dueRehearsals(s, T0 + DAY + 11 * 60_000), ['r1']);
  assert.equal(s.milestones.filter((m) => m.kind === 'rehearsal').length, 1, 'first rehearsal only is a milestone');
});

test('mastery: lessons raise a track; self-rating seeds untouched tracks; tutor evidence counts', () => {
  let s = run([onboard()]);
  const before = trackMastery(s, UNITS, 'coding');
  assert.ok(before > 0 && before < 0.4, 'self-rating 2/4 gives a modest prior');
  s = run([{ type: 'conceptDone', conceptId: 'c1', title: 'c1', accuracy: 1 }, { type: 'conceptDone', conceptId: 'c2', title: 'c2', accuracy: 1 }], s);
  assert.ok(trackMastery(s, UNITS, 'coding') > before + 0.3);
  const sd0 = trackMastery(s, UNITS, 'system-design');
  s = apply(s, { type: 'assess', skill: 's-1', label: 'SD', level: 0.9, note: 'solid', source: 'tutor' }, T0);
  assert.ok(trackMastery(s, UNITS, 'system-design') > sd0);
});

test('targets: readiness weighs tracks by the company loop; plan starts with the biggest weighted gap', () => {
  let s = run([onboard()]);
  s = apply(s, { type: 'target', target: { id: 't1', company: 'amazon', role: 'SDE II', date: '2026-12-01', stage: 'screen', notes: '' } }, T0);
  const r = readiness(s, UNITS, 'amazon');
  assert.ok(r.score >= 0 && r.score <= 1);
  const first = plan(s, UNITS, title, T0)[0];
  // Amazon weighs behavioral highest (0.33) and it is at 0 self-rating: it should come first.
  assert.equal(first.kind, 'concept');
  assert.equal(first.kind === 'concept' && first.unit.track, 'behavioral');
  assert.equal(s.milestones.some((m) => m.kind === 'target'), true);
});

test('projection compares remaining minutes with recent pace', () => {
  let s = run([onboard()]);
  s = apply(s, { type: 'target', target: { id: 't1', company: 'google', role: '', date: dayKey(T0 + 10 * DAY), stage: 'onsite', notes: '' } }, T0);
  const p = projection(s, UNITS, T0);
  assert.equal(p.daysLeft, 10);
  assert.ok(p.minutesLeft > 0);
  assert.equal(p.onTrack, false);
});

test('reset clears everything', () => {
  const s = run([onboard(), answer('x', true), { type: 'reset' }]);
  assert.deepEqual(s, initialState());
});

test('sync: merging logs from two devices converges regardless of arrival order', () => {
  const a = [envelope('phone', onboard(), T0), envelope('phone', answer('x', true), T0 + 1000)];
  const b = [envelope('web', { type: 'time', day: dayKey(T0), area: 'coding', seconds: 900 }, T0 + 500)];
  const one = mergeLog(sortLog(a), b);
  const two = mergeLog(sortLog(b), a);
  assert.deepEqual(one.log.map((x) => x.id), two.log.map((x) => x.id));
  assert.ok(one.replayNeeded, 'an older event arriving late forces a replay');
  const s1 = replay(one.log);
  const s2 = replay(two.log);
  assert.deepEqual(s1, s2);
  assert.equal(s1.time[dayKey(T0)].coding, 900);
});

test('sync: re-delivered events are ignored and gain their server seq', () => {
  const x = envelope('phone', answer('x', true), T0);
  const merged = mergeLog([x], [{ ...x, seq: 7 }]);
  assert.equal(merged.log.length, 1);
  assert.equal(merged.added.length, 0);
  assert.equal(merged.log[0].seq, 7);
});

test('unknown or malformed events are skipped instead of breaking replay', () => {
  const s = run([onboard()]);
  const bad = [{ type: 'fromTheFuture' }, { type: 'lensShown', lens: 'nope' }, { type: 'answer' }] as unknown as Event[];
  let out = s;
  for (const e of bad) out = apply(out, e, T0);
  assert.equal(out.profile.onboarded, true);
  assert.equal(replay([...bad.map((e, i) => ({ at: T0 + i, e })), { at: T0 + 9, e: answer('ok', true) }]).questions.ok.box, 1);
});

test('undated targets blend into the plan instead of the first one winning', () => {
  let s = run([onboard()]);
  s = apply(s, { type: 'target', target: { id: 'a', company: 'amazon', role: '', date: null, stage: 'researching', notes: '' } }, T0);
  s = apply(s, { type: 'target', target: { id: 'g', company: 'google', role: '', date: null, stage: 'researching', notes: '' } }, T0);
  const first = plan(s, UNITS, title, T0)[0];
  // Blended Amazon+Google weights favor coding (0.375) over behavioral (0.23).
  assert.equal(first.kind === 'concept' && first.unit.track, 'coding');
});

test('play: a finished game completes its concepts, keeps the best run and schedules a replay', () => {
  const play = (level: string, cost: number, stars: number, finished: boolean, score: number): Event => ({ type: 'play', game: 'weigh', level, title: 'Weigh in', concepts: ['cd-big-o'], cost, par: 7, stars, seconds: 60, finished, score });
  let s = run([play('n4', 9, 1, false, 1 / 6)]);
  assert.equal(s.plays['weigh/n4'].best, 9);
  assert.equal(s.plays['weigh/n4'].box, 0);
  assert.equal(s.concepts['cd-big-o'], undefined);
  assert.equal(s.xp, 12);
  s = run([play('n4', 5, 3, false, 0.5), play('n5', 7, 3, true, 1)], s);
  assert.equal(s.plays['weigh/n4'].best, 5);
  assert.equal(s.plays['weigh/n4'].stars, 3);
  assert.equal(s.plays['weigh/n4'].box, 1);
  assert.equal(s.concepts['cd-big-o'].completed, true);
  assert.equal(s.concepts['cd-big-o'].stars, 3);
  assert.deepEqual(s.conceptPlays['cd-big-o'], ['weigh/n4', 'weigh/n5']);
  assert.equal(s.stats.plays, 3);
  assert.equal(s.stats.lessons, 1);
  // A worse replay never lowers the best, and a give-up (0 stars) brings the level straight back.
  s = run([play('n4', 8, 0, true, 1)], s, T0 + DAY);
  assert.equal(s.plays['weigh/n4'].best, 5);
  assert.equal(s.plays['weigh/n4'].stars, 3);
  assert.deepEqual(duePlays(s, T0 + DAY + 11 * 60_000), ['weigh/n4', 'weigh/n5']);
  assert.equal(isValidEvent({ ...play('n4', 1, 1, false, 0), concepts: [1] }), false);
});

test('play: a proving run on the last level marks the level as proving, and a failed one does not', () => {
  const prove = (stars: number): Event => ({ type: 'play', game: 'halve', level: 'answers', title: 'Halve', concepts: ['cd-binary-search'], cost: 20, par: 20, stars, seconds: 90, finished: stars >= 2, score: stars / 3, proves: true });
  let s = run([prove(1)]);
  assert.equal(s.plays['halve/answers'].proved, undefined);
  assert.equal(s.concepts['cd-binary-search'], undefined);
  s = run([prove(3)], s);
  assert.equal(s.plays['halve/answers'].proved, true);
  assert.equal(s.concepts['cd-binary-search'].completed, true);
  assert.equal(isValidEvent({ ...prove(3), proves: 'yes' }), false);
});

// ---------- ways of learning: sessions, later credit, the idea schedule (spec ways-1-engine, E1 to E10) ----------

const HOUR = 3600 * 1000;
const learn = (concept: string, way: Way, score: number, title = concept): Event => ({ type: 'learn', concept, title, way, score, seconds: 60 });
const at = (s: LearnerState, e: Event, now: number) => apply(s, e, now);
const playOn = (concepts: string[], stars: number, extra: Record<string, unknown> = {}): Event =>
  ({ type: 'play', game: 'g', level: 'a', title: 'G', concepts, cost: 3, par: 3, stars, seconds: 30, finished: false, score: 0, ...extra }) as Event;
const strip = (s: LearnerState) => {
  const { ways: _w, ideas: _i, ...rest } = s;
  const { sessions: _n, ...stats } = s.stats;
  return { ...rest, stats };
};

test('E1: the start has every way at zero and no ideas; an old log keeps its old fields as they were', () => {
  const s0 = initialState();
  assert.deepEqual(Object.keys(s0.ways).sort(), [...WAYS].sort());
  for (const w of WAYS) assert.deepEqual(s0.ways[w], { n: 0, sum: 0, laterN: 0, laterSum: 0 });
  assert.deepEqual(s0.ideas, {});
  assert.equal(s0.stats.sessions, 0);
  // A log with none of the new events: the new fields never feed back into the old ones.
  const log: { at: number; e: Event }[] = [
    { at: T0, e: onboard() },
    { at: T0 + 1, e: answer('c1-1', true) },
    { at: T0 + 2, e: { type: 'conceptDone', conceptId: 'c1', title: 'C1', accuracy: 0.8 } },
    { at: T0 + 3, e: playOn(['c1', 'c2'], 3, { finished: true, score: 1 }) },
    { at: T0 + 4, e: { type: 'rehearse', id: 'r1', prompt: 'Tell me', hit: 3, total: 4, seconds: 60 } },
    { at: T0 + DAY, e: { type: 'conceptDone', conceptId: 'c1', title: 'C1', accuracy: 1 } },
  ];
  let s = initialState();
  for (const { at: when, e } of log) {
    const next = apply(s, e, when);
    const blank = apply({ ...s, ways: initialState().ways, ideas: {}, stats: { ...s.stats, sessions: 0 } }, e, when);
    assert.deepEqual(strip(next), strip(blank));
    s = next;
  }
  // The old fields come out as the old rules give them: an answer, a first lesson, three stars and a first
  // lesson by play, a script at 3 of 4 beats, a repeat lesson with the perfect bonus.
  assert.equal(s.xp, 10 + 25 + (12 * 3 + 25) + Math.round(15 * (0.4 + 0.6 * 0.75)) + (10 + 15));
  assert.equal(s.stats.lessons, 3);
  assert.equal(s.concepts.c1.completed && s.concepts.c2.completed, true);
  assert.deepEqual(replay(log), s);
});

test('E2: learn needs a known way and every field; play.call and rehearse.concept are optional', () => {
  const good = learn('c1', 'fault', 1);
  assert.equal(isValidEvent(good), true);
  const bad: unknown[] = [
    { ...good, way: 'guess' },
    ...(['concept', 'title', 'score', 'seconds'] as const).map((k) => {
      const { [k]: _gone, ...rest } = good as Record<string, unknown>;
      return rest;
    }),
  ];
  for (const e of bad) {
    assert.equal(isValidEvent(e), false);
    const s0 = initialState();
    assert.equal(apply(s0, e as Event, T0), s0);
  }
  assert.equal(isValidEvent(playOn(['c1'], 3)), true);
  assert.equal(isValidEvent(playOn(['c1'], 3, { call: 4 })), true);
  assert.equal(isValidEvent(playOn(['c1'], 3, { call: 'four' })), false);
  const r: Event = { type: 'rehearse', id: 'r1', prompt: 'p', hit: 1, total: 2, seconds: 30 };
  assert.equal(isValidEvent(r), true);
  assert.equal(isValidEvent({ ...r, concept: 'c1' }), true);
  assert.equal(isValidEvent({ ...r, concept: 7 }), false);
});

test('E3: a first learn session starts the idea, credits its way, completes the concept and pays 15 + 25', () => {
  const s0 = initialState();
  const s = at(s0, learn('c1', 'fault', 1, 'Two pointers'), T0);
  assert.deepEqual(s.ideas.c1, { box: 1, due: T0 + DAY, n: 1, last: 1, at: T0, by: { fault: 1 }, recent: [{ way: 'fault', at: T0, score: 1 }] });
  assert.deepEqual(s.ways.fault, { n: 1, sum: 1, laterN: 0, laterSum: 0 });
  assert.equal(s.stats.sessions, 1);
  assert.equal(s.concepts.c1.completed, true);
  assert.equal(s.stats.lessons, 1);
  assert.deepEqual(s.milestones.at(-1), { at: T0, kind: 'lesson', label: 'Two pointers' });
  assert.equal(s.xp - s0.xp, 15 + 25);
  // A session under the pass mark records the way but completes nothing.
  const weak = at(s0, learn('c1', 'recall', 0.4), T0);
  assert.equal(weak.concepts.c1, undefined);
  assert.equal(weak.xp, Math.round(15 * (0.4 + 0.6 * 0.4)));
});

test('E4: a session 13 hours on credits the earlier way with its score; wayValue shrinks toward the guess', () => {
  let s = at(initialState(), learn('c1', 'fault', 1), T0);
  s = at(s, learn('c1', 'recall', 0.5), T0 + 13 * HOUR);
  assert.equal(s.ways.fault.laterN, 1);
  assert.equal(s.ways.fault.laterSum, 0.5);
  assert.deepEqual(s.ways.recall, { n: 1, sum: 0.5, laterN: 0, laterSum: 0 });
  assert.equal(s.ideas.c1.box, 1);
  assert.equal(s.ideas.c1.due, T0 + DAY);
  assert.equal(s.ideas.c1.n, 2);
  assert.equal(s.ideas.c1.last, 0.5);
  assert.equal(s.ideas.c1.by.recall, 0.5);
  assert.ok(Math.abs(wayValue(s, 'fault', 0.7) - 0.7712) < 0.0005, String(wayValue(s, 'fault', 0.7)));
});

test('E5: one play is one session on every idea of the game; call, conceptDone and rehearse record their ways', () => {
  const s = at(initialState(), playOn(['a', 'b', 'c'], 2), T0);
  assert.equal(s.ways.play.n, 1);
  assert.equal(s.stats.sessions, 1);
  for (const id of ['a', 'b', 'c']) assert.deepEqual(s.ideas[id].recent, [{ way: 'play', at: T0, score: 2 / 3 }]);
  const called = at(initialState(), playOn(['a'], 3, { call: 3 }), T0);
  assert.equal(called.ways.call.n, 1);
  assert.equal(called.ways.play.n, 0);
  assert.equal(called.ideas.a.by.call, 1);
  const done = at(initialState(), { type: 'conceptDone', conceptId: 'c1', title: 'C1', accuracy: 0.75 }, T0);
  assert.equal(done.ways.pick.n, 1);
  assert.equal(done.ideas.c1.by.pick, 0.75);
  const r: Event = { type: 'rehearse', id: 'r1', prompt: 'p', hit: 3, total: 4, seconds: 30 };
  const bare = at(initialState(), r, T0);
  assert.equal(bare.ways.tell.n, 0);
  assert.deepEqual(bare.ideas, {});
  const tied = at(initialState(), { ...r, concept: 'c1' } as Event, T0);
  assert.equal(tied.ways.tell.n, 1);
  assert.equal(tied.ideas.c1.by.tell, 0.75);
});

test('E6: sessions within 12 hours are one sitting, and a later session credits each of its ways once', () => {
  let s = at(initialState(), learn('c1', 'fault', 0.9), T0);
  s = at(s, learn('c1', 'recall', 0.7), T0 + 5 * 60_000);
  for (const w of WAYS) assert.equal(s.ways[w].laterN, 0);
  s = at(s, learn('c1', 'tell', 0.8), T0 + 2 * DAY);
  assert.deepEqual([s.ways.fault.laterN, s.ways.fault.laterSum], [1, 0.8]);
  assert.deepEqual([s.ways.recall.laterN, s.ways.recall.laterSum], [1, 0.8]);
  assert.equal(s.ways.tell.laterN, 0);
  // Two ideas of one game, both last worked by play: play is credited once for the event.
  let g = at(initialState(), playOn(['a', 'b'], 3), T0);
  g = at(g, playOn(['a', 'b'], 2), T0 + LATER_MS);
  assert.deepEqual([g.ways.play.laterN, g.ways.play.laterSum], [1, 2 / 3]);
});

test('E7: option questions credit nothing later; a session dated before the last one credits nothing and does not throw', () => {
  let s = at(initialState(), learn('c1', 'fault', 1), T0);
  s = at(s, { type: 'conceptDone', conceptId: 'c1', title: 'C1', accuracy: 1 }, T0 + 2 * DAY);
  assert.equal(s.ways.fault.laterN, 0);
  assert.equal(s.ways.pick.n, 1);
  let back = at(initialState(), learn('c1', 'fault', 1), T0 + 2 * DAY);
  assert.doesNotThrow(() => (back = at(back, learn('c1', 'recall', 0.8), T0)));
  for (const w of WAYS) assert.equal(back.ways[w].laterN, 0);
  assert.equal(back.ideas.c1.n, 2);
});

test('E8: the idea schedule moves up only when due, drops on a fail and waits on a middling score', () => {
  let s = at(initialState(), learn('c1', 'fault', 0.8), T0);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [1, T0 + DAY]);
  s = at(s, learn('c1', 'recall', 0.8), T0 + HOUR);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [1, T0 + DAY]);
  const t2 = T0 + 25 * HOUR;
  s = at(s, learn('c1', 'fault', 0.8), t2);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [2, t2 + BOX_MINUTES[2] * 60_000]);
  assert.equal(s.ideas.c1.due, t2 + 3 * DAY);
  const t3 = t2 + HOUR;
  s = at(s, learn('c1', 'tell', 0.4), t3);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [0, t3 + 10 * 60_000]);
  const t4 = t3 + 11 * 60_000;
  s = at(s, learn('c1', 'recall', 0.55), t4);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [0, t4 + 10 * 60_000]);
  // Not yet due, a middling score leaves both alone.
  const before = s.ideas.c1;
  s = at(s, learn('c1', 'recall', 0.55), t4 + 60_000);
  assert.deepEqual([s.ideas.c1.box, s.ideas.c1.due], [before.box, before.due]);
});

test('E9: an idea keeps its newest six sessions and its best score per way', () => {
  let s = initialState();
  const scores = [0.9, 0.2, 0.5, 0.6, 0.3, 0.4, 0.7, 0.1];
  scores.forEach((x, i) => (s = at(s, learn('c1', i % 2 ? 'recall' : 'fault', x), T0 + i * HOUR)));
  assert.equal(SESSIONS_KEPT, 6);
  assert.equal(s.ideas.c1.recent.length, 6);
  assert.deepEqual(s.ideas.c1.recent.map((r) => r.score), scores.slice(-6));
  assert.deepEqual(s.ideas.c1.by, { fault: 0.9, recall: 0.6 });
  assert.equal(s.ideas.c1.n, 8);
});

test('E10: dueIdeas lists due ideas, lowest last score first; an idea moving up a box raises its mastery', () => {
  let s = at(initialState(), learn('b', 'fault', 0.55), T0);
  s = at(s, learn('a', 'fault', 0.3), T0 + 1);
  s = at(s, learn('c', 'fault', 1), T0 + 2);
  assert.deepEqual(dueIdeas(s, T0 + 5 * 60_000), []);
  assert.deepEqual(dueIdeas(s, T0 + 20 * 60_000), ['a', 'b']);
  const c = { id: 'm1', title: 'M', hook: '', explain: { story: { body: ['x'] } }, checks: [q('m1-1')] };
  let m = at(initialState(), learn('m1', 'fault', 1), T0);
  const low = conceptMastery(m, c);
  m = at(m, learn('m1', 'recall', 1), T0 + 25 * HOUR);
  assert.equal(m.ideas.m1.box, 2);
  assert.ok(conceptMastery(m, c) > low, `${conceptMastery(m, c)} > ${low}`);
});

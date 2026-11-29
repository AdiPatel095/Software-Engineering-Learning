import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apply, initialState, type LearnerState } from '../../engine/learner/model.ts';
import type { Question, Unit } from '../../engine/content/types.ts';
import { gameStanding, lacks, needByTrack, standing } from '../../web/src/core/need.ts';
import { nextUp } from '../../web/src/core/next.ts';
import { gameProgress, marksFor, playEvent, type GameMeta } from '../../web/src/core/play.ts';

const concept = (id: string) => ({ id, title: id, hook: '', explain: {}, checks: [] });
const UNITS: Unit[] = [
  { id: 'u1', track: 'coding', title: 'U1', icon: 'A', blurb: '', concepts: [concept('c1'), concept('c2')], boss: [] },
  { id: 'u2', track: 'behavioral', title: 'U2', icon: 'B', blurb: '', concepts: [concept('b1')], boss: [] },
];
const game = (id: string, track: GameMeta['track'], unit: string, concepts: string[]): GameMeta => ({
  id, title: id, track, unit, concepts, minutes: 5, levels: [{ id: 'a', par: 3, fair: 5 }, { id: 'b', par: 4, fair: 6 }],
});
const GAMES = [game('g2', 'coding', 'u1', ['c2']), game('g1', 'coding', 'u1', ['c1'])];
const T0 = new Date(2026, 10, 13, 12).getTime();

test('marks: par is three, the fair count two, anything solved one, giving up none', () => {
  const level = { id: 'a', par: 3, fair: 5 };
  assert.deepEqual([3, 4, 5, 6].map((c) => marksFor(c, level)), [3, 2, 2, 1]);
  assert.equal(marksFor(2, level, false), 0);
});

test('next: the first unfinished game of the track that matters most, in curriculum order', () => {
  const items = nextUp(initialState(), UNITS, GAMES, T0);
  assert.equal(items[0].kind, 'game');
  assert.equal(items[0].kind === 'game' && items[0].game.id, 'g1');
  // The track with no game offers its next lesson.
  assert.ok(items.some((i) => i.kind === 'lesson' && i.concept.id === 'b1'));
});

test('next: a finished game gives way to the next one, and due levels come back', () => {
  let s: LearnerState = initialState();
  const g1 = GAMES[1];
  for (const level of g1.levels) s = apply(s, playEvent(s, g1, level, level.par, 30, true), T0);
  assert.equal(gameProgress(s, g1).finished, true);
  assert.equal(s.concepts.c1.completed, true);
  const now = nextUp(s, UNITS, GAMES, T0 + 60_000);
  assert.equal(now[0].kind === 'game' && now[0].game.id, 'g2');
  assert.equal(now.some((i) => i.kind === 'replay'), false);
  const later = nextUp(s, UNITS, GAMES, T0 + 2 * 86_400_000);
  const replay = later.find((i) => i.kind === 'replay');
  assert.ok(replay && replay.kind === 'replay' && replay.count === 2 && replay.game.id === 'g1');
});

test('playEvent: a hint holds the run to two marks, and the game finishes when every level is solved', () => {
  const s = initialState();
  const g = GAMES[0];
  const e = playEvent(s, g, g.levels[0], 3, 10, true, 2);
  assert.equal(e.type === 'play' && e.stars, 2);
  assert.equal(e.type === 'play' && e.finished, false);
  const s2 = apply(s, e, T0);
  const e2 = playEvent(s2, g, g.levels[1], 9, 10, true);
  assert.equal(e2.type === 'play' && e2.finished, true);
  assert.equal(e2.type === 'play' && e2.score, 0.5);
});

test('need: evidence decides what is lacking, and what is already had is never offered', () => {
  let s: LearnerState = initialState();
  // Nothing known: everything is lacking, by the track's own standing.
  assert.equal(standing(s, UNITS[0].concepts[0], UNITS[0]).basis, 'track');
  assert.equal(standing(s, UNITS[0].concepts[0], UNITS[0]).kind, 'lacking');
  // The starting assessment says c1 is already had and c2 is weak.
  s = apply(s, { type: 'baseline', version: 't', summary: 'Baseline', assessments: [{ skill: 'c1', level: 0.8, note: 'Shown in real work.' }, { skill: 'c2', level: 0.2, note: 'No evidence.' }] }, T0);
  assert.equal(standing(s, UNITS[0].concepts[0], UNITS[0]).kind, 'have');
  assert.equal(gameStanding(s, GAMES[1], UNITS)?.kind, 'have');
  assert.equal(gameStanding(s, GAMES[0], UNITS)?.note, 'No evidence.');
  const items = nextUp(s, UNITS, GAMES, T0);
  assert.equal(items[0].kind === 'game' && items[0].game.id, 'g2');
  assert.equal(items.some((i) => i.kind === 'game' && i.game.id === 'g1'), false);
  assert.equal(lacks(s, UNITS).some((l) => l.concept.id === 'c1'), false);
  assert.equal(lacks(s, UNITS)[0].concept.id, 'c2');
  // A tutor's later word replaces the starting assessment.
  s = apply(s, { type: 'assess', skill: 'c1', label: 'c1', level: 0.3, note: 'Could not write it.', source: 'tutor' }, T0 + 1);
  assert.equal(standing(s, UNITS[0].concepts[0], UNITS[0]).kind, 'lacking');
  assert.equal(nextUp(s, UNITS, GAMES, T0 + 2)[0].kind === 'game' && nextUp(s, UNITS, GAMES, T0 + 2)[0].kind, 'game');
  assert.ok(needByTrack(s, UNITS).length > 0);
});

test('prove: the last level solved first stands for the whole game; a scrape through does not', () => {
  const s = initialState();
  const g = GAMES[0];
  const last = g.levels[g.levels.length - 1];
  const weak = playEvent(s, g, last, 99, 20, true, 3, true);
  assert.equal(weak.type === 'play' && weak.finished, false);
  assert.equal(gameProgress(apply(s, weak, T0), g).finished, false);
  const strong = playEvent(s, g, last, last.par, 20, true, 3, true);
  assert.equal(strong.type === 'play' && strong.finished && strong.proves, true);
  const after = apply(s, strong, T0);
  assert.deepEqual(gameProgress(after, g).marks, [3, 3]);
  assert.equal(after.concepts.c2.completed, true);
});

// ---------- ways on Today (docs/specs/ways-3-surfaces.md, X1 to X4) ----------

const opt = (text: string, correct = false) => ({ text, ...(correct ? { correct: true } : {}), why: 'because' });
const OPEN: Question[] = [
  { id: 'o1', kind: 'choice', level: 1, prompt: 'What does a hash map trade for speed?', options: [opt('a', true), opt('b')] },
  { id: 'o2', kind: 'choice', level: 1, prompt: 'How long does a lookup take?', options: [opt('a', true), opt('b')] },
];
const full = (id: string) => ({ id, title: id, hook: '', explain: {}, checks: OPEN });
const WAYS_UNITS: Unit[] = [
  { id: 'u1', track: 'coding', title: 'U1', icon: 'A', blurb: '', concepts: [full('c1'), full('c2')], boss: [] },
  { id: 'u2', track: 'behavioral', title: 'U2', icon: 'B', blurb: '', concepts: [full('b1')], boss: [] },
];
const HOUR = 3600 * 1000;
const learnEvent = (concept: string, way: 'fault' | 'recall', score: number) => ({ type: 'learn' as const, concept, title: concept, way, score, seconds: 60 });
const returns = (items: ReturnType<typeof nextUp>) => items.filter((i) => i.kind === 'return');

test('X1: every game and lesson item carries a plan of one to three ways; a game is offered for an idea it teaches', () => {
  for (const games of [GAMES, [GAMES[0]], []]) {
    const items = nextUp(initialState(), WAYS_UNITS, games, T0);
    assert.ok(items.some((i) => i.kind === 'game' || i.kind === 'lesson'));
    for (const i of items) {
      if (i.kind !== 'game' && i.kind !== 'lesson') continue;
      assert.ok(i.plan.options.length >= 1 && i.plan.options.length <= 3, `${i.kind} ${i.concept.id}`);
      if (i.kind === 'game') assert.ok(i.game.concepts.includes(i.concept.id));
    }
  }
  const g = nextUp(initialState(), WAYS_UNITS, GAMES, T0)[0];
  assert.ok(g.kind === 'game' && g.game.id === 'g1' && g.concept.id === 'c1' && g.unit.id === 'u1');
});

test('X2: an idea completed at T is left alone at T + 1 h and comes back second at T + 25 h, by another way', () => {
  const s = apply(initialState(), learnEvent('c1', 'fault', 1), T0);
  assert.equal(s.concepts.c1.completed, true);
  const soon = nextUp(s, WAYS_UNITS, [], T0 + HOUR);
  assert.equal(returns(soon).length, 0);
  assert.equal(soon.some((i) => (i.kind === 'lesson' || i.kind === 'game') && i.concept.id === 'c1'), false);
  const later = nextUp(s, WAYS_UNITS, [], T0 + 25 * HOUR);
  const r = later[1];
  assert.ok(r.kind === 'return', `second is ${r.kind}`);
  assert.equal(r.concept.id, 'c1');
  assert.equal(r.count, 1);
  assert.notEqual(r.plan.options[0].way, 'fault');
  assert.equal(returns(later).length, 1);
});

test('X3: a failed session comes back after its 10 minutes, stepped down; a pass in an unfinished game never does', () => {
  // The coding track offers g2 (on c2), so c1 is not a track item.
  const failed = apply(initialState(), learnEvent('c1', 'fault', 0.3), T0);
  assert.equal(returns(nextUp(failed, WAYS_UNITS, [GAMES[0]], T0 + 5 * 60_000)).length, 0);
  const back = returns(nextUp(failed, WAYS_UNITS, [GAMES[0]], T0 + 11 * 60_000));
  assert.equal(back.length, 1);
  assert.ok(back[0].kind === 'return' && back[0].concept.id === 'c1' && back[0].plan.stage === 'down');

  // One level of g1 (on c1) passed with two marks: not completed, not failed.
  const g1 = GAMES[1];
  let s: LearnerState = initialState();
  s = apply(s, playEvent(s, g1, g1.levels[0], 4, 30, true), T0);
  assert.equal(s.concepts.c1?.completed ?? false, false);
  assert.ok(s.ideas.c1 && s.ideas.c1.last >= 0.5);
  for (const h of [1, 25, 24 * 30]) {
    assert.equal(returns(nextUp(s, WAYS_UNITS, [GAMES[0]], T0 + h * HOUR)).some((i) => i.concept.id === 'c1'), false, `${h} h`);
  }
});

test('X4: an idea a game or lesson item is offered for is never also the return item', () => {
  // No games: the failed c1 is the coding lesson, so it is not returned as well.
  const lesson = apply(initialState(), learnEvent('c1', 'fault', 0.3), T0);
  const a = nextUp(lesson, WAYS_UNITS, [], T0 + HOUR);
  assert.ok(a.some((i) => i.kind === 'lesson' && i.concept.id === 'c1'));
  assert.equal(returns(a).some((i) => i.concept.id === 'c1'), false);
  // g2 is offered for c2, which failed: not returned as well.
  const game = apply(initialState(), learnEvent('c2', 'fault', 0.3), T0);
  const b = nextUp(game, WAYS_UNITS, [GAMES[0]], T0 + HOUR);
  assert.ok(b.some((i) => i.kind === 'game' && i.concept.id === 'c2'));
  assert.equal(returns(b).some((i) => i.concept.id === 'c2'), false);
});

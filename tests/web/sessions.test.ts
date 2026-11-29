// What one session of a way is made of, and how it is scored. Spec: docs/specs/ways-2-screens.md, criteria
// S1 to S8.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { UNITS } from '../../engine/content/index.ts';
import type { Concept, Question } from '../../engine/content/types.ts';
import { apply, initialState, type LearnerState } from '../../engine/learner/model.ts';
import { available, rebuildSource } from '../../web/src/core/forms.ts';
import { playEvent, type GameMeta } from '../../web/src/core/play.ts';
import {
  callLevel,
  faultItems,
  faultScore,
  fits,
  rebuildPuzzle,
  rebuildScore,
  recallItems,
  recallScore,
  seedOf,
  type RebuildPuzzle,
} from '../../web/src/core/sessions.ts';
import { puzzleFrom } from '../../web/src/core/sessions.ts';

const T0 = new Date(2026, 10, 14, 12).getTime();

const opt = (text: string, correct = false) => ({ text, ...(correct ? { correct: true } : {}), why: `why ${text}` });
const choice = (id: string, prompt: string, level: 1 | 2 | 3 = 1, options = [opt(`${id} right`, true), opt(`${id} wrong 1`), opt(`${id} wrong 2`), opt(`${id} wrong 3`)]): Question => ({
  id,
  kind: 'choice',
  level,
  prompt,
  options,
});
const multi = (id: string): Question => ({ id, kind: 'multi', level: 1, prompt: 'Name the costs', options: [opt('a', true), opt('b', true), opt('c')] });
const idea = (id: string, extra: Partial<Concept> = {}): Concept => ({ id, title: id, hook: '', explain: { story: { body: ['x'] } }, checks: [], ...extra });

const TWELVE = [
  'public int maxArea(int[] h) {',
  '  // two ends, move the shorter',
  '  int i = 0, j = h.length - 1;',
  '  int best = 0;',
  '',
  '  while (i < j) {',
  '    int w = j - i;',
  '    best = Math.max(best, w * Math.min(h[i], h[j]));',
  '    if (h[i] < h[j]) i++;',
  '    else j--;',
  '    count++;',
  '    steps += 1;',
  '    total = best;',
  '  }',
  '  return best;',
  '}',
].join('\n');

const withCode = (id: string, code: string) => idea(id, { explain: { story: { body: ['x'] }, example: { body: ['x'], code } } });

test('S1 seedOf is stable and differs between sessions', () => {
  assert.equal(seedOf('a', 0), seedOf('a', 0));
  assert.notEqual(seedOf('a', 0), seedOf('a', 1));
  assert.ok(Number.isInteger(seedOf('cd-two-pointers', 3)) && seedOf('cd-two-pointers', 3) >= 0);
});

test('S2 recallItems: at most 3, no multi, no "Which", least known first, the correct answer and why', () => {
  const c = idea('r', {
    checks: [
      choice('q1', 'What does a hash map trade for speed?', 2),
      choice('q2', 'Which of these is constant time?', 1),
      multi('q3'),
      choice('q4', 'How long does a lookup take?', 1),
      choice('q5', 'Why does a resize cost?', 3),
      choice('q6', 'When does a probe chain grow?', 1),
    ],
  });
  let s = initialState();
  s = apply(s, { type: 'answer', questionId: 'q4', correct: true, firstTry: true, lens: null, mode: 'lesson', combo: 0 }, T0);
  const items = recallItems(s, c);
  assert.equal(items.length, 3);
  for (const it of items) {
    assert.equal(it.question.kind, 'choice');
    assert.ok(!/which/i.test(it.question.prompt));
    const right = it.question.options.find((o) => o.correct)!;
    assert.equal(it.answer, right.text);
    assert.equal(it.why, right.why);
  }
  // Unseen first (q6 level 1, then q1 level 2, then q5 level 3); q4 has been answered, so it is left out.
  assert.deepEqual(
    items.map((i) => i.question.id),
    ['q6', 'q1', 'q5'],
  );
});

test('S3 faultItems: four checks give four items, one sound; a flawed one never shows the right answer', () => {
  const c = idea('f', { checks: [choice('a', 'A?'), choice('b', 'B?'), choice('c', 'C?'), choice('d', 'D?'), choice('e', 'E?', 3)] });
  const items = faultItems(initialState(), c);
  assert.equal(items.length, 4);
  assert.equal(items.filter((i) => i.sound).length, 1);
  for (const it of items) {
    const right = it.question.options.find((o) => o.correct)!;
    assert.equal(it.right, right);
    if (it.sound) assert.equal(it.shown, right);
    else assert.ok(!it.shown.correct);
  }
  const two = faultItems(initialState(), idea('g', { checks: [choice('a', 'A?'), choice('b', 'B?')] }));
  assert.equal(two.length, 2);
  assert.equal(two.filter((i) => i.sound).length, 1);
  assert.equal(two.filter((i) => !i.sound).length, 1);
  // A second session deals differently.
  const s1 = apply(initialState(), { type: 'learn', concept: 'f', title: 'f', way: 'fault', score: 0.7, seconds: 60 }, T0);
  assert.equal(s1.ideas.f.n, 1);
  const again = faultItems(s1, c);
  const deal = (xs: typeof items) => xs.map((i) => `${i.question.id}:${i.shown.text}`).join('|');
  assert.notEqual(deal(items), deal(again));
});

const inSolutionOrder = (p: RebuildPuzzle) => p.pool.every((l, i) => l.id === i);

test('S4 rebuildPuzzle: at most nine places, anchors stay, the pool is shuffled, a tab counts 2', () => {
  const p = rebuildPuzzle(initialState(), withCode('m', TWELVE))!;
  assert.ok(p);
  assert.ok(p.slots <= 9 && p.slots >= 4);
  const lines = TWELVE.split('\n');
  assert.equal(p.lines.length, lines.length);
  assert.equal(p.lines[0].slot, null, 'the first movable line stays');
  assert.equal(p.lines[1].slot, null, 'a comment stays');
  assert.equal(p.lines[4].slot, null, 'a blank line stays');
  assert.equal(p.lines[13].slot, null, 'a closing line stays');
  assert.equal(p.lines[15].slot, null, 'a closing line stays');
  assert.deepEqual(
    p.pool.map((l) => l.id).sort((a, b) => a - b),
    Array.from({ length: p.slots }, (_, i) => i),
  );
  assert.ok(!inSolutionOrder(p));
  // Places are numbered in order down the code.
  const slots = p.lines.map((l) => l.slot).filter((x) => x !== null);
  assert.deepEqual(slots, Array.from({ length: p.slots }, (_, i) => i));
  assert.equal(p.lines[6].indent, 4);
  assert.equal(p.lines[6].text, 'int w = j - i;');

  const tabs = ['void f() {', '\tint a = 1;', '\tint b = 2;', '\t\tint c = 3;', '\tint d = 4;', '\tint e = 5;', '}'].join('\n');
  const t = rebuildPuzzle(initialState(), withCode('t', tabs))!;
  assert.equal(t.lines[1].indent, 2);
  assert.equal(t.lines[3].indent, 4);
  assert.equal(t.lines[3].text, 'int c = 3;');

  assert.equal(rebuildPuzzle(initialState(), idea('none')), null);
});

test('S5 fits accepts the right line and either of two identical lines, and refuses any other', () => {
  const code = ['void f() {', '  a();', '  b();', '  a();', '  c();', '  d();', '}'].join('\n');
  const p = rebuildPuzzle(initialState(), withCode('s', code))!;
  const slotOf = (text: string) => p.lines.filter((l) => l.text === text && l.slot !== null).map((l) => l.slot!);
  const idOf = (text: string) => p.pool.filter((l) => l.text === text).map((l) => l.id);
  const [a1, a2] = slotOf('a();');
  for (const id of idOf('a();')) {
    assert.ok(fits(p, a1, id));
    assert.ok(fits(p, a2, id));
  }
  assert.ok(fits(p, slotOf('b();')[0], idOf('b();')[0]));
  assert.ok(!fits(p, slotOf('b();')[0], idOf('c();')[0]));
  assert.ok(!fits(p, a1, idOf('d();')[0]));
});

test('S6 over the real curriculum: rebuild 4 to 9 places, recall 2 or 3, fault 2 to 4', () => {
  const s = initialState();
  let sources = 0;
  for (const u of UNITS)
    for (const c of u.concepts) {
      if (rebuildSource(c) !== null) {
        sources++;
        const p = rebuildPuzzle(s, c)!;
        assert.ok(p.slots >= 4 && p.slots <= 9, `${c.id}: ${p.slots} places`);
      }
      const ways = available(c, []);
      if (ways.includes('recall')) {
        const n = recallItems(s, c).length;
        assert.ok(n >= 2 && n <= 3, `${c.id}: ${n} recall items`);
      }
      const f = faultItems(s, c).length;
      assert.ok(f >= 2 && f <= 4, `${c.id}: ${f} fault items`);
    }
  // Every idea the committed fixture lists with a source (73 in one learner's curriculum, fewer in the public one).
  const fixture = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', 'rebuild.json'), 'utf8')) as { ideas: { source: string | null }[] };
  assert.equal(sources, fixture.ideas.filter((i) => i.source !== null).length);
});

test('S7 scores', () => {
  assert.equal(recallScore([1, 0.5, 0]), 0.5);
  assert.equal(faultScore(['right', 'caught', 'spotted', 'wrong']), 0.625);
  assert.ok(Math.abs(rebuildScore(9, 1) - 0.889) < 0.001);
  assert.equal(rebuildScore(4, 9), 0);
});

test('S8 callLevel picks the first unplayed costed level, then the weakest; playEvent carries call', () => {
  const game: GameMeta = {
    id: 'g',
    title: 'G',
    track: 'coding',
    unit: 'cd-arrays',
    concepts: ['cd-two-pointers'],
    minutes: 5,
    levels: [
      { id: 'l0', par: 0, fair: 0 },
      { id: 'l1', par: 4, fair: 6 },
      { id: 'l2', par: 5, fair: 7 },
    ],
  };
  let s: LearnerState = initialState();
  assert.equal(callLevel(s, game), 1);
  s = apply(s, playEvent(s, game, game.levels[1], 4, 30, true), T0);
  assert.equal(callLevel(s, game), 2);
  s = apply(s, playEvent(s, game, game.levels[2], 7, 30, true), T0 + 1000);
  assert.equal(callLevel(s, game), 2, 'both played: the weaker (2 marks against 3)');
  const none: GameMeta = { ...game, levels: [{ id: 'z', par: 0, fair: 0 }] };
  assert.equal(callLevel(initialState(), none), -1);

  const called = playEvent(initialState(), game, game.levels[1], 4, 30, true, 3, false, 9);
  assert.equal(called.type === 'play' && called.call, 9);
  const plain = playEvent(initialState(), game, game.levels[1], 4, 30, true);
  assert.ok(!('call' in plain));
});

test('W3 puzzleFrom deals what rebuildPuzzle deals for the same code and seed', () => {
  const tabs = TWELVE.replace(/^  /gm, '\t');
  for (const [id, code] of [['m', TWELVE], ['t', tabs]] as const)
    for (const n of [0, 1, 2, 7]) {
      let s = initialState();
      for (let k = 0; k < n; k++) s = apply(s, { type: 'learn', concept: id, title: id, way: 'rebuild', score: 0.7, seconds: 60 }, T0 + k);
      assert.equal(s.ideas?.[id]?.n ?? 0, n);
      assert.deepEqual(puzzleFrom(code, seedOf(id, n)), rebuildPuzzle(s, withCode(id, code)));
    }
  const s = initialState();
  for (const u of UNITS)
    for (const c of u.concepts) {
      const source = rebuildSource(c);
      if (source !== null) assert.deepEqual(puzzleFrom(source, seedOf(c.id, 0)), rebuildPuzzle(s, c), c.id);
    }
});

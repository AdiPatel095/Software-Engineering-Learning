// Grading a typed answer from the page. Spec: docs/specs/grade-answers.md, criteria C1 to C5. No network: a
// fake `call`, `sleep` and clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { faultResult, gradeWith, recallMark, type Call, type GradeAsk } from '../../web/src/core/grading.ts';

type Seen = { path: string; init?: { method?: string; body?: unknown; timeoutMs?: number; safe?: boolean } };

/** A fake call: answers each path from `answer`, which may throw. */
function fake(answer: (path: string, n: number) => unknown) {
  const seen: Seen[] = [];
  const call = (async (path: string, init?: Seen['init']) => {
    seen.push({ path, init });
    return answer(path, seen.length);
  }) as Call;
  return { call, seen };
}

/** A clock that moves only when `sleep` is called. */
function clock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

const recall: GradeAsk = { kind: 'recall', questionId: 'cd-big-o-q1', answer: 'linear' };
const fault: GradeAsk = { kind: 'fault', questionId: 'cd-big-o-q1', option: 1, answer: 'it is quadratic' };

test('C1: posts the ask safely, then asks after the job until it is done', async () => {
  const c = clock();
  const { call, seen } = fake((path, n) => (path === '/api/grade' ? { id: 'job-1' } : n < 4 ? { status: 'pending' } : { status: 'done', mark: 'partly', note: 'Half.' }));
  const g = await gradeWith(call, recall, { ...c, everyMs: 800 });
  assert.deepEqual(g, { mark: 'partly', note: 'Half.' });
  assert.deepEqual(seen[0], { path: '/api/grade', init: { body: recall, safe: true, timeoutMs: 8000 } });
  assert.deepEqual(seen.slice(1).map((s) => s.path), ['/api/grade/job-1', '/api/grade/job-1', '/api/grade/job-1']);
  for (const s of seen.slice(1)) assert.deepEqual(s.init, { timeoutMs: 8000 });
  assert.equal(c.now(), 3 * 800, 'one wait before each ask');
});

test('C2: null on failed, on a POST that throws, on a later call that throws, and when time runs out', async () => {
  const failed = fake((path) => (path === '/api/grade' ? { id: 'j' } : { status: 'failed', error: 'The grader did not answer' }));
  assert.equal(await gradeWith(failed.call, recall, clock()), null);

  const postThrows = fake(() => {
    throw new Error('Cannot reach the SEL server');
  });
  assert.equal(await gradeWith(postThrows.call, recall, clock()), null);
  assert.equal(postThrows.seen.length, 1);

  const laterThrows = fake((path, n) => {
    if (path === '/api/grade') return { id: 'j' };
    if (n === 3) throw new Error('The SEL server did not answer in time');
    return { status: 'pending' };
  });
  assert.equal(await gradeWith(laterThrows.call, recall, clock()), null);
  assert.equal(laterThrows.seen.length, 3);

  const c = clock();
  const pending = fake((path) => (path === '/api/grade' ? { id: 'j' } : { status: 'pending' }));
  assert.equal(await gradeWith(pending.call, recall, { ...c, everyMs: 1000, forMs: 5000 }), null);
  assert.ok(c.now() <= 5000, 'stops once the time is up');
  assert.ok(pending.seen.length <= 5);
});

test('C3: with alive false no further call is made', async () => {
  const before = fake(() => ({ id: 'j' }));
  assert.equal(await gradeWith(before.call, recall, { ...clock(), alive: () => false }), null);
  assert.equal(before.seen.length, 0, 'not even the POST');

  let alive = true;
  const later = fake((path) => {
    if (path === '/api/grade') return { id: 'j' };
    alive = false;
    return { status: 'pending' };
  });
  assert.equal(await gradeWith(later.call, recall, { ...clock(), alive: () => alive }), null);
  assert.equal(later.seen.length, 2, 'the POST and one ask, then nothing');
});

test('C4: a done whose mark is of the other kind is null', async () => {
  const wrongKind = fake((path) => (path === '/api/grade' ? { id: 'j' } : { status: 'done', mark: 'had', note: 'n' }));
  assert.equal(await gradeWith(wrongKind.call, fault, clock()), null);
  const wrongKind2 = fake((path) => (path === '/api/grade' ? { id: 'j' } : { status: 'done', mark: 'caught', note: 'n' }));
  assert.equal(await gradeWith(wrongKind2.call, recall, clock()), null);
  const right = fake((path) => (path === '/api/grade' ? { id: 'j' } : { status: 'done', mark: 'caught', note: 'n' }));
  assert.deepEqual(await gradeWith(right.call, fault, clock()), { mark: 'caught', note: 'n' });
});

test('C5: recallMark and faultResult', () => {
  assert.equal(recallMark({ mark: 'had', note: '' }), 1);
  assert.equal(recallMark({ mark: 'partly', note: '' }), 0.5);
  assert.equal(recallMark({ mark: 'missed', note: '' }), 0);
  assert.equal(recallMark({ mark: 'caught', note: '' }), 0);
  assert.equal(faultResult({ mark: 'caught', note: '' }), 'caught');
  assert.equal(faultResult({ mark: 'spotted', note: '' }), 'spotted');
  assert.equal(faultResult({ mark: 'had', note: '' }), 'spotted');
});

// A new problem for the rebuild screen, asked of the server from the page. Spec: docs/specs/rebuild-problems.md
// §5.2, criteria W1 and W2. No network: a fake `call`, `sleep` and clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Call } from '../../web/src/core/grading.ts';
import { problemWith } from '../../web/src/core/problems.ts';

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

const CODE = [
  'int kthHighest(int[] scores, int k) {  ',
  '  PriorityQueue<Integer> heap = new PriorityQueue<>();',
  '  for (int s : scores) {',
  '    heap.offer(s);',
  '    if (heap.size() > k) heap.poll();',
  '  }',
  '  int top = heap.peek();',
  '  return top;',
  '}',
].join('\n');

const PROBLEM = {
  title: ' Kth highest score ',
  problem: 'Given a list of scores and k, return the kth highest score.',
  given: 'scores = [70, 88, 95, 60], k = 2',
  result: '88',
  code: CODE,
};

const CHECKED = {
  title: 'Kth highest score',
  problem: 'Given a list of scores and k, return the kth highest score.',
  given: 'scores = [70, 88, 95, 60], k = 2',
  result: '88',
  code: CODE.split('\n').map((l) => l.trimEnd()).join('\n'),
};

test('W1: posts the idea without safe, asks after the job until it is done, and resolves with the checked problem', async () => {
  const c = clock();
  const { call, seen } = fake((path, n) => (path === '/api/problems' ? { id: 'job-1' } : n < 4 ? { status: 'pending' } : { status: 'done', problem: PROBLEM }));
  const p = await problemWith(call, 'cd-heap', { ...c, everyMs: 1500 });
  assert.deepEqual(p, CHECKED);
  assert.deepEqual(Object.keys(p!).sort(), ['code', 'given', 'problem', 'result', 'title']);
  assert.deepEqual(seen[0], { path: '/api/problems', init: { body: { concept: 'cd-heap' }, timeoutMs: 8000 } });
  assert.equal((seen[0].init as Seen['init'])?.safe, undefined, 'not marked safe: a dry run asks nothing of the server');
  assert.deepEqual(
    seen.slice(1).map((s) => s.path),
    ['/api/problems/job-1', '/api/problems/job-1', '/api/problems/job-1'],
  );
  for (const s of seen.slice(1)) assert.deepEqual(s.init, { timeoutMs: 8000 });
  assert.equal(c.now(), 3 * 1500, 'one wait before each ask');
});

test('W1: the defaults are a call every 1.5 s for 90 s', async () => {
  const c = clock();
  const { call, seen } = fake((path) => (path === '/api/problems' ? { id: 'j' } : { status: 'pending' }));
  assert.equal(await problemWith(call, 'cd-heap', c), null);
  assert.equal(seen.length, 1 + 59, 'the POST, then 59 asks before 90 s pass');
  assert.equal(c.now(), 90_000);
});

test('W2: null on failed, on a POST that throws, on a later call that throws, when time runs out, when not alive, and on a refused problem', async () => {
  const failed = fake((path) => (path === '/api/problems' ? { id: 'j' } : { status: 'failed', error: 'No new problem could be written' }));
  assert.equal(await problemWith(failed.call, 'cd-heap', clock()), null);
  assert.equal(failed.seen.length, 2);

  const postThrows = fake(() => {
    throw new Error('Dry run: nothing is sent');
  });
  assert.equal(await problemWith(postThrows.call, 'cd-heap', clock()), null);
  assert.equal(postThrows.seen.length, 1);

  const laterThrows = fake((path, n) => {
    if (path === '/api/problems') return { id: 'j' };
    if (n === 3) throw new Error('The SEL server did not answer in time');
    return { status: 'pending' };
  });
  assert.equal(await problemWith(laterThrows.call, 'cd-heap', clock()), null);
  assert.equal(laterThrows.seen.length, 3);

  const c = clock();
  const pending = fake((path) => (path === '/api/problems' ? { id: 'j' } : { status: 'pending' }));
  assert.equal(await problemWith(pending.call, 'cd-heap', { ...c, everyMs: 1000, forMs: 5000 }), null);
  assert.equal(pending.seen.length, 1 + 4, 'no ask once the time is up');
  assert.equal(c.now(), 5000);

  const dead = fake(() => ({ id: 'j' }));
  assert.equal(await problemWith(dead.call, 'cd-heap', { ...clock(), alive: () => false }), null);
  assert.equal(dead.seen.length, 0, 'nothing is asked once the screen has gone');

  let live = true;
  const leaves = fake((path) => {
    if (path === '/api/problems') return { id: 'j' };
    live = false;
    return { status: 'pending' };
  });
  assert.equal(await problemWith(leaves.call, 'cd-heap', { ...clock(), alive: () => live }), null);
  assert.equal(leaves.seen.length, 2, 'stops before the next ask');

  for (const bad of [{ ...PROBLEM, given: undefined }, { ...PROBLEM, code: 'int f() {\n  return 1;\n}' }, null, 'a string']) {
    const refused = fake((path) => (path === '/api/problems' ? { id: 'j' } : { status: 'done', problem: bad }));
    assert.equal(await problemWith(refused.call, 'cd-heap', clock()), null);
  }
});

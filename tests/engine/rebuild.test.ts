// The shared rules of "rebuild the code". Spec: docs/specs/rebuild-problems.md §3, criteria R1 to R5.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import * as forms from '../../web/src/core/forms.ts';
import { ALL_CONCEPTS, UNITS } from '../../engine/content/index.ts';
import { checkProblem, checkTask, commentOnly, movable, rebuildSource, taskOf, writes } from '../../engine/content/rebuild.ts';
import type { Concept } from '../../engine/content/types.ts';

const WRITES = [
  'cd-big-o', 'cd-amortized-recursion', 'cd-java-collections', 'cd-hashing', 'cd-two-pointers', 'cd-sliding-window',
  'cd-prefix-sums', 'cd-stack', 'cd-binary-search', 'cd-linked-list', 'cd-heap', 'cd-intervals', 'cd-tree-traversal',
  'cd-trie', 'cd-topo-sort', 'cd-dijkstra', 'cd-backtracking', 'cd-dp-1d', 'cd-dp-2d', 'cd-dp-knapsack', 'cd-greedy',
  'cd-stateful-design', 'cd-concurrency-coding',
];

const METHOD_CODE = [
  'int sumOfEvens(int[] xs) {',
  '  int total = 0;',
  '  for (int x : xs) {',
  '    if (x % 2 == 0) {',
  '      total += x;',
  '    }',
  '  }',
  '  return total;',
  '}',
].join('\n');

/** A concept with the given lenses' code; enough of a concept for the rules. */
function concept(lenses: { example?: string; math?: string; exampleTask?: object; mathTask?: object }): Concept {
  const explain: Concept['explain'] = { story: { body: ['A story.'] } };
  if (lenses.example !== undefined) explain.example = { body: ['Example.'], code: lenses.example, ...(lenses.exampleTask ? { task: lenses.exampleTask as never } : {}) };
  if (lenses.math !== undefined) explain.math = { body: ['Math.'], code: lenses.math, ...(lenses.mathTask ? { task: lenses.mathTask as never } : {}) };
  return { id: 'x-test', title: 'Test', hook: 'A hook.', explain, checks: [] };
}

const GOOD_TASK = { title: 'Sum of evens', problem: 'Add up the even numbers in a list.', given: 'xs = [1, 2, 3, 4]', result: '6' };
const GOOD_PROBLEM = { ...GOOD_TASK, code: METHOD_CODE };

/** How many ideas have code to rebuild, as the committed fixture says (73 in one learner's curriculum, fewer in the
 * public one): a change to the rules shows up as a different count here and in the fixture's diff. */
const SOURCES: number = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', 'rebuild.json'), 'utf8')).ideas.filter((i: { source: string | null }) => i.source !== null).length;

test('R1: the rules give the same results from rebuild.ts and from forms.ts, and the fixture\'s ideas have a source', () => {
  assert.equal(forms.rebuildSource, rebuildSource);
  assert.equal(forms.movable, movable);
  assert.equal(forms.commentOnly, commentOnly);
  let n = 0;
  for (const c of ALL_CONCEPTS) {
    assert.equal(forms.rebuildSource(c), rebuildSource(c), c.id);
    const src = rebuildSource(c);
    if (src === null) continue;
    n++;
    for (const line of src.split('\n')) {
      assert.equal(forms.movable(line), movable(line));
      assert.equal(forms.commentOnly(line), commentOnly(line));
    }
  }
  assert.equal(n, SOURCES);
  assert.ok(n >= 60, `${n} ideas with a source`);
});

test('R2: checkTask names the first fault in the order title, problem, given, result', () => {
  assert.equal(checkTask(GOOD_TASK), null);
  const { given: _g, ...noGiven } = GOOD_TASK;
  assert.equal(checkTask(noGiven), null);
  assert.equal(checkTask(null), 'not an object');
  assert.equal(checkTask('task'), 'not an object');
  assert.equal(checkTask(3), 'not an object');
  assert.equal(checkTask({ ...GOOD_TASK, title: undefined }), 'title is missing');
  assert.equal(checkTask({ ...GOOD_TASK, title: '   ' }), 'title is missing');
  assert.equal(checkTask({ ...GOOD_TASK, title: 'x'.repeat(41) }), 'title is too long');
  assert.equal(checkTask({ ...GOOD_TASK, problem: '' }), 'problem is missing');
  assert.equal(checkTask({ ...GOOD_TASK, problem: 'x'.repeat(241) }), 'problem is too long');
  assert.equal(checkTask({ ...GOOD_TASK, given: ' ' }), 'given is empty');
  assert.equal(checkTask({ ...GOOD_TASK, given: 'x'.repeat(101) }), 'given is too long');
  assert.equal(checkTask({ ...GOOD_TASK, result: 7 }), 'result is missing');
  assert.equal(checkTask({ ...GOOD_TASK, result: 'x'.repeat(101) }), 'result is too long');
  // At the limits exactly, all is well.
  assert.equal(checkTask({ title: 'x'.repeat(40), problem: 'x'.repeat(240), given: 'x'.repeat(100), result: 'x'.repeat(100) }), null);
  // Order: the first failure decides.
  assert.equal(checkTask({ title: '', problem: '', given: '', result: '' }), 'title is missing');
  assert.equal(checkTask({ title: 'ok', problem: 'x'.repeat(241), given: '', result: '' }), 'problem is too long');
  assert.equal(checkTask({ title: 'ok', problem: 'ok', given: '', result: '' }), 'given is empty');
});

test('R3: writes is true for exactly the 23 coding ideas whose code opens with a method or a class', () => {
  const got = UNITS.flatMap((u) => u.concepts.filter((c) => writes(c, u.track)).map((c) => c.id));
  assert.deepEqual(got, WRITES);
  const method = concept({ example: METHOD_CODE });
  assert.equal(writes(method, 'coding'), true);
  assert.equal(writes(method, 'system-design'), false);
  assert.equal(writes(method, 'fundamentals'), false);
  const klass = concept({ example: ['// a counter', 'public class Counter { // keeps a count', ...METHOD_CODE.split('\n').map((l) => '  ' + l), '}'].join('\n') });
  assert.equal(writes(klass, 'coding'), true);
  const field = concept({ example: ['private final Map<String, Integer> counts = new HashMap<>();', ...METHOD_CODE.split('\n')].join('\n') });
  assert.equal(writes(field, 'coding'), false);
  const statement = concept({ example: ['int total = 0;', 'for (int x : xs) {', '  if (x > 0) {', '    total += x;', '  }', '}', 'return total;'].join('\n') });
  assert.notEqual(rebuildSource(statement), null);
  assert.equal(writes(statement, 'coding'), false);
  assert.equal(writes(concept({}), 'coding'), false);
});

test('R4: checkProblem accepts a good problem, trimmed, with exactly five fields', () => {
  const messy = {
    title: '  Sum of evens ',
    problem: ' Add up the even numbers in a list. ',
    given: ' xs = [1, 2, 3, 4] ',
    result: ' 6 ',
    code: '\n\n' + METHOD_CODE.split('\n').map((l) => l + '   ').join('\n') + '\n\n',
    extra: 'dropped',
  };
  const p = checkProblem(messy);
  assert.deepEqual(p, GOOD_PROBLEM);
  assert.deepEqual(Object.keys(p!).sort(), ['code', 'given', 'problem', 'result', 'title']);
  // A class opens it too.
  const klass = ['class Tally {', '  private int n = 0;', '  void add(int x) {', '    n += x;', '  }', '  int total() {', '    return n;', '  }', '}'].join('\n');
  assert.notEqual(checkProblem({ ...GOOD_TASK, code: klass }), null);
});

test('R4: checkProblem refuses what cannot be dealt, and never throws', () => {
  const lines = METHOD_CODE.split('\n');
  const { given: _g, ...noGiven } = GOOD_PROBLEM;
  const refuse = (p: unknown, why: string) => assert.equal(checkProblem(p), null, why);
  refuse(noGiven, 'missing given');
  refuse({ ...GOOD_PROBLEM, code: ['int f(int x) {', '  int a = x;', '  a++;', '  return a;', '}'].join('\n') }, '5 lines');
  const long = ['int f(int x) {', ...Array.from({ length: 19 }, (_, i) => `  x += ${i};`), '  return x;', '}'];
  assert.equal(long.length, 22);
  refuse({ ...GOOD_PROBLEM, code: long.slice(0, 20).concat('}').join('\n') }, '21 lines');
  assert.notEqual(checkProblem({ ...GOOD_PROBLEM, code: [...long.slice(0, 18), '  return x;', '}'].join('\n') }), null, '20 lines are fine');
  refuse({ ...GOOD_PROBLEM, code: [...lines.slice(0, 3), '', ...lines.slice(3)].join('\n') }, 'a blank line');
  refuse({ ...GOOD_PROBLEM, code: METHOD_CODE.replace('  int total', '\tint total') }, 'a tab');
  refuse({ ...GOOD_PROBLEM, code: [...lines.slice(0, 2), '  // add the evens', ...lines.slice(2)].join('\n') }, 'a comment-only line');
  const wide = '  int total = 0; // ' + 'x'.repeat(61);
  assert.equal(wide.length, 81);
  refuse({ ...GOOD_PROBLEM, code: METHOD_CODE.replace('  int total = 0;', wide) }, 'a line of 81 characters');
  assert.notEqual(checkProblem({ ...GOOD_PROBLEM, code: METHOD_CODE.replace('  int total = 0;', wide.slice(0, 80)) }), null, '80 is fine');
  refuse({ ...GOOD_PROBLEM, code: ['int f(int x) {', '  {', '  {', '  x++;', '  }', '  }', '  return x;', '}'].join('\n') }, 'fewer than 6 movable lines');
  refuse({ ...GOOD_PROBLEM, code: ['int total = 0;', ...lines.slice(1)].join('\n') }, 'opens with a statement');
  refuse({ ...GOOD_PROBLEM, code: METHOD_CODE.replace('      total += x;', '      total += x; {') }, 'unbalanced: too many opening');
  refuse({ ...GOOD_PROBLEM, code: [lines[0], '  }', '  }', '  {', '  {', ...lines.slice(1)].join('\n') }, 'unbalanced: below zero');
  // A bracket inside a string or a character literal does not count.
  assert.notEqual(checkProblem({ ...GOOD_PROBLEM, code: METHOD_CODE.replace('  int total = 0;', '  String open = "{"; char c = \'}\';').replace('  return total;', '  return total + open.length() + c;') }), null);
  for (const bad of [null, undefined, 'a problem', 42, [], {}]) assert.equal(checkProblem(bad), null);
});

test('R5: taskOf gives the task of the lens the source came from, and null when it has none', () => {
  const exampleTask = { ...GOOD_TASK, title: 'From the example' };
  const mathTask = { ...GOOD_TASK, title: 'From the math' };
  assert.deepEqual(taskOf(concept({ example: METHOD_CODE, exampleTask, math: METHOD_CODE, mathTask })), exampleTask);
  assert.deepEqual(taskOf(concept({ example: 'a diagram\nnot code', exampleTask, math: METHOD_CODE, mathTask })), mathTask);
  assert.equal(taskOf(concept({ example: 'a diagram\nnot code', exampleTask, math: METHOD_CODE })), null);
  assert.equal(taskOf(concept({ example: METHOD_CODE, math: METHOD_CODE, mathTask })), null);
  assert.equal(taskOf(concept({})), null);
});

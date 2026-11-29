// What the Rust server must agree with, computed from the TypeScript engine. tools/fixtures.ts writes these to
// tests/fixtures/*.json; tests/engine/fixtures.test.ts checks the files are current; `cargo test` (src/content.rs,
// src/events.rs, src/rebuild.rs) checks the server against them.
import { ALL_CONCEPTS, findQuestion, UNITS, unitOf } from '../../engine/content/index.ts';
import { checkProblem, checkTask, rebuildSource, writes } from '../../engine/content/rebuild.ts';
import { isValidEvent } from '../../engine/learner/model.ts';

export function curriculumFixture() {
  const questions = UNITS.flatMap((u) => [...u.concepts.flatMap((c) => c.checks), ...u.boss]);
  const samples = questions
    .filter((_, i) => i % 23 === 0 || questions[i].context?.includes('`') || questions[i].prompt.includes('\\'))
    .slice(0, 80)
    .map((q) => ({ id: q.id, prompt: q.prompt, context: q.context ?? '' }));
  const withCode = ALL_CONCEPTS.find((c) => c.explain.example?.code?.includes('"'))!;
  return { units: UNITS.map((u) => u.id), questions: new Set(questions.map((q) => q.id)).size, samples, codeConcept: withCode.id, code: withCode.explain.example!.code };
}

const target = { id: 't1', company: 'google', role: 'SWE', date: '2026-12-01', stage: 'applied', notes: '' };
const play = { type: 'play', game: 'weigh', level: 'n3', title: 'Weigh in', concepts: ['cd-big-o'], cost: 3, par: 3, stars: 3, seconds: 20, finished: false, score: 0.3 };

const EVENTS: unknown[] = [
  { type: 'onboard', name: 'A', level: 'mid', mathComfort: 'some', dailyMinutes: 60, self: { coding: 2 }, clicked: ['story'] },
  { type: 'onboard', name: 'A', level: 'mid', mathComfort: 'some', dailyMinutes: 60, self: { coding: '2' }, clicked: ['story'] },
  { type: 'onboard', name: 'A', level: 'mid', mathComfort: 'some', dailyMinutes: 60, self: {}, clicked: ['nope'] },
  { type: 'onboard', name: 'A', level: 'mid', mathComfort: 'some', dailyMinutes: 60, self: [], clicked: [] },
  { type: 'settings' },
  { type: 'settings', name: null, dailyMinutes: 30 },
  { type: 'settings', dailyMinutes: '30' },
  { type: 'target', target },
  { type: 'target', target: { ...target, date: null } },
  { type: 'target', target: { ...target, notes: undefined } },
  { type: 'target', target: 'x' },
  { type: 'targetRemove', id: 't1' },
  { type: 'targetRemove' },
  { type: 'time', day: '2026-11-29', area: 'coding', seconds: 60 },
  { type: 'time', day: '2026-11-29', area: 'coding', seconds: null },
  { type: 'lensShown', lens: 'visual' },
  { type: 'lensShown', lens: 'smell' },
  { type: 'lensClicked', lens: 'math' },
  { type: 'answer', questionId: 'q', correct: true, firstTry: true, lens: null, mode: 'lesson', combo: 0 },
  { type: 'answer', questionId: 'q', correct: true, firstTry: true, lens: 'story', mode: 'lesson', combo: 0 },
  { type: 'answer', questionId: 'q', correct: 1, firstTry: true, lens: null, mode: 'lesson', combo: 0 },
  { type: 'answer', questionId: 'q', correct: true, firstTry: true, lens: 'x', mode: 'lesson', combo: 0 },
  { type: 'labSolved', conceptId: 'c' },
  { type: 'brief', conceptId: 'c', good: 2, total: 3 },
  { type: 'conceptDone', conceptId: 'c', title: 'C', accuracy: 1 },
  { type: 'bossDone', unitId: 'u', title: 'U', accuracy: 0.7 },
  { type: 'bossDone', unitId: 'u', title: 'U' },
  { type: 'rehearse', id: 'r', prompt: 'p', hit: 3, total: 4, seconds: 50 },
  { type: 'rehearse', id: 'r', prompt: 'p', hit: 3, total: 4, seconds: 50, concept: 'c' },
  { type: 'rehearse', id: 'r', prompt: 'p', hit: 3, total: 4, seconds: 50, concept: 5 },
  play,
  { ...play, proves: true, call: 4 },
  { ...play, proves: null, call: null },
  { ...play, concepts: ['a', 2] },
  { ...play, finished: 'no' },
  { type: 'learn', concept: 'c', title: 'C', way: 'recall', score: 0.8, seconds: 40 },
  { type: 'learn', concept: 'c', title: 'C', way: 'dance', score: 0.8, seconds: 40 },
  { type: 'assess', skill: 'coding', label: 'Coding', level: 0.5, note: 'n', source: 'tutor' },
  { type: 'assess', skill: 'coding', label: 'Coding', level: 0.5, note: 'n' },
  { type: 'baseline', version: 'v', summary: 's', assessments: [{ skill: 'coding', level: 0.4, note: 'n' }] },
  { type: 'baseline', version: 'v', summary: 's', assessments: [{ skill: 'coding', level: '0.4', note: 'n' }] },
  { type: 'baseline', version: 'v', summary: 's', assessments: [null] },
  { type: 'reset' },
  { type: 'nope' },
  { type: 'reset', extra: 1 },
  null,
  'reset',
  [{ type: 'reset' }],
  {},
];

export function eventsFixture() {
  return EVENTS.map((event) => ({ event: event === undefined ? null : JSON.parse(JSON.stringify(event)), valid: isValidEvent(JSON.parse(JSON.stringify(event))) }));
}

const CODE = [
  'int countPairs(int[] xs, int target) {',
  '  int i = 0, j = xs.length - 1, n = 0;',
  '  while (i < j) {',
  '    int s = xs[i] + xs[j];',
  '    if (s == target) { n++; i++; j--; }',
  '    else if (s < target) i++;',
  '    else j--;',
  '  }',
  '  return n;',
  '}',
].join('\n');
const base = { title: ' Count pairs ', problem: 'Count the pairs.', given: 'xs = [1, 2], target = 3', result: '1', code: CODE };

const PROBLEMS: unknown[] = [
  base,
  { ...base, code: `\n\n${CODE}  \n\n` },
  { ...base, code: CODE.replace('  int i', '\tint i') },
  { ...base, code: 'int f() {\n  return 1;\n}' },
  { ...base, code: CODE.replace('  while', '  // loop\n  while') },
  { ...base, code: CODE.replace('  return n;', '  return n;\n\n') },
  { ...base, code: CODE.replace('int countPairs', 'if (x) countPairs') },
  { ...base, code: CODE.replace('  return n;', '  return n; // ' + 'x'.repeat(80)) },
  { ...base, code: CODE.replace('  return n;\n}', '  return n;') },
  { ...base, code: CODE.replace('s == target', 's == "}"') },
  { ...base, code: 'public class Counter {\n  private int n;\n  void add() { n++; }\n  void sub() { n--; }\n  int get() { return n; }\n  void reset() { n = 0; }\n}' },
  { ...base, code: 'static List<List<Integer>> groups(String[] w) throws IOException, X {\n  int a = 1;\n  int b = 2;\n  int c = 3;\n  int d = 4;\n  return null;\n}' },
  { ...base, title: 'x'.repeat(41) },
  { ...base, given: '  ' },
  { ...base, given: undefined },
  { ...base, result: 3 },
  { ...base, code: 5 },
  null,
  [],
];

const TASKS: unknown[] = [
  { title: 'T', problem: 'P', result: 'R' },
  { title: 'T', problem: 'P', result: 'R', given: 'G' },
  { title: 'T', problem: 'P', result: 'R', given: '' },
  { title: '', problem: 'P', result: 'R' },
  { title: 'T', problem: 'p'.repeat(241), result: 'R' },
  { title: 'T', problem: 'P', result: 'r'.repeat(101) },
  { title: 'T', problem: 'P' },
  'task',
  [],
];

export function rebuildFixture() {
  const ideas = ALL_CONCEPTS.map((c) => ({ id: c.id, source: rebuildSource(c), writes: writes(c, unitOf(c.id)!.track) }));
  const clean = (x: unknown) => JSON.parse(JSON.stringify(x ?? null));
  return {
    ideas,
    problems: PROBLEMS.map((p) => ({ input: clean(p), output: checkProblem(clean(p)) })),
    tasks: TASKS.map((t) => ({ input: clean(t), output: checkTask(clean(t)) })),
  };
}

export { findQuestion };

// Ways of learning an idea: which an idea supports, how it stands with the chat evidence and its proof form,
// and which way the chooser offers. Spec: docs/specs/ways-1-engine.md, criteria F1 to F3, N1, N2, C1 to C8.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UNITS as CURRICULUM } from '../../engine/content/index.ts';
import type { Focus } from '../../engine/content/focus.ts';
import type { Concept, Question, Rehearsal, Unit, Way } from '../../engine/content/types.ts';
import { apply, initialState, type Event, type LearnerState } from '../../engine/learner/model.ts';
import { evidence } from '../../web/src/core/because.ts';
import { available, faultChecks, proofWay, proved, rebuildSource, recallChecks } from '../../web/src/core/forms.ts';
import { NOT_YET, setLearnerData, standing, type LearnerData } from '../../web/src/core/need.ts';
import { playEvent, type GameMeta } from '../../web/src/core/play.ts';
import { wayPath, wayRecord, waysFor } from '../../web/src/core/ways.ts';

// The rules are tested against a sample learner's data, so they hold whatever learner the checkout carries (the
// public one knows nothing about its learner; a personal overlay fills evidence.ts and focus.ts).
const FOCUS_SAMPLE: Focus[] = [
  { id: 'coding', title: 'Writing code by hand', match: /coding and DSA/i, statement: 'Hand-written coding and DSA: no evidence yet.', units: ['cd-foundations', 'cd-arrays', 'cd-linear', 'cd-trees-graphs', 'cd-dp', 'cd-practical'], concepts: [], except: ['cd-ai-assisted-round'], level: 0.2, cap: 0.5 },
  { id: 'design-format', title: 'System design in the interview\'s form', match: /Interview-format system design/i, statement: 'Interview-format system design: practice the framework on classic prompts.', units: ['sd-classics'], concepts: ['sd-delivery-framework', 'sd-estimation'], level: 0.3, cap: 0.5 },
  { id: 'delivery', title: 'Telling your stories', match: /Behavioral delivery/i, statement: 'Behavioral delivery: stories need structure and practice out loud.', units: ['bh-craft', 'bh-your-story', 'bh-stories', 'bh-hard'], concepts: [], level: 0.35, cap: 0.5 },
];
const focusOf = (conceptId: string, unitId: string) => FOCUS_SAMPLE.find((f) => !f.except?.includes(conceptId) && (f.concepts.includes(conceptId) || f.units.includes(unitId)));
const SAMPLE: LearnerData = {
  evidence: {
    'sd-load-balancing': { level: 0.2, anchor: 'Asks whether more servers would beat a bigger one as traffic grows.', gap: 'asks rather than states; no numbers given', said: 'would two small servers be better than one big one' },
    'sd-design-notifications': { level: 0.6, anchor: 'Delay alerts for dispatchers: one channel for urgent pages, another with a digest updated in place.', gap: null, said: 'page them for the urgent ones and keep one digest message updated' },
    'sd-caching': { level: 0.6, anchor: 'Shared carrier-lookup cache for the tracking API: shared by every request for the same carrier; per-shipment data kept out of it.', gap: null, said: 'The shipment status changes too often so that one should not be cached' },
  },
  focusOf,
  prior: { fault: 0.7, play: 0.65, tell: 0.6, recall: 0.6, call: 0.55, rebuild: 0.45, pick: 0.3 },
  basis: { fault: 'Sample: fault.', play: 'Sample: play.', tell: 'Sample: tell.', recall: 'Sample: recall.', call: 'Sample: call.', rebuild: 'Sample: rebuild.', pick: 'Sample: pick.' },
};
setLearnerData(SAMPLE);
const WAY_PRIOR = SAMPLE.prior;

const T0 = new Date(2026, 10, 14, 12).getTime();
const HOUR = 3600 * 1000;

const JAVA = [
  'public int maxProfit(int[] prices) {',
  '  int best = 0, low = Integer.MAX_VALUE;',
  '  for (int p : prices) {',
  '    low = Math.min(low, p);',
  '    best = Math.max(best, p - low);',
  '  }',
  '  return best;',
  '}',
].join('\n');
const C = ['int sum(int *xs, int n) {', '  int total = 0;', '  for (int i = 0; i < n; i++) {', '    total += xs[i];', '  }', '  return total;', '}'].join('\n');
const DIAGRAM = ['client ──▶ [ load balancer ]', '              │', '      ┌───────┴───────┐', '   server A        server B', '   (healthy)       (draining)'].join('\n');
const FOUR = ['int a = 1;', 'int b = 2;', 'int c = a + b;', 'return c;'].join('\n');

const opt = (text: string, correct = false) => ({ text, ...(correct ? { correct: true } : {}), why: 'because' });
const choice = (id: string, prompt: string, options = [opt('a', true), opt('b')]): Question => ({ id, kind: 'choice', level: 1, prompt, options });
const multi = (id: string): Question => ({ id, kind: 'multi', level: 2, prompt: 'Name the costs', options: [opt('a', true), opt('b', true), opt('c')] });
const script = (id: string): Rehearsal => ({ id, prompt: 'Tell me', seconds: 60, outline: ['one', 'two', 'three'], model: 'I did it.' });
const OPEN = [choice('o1', 'What does a hash map trade for speed?'), choice('o2', 'How long does a lookup take?')];

const idea = (id: string, extra: Partial<Concept> = {}): Concept => ({ id, title: id, hook: '', explain: { story: { body: ['x'] } }, checks: OPEN, ...extra });
const unit = (id: string, track: Unit['track'], concepts: Concept[]): Unit => ({ id, track, title: id, icon: 'U', blurb: '', concepts, boss: [] });
const game = (id: string, concepts: string[], pars = [3, 4]): GameMeta => ({
  id, title: id, track: 'coding', unit: 'u1', concepts, minutes: 5, levels: pars.map((par, i) => ({ id: `l${i}`, par, fair: par + 2 })),
});
const learn = (concept: string, way: Way, score: number): Event =>
  ({ type: 'learn', concept, title: concept, way, score, seconds: 60 });
const tutor = (skill: string, level: number, note = 'Tutor note.'): Event => ({ type: 'assess', skill, label: skill, level, note, source: 'tutor' });
const baseline = (skill: string, level: number, note = 'From the resume.'): Event => ({ type: 'baseline', version: 't', summary: 'Baseline', assessments: [{ skill, level, note }] });
const run = (events: Event[], s: LearnerState = initialState(), now = T0) => events.reduce((acc, e, i) => apply(acc, e, now + i), s);
const ways = (s: LearnerState, c: Concept, u: Unit, games: GameMeta[] = [], now = T0) => waysFor(s, c, u, games, now).options.map((o) => o.way);

// ---------- forms ----------

test('F1: rebuildSource takes the example code, else the precise code, never a diagram or a short block', () => {
  assert.equal(rebuildSource(idea('a', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: JAVA }, math: { body: ['x'], code: C } } })), JAVA);
  assert.equal(rebuildSource(idea('b', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: DIAGRAM }, math: { body: ['x'], code: C } } })), C);
  assert.equal(rebuildSource(idea('c', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: DIAGRAM } } })), null);
  assert.equal(rebuildSource(idea('d', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: FOUR } } })), null);
  assert.equal(rebuildSource(idea('e', { explain: { story: { body: ['x'] }, visual: { body: ['x'], code: JAVA } } })), null);
  // Four lines of code and a comment: the comment does not count toward the five.
  const commented = ['// add them up', FOUR].join('\n');
  assert.equal(rebuildSource(idea('f', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: commented } } })), null);
  // Over the real curriculum, every idea with code to rebuild has a task for it (content tests), and there are many.
  assert.ok(CURRICULUM.flatMap((u) => u.concepts).filter((c) => rebuildSource(c) !== null).length >= 60);
});

test('F2: recallChecks drops "Which" prompts and multi checks; available follows the table', () => {
  const checks = [choice('q1', 'Which of these is a heap?'), multi('q2'), ...OPEN, choice('q5', 'What is it?', [opt('a', true), opt('b', true)])];
  assert.deepEqual(recallChecks(idea('a', { checks })).map((q) => q.id), ['o1', 'o2']);
  // Fault keeps the "Which" prompt (the options stay in view) but not multi checks or two right answers.
  assert.deepEqual(faultChecks(idea('a', { checks })).map((q) => q.id), ['q1', 'o1', 'o2']);
  // Nothing but one option question: only answering questions.
  assert.deepEqual(available(idea('bare', { checks: [choice('x', 'Which one?')] }), []), ['pick']);
  // Two open questions with one right answer each: fault, recall, pick.
  assert.deepEqual(available(idea('open'), []), ['fault', 'recall', 'pick']);
  // A game teaching it, with no level that has a par: play but not call.
  assert.deepEqual(available(idea('g'), [game('g0', ['g'], [0, 0])]), ['play', 'fault', 'recall', 'pick']);
  // A level with a par: call too. A game for another idea counts for nothing.
  assert.deepEqual(available(idea('g'), [game('g1', ['g'])]), ['play', 'call', 'fault', 'recall', 'pick']);
  assert.deepEqual(available(idea('g'), [game('g2', ['other'])]), ['fault', 'recall', 'pick']);
  // Code and a script: rebuild and tell.
  const full = idea('f', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: JAVA } }, rehearse: [script('r1')] });
  assert.deepEqual(available(full, []), ['rebuild', 'fault', 'recall', 'pick', 'tell']);
  // Which-prompts only: fault but not recall.
  assert.deepEqual(available(idea('w', { checks: [choice('a', 'Which is it?'), choice('b', 'Select the one')] }), []), ['fault', 'pick']);
});

test('F3: proofWay picks the first proof form the idea supports, and null outside every gap', () => {
  const code = idea('cd-x', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: JAVA } } });
  const plain = idea('cd-y');
  const told = idea('bh-x', { rehearse: [script('r1')] });
  assert.equal(proofWay(code, focusOf('cd-x', 'cd-arrays') ?? null), 'rebuild');
  assert.equal(proofWay(plain, focusOf('cd-y', 'cd-arrays') ?? null), 'recall');
  assert.equal(proofWay(told, focusOf('bh-x', 'bh-craft') ?? null), 'tell');
  assert.equal(proofWay(code, focusOf('cd-x', 'u-none') ?? null), null);
  assert.equal(proved(initialState(), code, null), false);
});

// ---------- standing ----------

const NOTIFY = idea('sd-design-notifications');
const CLASSICS = unit('sd-classics', 'system-design', [NOTIFY]);
const LB = idea('sd-load-balancing');
const CACHE = idea('sd-caching');
const BLOCKS = unit('sd-blocks', 'system-design', [LB, CACHE]);
const ARR = idea('cd-arr', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: JAVA } } });
const ARRAYS = unit('cd-arrays', 'coding', [ARR]);
const PLAIN = idea('p1');
const U1 = unit('u1', 'coding', [PLAIN]);

test('N1 rule 5: a chat row alone gives basis chats, its level capped inside a gap, the gap as the note', () => {
  const s = initialState();
  const lb = standing(s, LB, BLOCKS);
  assert.deepEqual([lb.basis, lb.known, lb.note], ['chats', 0.2, 'asks rather than states; no numbers given']);
  const n = standing(s, NOTIFY, CLASSICS);
  assert.equal(n.basis, 'chats');
  assert.equal(n.known, 0.5); // 0.6 in the messages, held to the design-format cap
  assert.equal(n.note, 'Delay alerts for dispatchers: one channel for urgent pages, another with a digest updated in place.');
});

test('N1 rule 4: the starting assessment and a chat row both speak, and the lower counts', () => {
  const low = standing(run([baseline('sd-caching', 0.4, 'Low in resume.')]), CACHE, BLOCKS);
  assert.deepEqual([low.basis, low.known, low.note], ['baseline', 0.4, 'Low in resume.']);
  const high = standing(run([baseline('sd-caching', 0.9)]), CACHE, BLOCKS);
  assert.deepEqual([high.basis, high.known], ['baseline', 0.6]);
});

test('N1 rule 3: a tutor assessment beats the baseline and the chats; anchor, gap and said are filled whatever the basis', () => {
  const st = standing(run([baseline('sd-caching', 0.4), tutor('sd-caching', 0.75, 'Explained it well.')]), CACHE, BLOCKS);
  assert.deepEqual([st.basis, st.known, st.note], ['tutor', 0.75, 'Explained it well.']);
  assert.match(st.anchor ?? '', /^Shared carrier-lookup cache/);
  assert.equal(st.gap, null);
  assert.match(st.said ?? '', /^The shipment status/);
  const none = standing(initialState(), PLAIN, U1);
  assert.deepEqual([none.anchor, none.gap, none.said], [null, null, null]);
});

test('N1 rule 6, 7, 8: baseline alone (capped in a gap), the gap itself, then the track', () => {
  const b = standing(run([baseline('p1', 0.8)]), PLAIN, U1);
  assert.deepEqual([b.basis, b.known], ['baseline', 0.8]);
  const capped = standing(run([baseline('cd-arr', 0.8)]), ARR, ARRAYS);
  assert.deepEqual([capped.basis, capped.known], ['baseline', 0.5]);
  const gap = standing(initialState(), ARR, ARRAYS);
  assert.deepEqual([gap.basis, gap.known, gap.note], ['gap', 0.2, null]);
  const track = standing(run([tutor('coding', 0.9)]), PLAIN, U1);
  assert.deepEqual([track.basis, track.known], ['track', 0.55]);
});

test('N1 rule 2: a failed session on an idea a tutor rated 0.9 gives basis tried at 0.58', () => {
  const s = run([tutor('p1', 0.9, 'Knows it.'), learn('p1', 'fault', 0.3)]);
  const st = standing(s, PLAIN, U1);
  assert.deepEqual([st.basis, st.known, st.note, st.slipped], ['tried', NOT_YET, 'Knows it.', true]);
  assert.equal(NOT_YET, 0.58);
});

test('N1 rule 1: a completed idea in cd-arrays is held at 0.58 until rebuilt at 0.8, and a slip holds it again', () => {
  let s = run([{ type: 'conceptDone', conceptId: 'cd-arr', title: 'Arr', accuracy: 1 }]);
  let st = standing(s, ARR, ARRAYS);
  assert.equal(st.basis, 'played');
  assert.deepEqual(st.proof, { way: 'rebuild', done: false });
  assert.ok(st.known <= NOT_YET);
  s = apply(s, learn('cd-arr', 'rebuild', 0.9), T0 + HOUR);
  st = standing(s, ARR, ARRAYS);
  assert.deepEqual(st.proof, { way: 'rebuild', done: true });
  assert.ok(st.known > NOT_YET, String(st.known));
  s = apply(s, learn('cd-arr', 'recall', 0.2), T0 + 2 * HOUR);
  st = standing(s, ARR, ARRAYS);
  assert.deepEqual([st.basis, st.slipped], ['played', true]);
  assert.ok(st.known <= NOT_YET);
  // Outside a gap a completed idea is not held.
  const free = standing(run([{ type: 'conceptDone', conceptId: 'p1', title: 'P', accuracy: 1 }]), PLAIN, U1);
  assert.equal(free.proof, null);
  assert.ok(free.known > NOT_YET);
});

test('N2: evidence() gives the six new sentences', () => {
  const s0 = initialState();
  assert.equal(evidence(standing(s0, LB, BLOCKS), []), 'Missing in your messages: Asks rather than states; no numbers given.');
  assert.equal(evidence(standing(s0, NOTIFY, CLASSICS), []), 'In your own work: Delay alerts for dispatchers: one channel for urgent pages, another with a digest updated in place.');
  // Without a gap the anchor is cut to its first sentence, unless full.
  const cache = { ...standing(s0, CACHE, BLOCKS), basis: 'chats' as const };
  assert.equal(evidence(cache, []), 'In your own work: Shared carrier-lookup cache for the tracking API: shared by every request for the same carrier.');
  assert.equal(evidence(cache, [], true), `In your own work: ${cache.anchor}`);
  assert.equal(evidence(standing(run([learn('p1', 'fault', 0.3)]), PLAIN, U1), []), 'Tried here, and it did not hold yet.');
  const done = run([{ type: 'conceptDone', conceptId: 'p1', title: 'P', accuracy: 1 }]);
  assert.equal(evidence(standing(apply(done, learn('p1', 'recall', 0.2), T0 + HOUR), PLAIN, U1), []), 'Shown here before. The last try did not hold.');
  const arr = run([{ type: 'conceptDone', conceptId: 'cd-arr', title: 'Arr', accuracy: 1 }]);
  assert.equal(evidence(standing(arr, ARR, ARRAYS), []), 'Worked here. It counts as yours once you rebuild its code without help.');
  assert.equal(evidence(standing(done, PLAIN, U1), []), 'Shown here, in play and in answers.');
});

// ---------- the chooser ----------

test('C1: a new, lacking idea with a game starts with play, then fault and call', () => {
  const plan = waysFor(initialState(), PLAIN, U1, [game('g1', ['p1'])], T0);
  assert.equal(plan.stage, 'new');
  assert.deepEqual(plan.options.map((o) => o.way), ['play', 'fault', 'call']);
  assert.equal(plan.why, 'New to you, so it starts with doing.');
  // Had, by the evidence: the proof form leads.
  const had = waysFor(run([baseline('cd-arr', 0.9)]), ARR, unit('u-free', 'coding', [ARR]), [], T0);
  assert.equal(had.why, 'Your history says you have this. One unaided try settles it.');
  assert.deepEqual(had.options.map((o) => o.way), ['recall', 'rebuild']);
});

test('C2: a new, shaky idea with no game starts with a test: fault, recall, pick', () => {
  const plan = waysFor(run([tutor('p1', 0.5)]), PLAIN, U1, [], T0);
  assert.equal(plan.stage, 'new');
  assert.deepEqual(plan.options.map((o) => o.way), ['fault', 'recall', 'pick']);
  assert.equal(plan.why, 'Half known, so it starts with a test, not an explanation.');
});

test('C3: after a failed rebuild the idea steps down and rebuild is not offered', () => {
  const plan = waysFor(run([learn('cd-arr', 'rebuild', 0.3)]), ARR, ARRAYS, [], T0 + HOUR);
  assert.equal(plan.stage, 'down');
  assert.equal(plan.options.some((o) => o.way === 'rebuild'), false);
  assert.deepEqual(plan.options.map((o) => o.way), ['fault', 'pick']);
  assert.equal(plan.why, 'Last time it did not hold: 30% when rebuilding the code. A step down, with the notes first.');
});

test('C4: a completed, unproved idea in cd-arrays leads with rebuild; after a rebuild at 0.7 rebuild is second', () => {
  const s = run([{ type: 'conceptDone', conceptId: 'cd-arr', title: 'Arr', accuracy: 1 }]);
  const plan = waysFor(s, ARR, ARRAYS, [], T0 + HOUR);
  assert.equal(plan.stage, 'prove');
  assert.equal(plan.options[0].way, 'rebuild');
  assert.equal(plan.why, 'Writing code by hand is one of your stated gaps. It counts as yours once you rebuild its code without help.');
  const again = waysFor(apply(s, learn('cd-arr', 'rebuild', 0.7), T0 + HOUR), ARR, ARRAYS, [], T0 + 2 * HOUR);
  assert.equal(again.stage, 'prove');
  assert.equal(again.options[1].way, 'rebuild');
  assert.notEqual(again.options[0].way, 'rebuild');
});

test('C5: a proved idea comes back by another way, never by option questions while another way exists', () => {
  const s = run([learn('cd-arr', 'rebuild', 0.9)]);
  const plan = waysFor(s, ARR, ARRAYS, [], T0 + 3 * 86_400_000);
  assert.equal(plan.stage, 'return');
  assert.notEqual(plan.options[0].way, 'rebuild');
  assert.equal(plan.options.some((o) => o.way === 'pick'), false);
  assert.equal(plan.why, 'Due to come back. Last time was rebuilding the code, so this time is a different way.');
  // Only option questions available: they are offered.
  const bare = idea('bare', { checks: [choice('x', 'Which one?')] });
  const only = waysFor(run([learn('bare', 'fault', 0.9)]), bare, unit('u1', 'coding', [bare]), [], T0 + HOUR);
  assert.deepEqual(only.options.map((o) => o.way), ['pick']);
});

test('C6: three returns after finding the fault replace its guess, and it then ranks below play', () => {
  const s = initialState();
  const tried: LearnerState = { ...run([tutor('p1', 0.5)]), ways: { ...s.ways, fault: { n: 3, sum: 1.2, laterN: 3, laterSum: 1.2 } } };
  // An idea with a game (no par, so no call) and only "Which" questions (so no recall): play, fault, pick.
  const which = idea('p1', { checks: [choice('a', 'Which is it?'), choice('b', 'Which one fails?')] });
  const plan = waysFor(tried, which, U1, [game('g1', ['p1'], [0])], T0);
  const order = plan.options.map((o) => o.way);
  const fault = plan.options.find((o) => o.way === 'fault');
  assert.ok(fault, order.join());
  assert.equal(fault.because, 'After finding the fault, ideas have come back at 40% on average, over 3 returns.');
  assert.ok(order.indexOf('play') < order.indexOf('fault'), order.join());
  const play = plan.options.find((o) => o.way === 'play');
  assert.equal(play?.because, 'Sample: play.');
});

test('C7: wayPath opens each way where it lives', () => {
  const told = idea('t1', { explain: { story: { body: ['x'] }, example: { body: ['x'], code: JAVA } }, rehearse: [script('r1'), script('r2'), script('r3')] });
  const u = unit('u1', 'coding', [told]);
  const gA = game('gA', ['t1']);
  const gB = game('gB', ['t1']);
  const gC = game('gC', ['t1'], [0]);
  let s = initialState();
  for (const l of gA.levels) s = apply(s, playEvent(s, gA, l, l.par, 10, true), T0);
  assert.equal(wayPath(s, 'play', told, u, [gA, gB], T0), '/game/gB');
  assert.equal(wayPath(s, 'call', told, u, [gA, gB], T0), '/game/gB/call');
  // Among games with a par only gA is left: finished, it is still the first such.
  assert.equal(wayPath(s, 'call', told, u, [gA, gC], T0), '/game/gA/call');
  assert.equal(wayPath(s, 'play', told, u, [gA], T0), '/game/gA');
  for (const w of ['rebuild', 'fault', 'recall'] as const) assert.equal(wayPath(s, w, told, u, [], T0), `/learn/t1/${w}`);
  assert.equal(wayPath(s, 'pick', told, u, [], T0), '/play/coding/u1/t1/check');
  // Scripts: the due one first, else the first never said, else the first.
  const rh = (id: string): Event => ({ type: 'rehearse', id, prompt: 'p', hit: 3, total: 3, seconds: 30 });
  let r = run([rh('r1'), rh('r2')]);
  assert.equal(wayPath(r, 'tell', told, u, [], T0 + HOUR), '/speak/r3');
  r = apply(r, { type: 'rehearse', id: 'r2', prompt: 'p', hit: 0, total: 3, seconds: 30 }, T0 + HOUR);
  assert.equal(wayPath(r, 'tell', told, u, [], T0 + 2 * HOUR), '/speak/r2');
  r = apply(r, rh('r3'), T0 + 2 * HOUR);
  r = apply(r, rh('r2'), T0 + 2 * HOUR);
  assert.equal(wayPath(r, 'tell', told, u, [], T0 + 2 * HOUR + 1), '/speak/r1');
  // A way the idea does not support opens its sheet.
  assert.equal(wayPath(s, 'play', told, u, [], T0), '/play/coding/u1/t1');
  assert.equal(wayPath(s, 'tell', PLAIN, U1, [], T0), '/play/coding/u1/p1');
});

test('C8: over the real curriculum the chooser always offers one to three ways, all available', () => {
  const states: LearnerState[] = [initialState()];
  let n = 0;
  for (const u of CURRICULUM) {
    for (const c of u.concepts) {
      const one = [game('fixture', [c.id])];
      for (const games of [[] as GameMeta[], one]) {
        const can = available(c, games);
        const after = [initialState(), apply(initialState(), learn(c.id, 'pick', 0.2), T0), apply(initialState(), learn(c.id, can[0], 0.9), T0)];
        for (const s of [...states, ...after]) {
          const plan = waysFor(s, c, u, games, T0 + 2 * 86_400_000);
          assert.ok(plan.options.length >= 1 && plan.options.length <= 3, `${c.id}: ${plan.options.length}`);
          for (const o of plan.options) assert.ok(can.includes(o.way), `${c.id}: ${o.way} not in ${can.join()}`);
          n++;
        }
      }
    }
  }
  assert.ok(n > 1000);
});

// ---------- Progress (docs/specs/ways-3-surfaces.md, X5) ----------

test('X5: wayRecord starts at the guess with no mean, and three returns give their mean and a shrunk value', () => {
  const fresh = initialState();
  for (const w of ['play', 'call', 'rebuild', 'fault', 'recall', 'pick', 'tell'] as Way[]) {
    assert.deepEqual(wayRecord(fresh, w), { n: 0, laterN: 0, mean: null, shrunk: WAY_PRIOR[w] });
  }
  const s: LearnerState = { ...fresh, ways: { ...fresh.ways, fault: { n: 5, sum: 3, laterN: 3, laterSum: 1.2 } } };
  const r = wayRecord(s, 'fault');
  assert.equal(r.n, 5);
  assert.equal(r.laterN, 3);
  assert.ok(r.mean !== null && Math.abs(r.mean - 0.4) < 1e-9);
  assert.ok(Math.abs(r.shrunk - 0.5714) < 0.0005);
  // Two returns are not yet a mean.
  assert.equal(wayRecord({ ...fresh, ways: { ...fresh.ways, fault: { n: 2, sum: 1, laterN: 2, laterSum: 0.8 } } }, 'fault').mean, null);
});

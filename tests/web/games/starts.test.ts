import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/starts/index.ts';
import { beads, build, cheapestAnswer, child, compare, endsBelow, find, growPar, growStart, growStep, layout, matches, path, visitable, wildPar, type GrowState, type Tree } from '../../../web/src/games/starts/logic.ts';

const level = (id: string) => game.levels.find((l) => l.id === id)!;

test('starts: building the tree keeps every shared beginning once', () => {
  const t = build(['CAT', 'CAR', 'CARD', 'DOG']);
  assert.equal(beads(t), 8);
  assert.deepEqual(t.slice(1).map((n) => n.letter).join(''), 'CATRDDOG');
  assert.deepEqual(['CAT', 'CAR', 'CARD', 'DOG'].map((w) => t[find(t, w)].end), [true, true, true, true]);
  assert.equal(t[find(t, 'CA')].end, false);
});

test('starts: level 1 par is the fewest beads grown, by breadth-first search', () => {
  const l = level('grow');
  assert.equal(l.setup.mode, 'grow');
  const words = (l.setup as { words: string[] }).words;
  assert.deepEqual(words, ['CAT', 'CAR', 'CARD', 'DOG']);
  assert.equal(growPar(words), 8);
  assert.equal(l.par, 8);
  assert.equal(l.fair, 10);
});

test('starts: level 1 rules: follow is free, grow costs 1, a wrong follow or a needless grow is refused for 1', () => {
  const words = ['CAT', 'CAR', 'CARD', 'DOG'];
  let s: GrowState = growStart();
  let cost = 0;
  const go = (m: Parameters<typeof growStep>[2]) => {
    const r = growStep(words, s, m);
    cost += r.cost;
    if (!r.refused) s = r.state;
    return r;
  };
  for (let i = 0; i < 3; i++) assert.equal(go({ kind: 'grow' }).refused, false);
  assert.equal(cost, 3);
  // CAR: C already there, so growing it is refused and paid for.
  const before = s;
  assert.equal(go({ kind: 'grow' }).refused, true);
  assert.equal(cost, 4);
  assert.equal(s, before);
  go({ kind: 'follow', to: child(s.tree, 0, 'C') });
  // Following T when the next letter is A... here A is the only child, so try following T from A later.
  go({ kind: 'follow', to: child(s.tree, s.cursor, 'A') });
  const t = child(s.tree, s.cursor, 'T');
  assert.equal(go({ kind: 'follow', to: t }).refused, true);
  assert.equal(cost, 5);
  assert.equal(go({ kind: 'grow' }).refused, false);
  assert.equal(cost, 6);
  assert.equal(s.word, 2);
  assert.equal(s.tree[find(s.tree, 'CAR')].end, true);
});

test('starts: following wherever possible ends at par', () => {
  const words = ['CAT', 'CAR', 'CARD', 'DOG'];
  let s = growStart();
  let cost = 0;
  let done = false;
  while (!done) {
    const next = words[s.word][s.letter];
    const c = child(s.tree, s.cursor, next);
    const r = growStep(words, s, c >= 0 ? { kind: 'follow', to: c } : { kind: 'grow' });
    assert.equal(r.refused, false);
    cost += r.cost;
    s = r.state;
    done = r.done;
  }
  assert.equal(cost, 8);
  assert.equal(beads(s.tree), 8);
});

test('starts: level 2 par is the sum of the prefix lengths, and the search over both routes agrees', () => {
  const l = level('prefix');
  const { words, questions } = l.setup as { words: string[]; questions: { text: string; prefix: string }[] };
  assert.deepEqual(words, ['CAT', 'CAR', 'CARD', 'CARE', 'CART', 'DO', 'DOG', 'DOT']);
  assert.deepEqual(questions.map((q) => q.text), ['How many words start with CA?', 'How many words start with DO?', 'How many words start with CAR?']);
  const t = build(words);
  const sum = questions.reduce((s, q) => s + q.prefix.length, 0);
  const searched = questions.reduce((s, q) => {
    const c = cheapestAnswer(t, words, q.prefix);
    assert.ok(c.tree < c.list, q.prefix);
    return s + Math.min(c.tree, c.list);
  }, 0);
  assert.equal(sum, 7);
  assert.equal(searched, 7);
  assert.equal(l.par, 7);
  assert.equal(l.fair, 10);
  // The spec says 4, 3 and 4; CAT, CAR, CARD, CARE and CART are five words that start with CA.
  assert.deepEqual(questions.map((q) => endsBelow(t, find(t, q.prefix))), [5, 3, 4]);
  // Six leaves: T, D, E, T, G, T.
  assert.equal(layout(t).leaves, 6);
});

test('starts: testing a word compares letters until the first difference or the whole prefix', () => {
  assert.deepEqual(compare('CAT', 'CA'), { compared: 2, fits: true });
  assert.deepEqual(compare('DOG', 'CA'), { compared: 1, fits: false });
  assert.deepEqual(compare('CAT', 'CAR'), { compared: 3, fits: false });
  assert.deepEqual(compare('CARD', 'CAR'), { compared: 3, fits: true });
});

test('starts: level 3 par is the question lengths with correct marks, and a missing mark on DO costs 2', () => {
  const l = level('ends');
  const { words, questions } = l.setup as { words: string[]; questions: { text: string; word: string }[] };
  assert.deepEqual(words, ['DO', 'DOG', 'DOT', 'CAR', 'CARD']);
  assert.deepEqual(questions.map((q) => q.text), ['Is CAR a word?', 'Is CA a word?', 'Is DO a word?']);
  const bare = build(words, false);
  assert.equal(bare.filter((n) => n.end).length, 0);
  const marked = (t: Tree, which: string[]) => t.map((n) => ({ ...n, end: n.id > 0 && which.includes(path(t, n.id)) }));
  const answer = (t: Tree) => questions.reduce((cost, q) => cost + q.word.length + (t[find(t, q.word)].end !== words.includes(q.word) ? 2 : 0), 0);
  // Correct marks: O of DO, G, T, R, D.
  const right = marked(bare, words);
  assert.deepEqual(right.filter((n) => n.end).map((n) => n.letter).sort(), ['D', 'G', 'O', 'R', 'T']);
  assert.equal(answer(right), 7);
  assert.equal(l.par, 7);
  assert.equal(l.fair, 9);
  assert.equal(answer(marked(bare, ['DOG', 'DOT', 'CAR', 'CARD'])), 9);
});

test('starts: level 4 par is the fewest visits that reach both matches, by search over visiting orders', () => {
  const l = level('wild');
  const { words, pattern } = l.setup as { words: string[]; pattern: string };
  const t = build(words);
  assert.deepEqual(matches(t, pattern).map((id) => path(t, id)).sort(), ['CAT', 'COT']);
  assert.equal(wildPar(t, pattern), 5);
  assert.equal(l.par, 5);
  assert.equal(l.fair, 7);
  // Only the root's children are open at first; a visited bead opens its own.
  assert.deepEqual(visitable(t, []).map((id) => t[id].letter).sort(), ['B', 'C', 'D']);
  const c = find(t, 'C');
  assert.deepEqual(visitable(t, [c]).map((id) => t[id].letter).sort(), ['A', 'B', 'D', 'O', 'U']);
});

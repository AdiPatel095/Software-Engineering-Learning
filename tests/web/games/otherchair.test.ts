import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/otherchair/index.ts';
import { cost, differs, key, MARKS, next, notes, start, tap, type Mark } from '../../../web/src/games/otherchair/logic.ts';

test('otherchair: a tap gives a note, a second a flag, a third clears', () => {
  assert.equal(next('none'), 'note');
  assert.equal(next('note'), 'flag');
  assert.equal(next('flag'), 'none');
  let pad = start(3);
  pad = tap(pad, 1);
  assert.deepEqual(pad, ['none', 'note', 'none']);
  assert.equal(notes(pad), 1);
  pad = tap(tap(pad, 1), 1);
  assert.deepEqual(pad, start(3));
});

// Every way of marking a level: three choices a sentence.
function* markings(n: number): Generator<Mark[]> {
  const total = 3 ** n;
  for (let code = 0; code < total; code++) {
    const pad: Mark[] = [];
    for (let i = 0, c = code; i < n; i++, c = Math.floor(c / 3)) pad.push(MARKS[c % 3]);
    yield pad;
  }
}

test('otherchair: on every level the par is the fewest differences any marking can have, and one marking reaches it', () => {
  for (const level of game.levels) {
    const { answer } = level.setup;
    let best = Infinity;
    let ways = 0;
    for (const pad of markings(answer.length)) {
      const c = cost(pad, answer);
      if (c < best) {
        best = c;
        ways = 1;
      } else if (c === best) ways++;
    }
    assert.equal(best, level.par, `${level.id}: the fewest differences`);
    assert.equal(ways, 1, `${level.id}: only the bar raiser's own marking is at par`);
    assert.equal(level.fair, 2, level.id);
  }
});

test('otherchair: the bar raiser\'s pad can be tapped out, and costs nothing', () => {
  for (const level of game.levels) {
    const { answer } = level.setup;
    let pad = start(answer.length);
    answer.forEach((s, i) => {
      for (let taps = MARKS.indexOf(s.mark); taps > 0; taps--) pad = tap(pad, i);
    });
    assert.deepEqual(pad, key(answer), level.id);
    assert.equal(cost(pad, answer), 0, level.id);
    assert.ok(differs(pad, answer).every((d) => !d), level.id);
  }
});

test('otherchair: no level falls to a rule of thumb', () => {
  for (const level of game.levels) {
    const { answer } = level.setup;
    const everything: Mark[] = answer.map(() => 'note');
    const firstPerson: Mark[] = answer.map((s) => (/\bI\b/.test(s.text) ? 'note' : 'none'));
    assert.ok(cost(start(answer.length), answer) > level.fair, `${level.id}: an empty pad`);
    assert.ok(cost(everything, answer) > level.fair, `${level.id}: a note for every sentence`);
    assert.ok(cost(firstPerson, answer) >= 1, `${level.id}: a note for every sentence that says "I"`);
  }
});

test('otherchair: every answer has all three kinds of sentence, and words that fit the board', () => {
  const bad = /[·→←!]|[\u{1F300}-\u{1FAFF}]/u;
  for (const level of game.levels) {
    const { answer, question, rubric, sheet } = level.setup;
    assert.ok(answer.length >= 6 && answer.length <= 9, `${level.id}: ${answer.length} sentences`);
    for (const m of MARKS) assert.ok(answer.some((s) => s.mark === m), `${level.id}: no sentence marked ${m}`);
    assert.ok(notes(key(answer)) >= 3, `${level.id}: at least three notes`);
    for (const s of answer) {
      assert.ok(s.text.length <= 110, `${level.id}: "${s.text}" is too long for a phone`);
      assert.ok(/[.?]$/.test(s.text), `${level.id}: "${s.text}" is a whole sentence`);
      assert.ok(s.pad.trim() && s.pad.length <= 40, `${level.id}: pad line "${s.pad}"`);
      assert.ok(!bad.test(s.text) && !bad.test(s.pad), `${level.id}: "${s.text}"`);
    }
    for (const w of [question, rubric, sheet ?? '']) assert.ok(!bad.test(w), `${level.id}: "${w}"`);
  }
});

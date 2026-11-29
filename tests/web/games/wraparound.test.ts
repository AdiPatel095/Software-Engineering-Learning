import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/wraparound/index.ts';
import { costOf, crossesSeam, floorMod, rem, sameBoxed, tickOf, travel, truncDiv, wrapByte, wrapInt, type Answer } from '../../../web/src/games/wraparound/logic.ts';

test('wraparound: bytes and ints wrap round their ring', () => {
  assert.equal(wrapByte(127 + 1), -128);
  assert.equal(wrapByte(-128 - 1), 127);
  assert.equal(wrapInt(2147483647 + 1), -2147483648);
  assert.equal(wrapInt(-2147483648 - 1), 2147483647);
  assert.equal(wrapInt(1500000000 + 2000000000), -794967296);
});

test('wraparound: division cuts toward zero, % keeps the sign of its left side, floorMod does not', () => {
  assert.deepEqual([truncDiv(7, 2), rem(7, 2), floorMod(7, 2)], [3, 1, 1]);
  assert.deepEqual([truncDiv(-7, 2), rem(-7, 2), floorMod(-7, 2)], [-3, -1, 1]);
  assert.deepEqual([truncDiv(-7, 3), rem(-7, 3), floorMod(-7, 3)], [-2, -1, 2]);
});

test('wraparound: boxed Integers share an object only from -128 to 127', () => {
  assert.equal(sameBoxed(127, 127), true);
  assert.equal(sameBoxed(128, 128), false);
  assert.equal(sameBoxed(-128, -128), true);
  assert.equal(sameBoxed(-129, -129), false);
});

const expected: Record<string, (number | boolean)[]> = {
  byte: [127, -128, -28],
  mid: [-794967296, -397483648, 1750000000],
  small: [3, -3, -1, 2],
  strings: [true, false, true],
  boxes: [true, false, true],
};

test('wraparound: every asked line gives the result the spec states, and it is one of the ticks', () => {
  assert.deepEqual(game.levels.map((l) => l.id), ['byte', 'mid', 'small', 'strings', 'boxes']);
  for (const l of game.levels) {
    const asked = l.setup.lines.filter((x) => x.ask);
    assert.deepEqual(asked.map((x) => x.result), expected[l.id], l.id);
    for (const x of asked) {
      if (x.ask === 'value') assert.ok(tickOf(l.setup.ticks, x.result as number) >= 0, `${l.id}: ${x.code}`);
      else assert.equal(typeof x.result, 'boolean');
    }
    assert.equal(l.par, 0);
    assert.equal(l.fair, 1);
  }
});

test('wraparound: the ticks are the spec\'s, smallest to largest', () => {
  const [byte, mid, small] = game.levels;
  assert.deepEqual(byte.setup.ticks.map((t) => t.label), ['−128', '−100', '−28', '0', '28', '100', '127']);
  assert.deepEqual(mid.setup.ticks.map((t) => t.value), [-2147483648, -794967296, -397483648, 0, 1500000000, 1750000000, 2147483647]);
  assert.deepEqual(small.setup.ticks.map((t) => t.value), [-4, -3, -2, -1, 0, 1, 2, 3]);
  for (const l of game.levels) {
    const v = l.setup.ticks.map((t) => t.value);
    assert.deepEqual(v, [...v].sort((a, b) => a - b), l.id);
  }
});

test('wraparound: right answers cost nothing, one wrong answer costs exactly one', () => {
  for (const l of game.levels) {
    const lines = l.setup.lines;
    const right: Answer[] = lines.map((x) => (x.ask ? (x.result as number | boolean) : null));
    assert.equal(costOf(lines, right), 0, l.id);
    lines.forEach((x, i) => {
      if (!x.ask) return;
      const wrong = [...right];
      wrong[i] = x.ask === 'truth' ? !x.result : l.setup.ticks.find((t) => t.value !== x.result)!.value;
      assert.equal(costOf(lines, wrong), 1, `${l.id}: ${x.code}`);
    });
  }
});

test('wraparound: the value bead crosses the seam on b += 1 and on lo + hi, and nowhere else', () => {
  const [byte, mid] = game.levels;
  assert.deepEqual(byte.setup.lines.map((x) => crossesSeam(byte.setup.ticks, x)), [false, false, true, false]);
  assert.deepEqual(mid.setup.lines.map((x) => crossesSeam(mid.setup.ticks, x)), [false, true, false, false]);
  // 127 + 1: one place clockwise, through the seam to -128.
  assert.equal(travel(byte.setup.ticks, 6, byte.setup.lines[2]), 1);
  // 1.5 bn + 2 bn: clockwise past max, through the seam, round to -0.79 bn.
  assert.equal(travel(mid.setup.ticks, 4, mid.setup.lines[1]), 4);
  // -128 + 100: clockwise, without crossing.
  assert.equal(travel(byte.setup.ticks, 0, byte.setup.lines[3]), 2);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rng } from '../../../web/src/games/kit/rng.ts';
import game from '../../../web/src/games/shorten/index.ts';
import { base62, BLOCK, cheapest, cost, fewest, fullIn, inWords, LOST, naive, play, reaches, serve, space, start, STORED, WAYS, type Script, type Setup, type State, type Way } from '../../../web/src/games/shorten/logic.ts';

const byId = (id: string) => game.levels.find((l) => l.id === id)!;
const issues = game.levels.filter((l) => l.setup.mode === 'issue') as (typeof game.levels[number] & { setup: Extract<Setup, { mode: 'issue' }> })[];

/** The least cost over every line of choices, walked depth first so that lines share their beginnings. */
function leastOverAll(script: Script): { least: number; lines: number } {
  let least = Infinity;
  let lines = 0;
  const walk = (s: State) => {
    if (s.at >= script.requests.length) {
      lines++;
      least = Math.min(least, cost(s));
      return;
    }
    for (const way of WAYS) walk(serve(script, s, way).state);
  };
  walk(start());
  return { least, lines };
}

test('shorten: the four issue levels have twelve links each', () => {
  assert.deepEqual(issues.map((l) => l.id), ['blocks', 'outage', 'restart', 'launch']);
  for (const l of issues) assert.equal(l.setup.script.requests.length, 12, l.id);
});

test('shorten: par of each issue level is the least cost over all 3^12 lines of choices', () => {
  const expected: Record<string, number> = { blocks: 3, outage: 3, restart: 4, launch: 8 };
  for (const l of issues) {
    const { least, lines } = leastOverAll(l.setup.script);
    assert.equal(lines, 3 ** 12, l.id);
    const best = cheapest(l.setup.script);
    assert.equal(least, best.cost, `${l.id}: cheapest() finds the least`);
    assert.equal(cost(play(l.setup.script, best.ways)), best.cost, `${l.id}: the line cheapest() gives costs what it says`);
    assert.equal(l.par, least, `${l.id}: par`);
    assert.equal(least, expected[l.id], `${l.id}: expected par`);
  }
});

test('shorten: fair is the naive line, launch is 12, and par is never above fair', () => {
  for (const id of ['blocks', 'outage', 'restart']) {
    const l = byId(id);
    assert.ok(l.setup.mode === 'issue');
    assert.equal(l.fair, cost(play(l.setup.script, naive(l.setup.script))), id);
  }
  assert.equal(byId('launch').fair, 12);
  for (const l of game.levels) assert.ok(l.par <= l.fair, l.id);
});

test('shorten: what each way costs', () => {
  const one: Script = { requests: [0] };
  // A random code: the check, then the collision.
  const random = serve(one, start(), 'random');
  assert.equal(random.state.trips, 2);
  assert.equal(cost(random.state), 2);
  assert.equal(random.happened.kind, 'random');
  // Asking the counter: one trip.
  const asked = serve(one, start(), 'counter');
  assert.equal(asked.state.trips, 1);
  assert.equal(asked.state.issued[0].number, STORED + 1);
  // Asking while it is down: no trip, and the link is lost.
  const down: Script = { requests: [0], down: [0, 1] };
  const lost = serve(down, start(), 'counter');
  assert.equal(lost.happened.kind, 'lost');
  assert.equal(lost.state.trips, 0);
  assert.equal(lost.state.lost, 1);
  assert.equal(cost(lost.state), LOST);
  assert.equal(lost.state.issued[0].code, null);
  // Taking a block while it is down is lost too.
  assert.equal(serve(down, start(), 'block').happened.kind, 'lost');
});

test('shorten: a block costs one trip and then 99 links cost nothing', () => {
  assert.equal(BLOCK, 100);
  const script: Script = { requests: Array<number>(BLOCK + 1).fill(0) };
  const ways: Way[] = Array<Way>(BLOCK + 1).fill('block');
  const after100 = play({ requests: script.requests.slice(0, BLOCK) }, ways.slice(0, BLOCK));
  assert.equal(after100.trips, 1);
  assert.equal(cost(after100), 1);
  assert.deepEqual(after100.issued.map((i) => i.number), Array.from({ length: BLOCK }, (_, k) => STORED + 1 + k));
  // The block is used up: the 101st link takes a new one.
  const after101 = play(script, ways);
  assert.equal(after101.trips, 2);
});

test('shorten: a block in hand works while the counter is down', () => {
  const script: Script = { requests: [0, 0, 0], down: [1, 3] };
  const s = play(script, ['block', 'block', 'block']);
  assert.equal(s.lost, 0);
  assert.equal(s.trips, 1);
  assert.deepEqual(s.issued.map((i) => i.number), [STORED + 1, STORED + 2, STORED + 3]);
  // Without a block in hand the same links are lost.
  assert.equal(play(script, ['counter', 'counter', 'counter']).lost, 2);
});

test('shorten: a restart forgets the block, and the forgotten numbers are never issued', () => {
  const script: Script = { requests: [0, 0, 0, 0], restarts: [{ before: 2, server: 0 }] };
  let s = start();
  s = serve(script, s, 'block').state;
  const hit = serve(script, s, 'block');
  assert.deepEqual(hit.restarted, [{ server: 0, gone: BLOCK - 2 }]);
  assert.equal(hit.state.held[0], null);
  s = play(script, ['block', 'block', 'block', 'block']);
  assert.equal(s.trips, 2);
  const forgotten = new Set(Array.from({ length: BLOCK - 2 }, (_, k) => STORED + 3 + k));
  for (const i of s.issued) assert.ok(i.number !== null && !forgotten.has(i.number), `${i.number} was forgotten`);
  assert.equal(s.issued[2].number, STORED + BLOCK + 1, 'the counter only moves forward');

  // The same on the level: B forgets its block and never hands out a number from it again.
  const level = byId('restart');
  assert.ok(level.setup.mode === 'issue');
  const end = play(level.setup.script, cheapest(level.setup.script).ways);
  const gone = end.given.filter((g) => g.gone > 0);
  assert.ok(gone.length >= 1);
  for (const g of gone) {
    const skipped = new Set(Array.from({ length: g.gone }, (_, k) => g.to - k));
    for (const i of end.issued) assert.ok(i.number === null || !skipped.has(i.number));
  }
});

test('shorten: over 2,000 random lines a level, no two codes are equal and every code is its number in base 62', () => {
  assert.equal(base62(0), '0');
  assert.equal(base62(61), 'Z');
  assert.equal(base62(62), '10');
  for (const l of issues) {
    const random = rng(4242 + l.id.length);
    for (let k = 0; k < 2000; k++) {
      const ways = l.setup.script.requests.map(() => WAYS[Math.floor(random() * 3)]);
      const s = play(l.setup.script, ways);
      const codes = s.issued.flatMap((i) => (i.code === null ? [] : [i.code]));
      assert.equal(new Set(codes).size, codes.length, `${l.id}: ${ways.join(' ')}`);
      for (const i of s.issued) if (i.number !== null) assert.equal(i.code, base62(i.number));
    }
  }
});

test('shorten: how long a code', () => {
  const l = byId('length');
  assert.ok(l.setup.mode === 'length');
  const { perMonth, months } = l.setup;
  assert.equal(perMonth, 100_000_000);
  assert.equal(months, 60);
  assert.equal(fewest(perMonth, months), 6);
  assert.ok(space(5) < 6e9 && 6e9 < space(6));
  assert.equal(fullIn(5, perMonth, months), 10);
  assert.equal(fullIn(6, perMonth, months), null);
  assert.equal(inWords(space(5)), '916 million');
  assert.equal(inWords(space(6)), '56.8 billion');
  assert.ok(inWords(space(7)).startsWith('3.5'), inWords(space(7)));
  assert.ok(inWords(space(7)).endsWith(' trillion'));
  for (const said of ['916 million', '56.8 billion', '3.5 trillion', 'month ten']) assert.ok(l.insight!.includes(said), said);
});

test('shorten: which redirect keeps the clicks', () => {
  const l = byId('redirect');
  assert.ok(l.setup.mode === 'redirect');
  const { clicks } = l.setup;
  assert.equal(clicks.length, 10);
  assert.ok(reaches(clicks, 302).every(Boolean));
  assert.equal(reaches(clicks, 301).filter(Boolean).length, 3);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/wrapped/index.ts';
import { answer, count, EQUALS, FIX_CHECK, JOINED, least, logged, PASS_LABEL, PASS_WAYS, passCost, returnPair, seen, type PassWay } from '../../../web/src/games/wrapped/logic.ts';

const pairs = PASS_WAYS.flatMap((a) => PASS_WAYS.map((b) => [a, b] as [PassWay, PassWay]));

// The rules written a second way: build the chain the handler receives, then look at it.
type Link = { words: string | null; wraps: boolean };
function chain(store: PassWay, service: PassWay): { links: Link[]; nil: boolean } {
  // From the bottom: the cause, then what each layer made of it.
  let links: Link[] = [{ words: null, wraps: false }];
  for (const [w, words] of [[store, 'store'], [service, 'service']] as const) {
    if (w === 'drop') return { links: [], nil: true };
    if (w === 'wrap') links = [...links, { words, wraps: true }];
    // %v: a new error whose text holds the old one's; nothing below it is reachable.
    if (w === 'remake') links = [{ words: `${words}+text`, wraps: false }];
  }
  return { links, nil: false };
}
function expected(store: PassWay, service: PassWay) {
  const c = chain(store, service);
  if (c.nil) return { dropped: true, cause: false, storeWords: false, serviceWords: false };
  const all = c.links.map((l) => l.words ?? 'cause').join(' ');
  // After a %v at the store the store's words live on as text inside a service %v, or as the link itself.
  const storeText = store === 'wrap' || store === 'remake';
  return { dropped: false, cause: all.includes('cause'), storeWords: storeText, serviceWords: service === 'wrap' || service === 'remake' };
}

test('wrapped: seen and the cost for all 16 pairs of ways', () => {
  assert.equal(pairs.length, 16);
  for (const [a, b] of pairs) {
    assert.deepEqual(seen(a, b), expected(a, b), `${a}, ${b}`);
    const c = passCost(a, b);
    if (a === 'drop' || b === 'drop') assert.equal(c, 5, `${a}, ${b}: a drop`);
    else if (a === 'remake' || b === 'remake') assert.ok(c >= 3, `${a}, ${b}: a %v`);
    const asis = +(a === 'asis') + +(b === 'asis');
    if (a !== 'drop' && b !== 'drop' && a !== 'remake' && b !== 'remake') assert.equal(c, asis, `${a}, ${b}: return err costs 1 a layer`);
    assert.equal(c === 0, a === 'wrap' && b === 'wrap', `${a}, ${b}: only %w at both is free`);
    // The readout counts what the top sees: 3 less the things lost, short of a drop.
    if (a !== 'drop' && b !== 'drop') assert.equal(count(seen(a, b)), 3 - (seen(a, b).cause ? 0 : 1) - (seen(a, b).storeWords ? 0 : 1) - (seen(a, b).serviceWords ? 0 : 1));
  }
  // The table the spec names.
  assert.equal(passCost('wrap', 'wrap'), 0);
  assert.equal(passCost('asis', 'wrap'), 1);
  assert.equal(passCost('wrap', 'asis'), 1);
  assert.equal(passCost('asis', 'asis'), 2);
  assert.equal(passCost('remake', 'wrap'), 3);
  assert.equal(passCost('wrap', 'drop'), 5);
  // The least of the 16 is par for levels 1 and 2.
  for (const id of ['plain', 'typed']) {
    const l = game.levels.find((x) => x.id === id)!;
    assert.equal(Math.min(...pairs.map(([a, b]) => passCost(a, b))), l.par);
    assert.equal(l.fair, 1);
  }
});

test('wrapped: the message the top logs, for every pair on level 1', () => {
  for (const [a, b] of pairs) {
    let m: string | null = 'not found';
    if (a === 'drop' || b === 'drop') m = null;
    else {
      if (a !== 'asis') m = `store 42: ${m}`;
      if (b !== 'asis') m = `service: load store: ${m}`;
    }
    assert.equal(logged(a, b), m, `${a}, ${b}`);
  }
  assert.equal(logged('wrap', 'wrap'), 'service: load store: store 42: not found');
  assert.equal(logged('remake', 'wrap'), 'service: load store: store 42: not found');
  assert.equal(logged('asis', 'asis'), 'not found');
  // The handler's answer: true only while the cause is on the chain.
  assert.equal(answer('wrap', 'wrap'), true);
  assert.equal(answer('remake', 'wrap'), false);
  assert.equal(answer('wrap', 'drop'), false);
  assert.equal(answer('asis', 'asis'), true);
  assert.deepEqual(PASS_WAYS.map((w) => PASS_LABEL[w]), ['return err', '%w', '%v', 'return nil']);
});

test('wrapped: the costs of the ways of levels 3 to 5', () => {
  assert.deepEqual(JOINED.map((w) => [w.label, w.cost, w.status]), [
    ['return errA', 1, 'the timeout is not in the log'],
    ['fmt.Errorf("%v; %v", errA, errB)', 3, 'the handler cannot recognise either'],
    ['errors.Join(errA, errB)', 0, ''],
  ]);
  assert.deepEqual(FIX_CHECK.map((w) => [w.label, w.cost, w.status]), [
    ['return (*MyErr)(nil)', 1, 'still a pair with a type'],
    ['return nil', 0, ''],
  ]);
  assert.deepEqual(EQUALS.map((w) => [w.label, w.cost, w.status]), [
    ['err == ErrNotFound', 3, 'false: the handler answers 500'],
    ['errors.Is(err, ErrNotFound)', 0, 'true: the handler answers 404'],
  ]);
  assert.deepEqual(returnPair(true), { cost: 0, status: 'err != nil is true: the pair has a type' });
  assert.deepEqual(returnPair(false), { cost: 1, status: 'Go fills in the type: the caller sees *MyErr' });
  const byId = (id: string) => game.levels.find((l) => l.id === id)!;
  // Par is the right way first: nothing lost.
  assert.equal(byId('joined').par, least(JOINED));
  assert.equal(byId('typednil').par, returnPair(true).cost + least(FIX_CHECK));
  assert.equal(byId('equals').par, least(EQUALS));
  assert.deepEqual(game.levels.map((l) => [l.par, l.fair]), [[0, 1], [0, 1], [0, 1], [0, 1], [0, 0]]);
});

test('wrapped: the lesson code lines are 46 characters at most', () => {
  for (const line of game.lesson.code!.split('\n')) assert.ok(line.length <= 46, line);
});

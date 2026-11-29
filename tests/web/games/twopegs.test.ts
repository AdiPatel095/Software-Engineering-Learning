import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/twopegs/index.ts';
import { apply, beadsIn, done, lazy, mostWaiting, parse, pourBack, start, type Item, type Mode, type Move, type State } from '../../../web/src/games/twopegs/logic.ts';

const MOVES: Move[] = [
  { type: 'take', peg: 'a' },
  { type: 'take', peg: 'b' },
  { type: 'cross', from: 'a' },
  { type: 'cross', from: 'b' },
  { type: 'serve', from: 'a' },
  { type: 'serve', from: 'b' },
];

// Search every way of moving beads, breadth first: the fewest moves that empty the line. Refused moves are
// left out, since they cost a move and change nothing.
function fewest(line: Item[], mode: Mode): number {
  const key = (s: State) => `${s.at}|${s.a.join()}|${s.b.join()}`;
  const first = start(line, mode);
  const seen = new Set([key(first)]);
  let frontier = [first];
  for (let depth = 0; frontier.length; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      if (done(s)) return depth;
      for (const m of MOVES) {
        const r = apply(s, m);
        if (!r.ok || seen.has(key(r.state))) continue;
        seen.add(key(r.state));
        next.push(r.state);
      }
    }
    frontier = next;
  }
  return -1;
}

const run = (s: State, ...moves: Move[]) => moves.reduce((at, m) => apply(at, m).state, s);

test('twopegs: a queue lets beads in on A and out from B, and only the top bead moves', () => {
  let s = start(parse('++--', 'queue'), 'queue');
  assert.equal(apply(s, { type: 'take', peg: 'b' }).ok, false);
  s = run(s, { type: 'take', peg: 'a' }, { type: 'take', peg: 'a' });
  assert.deepEqual(s.a, [0, 1]);
  // Nothing leaves from A, and nothing can be taken while a request is at the head of the line.
  assert.deepEqual(apply(s, { type: 'serve', from: 'a' }), { state: s, ok: false, cost: 0 });
  assert.equal(apply(s, { type: 'take', peg: 'a' }).ok, false);
  // An empty peg has nothing to give: no move, no cost.
  assert.deepEqual(apply(s, { type: 'serve', from: 'b' }), { state: s, ok: false, cost: 0 });
  assert.deepEqual(apply(s, { type: 'cross', from: 'b' }), { state: s, ok: false, cost: 0 });
  // The newest bead is the one that crosses, and it is the wrong one to serve: refused, one move spent.
  s = run(s, { type: 'cross', from: 'a' });
  assert.deepEqual([s.a, s.b], [[0], [1]]);
  assert.deepEqual(apply(s, { type: 'serve', from: 'b' }), { state: s, ok: false, cost: 1 });
  s = run(s, { type: 'cross', from: 'a' }, { type: 'serve', from: 'b' }, { type: 'serve', from: 'b' });
  assert.deepEqual(s.out, [0, 1]);
  assert.ok(done(s));
});

test('twopegs: scripts are read in order, and a request for a bead that has not come is thrown out', () => {
  assert.deepEqual(parse('+-', 'queue'), [{ type: 'in', bead: 0, kind: 0 }, { type: 'out', bead: 0, kind: 0 }]);
  assert.throws(() => parse('+--', 'queue'));
  assert.throws(() => parse('([)]', 'brackets'));
  assert.throws(() => parse('(()', 'brackets'));
  // Each closer wants the opener it closes: the newest one still open.
  assert.deepEqual(parse('([])', 'brackets').map((i) => `${i.type}${i.bead}`), ['in0', 'in1', 'out1', 'out0']);
  assert.equal(mostWaiting(parse('++-++---', 'queue')), 3);
});

// Every script of up to five beads in which each bead is served.
function scripts(beads: number): string[] {
  const out: string[] = [];
  const walk = (s: string, arrived: number, served: number) => {
    if (served === beads) return void out.push(s);
    if (arrived < beads) walk(s + '+', arrived + 1, served);
    if (served < arrived) walk(s + '-', arrived, served + 1);
  };
  walk('', 0, 0);
  return out;
}

test('twopegs: pouring only into an empty peg spends three moves a bead, and no order of moves spends fewer', () => {
  let checked = 0;
  for (const beads of [1, 2, 3, 4, 5]) {
    for (const script of scripts(beads)) {
      const line = parse(script, 'queue');
      assert.equal(lazy(line), 3 * beads, script);
      assert.equal(fewest(line, 'queue'), 3 * beads, script);
      checked++;
    }
  }
  assert.equal(checked, 1 + 2 + 5 + 14 + 42);
});

test('twopegs: pouring back costs n squared, as the curve in the lesson says', () => {
  const curve = game.lesson.curves!.find((c) => c.label === 'pouring back')!;
  for (const n of [1, 2, 3, 6, 12]) {
    const line = parse('+'.repeat(n) + '-'.repeat(n), 'queue');
    assert.equal(pourBack(line), n * n + 2 * n);
    assert.equal(curve.f(n), pourBack(line));
    assert.equal(lazy(line), 3 * n);
  }
});

test('twopegs: brackets take one move each, wherever the openers are put', () => {
  const line = parse('{([])[(()){}]}', 'brackets');
  // Alternate pegs, pile on one, or split any other way: the bracket to close is always on top of a peg.
  for (const choose of [() => 'a', () => 'b', (i: number) => (i % 2 ? 'a' : 'b'), (i: number) => (i % 3 ? 'b' : 'a')] as ((i: number) => 'a' | 'b')[]) {
    let s = start(line, 'brackets');
    let cost = 0;
    while (!done(s)) {
      const item = s.line[s.at];
      const peg = item.type === 'in' ? choose(item.bead) : s.a.at(-1) === item.bead ? 'a' : 'b';
      const r = apply(s, item.type === 'in' ? { type: 'take', peg } : { type: 'serve', from: peg });
      assert.equal(r.ok, true);
      cost += r.cost;
      s = r.state;
    }
    assert.equal(cost, line.length);
    assert.deepEqual([s.a, s.b], [[], []]);
  }
});

test('twopegs: a closer is refused by a peg whose top is not the bracket it closes, even one of the same kind', () => {
  // ( on A, then ( on B: the closer closes the newer one, on B.
  let s = run(start(parse('(())', 'brackets'), 'brackets'), { type: 'take', peg: 'a' }, { type: 'take', peg: 'b' });
  assert.deepEqual(apply(s, { type: 'serve', from: 'a' }), { state: s, ok: false, cost: 1 });
  s = run(s, { type: 'serve', from: 'b' }, { type: 'serve', from: 'a' });
  assert.ok(done(s));
});

test('twopegs: every level ends with the pegs empty, and its par is the fewest moves there are', () => {
  for (const level of game.levels) {
    const { mode, script } = level.setup;
    const line = parse(script, mode);
    assert.equal(line.filter((i) => i.type === 'out').length, beadsIn(line), `${level.id}: every bead leaves`);
    assert.equal(fewest(line, mode), level.par, level.id);
    assert.equal(level.par, mode === 'queue' ? 3 * beadsIn(line) : line.length, level.id);
    if (mode === 'queue') {
      assert.equal(lazy(line), level.par, level.id);
      assert.ok(pourBack(line) > level.fair, `${level.id}: pouring back is worse than fair`);
      assert.ok(mostWaiting(line) <= 6, `${level.id}: a peg is drawn for six beads at most`);
    }
  }
});

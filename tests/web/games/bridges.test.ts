import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/bridges/index.ts';
import {
  answer, ask, begin, bySize, captain, choices, cost, crew, depth, fewest, finished, flatten, fresh, join, joined, keep, larger, longest, path, range, second, settled, smaller, step,
  type Event, type Forest, type Rule,
} from '../../../web/src/games/bridges/logic.ts';

const bridge = (a: number, b: number): Event => ({ kind: 'bridge', a, b });
const asks = (a: number, b: number): Event => ({ kind: 'ask', a, b });

test('bridges: an island reports to one island, and a walk follows that to a captain', () => {
  // 0 reports to 1, 1 to 2, 2 is a captain; 3 stands alone.
  const f: Forest = [1, 2, 2, 3];
  assert.deepEqual(path(f, 0), [0, 1, 2]);
  assert.equal(captain(f, 0), 2);
  assert.equal(depth(f, 0), 2);
  assert.equal(depth(f, 2), 0, 'a captain reports to itself');
  assert.equal(longest(f), 2);
  assert.equal(crew(f, 2), 3);
  assert.equal(crew(f, 3), 1);
  assert.ok(joined(f, 0, 1) && !joined(f, 0, 3));
});

test('bridges: a bridge makes one captain report to the other', () => {
  const f: Forest = [1, 1, 3, 3, 4];
  const kept = join(f, 0, 2, 1);
  assert.deepEqual(kept, [1, 1, 3, 1, 4], 'captain 3 now reports to captain 1');
  assert.equal(depth(kept, 2), 2, 'and everything behind it is a step further away');
  assert.deepEqual(join(f, 0, 2, 3), [1, 3, 3, 3, 4], 'or the other way round');
  assert.equal(join(f, 0, 2, 4), f, 'only one of the two captains can be kept');
  assert.equal(join(f, 0, 1, 1), f, 'a bridge inside one group changes nothing');
});

test('bridges: a question costs both walks, and flattening shortens the next ones', () => {
  const chain: Forest = [1, 2, 3, 3, 4];
  const first = ask(chain, 0, 4, false);
  assert.deepEqual([first.steps, first.joined], [3, false]);
  assert.equal(first.forest, chain, 'unflattened, nothing changes');
  const flat = ask(chain, 0, 4, true);
  assert.equal(flat.steps, 3, 'the walk costs the same the first time');
  assert.deepEqual(flat.forest, [3, 3, 3, 3, 4], 'every island passed reports straight to the captain');
  assert.equal(ask(flat.forest, 0, 1, true).steps, 2);
  assert.equal(ask(chain, 0, 1, false).steps, 5);
  assert.deepEqual(flatten(chain, [1, 2, 3]), [1, 3, 3, 3, 4], 'only the islands walked are moved');
  // Flattening never makes any island deeper.
  for (const l of game.levels) for (let i = 0; i < l.setup.n; i++) for (let k = 0; k < l.setup.n; k++) assert.ok(depth(flatten(l.setup.start, path(l.setup.start, i)), k) <= depth(l.setup.start, k));
});

test('bridges: the rules for choosing a captain', () => {
  const f: Forest = [0, 0, 0, 3, 4];
  assert.equal(larger(f, 4, 1), 0);
  assert.equal(smaller(f, 4, 1), 4);
  assert.equal(second(f, 1, 4), 4);
  assert.deepEqual(bySize(f, 4, 1), [0], 'the larger group keeps its captain');
  assert.deepEqual(bySize(f, 3, 4), [3, 4], 'on a tie either will do');
  // Union by size keeps every walk within log2(n), whatever is joined to whatever.
  for (const n of [5, 8, 12, 16]) {
    let g = fresh(n);
    for (let i = 1; i < n; i++) g = join(g, i, Math.floor((i - 1) / 2), larger(g, i, Math.floor((i - 1) / 2)));
    assert.ok(longest(g) <= Math.log2(n), `${n} islands`);
    let line = fresh(n);
    for (let i = 1; i < n; i++) line = join(line, i - 1, i, second(line, i - 1, i));
    assert.equal(longest(line), n - 1, 'careless, the same bridges make one long line');
  }
});

test('bridges: the levels are what they say', () => {
  assert.deepEqual(game.levels.map((l) => l.setup.n), [5, 8, 12, 16]);
  assert.deepEqual(game.levels.map((l) => l.setup.flatten), ['no', 'no', 'offer', 'on']);
  const count = (l: (typeof game.levels)[number], kind: Event['kind']) => l.setup.script.filter((e) => e.kind === kind).length;
  assert.deepEqual([count(game.levels[0], 'bridge'), count(game.levels[0], 'ask')], [4, 3]);
  assert.deepEqual([count(game.levels[3], 'bridge'), count(game.levels[3], 'ask')], [15, 13]);
  for (const l of game.levels) {
    const { n, start, script } = l.setup;
    assert.equal(start.length, n);
    assert.ok(start.every((to, i) => to >= 0 && to < n && path(start, i).length <= n), `${l.id}: the start is a forest`);
    let f = start;
    let yes = 0;
    let no = 0;
    for (const e of script) {
      assert.ok(e.a !== e.b && e.a >= 0 && e.b >= 0 && e.a < n && e.b < n, `${l.id}: an event names two islands`);
      if (e.kind === 'bridge') {
        assert.ok(!joined(f, e.a, e.b), `${l.id}: every bridge joins two groups that were apart`);
        f = join(f, e.a, e.b, larger(f, e.a, e.b));
      } else if (joined(f, e.a, e.b)) yes++;
      else no++;
    }
    assert.ok(yes > 0 && no > 0, `${l.id}: some questions are answered yes and some no`);
    assert.equal(script[script.length - 1].kind, 'ask', `${l.id}: the script ends on a question`);
    assert.ok(l.setup.deep >= 3);
  }
});

test('bridges: every level can be played for its par and for nothing less', () => {
  for (const l of game.levels) {
    const { start, script, flatten: offer } = l.setup;
    const flat = offer !== 'no';
    // Every choice of captain at every bridge is tried: up to 2 to the 15th of them.
    const all = range(start, script, flat);
    assert.equal(all.least, l.par, `${l.id}: par is the fewest steps any choice of captains reaches`);
    assert.equal(fewest(start, script, flat), l.par);
    assert.deepEqual(range(start, script, flat, bySize), { least: l.par, most: l.par }, `${l.id}: and union by size reaches it however its ties fall`);
    assert.equal(l.fair, Math.ceil(l.par * 1.5), `${l.id}: fair is half as much again`);
    assert.ok(all.most > l.fair, `${l.id}: the wrong choices cost more than fair`);
    assert.ok(cost(start, script, smaller, flat) > l.fair, `${l.id}: hanging the larger under the smaller costs more than fair`);
    if (flat) assert.ok(range(start, script, false).least >= l.par, `${l.id}: flattening never costs steps`);
  }
  const [, eight, twelve, sixteen] = game.levels;
  assert.equal(cost(eight.setup.start, eight.setup.script, second, false), 25);
  assert.equal(cost(twelve.setup.start, twelve.setup.script, larger, false), 58, 'the twelve, unflattened');
  assert.equal(cost(sixteen.setup.start, sixteen.setup.script, second, true), 42);
});

/** Plays a level the way the board does, a tap at a time, choosing captains by a rule. */
function playOut(l: (typeof game.levels)[number], rule: Rule, flat: boolean) {
  const { start, script } = l.setup;
  let p = begin(start, script, flat);
  let top = longest(p.forest);
  for (let guard = 0; !finished(p, script) && guard < 10_000; guard++) {
    const live = script[p.at];
    if (live.kind === 'bridge') {
      const who = rule(p.forest, live.a, live.b);
      assert.ok(choices(p, script).includes(who));
      p = keep(p, script, who)!;
    } else if (settled(p)) p = answer(p, script)!.play;
    else {
      const island = p.walk!.find((i) => p.forest[i] !== i)!;
      const next = step(p, island)!;
      assert.equal(next.steps, p.steps + 1, 'a step costs one');
      p = next;
    }
    top = Math.max(top, longest(p.forest));
  }
  assert.ok(finished(p, script));
  return { steps: p.steps, top, forest: p.forest };
}

test('bridges: played a tap at a time, union by size comes to par', () => {
  for (const l of game.levels) {
    const flat = l.setup.flatten !== 'no';
    const run = playOut(l, larger, flat);
    assert.equal(run.steps, l.par, l.id);
    assert.equal(run.steps, cost(l.setup.start, l.setup.script, larger, flat), `${l.id}: the board and the simulation agree`);
    assert.ok(playOut(l, smaller, flat).steps > l.fair, l.id);
  }
  // The twelve without turning flattening on: what the level is there to show.
  assert.equal(playOut(game.levels[2], larger, false).steps, 58);
});

test('bridges: taps that mean nothing are refused', () => {
  const script = [bridge(0, 1), asks(0, 2), asks(1, 2)];
  let p = begin(fresh(3), script, false);
  assert.deepEqual(choices(p, script), [0, 1]);
  assert.equal(keep(p, script, 2), null, 'not one of the two captains');
  assert.equal(step(p, 0), null, 'no walk during a bridge');
  p = keep(p, script, 1)!;
  assert.deepEqual(p.walk, [0, 2], 'the next event is a question: a walk stands on each island');
  assert.equal(keep(p, script, 1), null, 'no bridge to choose');
  assert.equal(step(p, 1), null, 'no walk stands there');
  assert.equal(step(p, 2), null, 'that walk is already on its captain');
  assert.equal(answer(p, script), null, 'not until both walks are home');
  p = step(p, 0)!;
  assert.deepEqual([p.walk, p.steps], [[1, 2], 1]);
  const said = answer(p, script)!;
  assert.equal(said.joined, false);
  // Both islands of the last question are captains: it can be answered with no steps at all.
  assert.ok(settled(said.play));
  assert.ok(finished(answer(said.play, script)!.play, script));
});

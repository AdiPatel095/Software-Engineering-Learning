import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/echoes/index.ts';
import { asked, canFill, emptyTable, fewest, fill, plan, repeats, solved, start, tap, tree, ways, type State } from '../../../web/src/games/echoes/logic.ts';

const open = (s: State) => s.order.filter((id) => !s.beads[id].split && s.beads[id].answer === null);
const sums = (s: State) => s.order.filter((id) => s.beads[id].split).length;
const key = (s: State) => s.order.filter((id) => s.beads[id].split || (s.beads[id].k >= 2 && s.beads[id].answer !== null)).sort().join();

/** Every position any order of taps can reach, and the fewest and most sums among the finished ones. */
function everyRun(n: number, book: boolean) {
  const seen = new Set<string>();
  let least = Infinity;
  let most = 0;
  const stack = [start(n, book)];
  while (stack.length) {
    const s = stack.pop()!;
    if (solved(s)) {
      least = Math.min(least, sums(s));
      most = Math.max(most, sums(s));
      continue;
    }
    for (const id of open(s)) {
      const next = tap(s, id).state;
      if (seen.has(key(next))) continue;
      seen.add(key(next));
      stack.push(next);
    }
  }
  return { least, most, positions: seen.size };
}

/** Read everything the notebook already holds: it is free and only ever helps. */
function readAll(s: State): State {
  for (;;) {
    const id = open(s).find((b) => s.known[s.beads[b].k] !== null);
    if (id === undefined) return s;
    s = tap(s, id).state;
  }
}

/** Breadth first over splits (reads taken as soon as they are possible): the fewest sums that finish, up to a limit. */
function fewestSums(n: number, limit: number) {
  let frontier = [start(n, true)];
  const seen = new Set<string>();
  for (let depth = 0; depth <= limit; depth++) {
    const next: State[] = [];
    for (const s of frontier) {
      if (solved(s)) return depth;
      for (const id of open(s)) {
        const after = readAll(tap(s, id).state);
        if (seen.has(key(after))) continue;
        seen.add(key(after));
        next.push(after);
      }
    }
    frontier = next;
  }
  return null;
}

/** Always work on the leftmost open bead: one branch all the way down before its twin is touched. */
function leftFirst(n: number, book: boolean) {
  let s = start(n, book);
  let cost = 0;
  while (!solved(s)) {
    const r = tap(s, open(s).sort()[0]);
    if (r.did === 'split') cost++;
    s = r.state;
  }
  return { s, cost };
}

test('echoes: ways(k) and the size of the bare tree', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 7, 12, 20].map(ways), [1, 1, 2, 3, 5, 8, 21, 233, 10946]);
  assert.deepEqual([5, 7, 12, 20].map((n) => tree(n).filter((b) => b.split).length), [7, 20, 232, 10945]);
});

test('echoes: a split costs, base questions answer themselves, answers climb as sums', () => {
  let s = start(3, false);
  let r = tap(s, '');
  assert.equal(r.did, 'split');
  assert.deepEqual(r.answered, ['R']); // ways(1)
  r = tap(r.state, 'L'); // ways(2) splits into ways(1) and ways(0): it answers, and so does the top
  assert.deepEqual(r.answered, ['LL', 'LR', 'L', '']);
  s = r.state;
  assert.equal(s.beads[''].answer, 3);
  assert.equal(tap(s, 'L').did, 'none');
  assert.equal(asked(s, 1), 2); // ways(1) is on the board twice
  assert.equal(repeats(s), 0); // but it answers itself: no sum was asked for twice
});

test('echoes: the notebook takes the first answer, and a question on it is read for nothing', () => {
  let s = start(4, true);
  s = tap(s, '').state; // 4 into 3 and 2
  s = tap(s, 'L').state; // 3 into 2 and 1
  const first = tap(s, 'LL'); // 2 into 1 and 0: answers 2 and 3
  assert.deepEqual(first.wrote, [2, 3]);
  s = first.state;
  const again = tap(s, 'R'); // the other ways(2)
  assert.equal(again.did, 'read');
  assert.deepEqual(again.answered, ['R', '']);
  assert.equal(again.state.beads[''].answer, 5);
  // Without a notebook the same tap has to split.
  let bare = start(4, false);
  for (const id of ['', 'L', 'LL']) bare = tap(bare, id).state;
  assert.equal(tap(bare, 'R').did, 'split');
});

test('echoes: without a notebook every order of taps costs the whole tree', () => {
  for (const n of [5, 7]) {
    const { least, most } = everyRun(n, false);
    assert.equal(least, ways(n) - 1, `ways(${n})`);
    assert.equal(most, ways(n) - 1, `ways(${n})`);
    // Of those sums only n - 1 were for a new question: the rest are what the figure counts.
    assert.equal(repeats(leftFirst(n, false).s), ways(n) - n);
  }
  assert.deepEqual([5, 7].map((n) => repeats(leftFirst(n, false).s)), [3, 14]);
});

test('echoes: with a notebook the fewest sums is one per question', () => {
  // Every order of taps, reads left optional: nothing finishes under n - 1, and waste is possible.
  for (const n of [5, 7]) {
    const { least, most } = everyRun(n, true);
    assert.equal(least, n - 1, `ways(${n})`);
    assert.ok(most > n - 1 && most < ways(n) - 1, `ways(${n}): the worst run costs ${most}`);
    assert.equal(fewestSums(n, n), n - 1);
  }
  // ways(12): nothing finishes within 10 sums, and one branch at a time finishes in 11.
  assert.equal(fewestSums(12, 10), null);
  const { s, cost } = leftFirst(12, true);
  assert.equal(cost, 11);
  assert.equal(s.beads[''].answer, 233);
  assert.equal(repeats(s), 9);
});

test('echoes: the notebook alone fills in order, one sum a seat', () => {
  let t = emptyTable(20);
  assert.equal(canFill(t, 3), false);
  assert.equal(fill(t, 3), t);
  let cost = 0;
  for (let k = 2; k <= 20; k++) {
    assert.equal(canFill(t, k), true);
    t = fill(t, k);
    cost++;
  }
  assert.equal(cost, 19);
  assert.deepEqual(t, Array.from({ length: 21 }, (_, k) => ways(k)));
});

test('echoes: level pars are the true fewest and can be reached', () => {
  for (const level of game.levels) {
    const { n, mode } = level.setup;
    assert.equal(level.par, fewest(n, mode), level.id);
    if (mode !== 'table') assert.equal(leftFirst(n, mode === 'book').cost, level.par, level.id);
  }
  assert.deepEqual(game.levels.map((l) => l.par), [7, 20, 6, 11, 19]);
});

test('echoes: no two beads of a drawn tree overlap, and none leaves the drawing', () => {
  const drawings = [
    { n: 5, beads: tree(5) },
    { n: 7, beads: tree(7) },
    { n: 7, beads: Object.values(leftFirst(7, true).s.beads) },
    { n: 12, beads: Object.values(leftFirst(12, true).s.beads) },
  ];
  // A wasteful run with a notebook: everything split breadth first.
  let wide = start(12, true);
  for (let i = 0; i < 40 && !solved(wide); i++) wide = tap(wide, open(wide).sort((a, b) => a.length - b.length)[0]).state;
  drawings.push({ n: 12, beads: Object.values(wide.beads) });
  for (const { n, beads } of drawings) {
    const p = plan(beads, n);
    const spots = beads.map((b) => p.spots[b.id]);
    for (const [i, a] of spots.entries()) {
      assert.ok(a.x - a.d / 2 >= -1e-9 && a.x + a.d / 2 <= p.width + 1e-9 && a.y - a.d / 2 >= -1e-9 && a.y + a.d / 2 <= p.height + 1e-9, `ways(${n}): a bead leaves the drawing`);
      for (const b of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= (a.d + b.d) / 2, `ways(${n}): two beads overlap`);
    }
  }
});

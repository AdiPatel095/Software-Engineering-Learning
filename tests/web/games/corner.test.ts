import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/corner/index.ts';
import { atCorner, blank, fewestSteps, fill, grid, lcsBlank, lcsDone, lcsReady, lcsTable, most, moveTo, needed, nextReady, open, openCells, ready, rightSources, routeLength, routes, routesTo, sourceAt, take, walker, type Grid, type Known, type Source, type Words } from '../../../web/src/games/corner/logic.ts';

type GridLevel = Extract<(typeof game.levels)[number]['setup'], { kind: 'grid' }>;
type WordLevel = Extract<(typeof game.levels)[number]['setup'], { kind: 'words' }>;
const grids = game.levels.filter((l) => l.setup.kind === 'grid').map((l) => ({ level: l, g: grid((l.setup as GridLevel).lines) }));
const words = game.levels.filter((l) => l.setup.kind === 'words').map((l) => ({ level: l, w: l.setup as WordLevel }));

/** Every route, walked: the count the table has to agree with. */
function everyRoute(g: Grid): string[] {
  const out: string[] = [];
  const walk = (path: string) => {
    if (atCorner(g, path)) return void out.push(path);
    const [r, c] = walker(path);
    if (open(g, r, c + 1)) walk(path + 'R');
    if (open(g, r + 1, c)) walk(path + 'D');
  };
  walk('');
  return out;
}

/** Fill the cells in reading order: each is ready when its turn comes. */
function fillInOrder(g: Grid) {
  let known = blank(g);
  let cost = 0;
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      if (!open(g, r, c)) continue;
      assert.equal(ready(g, known, r, c), true);
      known = fill(g, known, r, c);
      cost++;
    }
  }
  return { known, cost };
}

/**
 * Every way of playing a grid, searched: fills and steps cost one, giving up a walk is free. Returns the fewest
 * steps that settle the count, or null when nothing does within the limit.
 */
function search(g: Grid, limit: number): number | null {
  const total = routes(g);
  type S = { known: Known; path: string; walked: string[] };
  const key = (s: S) => `${s.known.map((row) => row.map((v) => (v === null ? '.' : 'x')).join('')).join('/')}|${s.path}|${s.walked.join()}`;
  const done = (s: S) => s.known[g.rows - 1][g.cols - 1] !== null || s.walked.length === total;
  let frontier: S[] = [{ known: blank(g), path: '', walked: [] }];
  const seen = new Set(frontier.map(key));
  for (let cost = 0; cost <= limit; cost++) {
    const next: S[] = [];
    // Giving up a walk costs nothing: such positions belong to this same round.
    for (let i = 0; i < frontier.length; i++) {
      const s = frontier[i];
      if (done(s)) return cost;
      if (s.path) {
        const back = { ...s, path: '' };
        if (!seen.has(key(back))) {
          seen.add(key(back));
          frontier.push(back);
        }
      }
      const moves: S[] = [];
      for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) if (ready(g, s.known, r, c)) moves.push({ ...s, known: fill(g, s.known, r, c) });
      const [wr, wc] = walker(s.path);
      for (const [r, c] of [[wr, wc + 1], [wr + 1, wc]]) {
        const move = moveTo(g, s.path, r, c);
        if (!move) continue;
        const path = s.path + move;
        moves.push(atCorner(g, path) ? { ...s, path: '', walked: s.walked.includes(path) ? s.walked : [...s.walked, path].sort() } : { ...s, path });
      }
      for (const m of moves) {
        if (seen.has(key(m))) continue;
        seen.add(key(m));
        next.push(m);
      }
    }
    frontier = next;
  }
  return null;
}

test('corner: the table of routes agrees with walking every route', () => {
  assert.deepEqual(grids.map(({ g }) => routes(g)), [6, 11, 38]);
  for (const { g, level } of grids) {
    const all = everyRoute(g);
    assert.equal(all.length, routes(g), level.id);
    assert.ok(all.every((p) => p.length === routeLength(g)));
    // Routes that pass through each cell start as the routes that reach it.
    const to = routesTo(g);
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) assert.equal(to[r][c], new Set(all.filter((p) => [...p].some((_, i) => walker(p.slice(0, i + 1)).join() === `${r},${c}`) || (r === 0 && c === 0)).map((p) => p.slice(0, r + c))).size, `${level.id} ${r},${c}`);
  }
});

test('corner: a cell fills only when the cells above and to the left are known, and takes their sum', () => {
  const g = grid(['...', '.#.', '...']);
  let known = blank(g);
  assert.equal(ready(g, known, 0, 1), false);
  assert.equal(fill(g, known, 0, 1), known);
  known = fill(g, known, 0, 0);
  assert.equal(known[0][0], 1);
  assert.equal(ready(g, known, 1, 1), false); // blocked
  known = fill(g, fill(g, fill(g, known, 0, 1), 0, 2), 1, 0);
  assert.equal(ready(g, known, 1, 2), true); // the blocked cell to its left counts as nothing
  known = fill(g, known, 1, 2);
  assert.equal(known[1][2], 1);
  assert.equal(most(known), 1);
});

test('corner: on every grid each open cell lies on a route, so filling covers exactly the open cells', () => {
  for (const { g, level } of grids) {
    const all = everyRoute(g);
    const on = new Set(['0,0', ...all.flatMap((p) => [...p].map((_, i) => walker(p.slice(0, i + 1)).join()))]);
    assert.equal(on.size, openCells(g), `${level.id}: an open cell is on no route`);
    assert.equal(needed(g), openCells(g), level.id);
    const { known, cost } = fillInOrder(g);
    assert.equal(cost, openCells(g));
    assert.equal(known[g.rows - 1][g.cols - 1], routes(g));
  }
});

test('corner: grid pars are the true fewest steps', () => {
  for (const { g, level } of grids) {
    assert.equal(level.par, fewestSteps(g), level.id);
    assert.equal(level.par, openCells(g), level.id);
    assert.equal(level.fair, routes(g) * routeLength(g), level.id);
    assert.ok(level.par < level.fair);
  }
  assert.deepEqual(grids.map(({ level }) => [level.par, level.fair]), [[9, 24], [15, 66], [26, 342]]);
  // The two smaller grids, searched through every mix of walking and filling: nothing settles the count sooner.
  for (const { g, level } of grids.slice(0, 2)) assert.equal(search(g, level.par), level.par, level.id);
  // And a grid where walking is the cheaper way: a single corridor.
  const corridor = grid(['..#', '#..', '##.']);
  assert.equal(routes(corridor), 1);
  assert.equal(search(corridor, 9), 4);
  assert.equal(fewestSteps(corridor), 4);
});

/** The longest common subsequence by trying every subsequence of one word. */
function longest(w: Words) {
  let best = 0;
  for (let mask = 0; mask < 1 << w.down.length; mask++) {
    const pick = [...w.down].filter((_, i) => mask & (1 << i));
    let at = 0;
    for (const ch of w.across) if (at < pick.length && ch === pick[at]) at++;
    if (at === pick.length) best = Math.max(best, pick.length);
  }
  return best;
}

test('corner: the word table holds the longest common subsequence of every pair of beginnings', () => {
  for (const { w } of words) {
    const t = lcsTable(w);
    for (let i = 0; i <= w.down.length; i++) for (let j = 0; j <= w.across.length; j++) assert.equal(t[i][j], longest({ down: w.down.slice(0, i), across: w.across.slice(0, j) }));
  }
  assert.deepEqual(words.map(({ w }) => lcsTable(w)[w.down.length][w.across.length]), [2, 3]);
});

test('corner: a wrong neighbor is refused, a right one fills the cell', () => {
  const w = { down: 'sea', across: 'east' };
  let known = lcsBlank(w);
  assert.equal(lcsReady(known, 1, 2), false);
  assert.deepEqual(rightSources(w, known, 1, 1), ['above', 'left']); // s and e differ, both neighbors hold 0
  assert.equal(take(w, known, 1, 1, 'diagonal').right, false);
  known = take(w, known, 1, 1, 'left').known;
  known = take(w, known, 1, 2, 'above').known;
  assert.deepEqual(rightSources(w, known, 1, 3), ['diagonal']); // s and s match
  assert.equal(take(w, known, 1, 3, 'left').right, false);
  known = take(w, known, 1, 3, 'diagonal').known;
  assert.equal(known[1][3], 1);
  assert.equal(sourceAt(2, 2, 1, 1), 'diagonal');
  assert.equal(sourceAt(2, 2, 2, 1), 'left');
  assert.equal(sourceAt(2, 2, 0, 0), null);
});

test('corner: word pars are the cell count, and the corner needs every cell', () => {
  for (const { w, level } of words) {
    const cells = w.down.length * w.across.length;
    assert.equal(level.par, cells, level.id);
    // What the corner depends on, directly or not, is the whole table.
    const seen = new Set<string>();
    const visit = (i: number, j: number) => {
      if (i < 1 || j < 1 || seen.has(`${i},${j}`)) return;
      seen.add(`${i},${j}`);
      visit(i - 1, j);
      visit(i, j - 1);
      visit(i - 1, j - 1);
    };
    visit(w.down.length, w.across.length);
    assert.equal(seen.size, cells);
    // Played right, following the cell the board moves to: one step a cell, and both rules get used.
    let known = lcsBlank(w);
    let at = nextReady(known);
    let cost = 0;
    const used = new Set<Source>();
    while (at) {
      const from = rightSources(w, known, at[0], at[1])[0];
      used.add(from);
      const r = take(w, known, at[0], at[1], from);
      assert.equal(r.right, true);
      known = r.known;
      cost++;
      if (lcsDone(known)) break;
      at = nextReady(known, at[0], at[1]);
    }
    assert.equal(cost, cells);
    assert.deepEqual(known, lcsTable(w));
    assert.deepEqual([...used].sort(), ['above', 'diagonal', 'left']);
  }
  assert.deepEqual(words.map(({ level }) => level.par), [12, 20]);
});

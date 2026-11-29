import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/leftmost/index.ts';
import { answer, bestPlan, canSeek, costOf, deal, matches, ORDERS, ranking, scan, seek, sorted, total, WASTED, words, type Order, type Query, type Row } from '../../../web/src/games/leftmost/logic.ts';

const ABC: Order = ['a', 'b', 'c'];
const same = (x: number[], y: number[]) => assert.deepEqual([...x].sort((p, q) => p - q), [...y].sort((p, q) => p - q));

/** Are the rows a query wants next to each other in an index? Checked on the rows themselves, not on the query. */
function together(rows: Row[], order: Order, q: Query) {
  const hits = sorted(rows, order).map((i) => matches(rows[i], q));
  const from = hits.indexOf(true);
  const to = hits.lastIndexOf(true);
  return from < 0 || hits.slice(from, to + 1).every(Boolean);
}

test('leftmost: a level deals the same sixteen rows every time, each value four times in each column', () => {
  for (const level of game.levels) {
    const rows = deal(level.setup.seed);
    assert.deepEqual(rows, deal(level.setup.seed));
    assert.equal(rows.length, 16);
    for (const col of ABC) for (const v of [1, 2, 3, 4]) assert.equal(rows.filter((r) => r[col] === v).length, 4);
  }
});

test('leftmost: an index is the rows in sorted order, whatever the order of its columns', () => {
  const rows = deal(7);
  for (const order of ORDERS) {
    const index = sorted(rows, order);
    assert.equal(new Set(index).size, 16);
    for (let k = 1; k < index.length; k++) {
      const [x, y] = [rows[index[k - 1]], rows[index[k]]];
      const cmp = order.map((c) => x[c] - y[c]).find((d) => d !== 0) ?? 0;
      assert.ok(cmp <= 0);
    }
  }
});

test('leftmost: a seek returns exactly the rows asked for, reads no row twice, and a scan reads all sixteen', () => {
  const rows = deal(11);
  const queries: Query[] = [];
  for (const col of ABC) for (const v of [1, 2, 3, 4]) for (const op of ['=', '>', '<'] as const) queries.push({ where: [{ col, op, v }] });
  for (const x of ABC) for (const y of ABC) if (x !== y) queries.push({ where: [{ col: x, op: '=', v: 2 }, { col: y, op: '>', v: 1 }] }, { where: [{ col: x, op: '=', v: 3 }], orderBy: y, limit: 2 }, { where: [], orderBy: x, limit: 3 });
  for (const order of ORDERS) {
    for (const q of queries) {
      const full = scan(rows, order, q);
      assert.equal(full.cost, 16);
      same(full.found, answer(rows, q));
      const s = seek(rows, order, q);
      assert.equal(s !== null, canSeek(order, q));
      if (!s) {
        assert.equal(costOf(rows, order, q, 'seek'), 16 + WASTED);
        continue;
      }
      const label = `${words(q)} on (${order.join(', ')})`;
      assert.equal(s.cost, s.looks.length, label);
      assert.equal(new Set(s.looks.filter((l) => l.kind === 'read').map((l) => l.at)).size, s.looks.filter((l) => l.kind === 'read').length, label);
      assert.ok(s.looks.filter((l) => l.kind === 'probe').length <= 5, 'halving sixteen rows takes five looks at most');
      // Where the order is tied, any of the tied rows is a right answer: compare what the query sorts by.
      if (q.orderBy) assert.deepEqual(s.found.map((i) => rows[i][q.orderBy!]), answer(rows, q).map((i) => rows[i][q.orderBy!]), label);
      else same(s.found, answer(rows, q));
      assert.ok(s.found.every((i) => matches(rows[i], q)), label);
    }
  }
});

test('leftmost: a seek needs the leading column, and only pinned leading columns keep the wanted rows together', () => {
  const rows = deal(3);
  const q = (text: string): Query => ({ where: text.split(' and ').map((p) => ({ col: p[0] as 'a', op: p[2] as '=', v: Number(p.slice(4)) })) });
  assert.equal(canSeek(ABC, q('a = 3')), true);
  assert.equal(canSeek(ABC, q('a = 3 and b > 1')), true);
  assert.equal(canSeek(ABC, q('b = 2')), false);
  assert.equal(canSeek(ABC, q('c = 4')), false);
  assert.equal(canSeek(ABC, q('b = 2 and c = 1')), false);
  assert.equal(canSeek(ABC, { where: [], orderBy: 'b', limit: 3 }), false);
  assert.equal(canSeek(ABC, { where: [], orderBy: 'a', limit: 3 }), true);
  // Rows for a = 3 and for a = 3 and b > 1 are a single run; rows for b = 2 are not.
  assert.equal(together(rows, ABC, q('a = 3')), true);
  assert.equal(together(rows, ABC, q('a = 3 and b > 1')), true);
  assert.equal(together(rows, ABC, q('b = 2')), false);
  // A column after a range narrows nothing: the seek reads the whole range of a.
  const wide = seek(rows, ABC, q('a > 2 and c = 4'))!;
  assert.equal(wide.looks.filter((l) => l.kind === 'read').length, 8);
  assert.ok(wide.found.length < 8);
});

test('leftmost: with the index fixed, par is the cheaper plan for each query and nothing beats it', () => {
  for (const level of game.levels.filter((l) => l.setup.mode === 'answer')) {
    const rows = deal(level.setup.seed);
    let par = 0;
    for (const q of level.setup.queries) {
      const choices = (['seek', 'scan'] as const).map((c) => costOf(rows, ABC, q, c));
      par += Math.min(...choices);
      assert.equal(bestPlan(rows, ABC, q).cost, Math.min(...choices), words(q));
      assert.notEqual(choices[0], choices[1], `${words(q)}: one plan is strictly better`);
      assert.ok(answer(rows, q).length > 0, `${level.id}: "${words(q)}" finds something`);
    }
    assert.equal(level.par, par, level.id);
    assert.equal(level.fair, par + 6);
    // Both plans are the right answer somewhere in the level, so it cannot be won by always pressing one.
    const seeks = level.setup.queries.filter((q) => canSeek(ABC, q)).length;
    assert.ok(seeks >= 2 && level.setup.queries.length - seeks >= 2, level.id);
  }
});

test('leftmost: where the order is chosen, par 0 is the best of all six orders and only one order reaches it', () => {
  const want: Record<string, Order> = { prefix: ['b', 'c', 'a'], sorted: ['c', 'a', 'b'], range: ['b', 'a', 'c'] };
  for (const level of game.levels.filter((l) => l.setup.mode === 'order')) {
    const rows = deal(level.setup.seed);
    const costs = ORDERS.map((order) => ({ order, rows: level.setup.queries.reduce((sum, q) => sum + Math.min(...(['seek', 'scan'] as const).map((c) => costOf(rows, order, q, c))), 0) }));
    const best = Math.min(...costs.map((c) => c.rows));
    const winners = costs.filter((c) => c.rows === best);
    assert.equal(winners.length, 1, level.id);
    assert.deepEqual(winners[0].order, want[level.id], level.id);
    assert.equal(total(rows, winners[0].order, level.setup.queries) - best, level.par);
    assert.equal(level.par, 0);
    assert.deepEqual(ranking(rows, level.setup.queries)[0], winners[0]);
    // Fair is the next best order, and the worst order is well past it.
    const others = costs.filter((c) => c.rows > best).map((c) => c.rows - best);
    assert.equal(level.fair, Math.min(...others), level.id);
    assert.ok(Math.max(...others) > level.fair, level.id);
    for (const q of level.setup.queries) assert.ok(answer(rows, q).length > 0, `${level.id}: "${words(q)}" finds something`);
  }
});

test('leftmost: the last level has an equality and a range in one query, and equality first is what wins it', () => {
  const level = game.levels.at(-1)!;
  const rows = deal(level.setup.seed);
  const q = level.setup.queries[0];
  assert.deepEqual(q.where.map((p) => p.op), ['=', '>']);
  const [eq, range] = q.where.map((p) => p.col);
  const rest = ABC.find((c) => c !== eq && c !== range)!;
  assert.ok(seek(rows, [eq, range, rest], q)!.cost < seek(rows, [range, eq, rest], q)!.cost);
});

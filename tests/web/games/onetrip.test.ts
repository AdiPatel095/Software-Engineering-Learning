import assert from 'node:assert/strict';
import { test } from 'node:test';

import game from '../../../web/src/games/onetrip/index.ts';
import { OUTSIDE, TRIP, batched, drained, getCustomers, getItems, getOrders, inUse, joined, joinedRows, leastWaiting, naive, open, openPool, settle, shown, tick, waiting, type Fetch, type Page, type Pooled } from '../../../web/src/games/onetrip/logic.ts';

const fetches = game.levels.filter((l) => l.setup.mode === 'fetch').map((l) => ({ ...l, setup: l.setup as Fetch }));
const pool = game.levels.at(-1)!.setup as Pooled;

test('onetrip: a trip costs 5 ticks and 1 for every row it returns', () => {
  const eight: Fetch = { mode: 'fetch', orders: 8, items: null };
  let p = getOrders(open(eight), false, false);
  assert.deepEqual([p.trips, p.ticks, p.rows], [1, TRIP + 8, 8]);
  assert.equal(shown(p), false);
  // The customer of one order: a trip for one row.
  p = getCustomers(p, [2]);
  assert.deepEqual([p.trips, p.ticks], [2, 13 + 6]);
  // The same order again brings nothing and is not a trip.
  assert.equal(getCustomers(p, [2]), p);
  // The other seven in one trip.
  p = getCustomers(p, [0, 1, 3, 4, 5, 6, 7]);
  assert.deepEqual([p.trips, p.ticks, shown(p)], [3, 19 + 12, true]);
  // Nothing can be fetched for orders that are not here yet.
  const closed = open(eight);
  assert.equal(getCustomers(closed, [0]), closed);
});

test('onetrip: the loop, a trip a table, and one trip', () => {
  const [eight, thirty, items] = fetches.map((l) => l.setup);
  assert.deepEqual([naive(eight).trips, naive(eight).ticks], [9, 61]);
  assert.deepEqual([batched(eight).trips, batched(eight).ticks], [2, 26]);
  assert.deepEqual([joined(eight).trips, joined(eight).ticks], [1, 13]);
  // 30 orders: the loop is 31 trips.
  assert.deepEqual([naive(thirty).trips, naive(thirty).ticks], [31, 215]);
  assert.deepEqual([joined(thirty).trips, joined(thirty).ticks], [1, 35]);
  // Line items: a trip for the orders and two more for every order.
  assert.deepEqual([naive(items).trips, naive(items).ticks], [17, 117]);
  assert.deepEqual([batched(items).trips, batched(items).ticks], [3, 47]);
  // A join with the line items returns a row for every line item.
  assert.equal(joinedRows(items, true), 16);
  assert.deepEqual([joined(items).trips, joined(items).ticks], [1, 21]);
  for (const p of [naive(items), batched(items), joined(items)]) assert.equal(shown(p), true);
});

/**
 * Every plan, searched. Orders that are alike are interchangeable, so a trip for k of the customers still
 * missing is tried once for each k, not once for each choice of k orders; line items are taken order by
 * order, since orders differ in how many they have. With 30 orders that keeps the search small.
 */
function cheapest(setup: Fetch): number {
  const best = new Map<string, number>();
  let least = Infinity;
  const walk = (p: Page) => {
    const key = `${p.orders}|${p.customers.filter(Boolean).length}|${p.items.map((x) => (x ? 1 : 0)).join('')}`;
    if ((best.get(key) ?? Infinity) <= p.ticks || p.ticks >= least) return;
    best.set(key, p.ticks);
    if (shown(p)) {
      least = p.ticks;
      return;
    }
    if (!p.orders) {
      for (const c of [false, true]) for (const i of setup.items ? [false, true] : [false]) walk(getOrders(p, c, i));
      return;
    }
    const noCustomer = p.customers.flatMap((had, k) => (had ? [] : [k]));
    for (let k = 1; k <= noCustomer.length; k++) walk(getCustomers(p, noCustomer.slice(0, k)));
    const noItems = p.items.flatMap((had, k) => (had ? [] : [k]));
    // Every set of the orders still without their line items.
    for (let mask = 1; mask < 1 << noItems.length; mask++) walk(getItems(p, noItems.filter((_, b) => mask & (1 << b))));
  };
  walk(open(setup));
  return least;
}

test('onetrip: par is the cheapest plan there is, and it is the one trip', () => {
  assert.deepEqual(game.levels.map((l) => l.par), [13, 35, 21, 0]);
  assert.deepEqual(game.levels.map((l) => l.fair), [26, 70, 47, 8]);
  for (const l of fetches) {
    assert.equal(l.par, joined(l.setup).ticks, l.id);
    assert.equal(cheapest(l.setup), l.par, `${l.id}: searched`);
    // And by counting: every plan makes a trip, and returns at least as many rows as the largest table shown.
    assert.equal(l.par, TRIP + joinedRows(l.setup, true), l.id);
  }
});

test('onetrip: a connection kept through the outside call is a connection nobody can use', () => {
  // The first turn: two slow requests and a quick one take all three connections.
  let p = tick(openPool(pool), true);
  assert.deepEqual([inUse(p), waiting(p)], [2, 0], 'the quick one is done; the slow two keep theirs');
  // The second turn: three more arrive for the one connection left.
  p = tick(p, true);
  assert.equal(p.ticks, 2);
  assert.equal(p.jobs.filter((j) => j.where === 'outside' && j.holds).length, 3);
  // Kept to the end against given back from the start.
  const kept = settle(pool, true);
  const given = settle(pool, false);
  assert.equal(drained(kept) && drained(given), true);
  assert.deepEqual([kept.ticks, given.ticks], [16, 0]);
  assert.ok(given.turn <= kept.turn);
  // Given back, a slow request holds a connection for its two turns of work and not for the call between.
  let q = tick(openPool(pool), false);
  assert.equal(inUse(q), 0);
  assert.equal(q.jobs.filter((j) => j.where === 'outside').length, 2);
  for (let i = 0; i < OUTSIDE; i++) q = tick(q, false);
  assert.equal(q.jobs[0].where, 'waiting', 'back from the call, it needs a connection again');
});

test('onetrip: the pool is never over its size, and waiting is counted once a request a turn', () => {
  for (const keeps of [true, false, [true, false], [false, true, false]]) {
    let p = openPool(pool);
    for (let guard = 0; !drained(p) && guard < 100; guard++) {
      p = tick(p, typeof keeps === 'boolean' ? keeps : (keeps[p.turn] ?? keeps.at(-1)!));
      assert.ok(inUse(p) <= pool.size);
      const seats = p.jobs.filter((j) => j.holds).map((j) => j.conn);
      assert.equal(new Set(seats).size, seats.length, 'one request a connection');
    }
    assert.equal(drained(p), true);
    assert.equal(p.jobs.reduce((sum, j) => sum + j.waited, 0), p.ticks);
  }
});

test('onetrip: no way of answering turn by turn beats giving the connection back', () => {
  assert.equal(leastWaiting(pool), 0);
  assert.equal(game.levels.at(-1)!.par, settle(pool, false).ticks);
  // Kept on the first turn only, then given back: what a player who sees the line form ends with.
  assert.equal(settle(pool, [true, false]).ticks, 8);
});

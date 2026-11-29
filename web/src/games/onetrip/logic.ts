// One trip: what an application pays to talk to its database. Two kinds of level.
//   fetch: a page shows orders, each with its customer (and, later, its line items). Every trip to the
//          database costs 5 ticks for the round trip and 1 for each row it returns. The orders have to come
//          first; a trip for them can bring customers and line items along (a join). What is still missing
//          is fetched for one order at a time, or for a list of orders in one trip.
//   pool:  a few connections shared by requests that arrive turn by turn. A request needs a connection for
//          its database work. One kind also calls a slow outside service in the middle; it either keeps its
//          connection through that call or gives it back first and takes one again afterwards. Every turn
//          a request spends waiting for a connection costs 1 tick.

export const TRIP = 5;

export type Fetch = { mode: 'fetch'; orders: number; /** Line items of each order, when the page shows them. */ items: number[] | null };
export type Request = { slow: boolean; /** The turn it arrives. */ at: number };
export type Pooled = { mode: 'pool'; size: number; requests: Request[] };
export type Setup = Fetch | Pooled;

// ---------- fetch ----------

export type Page = {
  setup: Fetch;
  orders: boolean;
  /** For each order: is its customer here, are its line items here. */
  customers: boolean[];
  items: boolean[];
  trips: number;
  ticks: number;
  /** The rows the last trip returned. */
  rows: number;
};

export const open = (setup: Fetch): Page => ({
  setup,
  orders: false,
  customers: Array.from({ length: setup.orders }, () => false),
  items: Array.from({ length: setup.orders }, () => !setup.items),
  trips: 0,
  ticks: 0,
  rows: 0,
});

export const shown = (p: Page) => p.orders && p.customers.every(Boolean) && p.items.every(Boolean);
const trip = (p: Page, rows: number): Page => ({ ...p, trips: p.trips + 1, ticks: p.ticks + TRIP + rows, rows });

/** A join with line items returns a row for every line item; an order without any still returns one. */
export const joinedRows = (setup: Fetch, withItems: boolean) => (withItems && setup.items ? setup.items.reduce((sum, n) => sum + Math.max(1, n), 0) : setup.orders);

/** The first trip: the orders, alone or joined to their customers, their line items, or both. */
export function getOrders(p: Page, withCustomers: boolean, withItems: boolean): Page {
  if (p.orders) return p;
  const items = withItems && !!p.setup.items;
  return trip({ ...p, orders: true, customers: p.customers.map(() => withCustomers), items: p.items.map((had) => had || items) }, joinedRows(p.setup, items));
}

/** One trip for the customers of these orders: a row each. A lone order is the query in the loop. */
export function getCustomers(p: Page, orders: number[]): Page {
  const want = [...new Set(orders)].filter((k) => p.orders && p.customers[k] === false);
  if (!want.length) return p;
  return trip({ ...p, customers: p.customers.map((had, k) => had || want.includes(k)) }, want.length);
}

/** One trip for the line items of these orders: a row for every line item. */
export function getItems(p: Page, orders: number[]): Page {
  const want = [...new Set(orders)].filter((k) => p.orders && p.items[k] === false);
  if (!want.length || !p.setup.items) return p;
  return trip({ ...p, items: p.items.map((had, k) => had || want.includes(k)) }, want.reduce((sum, k) => sum + p.setup.items![k], 0));
}

/** The loop: the orders, then a trip for each order's customer, and one more for each order's line items. */
export function naive(setup: Fetch): Page {
  let p = getOrders(open(setup), false, false);
  for (let k = 0; k < setup.orders; k++) p = getCustomers(p, [k]);
  for (let k = 0; k < setup.orders; k++) p = getItems(p, [k]);
  return p;
}

/** The orders, then each kind of thing by a list of ids: one trip a table. */
export function batched(setup: Fetch): Page {
  const all = Array.from({ length: setup.orders }, (_, k) => k);
  return getItems(getCustomers(getOrders(open(setup), false, false), all), all);
}

/** One trip: everything joined. No plan returns fewer rows, and none makes fewer trips. */
export const joined = (setup: Fetch): Page => getOrders(open(setup), true, true);

// ---------- pool ----------

/** Turns of database work at a time, and turns the outside service takes. */
export const WORK = 1;
export const OUTSIDE = 3;

export type Where = 'coming' | 'waiting' | 'working' | 'outside' | 'done';
export type Job = {
  id: number;
  slow: boolean;
  at: number;
  where: Where;
  /** Does it hold a connection, and which. */
  holds: boolean;
  conn: number;
  /** Turns left of what it is doing. */
  left: number;
  /** A slow request works, calls outside, then works again: has it made the call. */
  called: boolean;
  /** The turn it began to wait, for its place in the line. */
  since: number;
  waited: number;
};
export type Pool = { size: number; turn: number; jobs: Job[]; ticks: number };

export const openPool = (setup: Pooled): Pool => ({
  size: setup.size,
  turn: 0,
  jobs: setup.requests.map((r, id) => ({ id, slow: r.slow, at: r.at, where: 'coming', holds: false, conn: -1, left: 0, called: false, since: 0, waited: 0 })),
  ticks: 0,
});

export const drained = (p: Pool) => p.jobs.every((j) => j.where === 'done');
export const waiting = (p: Pool) => p.jobs.filter((j) => j.where === 'waiting').length;
export const inUse = (p: Pool) => p.jobs.filter((j) => j.holds).length;

/**
 * One turn. Requests arrive and join the line; free connections go to the front of the line; everyone
 * with something to do does a turn of it, and everyone still in the line waits. `keep` says what a slow
 * request does with its connection when it starts its outside call this turn.
 */
export function tick(pool: Pool, keep: boolean): Pool {
  if (drained(pool)) return pool;
  const turn = pool.turn + 1;
  const jobs = pool.jobs.map((j) => ({ ...j }));
  for (const j of jobs) if (j.where === 'coming' && j.at === turn) Object.assign(j, { where: 'waiting', since: turn });

  // First come, first served; a request that has been here longer goes first.
  const line = jobs.filter((j) => j.where === 'waiting').sort((a, b) => a.since - b.since || a.id - b.id);
  for (const j of line) {
    const conn = Array.from({ length: pool.size }, (_, c) => c).find((c) => !jobs.some((x) => x.holds && x.conn === c));
    if (conn === undefined) break;
    Object.assign(j, { where: 'working', holds: true, conn, left: WORK });
  }

  let ticks = pool.ticks;
  for (const j of jobs) {
    if (j.where === 'waiting') {
      j.waited++;
      ticks++;
    } else if (j.where === 'working' || j.where === 'outside') j.left--;
  }

  for (const j of jobs) {
    if (j.left > 0 || (j.where !== 'working' && j.where !== 'outside')) continue;
    if (j.where === 'working' && j.slow && !j.called) Object.assign(j, { where: 'outside', left: OUTSIDE, called: true, holds: keep });
    else if (j.where === 'working') Object.assign(j, { where: 'done', holds: false });
    // Back from the outside call: on with the work if it kept its connection, into the line if it did not.
    else if (j.holds) Object.assign(j, { where: 'working', left: WORK });
    else Object.assign(j, { where: 'waiting', since: turn + 1 });
  }
  // A request that comes back to work on a kept connection does that work next turn; one in the line is served then too.
  return { ...pool, turn, jobs, ticks };
}

/** Run to the end. `keeps` answers turn by turn; past its end, or given one answer, that answer holds. */
export function settle(setup: Pooled, keeps: boolean | boolean[]): Pool {
  let pool = openPool(setup);
  for (let guard = 0; !drained(pool) && guard < 200; guard++) pool = tick(pool, typeof keeps === 'boolean' ? keeps : (keeps[pool.turn] ?? keeps.at(-1) ?? false));
  return pool;
}

/** The fewest ticks of waiting any way of answering, turn by turn, can end with. */
export function leastWaiting(setup: Pooled): number {
  const seen = new Map<string, number>();
  let best = Infinity;
  const walk = (pool: Pool) => {
    if (pool.ticks >= best) return;
    if (drained(pool)) {
      best = pool.ticks;
      return;
    }
    const key = JSON.stringify([pool.turn, pool.jobs.map((j) => [j.where, j.holds, j.left, j.called, j.since])]);
    if ((seen.get(key) ?? Infinity) <= pool.ticks) return;
    seen.set(key, pool.ticks);
    walk(tick(pool, false));
    walk(tick(pool, true));
  };
  walk(openPool(setup));
  return best;
}

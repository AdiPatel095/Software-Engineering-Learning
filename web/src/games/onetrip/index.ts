import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { batched, joined, leastWaiting, naive, settle, type Fetch, type Pooled, type Setup } from './logic.ts';

export type { Setup };

const EIGHT: Fetch = { mode: 'fetch', orders: 8, items: null };
const THIRTY: Fetch = { mode: 'fetch', orders: 30, items: null };
const ITEMS: Fetch = { mode: 'fetch', orders: 8, items: [2, 3, 1, 2, 3, 2, 1, 2] };

// Eight requests over three turns. S calls the outside service in the middle of its work; Q does not.
const POOL: Pooled = {
  mode: 'pool',
  size: 3,
  requests: ['SSQ', 'SQQ', 'QQ'].flatMap((turn, i) => [...turn].map((kind) => ({ slow: kind === 'S', at: i + 1 }))),
};

/** A page to fetch. Par is one trip with everything joined; a trip for each table, by a list of ids, is fair. */
const fetch = (id: string, name: string, setup: Fetch, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: joined(setup).ticks,
  fair: batched(setup).ticks,
  goal,
  how,
  hint,
  insight,
  setup,
});

const game: GameDef<Setup> = {
  id: 'onetrip',
  title: 'One trip',
  pitch: 'Fetch orders and their customers in as few trips to the database as you can.',
  track: 'fundamentals',
  unit: 'fn-db',
  concepts: ['fn-db-app-side'],
  minutes: 7,
  counts: ['tick', 'ticks'],
  aim: 'A trip to the database costs 5 ticks plus 1 for each row it brings back. Fewest wins.',
  levels: [
    fetch(
      'eight',
      '8 orders',
      EIGHT,
      'Load a page of 8 orders from the database, each with its customer, in the fewest ticks. The orders come first; customers can come with them or after.',
      'Tap with customers to join them on, or not, then press Get. Then tap empty seats and press Get. It ends when every seat is full.',
      'The first trip does not have to come back with the orders alone.',
      `One trip, 8 rows: 13 ticks. Asking for each customer as you reach its order is 9 trips and ${naive(EIGHT).ticks} ticks, and almost all of that is the round trips.`,
    ),
    fetch(
      'thirty',
      '30 orders',
      THIRTY,
      'Load a page of 30 orders from the database, each with its customer, in the fewest ticks. The orders come first; customers can come with them or after.',
      'Tap with customers to join them on, or not, then press Get. Then tap empty seats and press Get. It ends when every seat is full.',
      'The trips are what grows with the orders. Make their number stop growing.',
      `Still one trip: 35 ticks. The loop would have been 31 trips and ${naive(THIRTY).ticks} ticks. An N + 1 query makes one query for the rows and one more for every row, so its cost grows with the size of the result.`,
    ),
    fetch(
      'items',
      'With line items',
      ITEMS,
      'Load a page of 8 orders from the database, each with its customer and its line items, in the fewest ticks. The orders come first; the rest with them or after.',
      'Tap with customers or with line items to join them on, then press Get. Then tap empty seats and press Get. Ends when all are full.',
      'A join with the line items brings back a row for every line item. That is still one trip.',
      `One trip of 16 rows, one for each line item: 21 ticks. The loop is 17 trips, one for the orders and two more for every order: ${naive(ITEMS).ticks} ticks. Three trips, one a table with a list of ids, is ${batched(ITEMS).ticks}.`,
    ),
    {
      id: 'pool',
      name: 'The pool',
      // Found by trying every answer on every turn: with the connection given back, nobody waits.
      par: leastWaiting(POOL),
      // Kept on the first turn, given back from then on.
      fair: settle(POOL, [true, false]).ticks,
      goal: 'A connection pool: 3 connections serve 8 requests over 3 turns. Requests 1, 2 and 4 call a slow outside service mid-work. Serve all 8 with the least waiting.',
      how: 'Pick keep the connection or give it back first for the outside call, then press Run turn. You may switch between turns.',
      aim: 'A tick is one turn a request spends waiting for a connection. Fewest wins.',
      hint: 'A connection held by a request that is waiting on something else is a connection nobody can use.',
      insight: `With the connection given back before the outside call, three connections served all eight requests and nobody waited. Kept through the call, the same load costs ${settle(POOL, true).ticks} ticks of waiting: the pool is empty while its connections do nothing.`,
      setup: POOL,
    },
  ],
  lesson: {
    name: 'N + 1 queries and connection pools',
    principle:
      'An N + 1 query is a loop of round trips where one would do: one query for the rows, then one more for each of them. Fetch it in one trip with a join, or in two by asking for a list of ids. A pool is a few connections shared by many requests, so never hold one while waiting on something that is not the database.',
    interview:
      'Say how you would spot it: the number of queries for one request grows with the size of its result, which shows in the SQL log or in Hibernate statistics. In JPA the fixes are JOIN FETCH, an entity graph, or batch fetching with IN lists. For the pool, give the numbers: HikariCP defaults to 10 connections and PostgreSQL to 100, and every instance has its own pool, so add them up before raising one. Threads stuck in getConnection while the database shows sessions idle in transaction mean a transaction is being held open across a remote call.',
    code: `// N + 1: a query for the orders, then one
// more for each order's customer in the loop.
List<Order> orders =
    repo.findTop50ByOrderByIdDesc();
for (Order o : orders)
  names.add(o.getCustomer().getName());

// One trip: a join brings the customers too.
@Query("select o from Order o "
     + "join fetch o.customer")
List<Order> findWithCustomers();

// The pool: make the slow call first, then
// hold a connection only for the query.
Rate rate = rates.fetch(currency); // remote
try (Connection c = db.getConnection()) {
  save(c, order.priced(rate));     // borrowed
}                                  // returned`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

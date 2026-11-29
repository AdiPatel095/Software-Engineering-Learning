import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { bestPlan, deal, ranking, type Col, type Order, type Pred, type Query } from './logic.ts';

export type Setup = {
  /**
   * answer: the index is fixed and each query is answered by choosing seek or scan.
   * order: the three columns are put in an order first, then the queries run the cheapest way that index allows.
   */
  mode: 'answer' | 'order';
  /** The table is dealt from this seed: the same sixteen rows every time. */
  seed: number;
  queries: Query[];
};

const FIXED: Order = ['a', 'b', 'c'];

const is = (col: Col, v: number): Pred => ({ col, op: '=', v });
const over = (col: Col, v: number): Pred => ({ col, op: '>', v });
const under = (col: Col, v: number): Pred => ({ col, op: '<', v });
const first = (limit: number, orderBy: Col, ...where: Pred[]): Query => ({ where, orderBy, limit });
const where = (...preds: Pred[]): Query => ({ where: preds });

function answer(id: string, name: string, seed: number, queries: Query[], goal: string, how: string, insight: string): Level<Setup> {
  const rows = deal(seed);
  const par = queries.reduce((sum, q) => sum + bestPlan(rows, FIXED, q).cost, 0);
  return {
    id,
    name,
    par,
    fair: par + 6,
    goal,
    how,
    hint: 'A seek halves on the first column of the index, so it needs the query to pin that column down. If it does not, the rows wanted are scattered and only a scan finds them.',
    insight,
    setup: { mode: 'answer', seed, queries },
  };
}

function order(id: string, name: string, seed: number, queries: Query[], goal: string, how: string, insight: string): Level<Setup> {
  const ranked = ranking(deal(seed), queries);
  // Fair is the second-best order: sound, and a few rows dearer.
  const next = ranked.find((r) => r.rows > ranked[0].rows)!;
  return {
    id,
    name,
    par: 0,
    fair: next.rows - ranked[0].rows,
    goal,
    how,
    aim: 'Counts the rows read beyond what the best order of the three columns reads. None is best.',
    hint: 'Put first the column that every query pins to one value. A column with a range on it, or the one the rows should come out sorted by, goes after that.',
    insight,
    setup: { mode: 'order', seed, queries },
  };
}

const game: GameDef<Setup> = {
  id: 'leftmost',
  title: 'Left to right',
  pitch: 'Answer queries from an index, then choose the index.',
  track: 'system-design',
  unit: 'sd-storage',
  concepts: ['sd-indexing', 'fn-db-indexes'],
  minutes: 9,
  counts: ['row read', 'rows read'],
  aim: 'A row read is one row looked at, while halving or while reading along. Fewest wins.',
  levels: [
    answer(
      'seeks',
      'What can seek',
      1,
      [where(is('a', 3)), where(is('b', 2)), where(is('a', 3), over('b', 1)), where(is('c', 4)), where(is('a', 2), is('b', 1))],
      'A composite index on (a, b, c): 16 rows sorted by a, then b, then c. Answer each of the 5 queries with an index seek or a full scan, reading the fewest rows.',
      'The queries are listed under the rows. Press Seek or Scan for each in turn; the level ends after the last one.',
      'Rows with a = 3 sit together in an index that sorts by a first, so a seek lands on them. Rows with b = 2 or c = 4 are scattered all through it: nothing to halve on, and every row is read.',
    ),
    answer(
      'further',
      'Past the first column',
      2,
      [where(over('a', 2), is('c', 4)), where(is('b', 2), is('c', 1)), first(3, 'b'), first(2, 'b', is('a', 1)), first(3, 'a')],
      'A composite index on (a, b, c) over 16 rows. Some of the 5 queries want only the first few rows in an order. Answer each by seek or scan, fewest rows read.',
      'The queries are listed under the rows. Press Seek or Scan for each in turn; the level ends after the last one.',
      'After a range on a, the index can only be read along: c = 4 narrowed nothing. But inside a = 1 the rows were already in b order, so the first two were the first two read.',
    ),
    order(
      'prefix',
      'Choose the order',
      1,
      [where(is('b', 1)), where(is('b', 2), is('c', 2)), where(is('b', 3), is('c', 2), is('a', 4))],
      'Design a composite index: put columns a, b and c in the order it sorts by, so these 3 queries read the fewest rows. Each runs the cheapest way the index allows.',
      'Drag a column bead past its neighbor, or tap two to swap them, then press Build it. The queries then run and the level ends.',
      'Every query pinned b, so b goes first; two of them pinned c, so c goes next. An index helps through its leftmost columns, in order, and no further.',
    ),
    order(
      'sorted',
      'Filter, then sort',
      1,
      [where(is('c', 1)), first(2, 'a', is('c', 2)), where(is('c', 3), is('a', 2))],
      'Design a composite index: put columns a, b and c in the order it sorts by, so these 3 queries, one wanting sorted rows, read the fewest rows in total.',
      'Drag a column bead past its neighbor, or tap two to swap them, then press Build it. The queries then run and the level ends.',
      'With c first and a second, the rows for one value of c are already in a order: the first two wanted are the first two read. No sort, and no row past them.',
    ),
    order(
      'range',
      'Equality, then range',
      1,
      [where(is('b', 1), over('a', 2)), where(is('b', 2), is('a', 2), over('c', 2)), where(is('b', 3), under('a', 3))],
      'Design a composite index: put columns a, b and c in the order it sorts by, so these 3 queries, each pinning one column and taking a range, read the fewest rows.',
      'Drag a column bead past its neighbor, or tap two to swap them, then press Build it. The queries then run and the level ends.',
      'Equality first, then the range. With a ahead of b, the range on a comes first and b = 1 can no longer narrow the search: a column after a range is only checked, never sought.',
    ),
  ],
  lesson: {
    name: 'Composite indexes',
    principle:
      'A composite index is one sort order. It helps a query only through its leftmost columns: equality columns first, then one range or the sort column, and nothing after a range narrows the search. An index that also holds every column the query returns is covering, and every index is paid for again on each write.',
    interview:
      'Design the index from the query: equality columns, then the sort, then the range. (store_id, created_at) serves "this store, latest first"; (created_at, store_id) does not. Add the selected columns as included columns to make it covering and never touch the table. Then say what it costs: every insert, and every update of an indexed column, maintains it.',
    code: `-- One sort order: the equality column, then the range and sort.
CREATE INDEX orders_store_time
    ON orders (store_id, created_at DESC)
    INCLUDE (id, total);       -- covering: the table is never read

-- Seeks: store_id is pinned, then a range on the next column.
SELECT id, total FROM orders
 WHERE store_id = 42 AND created_at >= '2026-01-01'
 ORDER BY created_at DESC LIMIT 50;

-- Scans: nothing pins the leading column.
SELECT id, total FROM orders WHERE created_at >= '2026-01-01';

-- (a, b, c) serves   a  |  a, b  |  a, b, c  |  a = ? ORDER BY b
--          and not   b  |  c     |  b, c
-- Every index is one more structure to update on every write.`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

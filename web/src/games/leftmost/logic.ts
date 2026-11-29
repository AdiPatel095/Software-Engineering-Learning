// Left to right: a table of rows with three small values (a, b, c). An index is the rows sorted by its
// columns in order, and a query can be answered two ways:
//   scan: read every row.
//   seek: halve to where the matching rows start, then read along until they stop.
// A seek only works through the index's leftmost columns: equality on the leading columns, then at most one
// range on the next. Whatever else the query asks is checked on each row as it is read, and narrows nothing.
// Cost is rows read. Every look made while halving is a row read.

import { rng, shuffled } from '../kit/rng.ts';

export type Col = 'a' | 'b' | 'c';
export type Row = Record<Col, number>;
export type Order = [Col, Col, Col];
export type Pred = { col: Col; op: '=' | '>' | '<'; v: number };
export type Query = { where: Pred[]; /** Rows wanted in this column's order, smallest first. */ orderBy?: Col; /** Only the first few of them. */ limit?: number };

export const COLS: Col[] = ['a', 'b', 'c'];
export const ORDERS: Order[] = [['a', 'b', 'c'], ['a', 'c', 'b'], ['b', 'a', 'c'], ['b', 'c', 'a'], ['c', 'a', 'b'], ['c', 'b', 'a']];

/** A wasted seek: the full scan it falls back to, and this many looks thrown away before it. */
export const WASTED = 3;

/** The table of a level: `n` rows with values 1 to `top`, each value of each column used equally often, dealt by seed. */
export function deal(seed: number, n = 16, top = 4): Row[] {
  const random = rng(seed);
  const column = () => shuffled(Array.from({ length: n }, (_, i) => 1 + (i % top)), random);
  const [a, b, c] = [column(), column(), column()];
  return a.map((_, i) => ({ a: a[i], b: b[i], c: c[i] }));
}

/** The rows in index order: sorted by the first column, ties by the second, then the third. Ties after that keep table order. */
export function sorted(rows: Row[], order: Order): number[] {
  return rows.map((_, i) => i).sort((x, y) => {
    for (const col of order) if (rows[x][col] !== rows[y][col]) return rows[x][col] - rows[y][col];
    return x - y;
  });
}

const holds = (row: Row, p: Pred) => (p.op === '=' ? row[p.col] === p.v : p.op === '>' ? row[p.col] > p.v : row[p.col] < p.v);
export const matches = (row: Row, q: Query) => q.where.every((p) => holds(row, p));

/** The rows a query should return, as places in the table, in the order asked for. */
export function answer(rows: Row[], q: Query): number[] {
  let out = rows.map((_, i) => i).filter((i) => matches(rows[i], q));
  if (q.orderBy) out = out.sort((x, y) => rows[x][q.orderBy!] - rows[y][q.orderBy!] || x - y);
  return q.limit ? out.slice(0, q.limit) : out;
}

/**
 * What of a query an index can seek on: equality on its leading columns, then one range on the next column.
 * `sortedBy` says the rows inside that run come out already in the order the query wants.
 */
export function prefix(order: Order, q: Query): { eq: Pred[]; range: Pred | null; inOrder: boolean } {
  const eq: Pred[] = [];
  let range: Pred | null = null;
  let k = 0;
  for (; k < order.length; k++) {
    const p = q.where.find((w) => w.col === order[k]);
    if (p?.op === '=') eq.push(p);
    else {
      if (p) range = p;
      break;
    }
  }
  // After the equality columns the run is sorted by the next index column: that is free ordering.
  const inOrder = !q.orderBy || order[eq.length] === q.orderBy || eq.some((p) => p.col === q.orderBy);
  return { eq, range, inOrder };
}

/** A seek can start somewhere: the leading column is pinned or bounded, or the index is already in the order wanted and only the first few rows are. */
export function canSeek(order: Order, q: Query): boolean {
  const p = prefix(order, q);
  if (p.eq.length || p.range) return true;
  return !!q.orderBy && !!q.limit && order[0] === q.orderBy;
}

export type Look = { at: number; /** A look made while halving, or a row read along the run. */ kind: 'probe' | 'read'; hit: boolean };
export type Plan = { kind: 'seek' | 'scan'; looks: Look[]; cost: number; found: number[] };

/** Read every row, in index order. */
export function scan(rows: Row[], order: Order, q: Query): Plan {
  const index = sorted(rows, order);
  const looks: Look[] = index.map((i, at) => ({ at, kind: 'read', hit: matches(rows[i], q) }));
  return { kind: 'scan', looks, cost: rows.length, found: answer(rows, q) };
}

/** Seek through the index, or null when the index gives the seek nowhere to start. */
export function seek(rows: Row[], order: Order, q: Query): Plan | null {
  if (!canSeek(order, q)) return null;
  const index = sorted(rows, order);
  const { eq, range, inOrder } = prefix(order, q);
  const looks: Look[] = [];
  // Is this row before the run? Compare on the pinned columns, then on the lower bound of the range.
  const before = (row: Row) => {
    for (const p of eq) if (row[p.col] !== p.v) return row[p.col] < p.v;
    return range?.op === '>' ? row[range.col] <= range.v : false;
  };
  const inRun = (row: Row) => eq.every((p) => holds(row, p)) && (!range || holds(row, range));
  let lo = 0;
  if (eq.length || range?.op === '>') {
    let hi = index.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      looks.push({ at: mid, kind: 'probe', hit: false });
      if (before(rows[index[mid]])) lo = mid + 1;
      else hi = mid;
    }
  }
  const found: number[] = [];
  const stopEarly = inOrder && q.limit !== undefined;
  for (let at = lo; at < index.length; at++) {
    const row = rows[index[at]];
    if (!inRun(row)) {
      // The row that ends the run still had to be read to know it ended.
      looks.push({ at, kind: 'read', hit: false });
      break;
    }
    const hit = matches(row, q);
    looks.push({ at, kind: 'read', hit });
    if (hit) found.push(index[at]);
    if (stopEarly && found.length === q.limit) break;
  }
  return { kind: 'seek', looks, cost: looks.length, found: stopEarly ? found : answer(rows, q) };
}

/** The cheaper of the two for a query, as a database would choose it. */
export function bestPlan(rows: Row[], order: Order, q: Query): Plan {
  const s = seek(rows, order, q);
  const full = scan(rows, order, q);
  return s && s.cost < full.cost ? s : full;
}

/** What a choice costs: a seek the index cannot serve returns wrong rows, and costs the scan it falls back to plus the wasted looks. */
export function costOf(rows: Row[], order: Order, q: Query, choice: 'seek' | 'scan'): number {
  if (choice === 'scan') return rows.length;
  return seek(rows, order, q)?.cost ?? rows.length + WASTED;
}

/** Rows read by a list of queries, each answered by its best plan. */
export const total = (rows: Row[], order: Order, queries: Query[]) => queries.reduce((sum, q) => sum + bestPlan(rows, order, q).cost, 0);

/** Every order of the three columns with what the queries cost on it, cheapest first. */
export function ranking(rows: Row[], queries: Query[]): { order: Order; rows: number }[] {
  return ORDERS.map((order) => ({ order, rows: total(rows, order, queries) })).sort((x, y) => x.rows - y.rows);
}

/** "a = 3 and b > 1", "the first 3 by b". */
export function words(q: Query): string {
  const where = q.where.map((p) => `${p.col} ${p.op} ${p.v}`).join(' and ');
  const tail = q.orderBy ? `the first ${q.limit} by ${q.orderBy}` : '';
  return where && tail ? `${where}, ${tail}` : where || tail;
}

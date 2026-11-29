// Pack: items with a weight and a value, and a bag that holds only so much. The most value that fits.
//   by hand: put items in and take them out; the cost is how far the bag falls short of the true best.
//   table:   row k is "using the first k items", column c is "in a bag that holds c". A cell is built from
//            the cell above it (skip the item) and, when the item fits, the cell one row up and the item's
//            weight to the left plus its value (take it): the larger of the two. One step a cell.

export type Item = { weight: number; value: number };
export type Cell = readonly [row: number, col: number];
export type Known = (number | null)[][];

export const load = (items: Item[], picked: number[]) => picked.reduce((sum, i) => sum + items[i].weight, 0);
export const worth = (items: Item[], picked: number[]) => picked.reduce((sum, i) => sum + items[i].value, 0);

/** The finished table: rows 0..items, columns 0..capacity. */
export function table(items: Item[], capacity: number): number[][] {
  const t = [Array.from({ length: capacity + 1 }, () => 0)];
  for (const [k, item] of items.entries()) {
    t.push(t[k].map((skip, c) => (c >= item.weight ? Math.max(skip, t[k][c - item.weight] + item.value) : skip)));
  }
  return t;
}

/** The most value that fits. */
export const best = (items: Item[], capacity: number) => table(items, capacity)[items.length][capacity];

/** One bag that holds the most value: walk the table back from its corner. */
export function bestBag(items: Item[], capacity: number): number[] {
  const t = table(items, capacity);
  const out: number[] = [];
  let c = capacity;
  for (let k = items.length; k >= 1; k--) {
    if (t[k][c] === t[k - 1][c]) continue;
    out.unshift(k - 1);
    c -= items[k - 1].weight;
  }
  return out;
}

/** Take items in a fixed order of preference, each one that still fits. */
function greedy(items: Item[], capacity: number, before: (a: Item, b: Item) => number): number[] {
  const order = items.map((_, i) => i).sort((a, b) => before(items[a], items[b]) || a - b);
  const out: number[] = [];
  let room = capacity;
  for (const i of order) {
    if (items[i].weight > room) continue;
    out.push(i);
    room -= items[i].weight;
  }
  return out;
}

/** The obvious rule: the most valuable first. */
export const byValue = (items: Item[], capacity: number) => greedy(items, capacity, (a, b) => b.value - a.value);
/** The other obvious rule: the most value per weight first. */
export const byRatio = (items: Item[], capacity: number) => greedy(items, capacity, (a, b) => b.value / b.weight - a.value / a.weight);

/** Put an item in the bag, or take it out. An item that does not fit stays out. */
export function toggle(items: Item[], capacity: number, bag: number[], i: number): { bag: number[]; fits: boolean } {
  if (bag.includes(i)) return { bag: bag.filter((x) => x !== i), fits: true };
  if (load(items, bag) + items[i].weight > capacity) return { bag, fits: false };
  return { bag: [...bag, i], fits: true };
}

// ---------- the table, filled by hand ----------

/** The table at the start: no items is worth 0 at any capacity, and a bag that holds nothing is worth 0. */
export const blank = (items: Item[], capacity: number): Known => Array.from({ length: items.length + 1 }, (_, k) => Array.from({ length: capacity + 1 }, (_, c) => (k === 0 || c === 0 ? 0 : null)));

/** The cells a cell is built from. `take` is null when the row's item is too heavy for the column. */
export function sources(items: Item[], k: number, c: number): { skip: Cell; take: Cell | null } {
  const w = items[k - 1].weight;
  return { skip: [k - 1, c], take: c >= w ? [k - 1, c - w] : null };
}

export function ready(items: Item[], known: Known, k: number, c: number): boolean {
  if (k < 1 || c < 1 || k >= known.length || c >= known[0].length || known[k][c] !== null) return false;
  const { skip, take } = sources(items, k, c);
  return known[skip[0]][skip[1]] !== null && (take === null || known[take[0]][take[1]] !== null);
}

export type Got = { skip: boolean; take: boolean };
export const NOTHING: Got = { skip: false, take: false };

export type Chosen = {
  /** 'wrong' costs one; 'more' is a right source with another still to tap; 'fill' completes the cell; 'again' was tapped before. */
  result: 'wrong' | 'more' | 'fill' | 'again';
  got: Got;
  known: Known;
};

/** With cell (k, c) held, tap cell (r, col) as one of the cells it is built from. */
export function choose(items: Item[], known: Known, k: number, c: number, got: Got, r: number, col: number): Chosen {
  if (!ready(items, known, k, c)) return { result: 'wrong', got, known };
  const { skip, take } = sources(items, k, c);
  const isSkip = r === skip[0] && col === skip[1];
  const isTake = take !== null && r === take[0] && col === take[1];
  if (!isSkip && !isTake) return { result: 'wrong', got, known };
  if ((isSkip && got.skip) || (isTake && got.take)) return { result: 'again', got, known };
  const next = { skip: got.skip || isSkip, take: got.take || isTake };
  if (!next.skip || (take !== null && !next.take)) return { result: 'more', got: next, known };
  const out = known.map((row) => [...row]);
  const left = known[skip[0]][skip[1]]!;
  out[k][c] = take === null ? left : Math.max(left, known[take[0]][take[1]]! + items[k - 1].value);
  return { result: 'fill', got: NOTHING, known: out };
}

/** The next cell that can be worked on, reading the table like a page from the cell after (k, c). */
export function nextReady(items: Item[], known: Known, k = 1, c = 0): Cell | null {
  const cols = known[0].length;
  const size = known.length * cols;
  for (let step = 1; step <= size; step++) {
    const at = (k * cols + c + step) % size;
    const r = Math.floor(at / cols);
    const col = at % cols;
    if (ready(items, known, r, col)) return [r, col];
  }
  return null;
}

export const full = (known: Known) => known.every((row) => row.every((v) => v !== null));
export const most = (known: Known) => Math.max(0, ...known.flat().map((v) => v ?? 0));
/** Cells the player fills: every item at every capacity from 1 up. */
export const cells = (items: Item[], capacity: number) => items.length * capacity;

// Pages: two ways to keep sorted keys on disk, and what each one costs in page reads and page writes.
//
// B-tree (a B+tree, to be exact): a page holds up to 3 keys. The root is kept in memory, so standing on it
//   is free; going down into a page reads it (1). A write walks down to its leaf and writes it (1). A new
//   key that leaves a page with 4 keys splits it: the new sibling is written (1) and so is the page above,
//   which takes the key that now separates the two (1).
// LSM tree: a write goes into the memory table, free. At 4 keys the memory table is flushed to disk as one
//   sorted run (1). A lookup finds a key in the memory table for free; otherwise it reads the runs, newest
//   first, one read a run, until one holds the key. Compacting merges every run into one and costs the
//   pages that run takes (4 keys a page); after it a lookup reads one run.

export const CAP = 3;
export const MEM = 4;
/** Keys in a page of a run. */
export const PAGE = 4;

export type Op = { kind: 'find' | 'put'; key: number };

// ---------- B-tree ----------

export type Page = { leaf: boolean; keys: number[]; kids: number[] };
export type Tree = { root: number; pages: Page[] };

/** A tree of two levels from its leaves: the first key of each leaf after the first separates it from the one before. */
export const treeOf = (leaves: number[][]): Tree => ({
  root: leaves.length,
  pages: [...leaves.map((keys) => ({ leaf: true, keys, kids: [] })), { leaf: false, keys: leaves.slice(1).map((l) => l[0]), kids: leaves.map((_, i) => i) }],
});

/** Which child of a page a key belongs under: the number of its separators that are not above the key. */
export const childFor = (page: Page, key: number) => page.keys.filter((k) => k <= key).length;

/** The pages from the root down to the leaf a key belongs in. */
export function pathTo(tree: Tree, key: number): number[] {
  const path = [tree.root];
  for (let page = tree.pages[tree.root]; !page.leaf; page = tree.pages[path.at(-1)!]) path.push(page.kids[childFor(page, key)]);
  return path;
}

export const holds = (tree: Tree, key: number) => tree.pages[pathTo(tree, key).at(-1)!].keys.includes(key);
export const overfull = (tree: Tree) => tree.pages.findIndex((p) => p.keys.length > CAP);
const parentOf = (tree: Tree, id: number) => tree.pages.findIndex((p) => p.kids.includes(id));
export const heightOf = (tree: Tree) => pathTo(tree, 0).length;

/** Write a key into its leaf. A key the leaf has already is an update in place: the page is written and nothing grows. */
export function write(tree: Tree, key: number): Tree {
  const id = pathTo(tree, key).at(-1)!;
  const leaf = tree.pages[id];
  if (leaf.keys.includes(key)) return tree;
  return { ...tree, pages: tree.pages.map((p, i) => (i === id ? { ...p, keys: [...p.keys, key].sort((a, b) => a - b) } : p)) };
}

/**
 * Split the page that has too many keys. It keeps its lower half; a new sibling takes the upper half; the
 * page above (a new root, if the page was the root) takes the key between them. Two pages are written.
 */
export function split(tree: Tree): Tree {
  const id = overfull(tree);
  if (id < 0) return tree;
  const page = tree.pages[id];
  const mid = Math.ceil(page.keys.length / 2);
  // A leaf copies its first upper key up; a page of separators moves its middle one up.
  const up = page.keys[mid];
  const lower: Page = { ...page, keys: page.keys.slice(0, mid), kids: page.kids.slice(0, mid + 1) };
  const upper: Page = { leaf: page.leaf, keys: page.keys.slice(page.leaf ? mid : mid + 1), kids: page.kids.slice(mid + 1) };
  const pages = tree.pages.map((p, i) => (i === id ? lower : p));
  const sibling = pages.push(upper) - 1;
  const above = parentOf(tree, id);
  if (above < 0) {
    pages.push({ leaf: false, keys: [up], kids: [id, sibling] });
    return { root: pages.length - 1, pages };
  }
  const parent = pages[above];
  const at = parent.kids.indexOf(id);
  pages[above] = { ...parent, keys: [...parent.keys.slice(0, at), up, ...parent.keys.slice(at)], kids: [...parent.kids.slice(0, at + 1), sibling, ...parent.kids.slice(at + 1)] };
  return { root: tree.root, pages };
}

/** Run an operation on the tree the way it is done by hand, with no wasted read. */
export function onTree(tree: Tree, op: Op): { tree: Tree; cost: number } {
  // Every page under the root on the way down is read.
  let cost = pathTo(tree, op.key).length - 1;
  if (op.kind === 'find') return { tree, cost };
  let next = write(tree, op.key);
  cost += 1;
  while (overfull(next) >= 0) {
    next = split(next);
    cost += 2;
  }
  return { tree: next, cost };
}

// ---------- LSM tree ----------

/** `runs[0]` is the newest. */
export type Lsm = { mem: number[]; runs: number[][] };

const sorted = (keys: number[]) => [...new Set(keys)].sort((a, b) => a - b);

export const put = (lsm: Lsm, key: number): Lsm => ({ ...lsm, mem: sorted([...lsm.mem, key]) });
export const full = (lsm: Lsm) => lsm.mem.length >= MEM;
/** The memory table becomes the newest run: one page written. */
export const flush = (lsm: Lsm): Lsm => (lsm.mem.length ? { mem: [], runs: [lsm.mem, ...lsm.runs] } : lsm);

/** How many runs a lookup reads: none if the key is in memory, else every run down to the first that holds it. */
export function runsRead(lsm: Lsm, key: number): number {
  if (lsm.mem.includes(key)) return 0;
  const at = lsm.runs.findIndex((run) => run.includes(key));
  return at < 0 ? lsm.runs.length : at + 1;
}

export const canCompact = (lsm: Lsm) => lsm.runs.length > 1;
/** What compacting writes: the pages of the one run that is left. A key held in several runs is kept once. */
export const compactCost = (lsm: Lsm) => Math.ceil(sorted(lsm.runs.flat()).length / PAGE);
export const compact = (lsm: Lsm): Lsm => (canCompact(lsm) ? { ...lsm, runs: [sorted(lsm.runs.flat())] } : lsm);

/** Run an operation on the LSM tree. A full memory table is flushed at once. */
export function onLsm(lsm: Lsm, op: Op): { lsm: Lsm; cost: number } {
  if (op.kind === 'find') return { lsm, cost: runsRead(lsm, op.key) };
  const next = put(lsm, op.key);
  return full(next) ? { lsm: flush(next), cost: 1 } : { lsm: next, cost: 0 };
}

// ---------- whole workloads ----------

export type Kind = 'tree' | 'lsm';

/** What a workload costs on one structure. */
export function workloadCost(kind: Kind, tree: Tree, lsm: Lsm, ops: Op[]): number {
  let total = 0;
  for (const op of ops) {
    if (kind === 'tree') {
      const r = onTree(tree, op);
      tree = r.tree;
      total += r.cost;
    } else {
      const r = onLsm(lsm, op);
      lsm = r.lsm;
      total += r.cost;
    }
  }
  return total;
}

/**
 * What a workload costs on the LSM tree when it is compacted before the operations listed in `before`
 * (an index equal to the number of operations compacts after the last one).
 */
export function compactedCost(lsm: Lsm, ops: Op[], before: number[]): number {
  let total = 0;
  for (let i = 0; i <= ops.length; i++) {
    if (before.includes(i) && canCompact(lsm)) {
      total += compactCost(lsm);
      lsm = compact(lsm);
    }
    if (i === ops.length) break;
    const r = onLsm(lsm, ops[i]);
    lsm = r.lsm;
    total += r.cost;
  }
  return total;
}

/** The cheapest way through a workload on the LSM tree: every choice of when to compact, tried. */
export function bestCompaction(lsm: Lsm, ops: Op[]): { cost: number; before: number[] } {
  let best = { cost: Infinity, before: [] as number[] };
  for (let mask = 0; mask < 1 << ops.length; mask++) {
    const before = ops.map((_, i) => i).filter((i) => mask & (1 << i));
    const cost = compactedCost(lsm, ops, before);
    if (cost < best.cost || (cost === best.cost && before.length < best.before.length)) best = { cost, before };
  }
  return best;
}

export type Setup =
  /** Every operation is done by hand on both structures. */
  | { mode: 'hand'; tree: Tree; lsm: Lsm; ops: Op[] }
  /** Each workload is given to one structure, and then they run. */
  | { mode: 'choose'; tree: Tree; lsm: Lsm; loads: { name: string; ops: Op[] }[] }
  /** The LSM tree alone: the operations run one at a time, and the player says when to compact. */
  | { mode: 'compact'; lsm: Lsm; ops: Op[] };

/** The fewest page reads and writes a level can be done for. */
export function parOf(setup: Setup): number {
  if (setup.mode === 'hand') return workloadCost('tree', setup.tree, setup.lsm, setup.ops) + workloadCost('lsm', setup.tree, setup.lsm, setup.ops);
  if (setup.mode === 'choose') return setup.loads.reduce((sum, l) => sum + Math.min(workloadCost('tree', setup.tree, setup.lsm, l.ops), workloadCost('lsm', setup.tree, setup.lsm, l.ops)), 0);
  return bestCompaction(setup.lsm, setup.ops).cost;
}

// ---------- doing it by hand ----------

/**
 * A level where every operation is done by hand, on the tree and then on the LSM tree. `seen` holds what
 * has been read for the operation in hand: pages of the tree, or runs of the LSM tree counted from the
 * newest. `next` is what has to happen now.
 */
export type Hand = {
  tree: Tree;
  lsm: Lsm;
  ops: Op[];
  i: number;
  side: Kind;
  /** Tree: the page the walk stands on. */
  at: number;
  seen: number[];
  next: 'walk' | 'write' | 'split' | 'look' | 'put' | 'flush' | 'done';
  spent: { tree: number; lsm: number };
  /** What the last move came to, and whether it was a good one. */
  said: string;
  ok: boolean;
};

export const handOf = (tree: Tree, lsm: Lsm, ops: Op[]): Hand => ({ tree, lsm, ops, i: 0, side: 'tree', at: tree.root, seen: [], next: 'walk', spent: { tree: 0, lsm: 0 }, said: '', ok: true });
export const handCost = (h: Hand) => h.spent.tree + h.spent.lsm;
const pay = (h: Hand, n: number) => ({ ...h.spent, [h.side]: h.spent[h.side] + n });

/** The tree is done with this operation: the LSM tree takes it. */
const toLsm = (h: Hand, said: string): Hand => ({ ...h, side: 'lsm', seen: [], next: h.ops[h.i].kind === 'find' ? 'look' : 'put', said, ok: true });
/** Both are done with it: on to the next operation, back on the root. */
function toNext(h: Hand, said: string): Hand {
  const i = h.i + 1;
  return { ...h, i, side: 'tree', at: h.tree.root, seen: [], next: i === h.ops.length ? 'done' : 'walk', said, ok: true };
}

/** Go down into a child of the page the walk stands on. Reading it costs 1, whether or not it is the right one. */
export function down(h: Hand, page: number): Hand {
  const here = h.tree.pages[h.at];
  if (h.side !== 'tree' || h.next !== 'walk' || !here.kids.includes(page)) return h;
  const { key, kind } = h.ops[h.i];
  const spent = pay(h, 1);
  if (page !== here.kids[childFor(here, key)]) return { ...h, spent, seen: [...h.seen.filter((p) => p !== page), page], said: `${key} does not belong in that page`, ok: false };
  const stood: Hand = { ...h, spent, at: page, seen: [...h.seen.filter((p) => p !== page), page], said: '', ok: true };
  const there = h.tree.pages[page];
  if (!there.leaf) return stood;
  if (kind === 'put') return { ...stood, next: 'write' };
  return toLsm(stood, there.keys.includes(key) ? `the tree found ${key}` : `${key} is not in the tree`);
}

/** Write the key into the leaf the walk has reached. */
export function writeHere(h: Hand): Hand {
  if (h.side !== 'tree' || h.next !== 'write') return h;
  const tree = write(h.tree, h.ops[h.i].key);
  const wrote: Hand = { ...h, tree, spent: pay(h, 1) };
  return overfull(tree) >= 0 ? { ...wrote, next: 'split', said: 'four keys in a page of three', ok: true } : toLsm(wrote, `the tree wrote ${h.ops[h.i].key}`);
}

/** Split the page that is too full: its new sibling and the page above are written. */
export function splitHere(h: Hand): Hand {
  if (h.side !== 'tree' || h.next !== 'split') return h;
  const tree = split(h.tree);
  const done: Hand = { ...h, tree, spent: pay(h, 2), seen: [] };
  return overfull(tree) >= 0 ? { ...done, said: 'the page above is too full now', ok: true } : toLsm(done, 'the page was split in two');
}

/** A lookup takes the key from the memory table, if it is there. */
export function fromMemory(h: Hand): Hand {
  if (h.side !== 'lsm' || h.next !== 'look') return h;
  const { key } = h.ops[h.i];
  return h.lsm.mem.includes(key) ? toNext(h, `${key} was in memory: no page read`) : { ...h, said: `${key} is not in the memory table`, ok: true };
}

/** A lookup reads a run. They are read newest first: an older run may hold an older copy. */
export function readRun(h: Hand, run: number): Hand {
  if (h.side !== 'lsm' || h.next !== 'look' || run < 0 || run >= h.lsm.runs.length || h.seen.includes(run)) return h;
  const { key } = h.ops[h.i];
  if (run !== h.seen.length) return { ...h, said: 'newer runs come first', ok: false };
  const spent = pay(h, 1);
  if (h.lsm.mem.includes(key)) return { ...h, spent, said: 'the newest copy is in the memory table', ok: false };
  const read: Hand = { ...h, spent, seen: [...h.seen, run] };
  if (h.lsm.runs[run].includes(key)) return toNext(read, `found ${key} after ${read.seen.length} ${read.seen.length === 1 ? 'run' : 'runs'}`);
  return read.seen.length === h.lsm.runs.length ? toNext(read, `${key} is in no run: all ${read.seen.length} read`) : { ...read, said: `${key} is not in that run`, ok: true };
}

/** A write goes into the memory table and costs nothing, until the table is full. */
export function store(h: Hand): Hand {
  if (h.side !== 'lsm' || h.next !== 'put') return h;
  const lsm = put(h.lsm, h.ops[h.i].key);
  return full(lsm) ? { ...h, lsm, next: 'flush', said: 'the memory table is full', ok: true } : toNext({ ...h, lsm }, `${h.ops[h.i].key} is in memory: no page written`);
}

/** The full memory table is written out as a run. */
export function flushNow(h: Hand): Hand {
  if (h.side !== 'lsm' || h.next !== 'flush') return h;
  return toNext({ ...h, lsm: flush(h.lsm), spent: pay(h, 1) }, 'the memory table became a run');
}

// ---------- when to compact ----------

/** The LSM tree alone: operations run one at a time, and between them it can be compacted. */
export type Mix = { lsm: Lsm; ops: Op[]; i: number; spent: number; said: string };
export const mixOf = (lsm: Lsm, ops: Op[]): Mix => ({ lsm, ops, i: 0, spent: 0, said: '' });

export function runNext(m: Mix): Mix {
  if (m.i >= m.ops.length) return m;
  const op = m.ops[m.i];
  const r = onLsm(m.lsm, op);
  const said =
    op.kind === 'put'
      ? r.cost
        ? `wrote ${op.key}: the memory table was flushed`
        : `wrote ${op.key}: no page written`
      : r.cost === 0
        ? `found ${op.key} in memory`
        : `${m.lsm.runs.some((run) => run.includes(op.key)) ? 'found' : 'looked for'} ${op.key}: ${r.cost} ${r.cost === 1 ? 'run' : 'runs'} read`;
  return { ...m, lsm: r.lsm, i: m.i + 1, spent: m.spent + r.cost, said };
}

export function compactNow(m: Mix): Mix {
  if (!canCompact(m.lsm) || m.i >= m.ops.length) return m;
  const cost = compactCost(m.lsm);
  return { ...m, lsm: compact(m.lsm), spent: m.spent + cost, said: `compacted: ${cost} ${cost === 1 ? 'page' : 'pages'} written` };
}

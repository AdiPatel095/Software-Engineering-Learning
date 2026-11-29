// Sprout: a binary search tree, grown one bead at a time. A new bead walks down from the top, left of
// anything larger and right of anything smaller, and each bead it is compared with is a step. What a walk
// costs is how deep it ends, so the shape of the tree is the whole cost: about log2(n) deep when it is
// bushy, n deep when it is a line. The beads are the numbers 1..n.

export type Node = { value: number; depth: number; parent: number | null; left: number | null; right: number | null };

/** A search tree, its beads kept by value. */
export type Tree = { root: number | null; nodes: Record<number, Node> };

export const empty = (): Tree => ({ root: null, nodes: {} });

/** Plant a bead. `compared` is every bead it was compared with on the way down, the top one first. */
export function plant(t: Tree, value: number): { tree: Tree; compared: number[] } {
  if (t.nodes[value]) return { tree: t, compared: [] };
  const compared: number[] = [];
  let at = t.root;
  let parent: number | null = null;
  while (at !== null) {
    compared.push(at);
    parent = at;
    at = value < at ? t.nodes[at].left : t.nodes[at].right;
  }
  const nodes = { ...t.nodes, [value]: { value, depth: compared.length, parent, left: null, right: null } };
  if (parent !== null) nodes[parent] = { ...nodes[parent], [value < parent ? 'left' : 'right']: value };
  return { tree: { root: t.root ?? value, nodes }, compared };
}

/** The tree that planting these beads in this order grows. */
export const grow = (order: number[]): Tree => order.reduce((t, value) => plant(t, value).tree, empty());

/** The steps planting these beads in this order costs: the depth each one lands at, added up. */
export const cost = (order: number[]): number => Object.values(grow(order).nodes).reduce((sum, node) => sum + node.depth, 0);

export const size = (t: Tree) => Object.keys(t.nodes).length;

/** How deep the deepest bead is: 0 for a tree of one. */
export const depth = (t: Tree) => Object.values(t.nodes).reduce((most, node) => Math.max(most, node.depth), 0);

/** The beads from the top down to one that is in the tree: what a lookup walks. */
export function seek(t: Tree, value: number): number[] {
  const out: number[] = [];
  for (let at = t.root; at !== null; at = value < at ? t.nodes[at].left : t.nodes[at].right) {
    out.push(at);
    if (at === value) return out;
  }
  return [];
}

/** Which way a lookup for `wanted` goes from the bead it stands on. */
export const turn = (at: number, wanted: number): 'left' | 'right' | 'here' => (wanted < at ? 'left' : wanted > at ? 'right' : 'here');

/** Left branch, the bead, right branch: the beads in sorted order. */
export function inOrder(t: Tree, from: number | null = t.root): number[] {
  if (from === null) return [];
  return [...inOrder(t, t.nodes[from].left), from, ...inOrder(t, t.nodes[from].right)];
}

/** The order that keeps the tree bushy: the middle bead, then the middles of the halves, a level at a time. */
export function middles(n: number): number[] {
  const out: number[] = [];
  let spans: [number, number][] = [[1, n]];
  while (spans.length) {
    const next: [number, number][] = [];
    for (const [lo, hi] of spans) {
      if (lo > hi) continue;
      const mid = Math.floor((lo + hi) / 2);
      out.push(mid);
      next.push([lo, mid - 1], [mid + 1, hi]);
    }
    spans = next;
  }
  return out;
}

/** 1, 2, 3 ... n: the order that grows a line. */
export const sorted = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/**
 * The fewest steps n beads can be planted for, over every shape a search tree of n beads can take: whichever
 * bead is at the top, the other n - 1 are each one step deeper than they are in the two trees under it.
 */
export function fewest(n: number): number {
  const best = [0, 0];
  for (let k = 2; k <= n; k++) {
    let least = Infinity;
    for (let left = 0; left < k; left++) least = Math.min(least, k - 1 + best[left] + best[k - 1 - left]);
    best[k] = least;
  }
  return best[n];
}

/** The same number as a formula: a tree packed level by level has its i-th bead floor(log2(i)) deep. */
export const packed = (n: number) => Array.from({ length: n }, (_, i) => Math.floor(Math.log2(i + 1))).reduce((a, b) => a + b, 0);

/** The steps a list of lookups costs in a tree: how deep each wanted bead sits. */
export const lookups = (t: Tree, wanted: number[]) => wanted.reduce((sum, value) => sum + seek(t, value).length - 1, 0);

// ---------- looking beads up, a turn at a time ----------

export type Search = {
  /** Which lookup of the list is live. Past the end, all are found. */
  at: number;
  /** The bead the walk stands on. */
  on: number;
  steps: number;
  /** Turns that were refused. */
  wrong: number;
};

export const search = (t: Tree): Search => ({ at: 0, on: t.root ?? 0, steps: 0, wrong: 0 });

/** Go left or right from where the walk stands. A turn away from the wanted bead is refused, and costs the same. */
export function go(t: Tree, wanted: number[], s: Search, way: 'left' | 'right'): { search: Search; moved: boolean } {
  const target = wanted[s.at];
  if (target === undefined || s.on === target) return { search: s, moved: false };
  const to = t.nodes[s.on][way];
  if (turn(s.on, target) !== way || to === null) return { search: { ...s, steps: s.steps + 1, wrong: s.wrong + 1 }, moved: false };
  return { search: { ...s, on: to, steps: s.steps + 1 }, moved: true };
}

/** The walk stands on the bead it wants. */
export const found = (wanted: number[], s: Search) => s.at < wanted.length && s.on === wanted[s.at];

/** Start the next lookup from the top. */
export const next = (t: Tree, s: Search): Search => ({ ...s, at: s.at + 1, on: t.root ?? 0 });

// ---------- reading a tree back in order, a tap at a time ----------

export type Reading = { read: number[]; steps: number; wrong: number };

export const reading = (): Reading => ({ read: [], steps: 0, wrong: 0 });

/** Tap a bead. It is read if it is the smallest one not read yet; any tap costs a step. */
export function read(t: Tree, r: Reading, value: number): { reading: Reading; right: boolean } {
  if (r.read.includes(value)) return { reading: r, right: false };
  const right = inOrder(t)[r.read.length] === value;
  return { reading: { read: right ? [...r.read, value] : r.read, steps: r.steps + 1, wrong: r.wrong + (right ? 0 : 1) }, right };
}

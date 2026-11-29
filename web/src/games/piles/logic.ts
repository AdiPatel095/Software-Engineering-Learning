// Pile up: piles of beads are merged two at a time until one is left, and a merge costs the size of the pile
// it makes, because every bead in it is moved. The merges form a tree: the first piles are its leaves, each
// merge is a node above the two piles it joined. A bead is moved once for every merge its pile is part of, so
// the total is each first pile's size times its depth in that tree, and the least total comes from always
// merging the two smallest piles (the tree Huffman's code builds).

/** A pile: one of the first piles (a leaf, `kids` null) or the merge of two, left one first. */
export type Pile = { id: number; size: number; kids: [number, number] | null };
/** `roots` are the piles still standing, left to right. `moved` is the beads moved so far. */
export type State = { piles: Pile[]; roots: number[]; moved: number };

export const start = (sizes: number[]): State => ({ piles: sizes.map((size, id) => ({ id, size, kids: null })), roots: sizes.map((_, id) => id), moved: 0 });

export const done = (s: State) => s.roots.length === 1;

/**
 * Merge two standing piles. The new pile stands where `a` stood, and whichever of the two stood further left
 * is its left half, so the piles under it stay side by side. Returns the same state if the two cannot merge.
 */
export function merge(s: State, a: number, b: number): State {
  const ia = s.roots.indexOf(a);
  const ib = s.roots.indexOf(b);
  if (ia < 0 || ib < 0 || a === b) return s;
  const pile: Pile = { id: s.piles.length, size: s.piles[a].size + s.piles[b].size, kids: ia < ib ? [a, b] : [b, a] };
  return { piles: [...s.piles, pile], roots: s.roots.filter((r) => r !== b).map((r) => (r === a ? pile.id : r)), moved: s.moved + pile.size };
}

/** What merging the two smallest every time costs. */
export function greedy(sizes: number[]): number {
  const left = [...sizes].sort((x, y) => x - y);
  let cost = 0;
  while (left.length > 1) {
    const merged = left.shift()! + left.shift()!;
    cost += merged;
    // Put it back where it belongs among the rest.
    const at = left.findIndex((v) => v > merged);
    left.splice(at < 0 ? left.length : at, 0, merged);
  }
  return cost;
}

/** The least the whole job can still come to from here: what has been moved, plus the best way to finish. */
export const leastStill = (s: State) => s.moved + greedy(s.roots.map((r) => s.piles[r].size));

/** The two standing piles the greedy rule merges next: the two smallest, the one further left first on a tie. */
export function smallestTwo(s: State): [number, number] {
  const [a, b] = [...s.roots].sort((x, y) => s.piles[x].size - s.piles[y].size || s.roots.indexOf(x) - s.roots.indexOf(y));
  return [a, b];
}

export type Place = {
  /** Where the pile stands, counted in first piles from the left (a merged pile stands midway between its halves). */
  x: number;
  /** How many merges high it is: 0 for a first pile. */
  height: number;
  /** How many merges it has been part of so far: its depth under the pile it is now in. */
  depth: number;
  standing: boolean;
};

/** Where every pile is drawn. The first piles are laid out left to right in the order their trees stand. */
export function layout(s: State): Place[] {
  const out: Place[] = [];
  let slot = 0;
  const walk = (id: number, depth: number): Place => {
    const kids = s.piles[id].kids;
    if (!kids) return (out[id] = { x: slot++, height: 0, depth, standing: depth === 0 });
    const l = walk(kids[0], depth + 1);
    const r = walk(kids[1], depth + 1);
    return (out[id] = { x: (l.x + r.x) / 2, height: Math.max(l.height, r.height) + 1, depth, standing: depth === 0 });
  };
  for (const root of s.roots) walk(root, 0);
  return out;
}

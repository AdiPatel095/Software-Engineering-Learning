// Shared starts: the rules of a prefix tree worked by hand. A tree is a flat list of nodes; node 0 is the
// root. Everything here is pure: the board keeps the state and calls these.

export type Node = { id: number; letter: string; parent: number; children: number[]; end: boolean };
export type Tree = Node[];

export const root = (): Tree => [{ id: 0, letter: '', parent: -1, children: [], end: false }];

const clone = (t: Tree): Tree => t.map((n) => ({ ...n, children: [...n.children] }));

/** The child of `at` with this letter, or -1. */
export const child = (t: Tree, at: number, letter: string) => t[at].children.find((c) => t[c].letter === letter) ?? -1;

/** A tree with a new bead under `at`. Returns the tree and the new bead's id. */
export function grow(t: Tree, at: number, letter: string): { tree: Tree; id: number } {
  const tree = clone(t);
  const id = tree.length;
  tree.push({ id, letter, parent: at, children: [], end: false });
  tree[at].children.push(id);
  return { tree, id };
}

/** The tree built from words, in order, with or without end marks. */
export function build(words: string[], marks = true): Tree {
  let t = root();
  for (const w of words) {
    let at = 0;
    for (const ch of w) {
      const c = child(t, at, ch);
      if (c >= 0) at = c;
      else ({ tree: t, id: at } = grow(t, at, ch));
    }
    if (marks) t[at].end = true;
  }
  return t;
}

/** The letters from the root down to a node. */
export function path(t: Tree, id: number): string {
  let s = '';
  for (let n = id; n > 0; n = t[n].parent) s = t[n].letter + s;
  return s;
}

/** The node a path of letters leads to from the root, or -1. */
export function find(t: Tree, letters: string): number {
  let at = 0;
  for (const ch of letters) {
    at = child(t, at, ch);
    if (at < 0) return -1;
  }
  return at;
}

/** End marks at or under a node. */
export function endsBelow(t: Tree, id: number): number {
  return (t[id].end ? 1 : 0) + t[id].children.reduce((s, c) => s + endsBelow(t, c), 0);
}

/** Beads in the tree (the root is not a bead). */
export const beads = (t: Tree) => t.length - 1;

// ---------- level 1: grow it ----------

export type GrowState = { tree: Tree; word: number; letter: number; cursor: number };
export type GrowMove = { kind: 'follow'; to: number } | { kind: 'grow' };
export type GrowResult = { state: GrowState; cost: number; refused: boolean; done: boolean };

export const growStart = (): GrowState => ({ tree: root(), word: 0, letter: 0, cursor: 0 });

/** One tap in level 1: follow a child of the cursor, or grow a new bead under it. */
export function growStep(words: string[], s: GrowState, m: GrowMove): GrowResult {
  const next = words[s.word][s.letter];
  const there = child(s.tree, s.cursor, next);
  let tree = s.tree;
  let to: number;
  if (m.kind === 'follow') {
    if (!s.tree[s.cursor].children.includes(m.to) || m.to !== there) return { state: s, cost: 1, refused: true, done: false };
    to = m.to;
  } else {
    if (there >= 0) return { state: s, cost: 1, refused: true, done: false };
    ({ tree, id: to } = grow(s.tree, s.cursor, next));
  }
  const cost = m.kind === 'grow' ? 1 : 0;
  // The word's last letter: the bead gets its end mark and the next word begins at the root.
  if (s.letter + 1 >= words[s.word].length) {
    tree = tree === s.tree ? clone(tree) : tree;
    tree[to].end = true;
    const word = s.word + 1;
    return { state: { tree, word, letter: 0, cursor: 0 }, cost, refused: false, done: word >= words.length };
  }
  return { state: { tree, word: s.word, letter: s.letter + 1, cursor: to }, cost, refused: false, done: false };
}

/** Level 1's par by breadth-first search over follow and grow actions (refused taps only add cost). */
export function growPar(words: string[]): number {
  // Every legal action costs 0 (follow) or 1 (grow): a 0-1 breadth-first search.
  const key = (s: GrowState) => `${s.word}:${s.letter}:${s.cursor}:${s.tree.map((n) => n.letter + n.parent + (n.end ? '!' : '')).join(',')}`;
  const seen = new Map<string, number>();
  const queue: [GrowState, number][] = [[growStart(), 0]];
  while (queue.length) {
    const [s, c] = queue.shift()!;
    const k = key(s);
    if (seen.has(k) && seen.get(k)! <= c) continue;
    seen.set(k, c);
    const moves: GrowMove[] = [{ kind: 'grow' }, ...s.tree[s.cursor].children.map((to) => ({ kind: 'follow' as const, to }))];
    for (const m of moves) {
      const r = growStep(words, s, m);
      if (r.refused) continue;
      if (r.done) return c + r.cost;
      if (r.cost === 0) queue.unshift([r.state, c]);
      else queue.push([r.state, c + 1]);
    }
  }
  return Infinity;
}

// ---------- level 2: starts with ----------

/** Letters compared when one word is tested against a prefix, and whether it fits. */
export function compare(word: string, prefix: string): { compared: number; fits: boolean } {
  for (let i = 0; i < prefix.length; i++) {
    if (i >= word.length) return { compared: i, fits: false };
    if (word[i] !== prefix[i]) return { compared: i + 1, fits: false };
  }
  return { compared: prefix.length, fits: true };
}

/** The cheapest answer to one prefix question, over both routes: the tree walk or testing every word. */
export function cheapestAnswer(t: Tree, words: string[], prefix: string): { tree: number; list: number } {
  // The tree: a search over walks from the root; each step down costs 1, and the answer can be read only
  // where the path spells the prefix.
  let tree = Infinity;
  const queue: [number, number][] = [[0, 0]];
  while (queue.length) {
    const [at, c] = queue.shift()!;
    if (path(t, at) === prefix) {
      tree = Math.min(tree, c);
      continue;
    }
    for (const ch of t[at].children) queue.push([ch, c + 1]);
  }
  const list = words.reduce((s, w) => s + compare(w, prefix).compared, 0);
  return { tree, list };
}

// ---------- level 4: any letter ----------

/** Beads that can be visited now: the root's children and the children of visited beads, not yet visited. */
export function visitable(t: Tree, visited: number[]): number[] {
  const open = [0, ...visited].flatMap((v) => t[v].children);
  return open.filter((c) => !visited.includes(c));
}

/** The end beads of the words that fit a pattern, where '.' is any one letter. */
export function matches(t: Tree, pattern: string): number[] {
  const out: number[] = [];
  const walk = (at: number, i: number) => {
    if (i === pattern.length) {
      if (t[at].end) out.push(at);
      return;
    }
    for (const c of t[at].children) if (pattern[i] === '.' || t[c].letter === pattern[i]) walk(c, i + 1);
  };
  walk(0, 0);
  return out;
}

/** Level 4's par: the fewest visits, by a breadth-first search over visiting orders, that reach every match. */
export function wildPar(t: Tree, pattern: string): number {
  const want = matches(t, pattern);
  const queue: number[][] = [[]];
  const seen = new Set<string>();
  while (queue.length) {
    const v = queue.shift()!;
    if (want.every((w) => v.includes(w))) return v.length;
    for (const c of visitable(t, v)) {
      const next = [...v, c];
      const k = [...next].sort((a, b) => a - b).join(',');
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push(next);
    }
  }
  return Infinity;
}

// ---------- layout: a column by the leaves under a bead, a row by its depth ----------

export type Place = { x: number; depth: number };

/**
 * Where every node sits: leaves take columns left to right, a parent is centred over its children. `seat`
 * adds one more child (level 1's "new" seat) under that node, laid out as its last child; it is returned as
 * the place with id -1.
 */
export function layout(t: Tree, seat?: number): { places: Map<number, Place>; leaves: number; depth: number } {
  const places = new Map<number, Place>();
  let col = 0;
  let deepest = 0;
  const walk = (id: number, depth: number): number => {
    deepest = Math.max(deepest, depth);
    const kids: number[] = [...t[id].children];
    const xs: number[] = kids.map((c) => walk(c, depth + 1));
    if (seat === id) {
      deepest = Math.max(deepest, depth + 1);
      const x = col + 0.5;
      col += 1;
      places.set(-1, { x, depth: depth + 1 });
      xs.push(x);
    }
    let x: number;
    if (xs.length === 0) {
      x = col + 0.5;
      col += 1;
    } else x = (xs[0] + xs[xs.length - 1]) / 2;
    places.set(id, { x, depth });
    return x;
  };
  walk(0, 0);
  return { places, leaves: Math.max(1, col), depth: deepest };
}

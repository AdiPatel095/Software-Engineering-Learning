// Echoes: "how many ways are there to climb n steps, taking 1 or 2 at a time?" asked as a tree of questions.
// ways(k) is the sum of ways(k-1) and ways(k-2); ways(0) and ways(1) are 1 and answer themselves. Splitting a
// question into the two it is the sum of costs one. Without a notebook every question on the board has to be
// split, however often it repeats. With one, the first answer to a question is written down and every later
// bead asking it is read for nothing. With only the notebook, it is filled in order and there is no tree.

export type Mode = 'bare' | 'book' | 'table';

export type Bead = {
  /** Its place in the tree: '' is the top, then L for the larger question below it and R for the smaller. */
  id: string;
  /** The question it asks: ways(k). */
  k: number;
  split: boolean;
  answer: number | null;
};

export type State = {
  n: number;
  /** Whether answers are written down the first time they are found. */
  book: boolean;
  beads: Record<string, Bead>;
  /** Bead ids in the order they appeared. */
  order: string[];
  /** The notebook: known[k] is ways(k) once some bead has answered it. Stays empty without a notebook. */
  known: (number | null)[];
};

export type Tap = {
  state: State;
  /** 'split' costs one; 'read' took the answer from the notebook for nothing; 'none' changed nothing. */
  did: 'split' | 'read' | 'none';
  /** The beads this tap answered, in the order they answered. */
  answered: string[];
  /** The questions this tap wrote into the notebook. */
  wrote: number[];
};

/** The ways to climb k steps, 1 or 2 at a time. */
export function ways(k: number): number {
  let before = 1;
  let last = 1;
  for (let i = 2; i <= k; i++) [before, last] = [last, before + last];
  return last;
}

export function start(n: number, book: boolean): State {
  const known: (number | null)[] = Array.from({ length: n + 1 }, () => null);
  if (book) known[0] = known[1] = 1;
  return { n, book, beads: { '': { id: '', k: n, split: false, answer: n < 2 ? 1 : null } }, order: [''], known };
}

export const solved = (s: State) => s.beads[''].answer !== null;

/** Tap a bead that has no answer yet: read it from the notebook when the question is there, else split it. */
export function tap(s: State, id: string): Tap {
  const bead = s.beads[id];
  if (!bead || bead.split || bead.answer !== null) return { state: s, did: 'none', answered: [], wrote: [] };
  const beads = { ...s.beads };
  const order = [...s.order];
  const known = [...s.known];
  const answered: string[] = [];
  const wrote: number[] = [];
  const settle = (at: string, value: number) => {
    beads[at] = { ...beads[at], answer: value };
    answered.push(at);
    if (s.book && known[beads[at].k] === null) {
      known[beads[at].k] = value;
      wrote.push(beads[at].k);
    }
  };

  const read = s.book && known[bead.k] !== null;
  if (read) settle(id, known[bead.k]!);
  else {
    beads[id] = { ...bead, split: true };
    for (const [side, k] of [['L', bead.k - 1], ['R', bead.k - 2]] as const) {
      beads[id + side] = { id: id + side, k, split: false, answer: k < 2 ? 1 : null };
      order.push(id + side);
      if (k < 2) answered.push(id + side);
    }
  }
  // An answer travels up: a bead answers itself once both of the beads below it have.
  let at: string | null = read ? (id === '' ? null : id.slice(0, -1)) : id;
  while (at !== null) {
    const left = beads[at + 'L'];
    const right = beads[at + 'R'];
    if (beads[at].answer !== null || !beads[at].split || left.answer === null || right.answer === null) break;
    settle(at, left.answer + right.answer);
    at = at === '' ? null : at.slice(0, -1);
  }
  return { state: { ...s, beads, order, known }, did: read ? 'read' : 'split', answered, wrote };
}

/** How many beads on the board ask ways(k). */
export const asked = (s: State, k: number) => s.order.reduce((count, id) => count + (s.beads[id].k === k ? 1 : 0), 0);

/** Questions that need a sum and that an earlier bead already asked: without a notebook, sums made twice. */
export function repeats(s: State): number {
  const asking = s.order.map((id) => s.beads[id].k).filter((k) => k >= 2);
  return asking.length - new Set(asking).size;
}

/** Every bead of the whole tree for ways(n), as if nothing were ever remembered. */
export function tree(n: number): Bead[] {
  const out: Bead[] = [];
  const grow = (id: string, k: number) => {
    out.push({ id, k, split: k >= 2, answer: ways(k) });
    if (k < 2) return;
    grow(id + 'L', k - 1);
    grow(id + 'R', k - 2);
  };
  grow('', n);
  return out;
}

/** The fewest sums that answer ways(n): every question on the bare tree, or one per different question. */
export const fewest = (n: number, mode: Mode) => (mode === 'bare' ? ways(n) - 1 : n - 1);

// ---------- the notebook alone ----------

/** The notebook with ways(0) and ways(1) written in and every other seat empty. */
export const emptyTable = (n: number): (number | null)[] => Array.from({ length: n + 1 }, (_, k) => (k < 2 ? 1 : null));

/** A seat can be filled once the two before it are. */
export const canFill = (t: (number | null)[], k: number) => k >= 2 && k < t.length && t[k] === null && t[k - 1] !== null && t[k - 2] !== null;

export function fill(t: (number | null)[], k: number): (number | null)[] {
  if (!canFill(t, k)) return t;
  const out = [...t];
  out[k] = t[k - 1]! + t[k - 2]!;
  return out;
}

// ---------- where the beads sit ----------

export type Spot = { x: number; y: number; d: number };
export type Plan = { spots: Record<string, Spot>; width: number; height: number };

/** The top bead's diameter, in the plan's own units. The board scales the plan to its well. */
export const TOP = 54;
const BASE = 11;
const SMALL = 20;
const GAP = 4;
const DROP = 10;

/** A bead is as large as its question: the two that answer themselves are small. */
export const diameter = (k: number, n: number) => (k < 2 ? BASE : SMALL + ((TOP - SMALL) * (k - 2)) / Math.max(1, n - 2));

/** A tidy tree: beads with nothing below them stand side by side, and every other bead is centered over its two. */
export function plan(beads: Pick<Bead, 'id' | 'k'>[], n: number): Plan {
  const has = new Map(beads.map((b) => [b.id, b]));
  const rows = [TOP / 2];
  for (let j = 0; j < n; j++) rows.push(rows[j] + (diameter(n - j, n) + diameter(n - j - 1, n)) / 2 + DROP);
  const spots: Record<string, Spot> = {};
  let edge = 0;
  let deepest = 0;
  const place = (id: string): number => {
    const bead = has.get(id)!;
    const d = diameter(bead.k, n);
    let x: number;
    if (has.has(id + 'L')) x = (place(id + 'L') + place(id + 'R')) / 2;
    else {
      x = edge + d / 2;
      edge += d + GAP;
    }
    deepest = Math.max(deepest, rows[id.length] + d / 2);
    spots[id] = { x, y: rows[id.length], d };
    return x;
  };
  place('');
  return { spots, width: edge - GAP, height: deepest };
}

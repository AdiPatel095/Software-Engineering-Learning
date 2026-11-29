// The right container: a script of calls on a handful of beads, run through a Java collection that is drawn
// doing the work. Every elementary step costs one: a slot written or read, a bead shifted one seat, a link
// followed, a comparison, a hash, a rebalancing turn. A comparison that ends in a swap (a heap sifting) is
// one step. So what a collection costs is counted here, call by call, the way the JDK does the work:
//   ArrayList      an array: get(i) reads one slot; add(0, x) and remove(0) shift every bead
//   ArrayDeque     a ring in an array: head and tail move, the beads never do
//   LinkedList     nodes: both ends in one step, a position only by walking from the nearer end
//   HashSet/Map    a table of 8 buckets (index = hash & 7); never more than 6 keys, so it never resizes
//   TreeSet/Map    a red-black tree: comparisons down one path, a turn for each rotation
//   PriorityQueue  a binary min-heap: siftUp and siftDown exactly as java.util.PriorityQueue
//   LinkedHashMap  access order: a hit moves the node to the newest end, the eldest is dropped when full

export type Kind = 'ArrayList' | 'ArrayDeque' | 'LinkedList' | 'HashSet' | 'TreeSet' | 'PriorityQueue' | 'HashMap' | 'TreeMap' | 'SortedList' | 'LinkedHashMap';

export type Op =
  | { op: 'addLast' | 'addFirst' | 'add' | 'put' | 'has' | 'floor' | 'use'; v: number }
  | { op: 'getAt'; i: number }
  | { op: 'takeFirst' | 'takeMin' | 'inOrder' };
export type OpName = Op['op'];

export type StepKind = 'write' | 'read' | 'shift' | 'hop' | 'compare' | 'hash' | 'turn' | 'move';

/** One job: what is already held, the calls to run, and the collections that can run them. */
export type Job = {
  name: string;
  init: number[];
  script: Op[];
  offers: Kind[];
  /** Seats drawn for an array. */
  seats: number;
  /** The most a cache holds (the `use` call). */
  holds?: number;
};

type TNode = { key: number; l: number; r: number; p: number; red: boolean };

export type State = {
  kind: Kind;
  seats: number;
  holds: number;
  /** ArrayList, SortedList, LinkedList, the order of a LinkedHashMap (eldest first), the slots of an ArrayDeque. */
  row: (number | null)[];
  head: number;
  tail: number;
  buckets: number[][];
  tree: TNode[];
  root: number;
  heap: number[];
  /** HashMap only: the keys copied out to be sorted. */
  copy: number[] | null;
};

// ---------- what is drawn ----------

export type Bead = { id: string; v: number; x: number; y: number };
export type Seat = { x: number; y: number; tag?: string };
export type Link = { x1: number; y1: number; x2: number; y2: number };
export type Mark = { x: number; y: number; text: string };
/** A picture of a collection, in units of one seat: w wide, h tall, everything placed by its middle. */
export type View = { w: number; h: number; seats: Seat[]; beads: Bead[]; links: Link[]; marks: Mark[] };
export type Frame = { view: View; lit: string[]; seat: number; kind: StepKind; cost: number };
export type Result = { state: State; frames: Frame[]; cost: number; out: string };

const RING = 8;
const BUCKETS = 8;
const ROW = 1.05;
const slot = (v: number) => v & (BUCKETS - 1);

function marks(at: [number, string][], y: number): Mark[] {
  const by = new Map<number, string[]>();
  for (const [x, text] of at) by.set(x, [...(by.get(x) ?? []), text]);
  return [...by].map(([x, texts]) => ({ x, y, text: texts.join(' ') }));
}

function inorder(s: State): { order: number[]; depth: Map<number, number> } {
  const order: number[] = [];
  const depth = new Map<number, number>();
  const walk = (i: number, d: number) => {
    if (i < 0) return;
    walk(s.tree[i].l, d + 1);
    order.push(i);
    depth.set(i, d);
    walk(s.tree[i].r, d + 1);
  };
  walk(s.root, 0);
  return { order, depth };
}

export function view(s: State): View {
  const seats: Seat[] = [];
  const beads: Bead[] = [];
  const links: Link[] = [];
  switch (s.kind) {
    case 'ArrayList':
    case 'SortedList': {
      for (let i = 0; i < s.seats; i++) seats.push({ x: i + 0.5, y: 1, tag: String(i) });
      s.row.forEach((v, i) => v !== null && beads.push({ id: String(v), v, x: i + 0.5, y: 1 }));
      return { w: s.seats, h: 1.6, seats, beads, links, marks: [] };
    }
    case 'ArrayDeque': {
      for (let i = 0; i < RING; i++) seats.push({ x: i + 0.5, y: 1, tag: String(i) });
      s.row.forEach((v, i) => v !== null && beads.push({ id: String(v), v, x: i + 0.5, y: 1 }));
      return { w: RING, h: 2.2, seats, beads, links, marks: marks([[s.head + 0.5, 'head'], [s.tail + 0.5, 'tail']], 1.72) };
    }
    case 'LinkedList': {
      const n = s.row.length;
      s.row.forEach((v, i) => beads.push({ id: String(v), v: v!, x: i + 0.5, y: 0.6 }));
      for (let i = 1; i < n; i++) links.push({ x1: i - 0.5, y1: 0.6, x2: i + 0.5, y2: 0.6 });
      return { w: Math.max(s.seats, n), h: 1.75, seats, beads, links, marks: n ? marks([[0.5, 'first'], [n - 0.5, 'last']], 1.32) : [] };
    }
    case 'HashSet':
    case 'HashMap': {
      const deep = Math.max(2, ...s.buckets.map((b) => b.length));
      s.buckets.forEach((b, i) => {
        seats.push({ x: i + 0.5, y: 1, tag: String(i) });
        b.forEach((v, j) => {
          beads.push({ id: String(v), v, x: i + 0.5, y: 1 + ROW * (j + 1) });
          links.push({ x1: i + 0.5, y1: 1 + ROW * j, x2: i + 0.5, y2: 1 + ROW * (j + 1) });
        });
      });
      const below = 1 + ROW * deep + 1.25;
      const pad = (BUCKETS - (s.copy?.length ?? 0)) / 2;
      s.copy?.forEach((v, i) => beads.push({ id: `c${v}`, v, x: pad + i + 0.5, y: below }));
      return { w: BUCKETS, h: s.kind === 'HashMap' ? below + 0.6 : 1 + ROW * deep + 0.6, seats, beads, links, marks: [] };
    }
    case 'LinkedHashMap': {
      const n = s.row.length;
      const pad = (BUCKETS - (s.holds + 1)) / 2;
      for (let i = 0; i < BUCKETS; i++) seats.push({ x: i + 0.5, y: 1, tag: String(i) });
      s.row.forEach((v, i) => beads.push({ id: String(v), v: v!, x: pad + i + 0.5, y: 2.45 }));
      for (let i = 1; i < n; i++) links.push({ x1: pad + i - 0.5, y1: 2.45, x2: pad + i + 0.5, y2: 2.45 });
      return { w: BUCKETS, h: 3.6, seats, beads, links, marks: n ? marks([[pad + 0.5, 'eldest'], [pad + n - 0.5, 'newest']], 3.17) : [] };
    }
    case 'TreeSet':
    case 'TreeMap': {
      const { order, depth } = inorder(s);
      const w = Math.max(order.length, 5);
      const x = new Map(order.map((i, at) => [i, (w - order.length) / 2 + at + 0.5]));
      const y = (i: number) => 0.6 + ROW * depth.get(i)!;
      for (const i of order) {
        const node = s.tree[i];
        beads.push({ id: String(node.key), v: node.key, x: x.get(i)!, y: y(i) });
        if (node.p >= 0) links.push({ x1: x.get(node.p)!, y1: y(node.p), x2: x.get(i)!, y2: y(i) });
      }
      return { w, h: 0.6 + ROW * 3 + 0.6, seats, beads, links, marks: [] };
    }
    case 'PriorityQueue': {
      const at = (i: number) => {
        const level = Math.floor(Math.log2(i + 1));
        return { x: ((i - (2 ** level - 1) + 0.5) * 8) / 2 ** level, y: 0.6 + ROW * level };
      };
      s.heap.forEach((v, i) => {
        beads.push({ id: String(v), v, ...at(i) });
        if (i > 0) links.push({ x1: at((i - 1) >> 1).x, y1: at((i - 1) >> 1).y, x2: at(i).x, y2: at(i).y });
      });
      return { w: 8, h: 0.6 + ROW * 3 + 0.6, seats, beads, links, marks: [] };
    }
  }
}

// ---------- the collections ----------

type Step = (kind: StepKind, lit?: (number | null)[], seat?: number, cost?: number) => void;

export function empty(kind: Kind, seats: number, holds = 0): State {
  return {
    kind,
    seats,
    holds,
    row: kind === 'ArrayDeque' ? Array.from({ length: RING }, () => null) : [],
    head: 0,
    tail: 0,
    buckets: Array.from({ length: BUCKETS }, () => []),
    tree: [],
    root: -1,
    heap: [],
    copy: null,
  };
}

const clone = (s: State): State => ({ ...s, row: [...s.row], buckets: s.buckets.map((b) => [...b]), tree: s.tree.map((n) => ({ ...n })), heap: [...s.heap], copy: s.copy && [...s.copy] });

/** The beads after `at` each move one seat left, one at a time. */
function closeGap(row: (number | null)[], at: number, step: Step) {
  for (let i = at + 1; i < row.length; i++) {
    row[i - 1] = row[i];
    row[i] = null;
    step('shift', [row[i - 1]]);
  }
  row.pop();
}

/** The beads from `at` on each move one seat right, the last one first. */
function openGap(row: (number | null)[], at: number, step: Step) {
  row.push(null);
  for (let i = row.length - 2; i >= at; i--) {
    row[i + 1] = row[i];
    row[i] = null;
    step('shift', [row[i + 1]]);
  }
}

/** Collections.min, then remove(Object): one pass to find the smallest, another to find it again. */
function takeMin(row: (number | null)[], step: Step): number {
  let at = 0;
  for (let i = 1; i < row.length; i++) {
    step('compare', [row[i], row[at]]);
    if (row[i]! < row[at]!) at = i;
  }
  for (let i = 0; i <= at; i++) step('compare', [row[i]]);
  return at;
}

function arrayList(s: State, op: Op, step: Step): string {
  const row = s.row;
  switch (op.op) {
    case 'addLast':
    case 'add':
      row.push(op.v);
      step('write', [op.v]);
      return '';
    case 'addFirst':
      openGap(row, 0, step);
      row[0] = op.v;
      step('write', [op.v]);
      return '';
    case 'getAt':
      step('read', [row[op.i]]);
      return String(row[op.i]);
    case 'takeFirst': {
      const v = row[0];
      step('read', [v]);
      row[0] = null;
      closeGap(row, 0, step);
      return String(v);
    }
    case 'has':
      for (const v of row) {
        step('compare', [v]);
        if (v === op.v) return 'true';
      }
      return 'false';
    case 'takeMin': {
      const at = takeMin(row, step);
      const v = row[at];
      row[at] = null;
      closeGap(row, at, step);
      return String(v);
    }
    case 'use': {
      // if (!list.remove((Integer) k) && list.size() == holds) list.remove(0);  list.add(k);
      let at = -1;
      for (let i = 0; i < row.length && at < 0; i++) {
        step('compare', [row[i]]);
        if (row[i] === op.v) at = i;
      }
      let out = 'hit';
      if (at >= 0) {
        row[at] = null;
        closeGap(row, at, step);
      } else if (row.length === s.holds) {
        out = `miss, ${row[0]} dropped`;
        step('read', [row[0]]);
        row[0] = null;
        closeGap(row, 0, step);
      } else out = 'miss';
      row.push(op.v);
      step('write', [op.v]);
      return out;
    }
    default:
      throw new Error(`ArrayList cannot ${op.op}`);
  }
}

function arrayDeque(s: State, op: Op, step: Step): string {
  switch (op.op) {
    case 'addLast':
      s.row[s.tail] = op.v;
      s.tail = (s.tail + 1) % RING;
      step('write', [op.v]);
      return '';
    case 'addFirst':
      s.head = (s.head + RING - 1) % RING;
      s.row[s.head] = op.v;
      step('write', [op.v]);
      return '';
    case 'takeFirst': {
      const v = s.row[s.head];
      step('read', [v]);
      s.row[s.head] = null;
      s.head = (s.head + 1) % RING;
      return String(v);
    }
    default:
      throw new Error(`ArrayDeque cannot ${op.op}`);
  }
}

function linkedList(s: State, op: Op, step: Step): string {
  const row = s.row;
  const n = row.length;
  switch (op.op) {
    case 'addLast':
    case 'add':
      row.push(op.v);
      step('write', [op.v]);
      return '';
    case 'addFirst':
      row.unshift(op.v);
      step('write', [op.v]);
      return '';
    case 'takeFirst':
      step('read', [row[0]]);
      return String(row.shift());
    case 'getAt':
      // LinkedList.node(i): from the first node when i is in the front half, else back from the last.
      if (op.i < n >> 1) for (let j = 0; j <= op.i; j++) step('hop', [row[j]]);
      else for (let j = n - 1; j >= op.i; j--) step('hop', [row[j]]);
      return String(row[op.i]);
    case 'has':
      for (const v of row) {
        step('compare', [v]);
        if (v === op.v) return 'true';
      }
      return 'false';
    case 'takeMin':
      return String(row.splice(takeMin(row, step), 1)[0]);
    case 'use': {
      // if (!list.remove((Integer) k) && list.size() == holds) list.removeFirst();  list.add(k);
      let at = -1;
      for (let i = 0; i < n && at < 0; i++) {
        step('compare', [row[i]]);
        if (row[i] === op.v) at = i;
      }
      let out = 'hit';
      if (at >= 0) row.splice(at, 1);
      else if (n === s.holds) {
        out = `miss, ${row[0]} dropped`;
        step('read', [row[0]]);
        row.shift();
      } else out = 'miss';
      row.push(op.v);
      step('write', [op.v]);
      return out;
    }
    default:
      throw new Error(`LinkedList cannot ${op.op}`);
  }
}

/** One hash, then the chain in that bucket, node by node. True when the key is there. */
function probe(s: State, v: number, step: Step): boolean {
  step('hash', [], slot(v));
  for (const k of s.buckets[slot(v)]) {
    step('compare', [k]);
    if (k === v) return true;
  }
  return false;
}

/**
 * ComparableTimSort on fewer than 32 elements: find the run at the front (reversing it when it descends),
 * then binary insertion for the rest. A bead moving one seat is a shift.
 */
export function sortSmall(a: number[], step: (kind: StepKind, lit: number[]) => void) {
  const n = a.length;
  if (n < 2) return;
  let run = 2;
  step('compare', [a[1], a[0]]);
  if (a[1] < a[0]) {
    while (run < n && (step('compare', [a[run], a[run - 1]]), a[run] < a[run - 1])) run++;
    for (let lo = 0, hi = run - 1; lo < hi; lo++, hi--) {
      [a[lo], a[hi]] = [a[hi], a[lo]];
      step('shift', [a[lo], a[hi]]);
    }
  } else {
    while (run < n && (step('compare', [a[run], a[run - 1]]), a[run] >= a[run - 1])) run++;
  }
  for (let start = run; start < n; start++) {
    const pivot = a[start];
    let left = 0;
    let right = start;
    while (left < right) {
      const mid = (left + right) >>> 1;
      step('compare', [pivot, a[mid]]);
      if (pivot < a[mid]) right = mid;
      else left = mid + 1;
    }
    for (let k = start; k > left; k--) {
      [a[k], a[k - 1]] = [a[k - 1], a[k]];
      step('shift', [a[k]]);
    }
  }
}

function hashed(s: State, op: Op, step: Step): string {
  switch (op.op) {
    case 'add':
    case 'put':
      if (probe(s, op.v, step)) return 'false';
      s.buckets[slot(op.v)].push(op.v);
      step('write', [op.v]);
      return '';
    case 'has':
      return String(probe(s, op.v, step));
    case 'floor': {
      // No order to lean on: every key is compared.
      let best: number | null = null;
      for (const k of s.buckets.flat()) {
        step('compare', [k]);
        if (k <= op.v && (best === null || k > best)) best = k;
      }
      return String(best);
    }
    case 'inOrder': {
      const copy: number[] = (s.copy = []);
      for (const k of s.buckets.flat()) {
        copy.push(k);
        step('read', [k]);
      }
      sortSmall(copy, (kind, lit) => step(kind, lit.map((v) => -v)));
      for (const k of copy) step('read', [-k]);
      return `[${copy.join(', ')}]`;
    }
    default:
      throw new Error(`${s.kind} cannot ${op.op}`);
  }
}

function linkedHashMap(s: State, op: Op, step: Step): string {
  if (op.op !== 'use') throw new Error(`LinkedHashMap cannot ${op.op}`);
  const row = s.row;
  // get(k): on a hit, afterNodeAccess moves the node to the newest end (unless it is there already).
  if (probe(s, op.v, step)) {
    if (row[row.length - 1] !== op.v) {
      row.splice(row.indexOf(op.v), 1);
      row.push(op.v);
      step('write', [op.v]);
    }
    return 'hit';
  }
  // put(k, v): hash again, walk the bucket to its end, hang the node, then drop the eldest when over.
  probe(s, op.v, step);
  s.buckets[slot(op.v)].push(op.v);
  row.push(op.v);
  step('write', [op.v]);
  if (row.length <= s.holds) return 'miss';
  const eldest = row[0]!;
  probe(s, eldest, step);
  s.buckets[slot(eldest)].splice(s.buckets[slot(eldest)].indexOf(eldest), 1);
  row.shift();
  return `miss, ${eldest} dropped`;
}

function rotate(s: State, x: number, left: boolean) {
  const t = s.tree;
  const y = left ? t[x].r : t[x].l;
  const inner = left ? t[y].l : t[y].r;
  if (left) t[x].r = inner;
  else t[x].l = inner;
  if (inner >= 0) t[inner].p = x;
  t[y].p = t[x].p;
  if (t[x].p < 0) s.root = y;
  else if (t[t[x].p].l === x) t[t[x].p].l = y;
  else t[t[x].p].r = y;
  if (left) t[y].l = x;
  else t[y].r = x;
  t[x].p = y;
}

/** TreeMap.fixAfterInsertion. */
function fixAfterInsertion(s: State, at: number, step: Step) {
  const t = s.tree;
  let x = at;
  t[x].red = true;
  while (x !== s.root && t[t[x].p].red) {
    const p = t[x].p;
    const g = t[p].p;
    const left = p === t[g].l;
    const uncle = left ? t[g].r : t[g].l;
    if (uncle >= 0 && t[uncle].red) {
      t[p].red = false;
      t[uncle].red = false;
      t[g].red = true;
      x = g;
    } else {
      if (x === (left ? t[p].r : t[p].l)) {
        x = p;
        rotate(s, x, left);
        step('turn', [t[x].key, t[t[x].p].key]);
      }
      const parent = t[x].p;
      const grand = t[parent].p;
      t[parent].red = false;
      t[grand].red = true;
      rotate(s, grand, !left);
      step('turn', [t[parent].key, t[grand].key]);
    }
  }
  t[s.root].red = false;
}

function tree(s: State, op: Op, step: Step): string {
  const t = s.tree;
  switch (op.op) {
    case 'add':
    case 'put': {
      let at = s.root;
      let parent = -1;
      while (at >= 0) {
        step('compare', [t[at].key]);
        if (op.v === t[at].key) return 'false';
        parent = at;
        at = op.v < t[at].key ? t[at].l : t[at].r;
      }
      t.push({ key: op.v, l: -1, r: -1, p: parent, red: false });
      const made = t.length - 1;
      if (parent < 0) s.root = made;
      else if (op.v < t[parent].key) t[parent].l = made;
      else t[parent].r = made;
      step('write', [op.v]);
      fixAfterInsertion(s, made, step);
      return '';
    }
    case 'has': {
      let at = s.root;
      while (at >= 0) {
        step('compare', [t[at].key]);
        if (op.v === t[at].key) return 'true';
        at = op.v < t[at].key ? t[at].l : t[at].r;
      }
      return 'false';
    }
    case 'floor': {
      // TreeMap.getFloorEntry: down by comparisons; from a dead end on the left, back up to the last right turn.
      let at = s.root;
      while (at >= 0) {
        step('compare', [t[at].key]);
        if (op.v > t[at].key) {
          if (t[at].r < 0) return String(t[at].key);
          at = t[at].r;
        } else if (op.v < t[at].key) {
          if (t[at].l >= 0) at = t[at].l;
          else {
            let child = at;
            let parent = t[at].p;
            if (parent >= 0) step('hop', [t[parent].key]);
            while (parent >= 0 && child === t[parent].l) {
              child = parent;
              parent = t[parent].p;
              if (parent >= 0) step('hop', [t[parent].key]);
            }
            return parent < 0 ? 'null' : String(t[parent].key);
          }
        } else return String(t[at].key);
      }
      return 'null';
    }
    case 'inOrder': {
      const keys = inorder(s).order.map((i) => t[i].key);
      for (const k of keys) step('read', [k]);
      return `[${keys.join(', ')}]`;
    }
    default:
      throw new Error(`${s.kind} cannot ${op.op}`);
  }
}

function sortedList(s: State, op: Op, step: Step): string {
  const row = s.row;
  // Collections.binarySearch: the index when found, else where it would go.
  const search = (v: number) => {
    let low = 0;
    let high = row.length - 1;
    while (low <= high) {
      const mid = (low + high) >>> 1;
      step('compare', [row[mid]]);
      if (row[mid]! < v) low = mid + 1;
      else if (row[mid]! > v) high = mid - 1;
      else return { found: true, at: mid };
    }
    return { found: false, at: low };
  };
  switch (op.op) {
    case 'add':
    case 'put': {
      const { found, at } = search(op.v);
      if (found) return 'false';
      openGap(row, at, step);
      row[at] = op.v;
      step('write', [op.v]);
      return '';
    }
    case 'has':
      return String(search(op.v).found);
    case 'floor': {
      const { found, at } = search(op.v);
      const i = found ? at : at - 1;
      if (i < 0) return 'null';
      step('read', [row[i]]);
      return String(row[i]);
    }
    case 'inOrder':
      for (const k of row) step('read', [k]);
      return `[${row.join(', ')}]`;
    default:
      throw new Error(`A sorted ArrayList cannot ${op.op}`);
  }
}

function priorityQueue(s: State, op: Op, step: Step): string {
  const h = s.heap;
  const swap = (i: number, j: number) => {
    [h[i], h[j]] = [h[j], h[i]];
    step('move', [h[i], h[j]], -1, 0);
  };
  switch (op.op) {
    case 'add': {
      // offer: write at the end, then siftUp.
      let k = h.length;
      h.push(op.v);
      step('write', [op.v]);
      while (k > 0) {
        const parent = (k - 1) >>> 1;
        step('compare', [op.v, h[parent]]);
        if (op.v >= h[parent]) break;
        swap(k, parent);
        k = parent;
      }
      return '';
    }
    case 'takeMin': {
      // poll: read the root, bring the last one up, then siftDown.
      const out = h[0];
      step('read', [out]);
      const x = h.pop()!;
      const n = h.length;
      if (n > 0) {
        h[0] = x;
        step('move', [x], -1, 0);
        let k = 0;
        while (k < n >>> 1) {
          let child = 2 * k + 1;
          if (child + 1 < n) {
            step('compare', [h[child], h[child + 1]]);
            if (h[child] > h[child + 1]) child++;
          }
          step('compare', [x, h[child]]);
          if (x <= h[child]) break;
          swap(k, child);
          k = child;
        }
      }
      return String(out);
    }
    default:
      throw new Error(`PriorityQueue cannot ${op.op}`);
  }
}

const RUN: Record<Kind, (s: State, op: Op, step: Step) => string> = {
  ArrayList: arrayList,
  ArrayDeque: arrayDeque,
  LinkedList: linkedList,
  HashSet: hashed,
  HashMap: hashed,
  TreeSet: tree,
  TreeMap: tree,
  SortedList: sortedList,
  PriorityQueue: priorityQueue,
  LinkedHashMap: linkedHashMap,
};

/** The calls each collection has a method for. */
export const CAN: Record<Kind, OpName[]> = {
  ArrayList: ['addLast', 'addFirst', 'getAt', 'takeFirst', 'add', 'has', 'takeMin', 'use'],
  ArrayDeque: ['addLast', 'addFirst', 'takeFirst'],
  LinkedList: ['addLast', 'addFirst', 'getAt', 'takeFirst', 'add', 'has', 'takeMin', 'use'],
  HashSet: ['add', 'has'],
  HashMap: ['put', 'floor', 'inOrder'],
  TreeSet: ['add', 'has'],
  TreeMap: ['put', 'floor', 'inOrder'],
  SortedList: ['put', 'floor', 'inOrder'],
  PriorityQueue: ['add', 'takeMin'],
  LinkedHashMap: ['use'],
};

/** Run one call. The state given is left as it was. */
export function apply(s0: State, op: Op): Result {
  const s = clone(s0);
  s.copy = null;
  const frames: Frame[] = [];
  // A negative id is a bead in the sorted copy of a HashMap's keys.
  const step: Step = (kind, lit = [], seat = -1, cost = 1) => frames.push({ view: view(s), lit: lit.filter((v) => v !== null).map((v) => (v < 0 ? `c${-v}` : String(v))), seat, kind, cost });
  const out = RUN[s.kind](s, op, step);
  return { state: s, frames, cost: frames.reduce((sum, f) => sum + f.cost, 0), out };
}

/** The collection as it stands before a job's script: what is already held went in by its own calls. */
export function fresh(kind: Kind, job: Job): State {
  let s = empty(kind, job.seats, job.holds ?? 0);
  const how: OpName = CAN[kind].includes('use') && job.holds ? 'use' : CAN[kind].includes('addLast') ? 'addLast' : CAN[kind].includes('put') ? 'put' : 'add';
  for (const v of job.init) s = apply(s, { op: how, v } as Op).state;
  return s;
}

/** What a whole job costs in one collection, and what each call returned. */
export function play(kind: Kind, job: Job): { cost: number; outs: string[] } {
  let s = fresh(kind, job);
  let cost = 0;
  const outs: string[] = [];
  for (const op of job.script) {
    const r = apply(s, op);
    s = r.state;
    cost += r.cost;
    outs.push(r.out);
  }
  return { cost, outs };
}

/** Every way of picking one collection per job, cheapest first. */
export function totals(jobs: Job[]): number[] {
  let sums = [0];
  for (const job of jobs) sums = sums.flatMap((sum) => job.offers.map((kind) => sum + play(kind, job).cost));
  return sums.sort((a, b) => a - b);
}

/** The fewest steps the jobs can be run for, and the next best total. */
export function parFor(jobs: Job[]): { par: number; fair: number } {
  const all = totals(jobs);
  return { par: all[0], fair: all.find((t) => t > all[0]) ?? all[0] };
}

// ---------- words ----------

/** What a call is, in plain words. */
export function say(op: Op): string {
  switch (op.op) {
    case 'addLast': return `add ${op.v} at the end`;
    case 'addFirst': return `add ${op.v} at the front`;
    case 'add': return `add ${op.v}`;
    case 'put': return `put key ${op.v}`;
    case 'has': return `is ${op.v} in there?`;
    case 'floor': return `nearest key at or below ${op.v}`;
    case 'use': return `use ${op.v}`;
    case 'getAt': return `get position ${op.i}`;
    case 'takeFirst': return 'take the first';
    case 'takeMin': return 'take the smallest';
    case 'inOrder': return 'read the keys in order';
  }
}

/** What a call came back with, in plain words. */
export function said(op: Op, out: string): string {
  switch (op.op) {
    case 'takeFirst':
    case 'takeMin': return `took ${out}`;
    case 'getAt': return `got ${out}`;
    case 'has': return out === 'true' ? 'it is in there' : 'it is not in there';
    case 'floor': return out === 'null' ? 'no key that low' : `nearest is ${out}`;
    case 'inOrder': return `read ${out.slice(1, -1)}`;
    case 'use': return out;
    default: return '';
  }
}

export const GROUP: Record<OpName, string> = {
  addLast: 'add at the end',
  addFirst: 'add at the front',
  add: 'add',
  put: 'put key',
  has: 'is it in there?',
  floor: 'nearest key at or below',
  use: 'use',
  getAt: 'get position',
  takeFirst: 'take the first',
  takeMin: 'take the smallest',
  inOrder: 'read the keys in order',
};

export const NAME: Record<Kind, string> = {
  ArrayList: 'ArrayList',
  ArrayDeque: 'ArrayDeque',
  LinkedList: 'LinkedList',
  HashSet: 'HashSet',
  HashMap: 'HashMap',
  TreeSet: 'TreeSet',
  TreeMap: 'TreeMap',
  SortedList: 'ArrayList, kept sorted',
  PriorityQueue: 'PriorityQueue',
  LinkedHashMap: 'LinkedHashMap',
};

/** The Java that makes the call on this collection, as it stands. */
export function call(s: State, op: Op): string {
  const v = 'v' in op ? op.v : 0;
  const list = s.kind === 'ArrayList' || s.kind === 'LinkedList';
  switch (op.op) {
    case 'addLast': return s.kind === 'ArrayList' ? `add(${v})` : `offer(${v})`;
    case 'addFirst': return s.kind === 'ArrayList' ? `add(0, ${v})` : `offerFirst(${v})`;
    case 'getAt': return `get(${op.i})`;
    case 'takeFirst': return s.kind === 'ArrayList' ? 'remove(0)' : 'poll()';
    case 'add': return s.kind === 'PriorityQueue' ? `offer(${v})` : `add(${v})`;
    case 'put': return s.kind === 'SortedList' ? `binarySearch(list, ${v}), add(i, ${v})` : `put(${v}, v)`;
    case 'has': return `contains(${v})`;
    case 'takeMin': return list ? 'remove(Collections.min(list))' : 'poll()';
    case 'floor': return s.kind === 'TreeMap' ? `floorKey(${v})` : s.kind === 'SortedList' ? `binarySearch(list, ${v}), get(i)` : 'for (int k : map.keySet())';
    case 'inOrder': return s.kind === 'HashMap' ? 'new ArrayList<>(keySet()), sort(null)' : s.kind === 'TreeMap' ? 'for (int k : map.keySet())' : 'for (int k : list)';
    case 'use': {
      const held = s.row.includes(v);
      if (s.kind === 'LinkedHashMap') return held ? `get(${v})` : `get(${v}), put(${v}, v)`;
      const drop = !held && s.row.length === s.holds ? (s.kind === 'ArrayList' ? 'remove(0), ' : 'removeFirst(), ') : '';
      return `remove((Integer) ${v}), ${drop}add(${v})`;
    }
  }
}

const WORD: Record<StepKind, [string, string]> = {
  write: ['write', 'writes'],
  read: ['read', 'reads'],
  shift: ['shift', 'shifts'],
  hop: ['link followed', 'links followed'],
  compare: ['comparison', 'comparisons'],
  hash: ['hash', 'hashes'],
  turn: ['turn', 'turns'],
  move: ['', ''],
};

/** "1 read, 5 shifts": what a call's steps were. */
export function tally(frames: Frame[]): string {
  const count = new Map<StepKind, number>();
  for (const f of frames) if (f.cost) count.set(f.kind, (count.get(f.kind) ?? 0) + f.cost);
  return [...count].map(([kind, n]) => `${n} ${WORD[kind][n === 1 ? 0 : 1]}`).join(', ');
}

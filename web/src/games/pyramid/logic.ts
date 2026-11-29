// Pyramid: a binary min-heap. No parent may be larger than one of its children, which is enough to keep the
// smallest bead on top. The beads sit in an array: seat i has its parent at (i - 1) / 2 and its children at
// 2i + 1 and 2i + 2.
// A script of operations is played one at a time, and each leaves at most one bead out of place (the loose
// bead): an add drops a bead into the next free seat at the bottom; a take removes the top and lifts the last
// bead into its place. The player repairs the pyramid by trading the loose bead with its parent or with one of
// its children, 1 a trade, and the operation is over when no parent is larger than a child.
// With `keep` set, the pyramid may hold only that many beads: once it is full, each new bead is either let
// pass (right only when it is no larger than the top) or put in place of the top. A wrong call is refused and
// costs 1.

export type Op = number | 'take';
export type Setup = { start: number[]; ops: Op[]; keep?: number };
/** `loose` is the seat of the bead being sifted, or null when the pyramid is in order. `gone` is what has left. */
export type State = { heap: number[]; loose: number | null; at: number; gone: number[] };
export type Move = { type: 'next' } | { type: 'pass' } | { type: 'put' } | { type: 'trade'; with: number };

export const parent = (i: number) => (i - 1) >> 1;
export const kids = (i: number, n: number) => [2 * i + 1, 2 * i + 2].filter((c) => c < n);
/** Which row of the pyramid a seat is in, the top being row 0. */
export const rowOf = (i: number) => Math.floor(Math.log2(i + 1));

/** Parents that are larger than one of their children. */
export function broken(heap: number[]): number {
  let count = 0;
  for (let i = 0; i < heap.length; i++) if (kids(i, heap.length).some((c) => heap[c] < heap[i])) count++;
  return count;
}

export const start = (setup: Setup): State => ({ heap: [...setup.start], loose: null, at: 0, gone: [] });

export const done = (setup: Setup, s: State) => s.at >= setup.ops.length && s.loose === null;

/** What the next operation asks of the player. Nothing while a bead is loose, or once the script is over. */
export function asks(setup: Setup, s: State): 'add' | 'take' | 'choose' | null {
  if (s.loose !== null || s.at >= setup.ops.length) return null;
  if (setup.ops[s.at] === 'take') return s.heap.length ? 'take' : null;
  return setup.keep !== undefined && s.heap.length >= setup.keep ? 'choose' : 'add';
}

/** The seat stays loose only while the pyramid is out of order. */
const settle = (heap: number[], seat: number) => (broken(heap) ? seat : null);

/**
 * Make a move. `ok` is false when nothing happened: the move is not open right now (cost 0), or it was the
 * wrong call on a bead that wanted to pass or to stay (cost 1).
 */
export function apply(setup: Setup, s: State, m: Move): { state: State; ok: boolean; cost: number } {
  const no = (cost = 0) => ({ state: s, ok: false, cost });
  const yes = (state: State, cost = 0) => ({ state, ok: true, cost });
  if (m.type === 'trade') {
    const i = s.loose;
    if (i === null || (m.with !== parent(i) && !kids(i, s.heap.length).includes(m.with))) return no();
    const heap = [...s.heap];
    [heap[i], heap[m.with]] = [heap[m.with], heap[i]];
    return yes({ ...s, heap, loose: settle(heap, m.with) }, 1);
  }
  const ask = asks(setup, s);
  const op = setup.ops[s.at];
  if (m.type === 'next') {
    if (ask === 'add') {
      const heap = [...s.heap, op as number];
      return yes({ ...s, heap, at: s.at + 1, loose: settle(heap, heap.length - 1) });
    }
    if (ask === 'take') {
      const heap = s.heap.slice(0, -1);
      if (heap.length) heap[0] = s.heap[s.heap.length - 1];
      return yes({ heap, at: s.at + 1, gone: [...s.gone, s.heap[0]], loose: settle(heap, 0) });
    }
    return no();
  }
  if (ask !== 'choose') return no();
  const bead = op as number;
  const fits = bead > s.heap[0];
  if (m.type === 'pass') return fits ? no(1) : yes({ ...s, at: s.at + 1, gone: [...s.gone, bead] });
  if (!fits) return no(1);
  const heap = [...s.heap];
  heap[0] = bead;
  return yes({ heap, at: s.at + 1, gone: [...s.gone, s.heap[0]], loose: settle(heap, 0) });
}

/** The move the textbook makes: sift up past larger parents, sift down into the smaller child. */
export function textbook(setup: Setup, s: State): Move {
  const i = s.loose;
  if (i === null) {
    if (asks(setup, s) !== 'choose') return { type: 'next' };
    return { type: (setup.ops[s.at] as number) > s.heap[0] ? 'put' : 'pass' };
  }
  const p = parent(i);
  if (p >= 0 && s.heap[p] > s.heap[i]) return { type: 'trade', with: p };
  const [first, second] = kids(i, s.heap.length);
  return { type: 'trade', with: second !== undefined && s.heap[second] < s.heap[first] ? second : first };
}

/** Plays the whole script the textbook way: the trades it spends, where it ends, and the most beads ever held. */
export function play(setup: Setup): { trades: number; state: State; most: number } {
  let s = start(setup);
  let trades = 0;
  let most = s.heap.length;
  while (!done(setup, s)) {
    const r = apply(setup, s, textbook(setup, s));
    if (!r.ok) throw new Error('pyramid: the script cannot be played');
    s = r.state;
    trades += r.cost;
    most = Math.max(most, s.heap.length);
  }
  return { trades, state: s, most };
}

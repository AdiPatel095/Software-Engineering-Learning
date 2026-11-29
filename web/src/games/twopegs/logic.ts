// Two pegs: a peg holds beads one on top of another and gives up only its top bead (a stack). A line of
// things comes at the pegs one at a time: beads that arrive, and requests that take one particular bead away.
//   queue:    a request wants the oldest bead still waiting. Beads land on peg A and leave from peg B only, so
//             no bead can leave in fewer than three moves (in, across, out), and the only way to spend exactly
//             three is to pour A into B when B is empty and at no other time.
//   brackets: an opener is put on either peg. A closer takes away the opener it closes, which is always the
//             newest bracket still open, from the top of either peg. One move a bracket.
// Every move of a bead costs 1. Asking a peg for a bead that is not on its top is refused and still costs 1.

export type Mode = 'queue' | 'brackets';
export type Peg = 'a' | 'b';
/** One thing in the line: a bead that arrives ('in'), or a request that takes bead `bead` away ('out'). */
export type Item = { type: 'in' | 'out'; bead: number; kind: number };
/** Pegs are listed bottom first, so the last bead is the top one. `out` is the beads that have left, in order. */
export type State = { mode: Mode; line: Item[]; at: number; a: number[]; b: number[]; out: number[] };
export type Move = { type: 'take'; peg: Peg } | { type: 'cross'; from: Peg } | { type: 'serve'; from: Peg };

export const OPENERS = '([{';
export const CLOSERS = ')]}';

/**
 * Reads a level's script. A queue is written with '+' (a bead arrives) and '-' (serve the oldest): beads are
 * numbered from 0 in the order they arrive, and the k-th request wants bead k. Brackets are written as
 * themselves: each opener is a bead, and each closer wants the opener it closes.
 */
export function parse(script: string, mode: Mode): Item[] {
  const line: Item[] = [];
  if (mode === 'queue') {
    let arrived = 0;
    let served = 0;
    for (const c of script) {
      if (c === '+') line.push({ type: 'in', bead: arrived++, kind: 0 });
      else if (c === '-' && served < arrived) line.push({ type: 'out', bead: served++, kind: 0 });
      else throw new Error(`twopegs: "${script}" asks for a bead that has not arrived`);
    }
    return line;
  }
  const open: { bead: number; kind: number }[] = [];
  let beads = 0;
  for (const c of script) {
    if (OPENERS.includes(c)) {
      const opener = { bead: beads++, kind: OPENERS.indexOf(c) };
      open.push(opener);
      line.push({ type: 'in', ...opener });
    } else {
      const opener = open.pop();
      if (!opener || CLOSERS.indexOf(c) !== opener.kind) throw new Error(`twopegs: "${script}" is not well formed`);
      line.push({ type: 'out', ...opener });
    }
  }
  if (open.length) throw new Error(`twopegs: "${script}" leaves a bracket open`);
  return line;
}

export const start = (line: Item[], mode: Mode): State => ({ mode, line, at: 0, a: [], b: [], out: [] });

export const done = (s: State) => s.at >= s.line.length;

export const other = (peg: Peg): Peg => (peg === 'a' ? 'b' : 'a');

/** How many beads are in the line. */
export const beadsIn = (line: Item[]) => line.filter((i) => i.type === 'in').length;

/** The most beads that are ever on the pegs at once. */
export function mostWaiting(line: Item[]): number {
  let now = 0;
  let most = 0;
  for (const item of line) {
    now += item.type === 'in' ? 1 : -1;
    most = Math.max(most, now);
  }
  return most;
}

const pegs = (s: State, peg: Peg, beads: number[], rest: number[]): Pick<State, 'a' | 'b'> => (peg === 'a' ? { a: beads, b: rest } : { a: rest, b: beads });

/**
 * Make a move. `ok` is false when nothing happened: the move is not open right now (cost 0), or a peg was
 * asked for a bead that is not on its top (cost 1).
 */
export function apply(s: State, m: Move): { state: State; ok: boolean; cost: number } {
  const next = s.line[s.at];
  const no = (cost = 0) => ({ state: s, ok: false, cost });
  if (m.type === 'cross') {
    const from = s[m.from];
    if (!from.length) return no();
    const to = [...s[other(m.from)], from[from.length - 1]];
    return { state: { ...s, ...pegs(s, m.from, from.slice(0, -1), to) }, ok: true, cost: 1 };
  }
  if (m.type === 'take') {
    if (next?.type !== 'in' || (s.mode === 'queue' && m.peg !== 'a')) return no();
    return { state: { ...s, at: s.at + 1, ...pegs(s, m.peg, [...s[m.peg], next.bead], s[other(m.peg)]) }, ok: true, cost: 1 };
  }
  if (next?.type !== 'out' || (s.mode === 'queue' && m.from !== 'b')) return no();
  const from = s[m.from];
  if (!from.length) return no();
  if (from[from.length - 1] !== next.bead) return no(1);
  return { state: { ...s, at: s.at + 1, out: [...s.out, next.bead], ...pegs(s, m.from, from.slice(0, -1), s[other(m.from)]) }, ok: true, cost: 1 };
}

/** Plays a queue with a rule for what to do at a request, and returns the moves it spends. */
function play(line: Item[], atRequest: (go: (m: Move) => void, s: () => State) => void): number {
  let s = start(line, 'queue');
  let cost = 0;
  const go = (m: Move) => {
    const r = apply(s, m);
    if (!r.ok) throw new Error('twopegs: the method made a move that is not open');
    s = r.state;
    cost += r.cost;
  };
  while (!done(s)) {
    if (s.line[s.at].type === 'in') go({ type: 'take', peg: 'a' });
    else atRequest(go, () => s);
  }
  return cost;
}

/** The queue made of two stacks: pour A into B only when B is empty. */
export const lazy = (line: Item[]) =>
  play(line, (go, s) => {
    if (!s().b.length) while (s().a.length) go({ type: 'cross', from: 'a' });
    go({ type: 'serve', from: 'b' });
  });

/** The trap: keep everything on A, pour it across for each request and pour what is left back again. */
export const pourBack = (line: Item[]) =>
  play(line, (go, s) => {
    while (s().a.length) go({ type: 'cross', from: 'a' });
    go({ type: 'serve', from: 'b' });
    while (s().b.length) go({ type: 'cross', from: 'b' });
  });

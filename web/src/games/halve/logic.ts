// Halve: a row of n places, in order, and something to find in it. Each look costs a bead. The row is an
// adversary: it never contradicts itself, but it keeps the answer on whichever side of a look is larger, so
// a run is always the worst case and no method beats log2(n).
//   find:  one of the places holds the number wanted. A look says "smaller", "bigger" or "found".
//   first: every place from some point on is bad. A look says "good" or "bad"; find the first bad one.

export type Mode = 'find' | 'first';
export type Says = 'smaller' | 'bigger' | 'found' | 'good' | 'bad';
export type State = {
  n: number;
  mode: Mode;
  /** The answer is somewhere in [lo, hi], counting places from 1. */
  lo: number;
  hi: number;
  found: number | null;
};

export const start = (n: number, mode: Mode): State => ({ n, mode, lo: 1, hi: n, found: null });

/** How many places the answer can still be. */
export const left = (s: State) => s.hi - s.lo + 1;

/** Look at a place. `learned` is false when what it says was already known. */
export function look(s: State, at: number): { state: State; says: Says; learned: boolean } {
  if (s.mode === 'find') {
    if (at < s.lo) return { state: s, says: 'smaller', learned: false };
    if (at > s.hi) return { state: s, says: 'bigger', learned: false };
    const below = at - s.lo;
    const above = s.hi - at;
    if (below === 0 && above === 0) return { state: { ...s, found: at }, says: 'found', learned: true };
    // What is here is "smaller" than the number wanted when the answer is kept to the right of it.
    return above >= below ? { state: { ...s, lo: at + 1 }, says: 'smaller', learned: true } : { state: { ...s, hi: at - 1 }, says: 'bigger', learned: true };
  }
  if (at < s.lo) return { state: s, says: 'good', learned: false };
  if (at >= s.hi) return { state: s, says: 'bad', learned: false };
  const ifBad = at - s.lo + 1;
  const ifGood = s.hi - at;
  const next = ifGood >= ifBad ? { ...s, lo: at + 1 } : { ...s, hi: at };
  return { state: next.lo === next.hi ? { ...next, found: next.lo } : next, says: ifGood >= ifBad ? 'good' : 'bad', learned: true };
}

/** The fewest looks any method needs in the worst case. */
export const fewest = (n: number, mode: Mode) => (mode === 'find' ? Math.floor(Math.log2(n)) + 1 : Math.ceil(Math.log2(n)));

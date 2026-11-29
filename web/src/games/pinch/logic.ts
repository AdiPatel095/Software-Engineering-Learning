// Pinch: a sorted rod of number beads, a target sum, and two hands that start on the two end beads. A step
// moves one hand one seat. The beam weighs the two held beads against the target: too heavy, too light or
// level. Because the rod is sorted, the beam says which hand to move: too heavy, and the right bead is too
// big for every bead from the left hand inward; too light, and the left bead is too small for every bead
// from the right hand inward. A step taken on that reading rules out a whole row of pairs at once.

export type Hand = 'left' | 'right';
export type Beam = 'heavy' | 'light' | 'level' | 'met';

export type State = {
  beads: number[];
  target: number;
  /** The seats the two hands are on: left <= right. */
  left: number;
  right: number;
  /** out[i * n + j], i < j: the beam has shown that beads i and j cannot make the target. */
  out: boolean[];
};

export const start = (beads: number[], target: number): State => ({ beads, target, left: 0, right: beads.length - 1, out: beads.map(() => beads.map(() => false)).flat() });

/** What the two held beads weigh together. */
export const held = (s: State) => s.beads[s.left] + s.beads[s.right];

/** The beam: the held pair against the target. Two hands on one bead hold no pair. */
export function beam(s: State): Beam {
  if (s.left === s.right) return 'met';
  const sum = held(s);
  return sum > s.target ? 'heavy' : sum < s.target ? 'light' : 'level';
}

/** How many pairs the beam has not ruled out yet. */
export function open(s: State): number {
  const n = s.beads.length;
  let count = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!s.out[i * n + j]) count++;
  return count;
}

/** True once no pair that uses this bead is left open. */
export function spent(s: State, k: number): boolean {
  const n = s.beads.length;
  for (let i = 0; i < n; i++) if (i !== k && !s.out[Math.min(i, k) * n + Math.max(i, k)]) return false;
  return true;
}

/**
 * Move one hand one seat (`by` is -1 for a seat to the left, 1 for a seat to the right). The hands cannot
 * leave the rod or pass each other. A step inward that follows the beam rules out every pair the reading
 * covers; any other step rules out nothing. `ruled` is how many pairs this step ruled out.
 */
export function step(s: State, hand: Hand, by: -1 | 1): { state: State; moved: boolean; ruled: number } {
  const n = s.beads.length;
  const left = hand === 'left' ? s.left + by : s.left;
  const right = hand === 'right' ? s.right + by : s.right;
  if (left < 0 || right > n - 1 || left > right) return { state: s, moved: false, ruled: 0 };
  const reading = beam(s);
  const out = [...s.out];
  let ruled = 0;
  const rule = (i: number, j: number) => {
    if (i < j && !out[i * n + j]) {
      out[i * n + j] = true;
      ruled++;
    }
  };
  if (reading === 'heavy' && hand === 'right' && by === -1) {
    // The right bead is too big for the left bead, so for every bead to the right of the left hand as well.
    for (let i = s.left; i < n; i++) for (let j = Math.max(s.right, i + 1); j < n; j++) rule(i, j);
  } else if (reading === 'light' && hand === 'left' && by === 1) {
    // The left bead is too small for the right bead, so for every bead to the left of the right hand as well.
    for (let j = s.right; j >= 0; j--) for (let i = Math.min(s.left, j - 1); i >= 0; i--) rule(i, j);
  }
  return { state: { ...s, left, right, out }, moved: true, ruled };
}

/** True when some pair on the rod makes the target. */
export function hasPair(beads: number[], target: number): boolean {
  for (let i = 0; i < beads.length; i++) for (let j = i + 1; j < beads.length; j++) if (beads[i] + beads[j] === target) return true;
  return false;
}

/**
 * The run is over: the hands rest on a pair that makes the target or, on a rod that has no such pair, the
 * hands have met with every pair ruled out.
 */
export const solved = (s: State) => beam(s) === 'level' || (beam(s) === 'met' && open(s) === 0);

/** The two-pointer walk: follow the beam until it is level or the hands meet. */
export function walk(beads: number[], target: number): { steps: number; moves: Hand[]; pair: [number, number] | null } {
  let s = start(beads, target);
  const moves: Hand[] = [];
  for (;;) {
    const reading = beam(s);
    if (reading === 'level') return { steps: moves.length, moves, pair: [s.left, s.right] };
    if (reading === 'met') return { steps: moves.length, moves, pair: null };
    const hand: Hand = reading === 'heavy' ? 'right' : 'left';
    s = step(s, hand, hand === 'right' ? -1 : 1).state;
    moves.push(hand);
  }
}

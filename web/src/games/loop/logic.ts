// The loop: a company's process is a sequence of steps, and its loop weighs the tracks of the curriculum.
// First the steps are put in the order they happen: a step that is not in its own place costs a bead. Then
// a budget of prep hours is spread across the tracks: every hour that would have to move to match the
// loop's weights costs a bead.

export type Step = { name: string; note?: string };
export type Track = { id: string; name: string; /** The loop's weight for this track, in hundredths. */ pct: number };

export type Setup = {
  company: string;
  /** The steps, in the order they happen. */
  steps: Step[];
  /** How they are dealt: `jumble[seat]` is the index of the step lying in that seat. */
  jumble: number[];
  tracks: Track[];
  /** Prep hours to spread: one bead an hour. */
  hours: number;
};

// ---------- the order ----------

export function swapped(order: number[], i: number, j: number): number[] {
  const out = [...order];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Which seats hold a step that does not belong there. `order[seat]` is the index of the step in that seat. */
export const misplaced = (order: number[]): boolean[] => order.map((step, seat) => step !== seat);

/** Steps out of place. */
export const outOfPlace = (order: number[]) => misplaced(order).filter(Boolean).length;

// ---------- the hours ----------

/**
 * The hours each track gets when the budget follows the weights: every track's whole share, and the hours
 * left over to the tracks with the largest remainders. Kept in whole numbers so that 0.33 * 20 cannot drift.
 */
export function follow(tracks: Track[], hours: number): number[] {
  const whole = tracks.map((t) => Math.floor((t.pct * hours) / 100));
  const rest = tracks.map((t, i) => ({ i, left: (t.pct * hours) % 100 })).sort((a, b) => b.left - a.left || a.i - b.i);
  let spare = hours - whole.reduce((a, b) => a + b, 0);
  for (const { i } of rest) {
    if (spare <= 0) break;
    whole[i]++;
    spare--;
  }
  return whole;
}

/** Hours on the rods so far. */
export const placed = (spread: number[]) => spread.reduce((a, b) => a + b, 0);

/** For each track, the hours it holds beyond what the weights give it. */
export const surplus = (spread: number[], target: number[]) => spread.map((h, i) => Math.max(0, h - target[i]));

/** How far a full spread is from the weights, in beads that would have to move. */
export const adrift = (spread: number[], target: number[]) => surplus(spread, target).reduce((a, b) => a + b, 0);

/** How far a spread is from the real weights, in hours (not rounded to beads): used to prove the target. */
export const distance = (spread: number[], tracks: Track[], hours: number) => spread.reduce((sum, h, i) => sum + Math.abs(h * 100 - tracks[i].pct * hours), 0) / 100;

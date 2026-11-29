// Napkin: an estimate is a chain of factors, multiplied and divided. Each factor is set as a leading digit
// (1, 2 or 5) and a number of zeros, so every factor is rounded hard, the way it is on a napkin. What counts
// is how far the product lands from the reference: within a factor of two is the goal, and every further
// doubling costs one.

export type Factor = {
  name: string;
  /** This factor divides the product. */
  divide?: boolean;
  /** The value the reference is worked out with. */
  ref: number;
  /** What a candidate could sensibly say for it: [least, most]. A figure given in the question has no room. */
  range: [number, number];
};
export type Dial = { digit: 1 | 2 | 5; zeros: number };
/** What the product is a count of: bytes, bytes a second, a rate a second, or a number of machines. */
export type Unit = 'bytes' | 'bytes a second' | 'a second' | 'nodes';

export const DIGITS = [1, 2, 5] as const;
/** The most zeros a rod holds: 5 with nine zeros is five billion. */
export const ZEROS = 9;

export const valueOf = (d: Dial) => d.digit * 10 ** d.zeros;

/** The product of a chain: every factor's value, multiplied or divided in. */
export const product = (factors: Factor[], values: number[]) => factors.reduce((p, f, i) => (f.divide ? p / values[i] : p * values[i]), 1);

export const reference = (factors: Factor[]) => product(factors, factors.map((f) => f.ref));
export const estimate = (factors: Factor[], dials: Dial[]) => product(factors, dials.map(valueOf));

/** How many times too high or too low an estimate is: always 1 or more. */
export const ratio = (est: number, ref: number) => Math.max(est / ref, ref / est);

/** Doublings off: 0 within a factor of two, 1 within four, 2 within eight. */
export function doublings(est: number, ref: number): number {
  return Math.max(0, Math.ceil(Math.log2(ratio(est, ref)) - 1e-9) - 1);
}

/** Whether a dial is a value a candidate could sensibly give for a factor. */
export const sensible = (f: Factor, d: Dial) => valueOf(d) >= f.range[0] * (1 - 1e-9) && valueOf(d) <= f.range[1] * (1 + 1e-9);

/** Every setting of one rod. */
export const DIALS: Dial[] = DIGITS.flatMap((digit) => Array.from({ length: ZEROS + 1 }, (_, zeros) => ({ digit, zeros })));

/** The fewest doublings off that any setting of the rods can reach, keeping every factor sensible. */
export function bestCost(factors: Factor[]): number {
  const ref = reference(factors);
  let best = Infinity;
  const walk = (i: number, p: number) => {
    if (i === factors.length) {
      best = Math.min(best, doublings(p, ref));
      return;
    }
    for (const d of DIALS) if (sensible(factors[i], d)) walk(i + 1, factors[i].divide ? p / valueOf(d) : p * valueOf(d));
  };
  walk(0, 1);
  return best;
}

// ---------- saying numbers ----------

const group = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 0 : n >= 10 ? 1 : 2 });

/** "200 million", "100,000", "5 billion". */
export function say(n: number): string {
  if (n >= 1e12) return `${group(n / 1e12)} trillion`;
  if (n >= 1e9) return `${group(n / 1e9)} billion`;
  if (n >= 1e6) return `${group(n / 1e6)} million`;
  return group(n);
}

const SIZES = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];

/** "43.8 TB": bytes in the unit that leaves 1 to 999 in front. */
export function bytes(n: number): string {
  let k = 0;
  let v = n;
  while (v >= 1000 && k < SIZES.length - 1) {
    v /= 1000;
    k++;
  }
  return `${group(v)} ${k === 0 && Math.abs(v - 1) < 1e-9 ? 'byte' : SIZES[k]}`;
}

/** The product in its unit: "200,000 a second", "40 TB", "69.4 MB a second", "6 nodes". */
export function show(n: number, unit: Unit): string {
  if (unit === 'bytes') return bytes(n);
  if (unit === 'bytes a second') return `${bytes(n)} a second`;
  if (unit === 'a second') return `${say(n)} a second`;
  return `${say(n)} ${Math.abs(n - 1) < 1e-9 ? 'node' : 'nodes'}`;
}

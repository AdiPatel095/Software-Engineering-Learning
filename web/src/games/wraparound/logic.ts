// Wrap around: the rules. Every true result a level asks for is worked out here by functions that follow
// Java's own rules (two's-complement wrap, division cut toward zero, a remainder with the sign of its left
// side, the Integer cache), never typed in as data.

/** Two's-complement wrap to 8 bits, as a byte holds it. */
export function wrapByte(n: number): number {
  return ((((n + 128) % 256) + 256) % 256) - 128;
}

/** Two's-complement wrap to 32 bits, as an int holds it. */
export function wrapInt(n: number): number {
  return Number(BigInt.asIntN(32, BigInt(Math.trunc(n))));
}

/** Java's integer division: the quotient is cut toward zero. */
export function truncDiv(a: number, b: number): number {
  return Math.trunc(a / b);
}

/** Java's %: the remainder keeps the sign of its left side. */
export function rem(a: number, b: number): number {
  return a - truncDiv(a, b) * b;
}

/** Math.floorMod: the remainder keeps the sign of the divisor, so it is never negative for b > 0. */
export function floorMod(a: number, b: number): number {
  return ((a % b) + b) % b;
}

/** a == b on two boxed Integers: the same object exactly when the values are equal and in the cache. */
export function sameBoxed(a: number, b: number): boolean {
  return a === b && a >= -128 && a <= 127;
}

export type Tick = { label: string; value: number };
export type Control = 'ring' | 'rod' | 'truth';

/** One object on the heap: what it holds and the names that point at it. */
export type HeapObject = { text: string; names: string[] };

export type Line = {
  code: string;
  /** A line the player must answer before it runs. */
  ask?: 'value' | 'truth';
  /** The true result of an asked line. */
  result?: number | boolean;
  /** Where the machine's value bead is once the line has run (ring and rod levels). */
  value?: number;
  /** The exact result before any wrap, to know whether the value crosses the seam. */
  exact?: number;
  /** How the value bead travels: adding goes clockwise, subtracting counter-clockwise. */
  step?: 'add' | 'sub' | 'other';
  /** Objects this line puts on the heap (truth levels). */
  heap?: HeapObject[];
};

export type Setup = {
  control: Control;
  ticks: Tick[];
  lines: Line[];
  /** Where the machine's value bead starts, if it shows before any line has run. */
  start?: number;
};

const MINUS = '−';
export const label = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));

// ---------- the levels' lines, worked out by Java's rules ----------

export function byteLines(): Line[] {
  const b0 = 100;
  const b1 = wrapByte(b0 + 27);
  const b2 = wrapByte(b1 + 1);
  const b3 = wrapByte(b2 + 100);
  return [
    { code: 'byte b = 100;', value: b0, step: 'other' },
    { code: 'b += 27;', ask: 'value', result: b1, value: b1, exact: b0 + 27, step: 'add' },
    { code: 'b += 1;', ask: 'value', result: b2, value: b2, exact: b1 + 1, step: 'add' },
    { code: 'b += 100;', ask: 'value', result: b3, value: b3, exact: b2 + 100, step: 'add' },
  ];
}

export function midLines(): Line[] {
  const lo = 1_500_000_000;
  const hi = 2_000_000_000;
  const sum = wrapInt(lo + hi);
  const mid = truncDiv(sum, 2);
  const safe = wrapInt(lo + truncDiv(hi - lo, 2));
  return [
    { code: 'int lo = 1_500_000_000, hi = 2_000_000_000;', value: lo, step: 'other' },
    { code: 'int sum = lo + hi;', ask: 'value', result: sum, value: sum, exact: lo + hi, step: 'add' },
    { code: 'int mid = sum / 2;', ask: 'value', result: mid, value: mid, exact: sum / 2, step: 'other' },
    { code: 'int safe = lo + (hi - lo) / 2;', ask: 'value', result: safe, value: safe, exact: lo + (hi - lo) / 2, step: 'other' },
  ];
}

export function smallLines(): Line[] {
  const q = truncDiv(7, 2);
  const r = truncDiv(-7, 2);
  const m = rem(-7, 3);
  const f = floorMod(-7, 3);
  return [
    { code: 'int q = 7 / 2;', ask: 'value', result: q, value: q, exact: q, step: 'other' },
    { code: 'int r = -7 / 2;', ask: 'value', result: r, value: r, exact: r, step: 'other' },
    { code: 'int m = -7 % 3;', ask: 'value', result: m, value: m, exact: m, step: 'other' },
    { code: 'int f = Math.floorMod(-7, 3);', ask: 'value', result: f, value: f, exact: f, step: 'other' },
  ];
}

/** A small heap of String objects: names point at objects, and == asks whether two names share one. */
export function stringLines(): Line[] {
  const heap: { text: string; names: string[] }[] = [];
  // String literals with the same text are one interned object.
  heap.push({ text: 'go', names: ['s', 't'] });
  const first = heap.slice();
  // new String always makes an object of its own.
  heap.push({ text: 'go', names: ['u'] });
  const second = heap.slice(1);
  const at = (name: string) => heap.findIndex((o) => o.names.includes(name));
  const same = (x: string, y: string) => at(x) === at(y);
  const equal = (x: string, y: string) => heap[at(x)].text === heap[at(y)].text;
  return [
    { code: 'String s = "go", t = "go";', heap: first },
    { code: 's == t', ask: 'truth', result: same('s', 't') },
    { code: 'String u = new String("go");', heap: second },
    { code: 's == u', ask: 'truth', result: same('s', 'u') },
    { code: 's.equals(u)', ask: 'truth', result: equal('s', 'u') },
  ];
}

/** Boxed Integers: the cache shares one object for each small value, and == compares objects. */
export function boxLines(): Line[] {
  const box = (n: number, names: string[]): HeapObject[] => (sameBoxed(n, n) ? [{ text: String(n), names }] : names.map((name) => ({ text: String(n), names: [name] })));
  return [
    { code: 'Integer a = 127, b = 127;', heap: box(127, ['a', 'b']) },
    { code: 'a == b', ask: 'truth', result: sameBoxed(127, 127) },
    { code: 'Integer c = 128, d = 128;', heap: box(128, ['c', 'd']) },
    { code: 'c == d', ask: 'truth', result: sameBoxed(128, 128) },
    { code: 'c.equals(d)', ask: 'truth', result: 128 === 128 },
  ];
}

// ---------- the ring: where a value sits and how it travels ----------

/** The index of a value among the ticks, or -1. */
export const tickOf = (ticks: Tick[], value: number) => ticks.findIndex((t) => t.value === value);

/**
 * How many tick places the machine's value bead moves, clockwise positive, when a line takes it from tick
 * `from` to the line's result. It goes round past the seam when the exact result is outside the range.
 */
export function travel(ticks: Tick[], from: number, line: Line): number {
  const to = tickOf(ticks, line.value!);
  let d = to - from;
  const n = ticks.length;
  const lo = ticks[0].value;
  const hi = ticks[n - 1].value;
  const crosses = line.exact !== undefined && (line.exact > hi || line.exact < lo);
  if (crosses) d += line.exact! > hi ? n : -n;
  else if (line.step === 'add' && d < 0) d += n;
  else if (line.step === 'sub' && d > 0) d -= n;
  return d;
}

/** True when a line's value crosses the seam between the largest and the smallest tick. */
export function crossesSeam(ticks: Tick[], line: Line): boolean {
  const n = ticks.length;
  return line.exact !== undefined && (line.exact > ticks[n - 1].value || line.exact < ticks[0].value);
}

// ---------- the cost of a run ----------

export type Answer = number | boolean | null;

/** What a run spends: one wrong call for every asked line whose answer is not its true result. */
export function costOf(lines: Line[], answers: Answer[]): number {
  let cost = 0;
  lines.forEach((line, i) => {
    if (line.ask && answers[i] !== line.result) cost += 1;
  });
  return cost;
}

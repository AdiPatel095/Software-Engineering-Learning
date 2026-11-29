// Nines: a request path is a row of parts, and every part in the row has to work, so their availabilities
// multiply. A part can be given a second copy beside it: the pair is down only when both copies are down.
// In the last level a pair also needs a failover in front of it, which is one more part in the row.
// Availabilities are kept as "down per 100,000" so that 99.95% is exactly 50 and nothing is rounded.

export const SCALE = 100_000;

export type Part = { name: string; /** Down per 100,000: 1,000 is 99%, 100 is 99.9%, 10 is 99.99%. */ down: number; /** What a second copy costs, in beads. */ price: number };
export type Path = {
  parts: Part[];
  /** The target, as down per 100,000 at most. */
  target: number;
  /** What every pair needs in front of it, when the failover is a part of its own. */
  failover?: { down: number; price: number };
};

const up = (down: number) => 1 - down / SCALE;

/** One place in the row: a single part, or a pair (behind its failover when there is one). */
export function stage(path: Path, i: number, doubled: boolean): number {
  const single = up(path.parts[i].down);
  if (!doubled) return single;
  const pair = 1 - (1 - single) ** 2;
  return path.failover ? up(path.failover.down) * pair : pair;
}

/** The whole path: every place in the row has to work. */
export const availability = (path: Path, doubled: boolean[]) => path.parts.reduce((a, _, i) => a * stage(path, i, doubled[i]), 1);

/** Whether the path meets its target. The margin is far below anything the levels come near. */
export const reaches = (path: Path, doubled: boolean[]) => availability(path, doubled) >= up(path.target) - 1e-12;

/** What a second copy of a part costs, with its failover when it needs one. */
export const priceOf = (path: Path, i: number) => path.parts[i].price + (path.failover?.price ?? 0);

/** Beads spent on second copies. */
export const spent = (path: Path, doubled: boolean[]) => doubled.reduce((sum, on, i) => sum + (on ? priceOf(path, i) : 0), 0);

/** The cheapest designs that reach the target, by trying every choice of parts to double. */
export function cheapest(path: Path): { cost: number; designs: boolean[][] } {
  const k = path.parts.length;
  let cost = Infinity;
  let designs: boolean[][] = [];
  for (let mask = 0; mask < 1 << k; mask++) {
    const doubled = path.parts.map((_, i) => (mask & (1 << i)) !== 0);
    if (!reaches(path, doubled)) continue;
    const c = spent(path, doubled);
    if (c < cost) {
      cost = c;
      designs = [doubled];
    } else if (c === cost) designs.push(doubled);
  }
  return { cost, designs };
}

/** Minutes down in a year of 365 days. */
export const minutesDown = (a: number) => (1 - a) * 365 * 24 * 60;

/** "8 h 46 min", "53 min", "3 days 15 h". */
export function downtime(a: number): string {
  const m = Math.round(minutesDown(a));
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
  const h = Math.round(m / 60);
  return h % 24 ? `${Math.floor(h / 24)} days ${h % 24} h` : `${h / 24} days`;
}

/** "99.9%": cut, never rounded up, at `places` decimals, with no trailing zeros. */
export function percent(a: number, places = 2): string {
  const k = 10 ** places;
  return `${String(Math.floor(a * 100 * k + 1e-7) / k)}%`;
}

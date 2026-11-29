// Overlap: bars on a time line (intervals). Two bars overlap when neither ends before the other starts.
//   merge: tap two bars to test them, 1 a test. If they overlap they fuse into one bar that spans both. To say
//          "nothing overlaps" every pair of bars still standing must be settled: tested and found apart. A
//          fused bar is settled with a third when each of the bars inside it was. So with m bars left at the
//          end, the fewest tests is one for each fusion (n - m) plus one for each pair of the m.
//          "Sort by start" costs ceil(n log2 n) once and lines the bars up by start. After that a bar can only
//          overlap the next one, so only neighbors have to be settled, and a bar stays settled with the one
//          before it however far it grows to the right: n - 1 tests in all.
//   rooms: put each meeting in a lane so that no lane holds two that overlap, in as few lanes as possible. At
//          the busiest moment `depth` meetings are open at once, so that many lanes are needed, and are enough.

export type Bar = { start: number; end: number };

export const overlap = (a: Bar, b: Bar) => a.start <= b.end && b.start <= a.end;

/** What a comparison sort spends on n bars, as the game charges it. */
export const sortCost = (n: number) => Math.ceil(n * Math.log2(n));

/** The bars with every overlap fused: sorted by start, one pass. This is the code in the lesson. */
export function merged(bars: Bar[]): Bar[] {
  const out: Bar[] = [];
  for (const bar of [...bars].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && bar.start <= last.end) last.end = Math.max(last.end, bar.end);
    else out.push({ ...bar });
  }
  return out;
}

/** What each way of being sure costs at the least, for bars that fuse down to m. */
export function routes(bars: Bar[]): { pairs: number; sorted: number } {
  const n = bars.length;
  const m = merged(bars).length;
  return { pairs: n - m + (m * (m - 1)) / 2, sorted: sortCost(n) + n - 1 };
}

// ---------- merge ----------

/** A bar standing on the board: one of the first bars, or several fused. `id` is its first member. */
export type Group = { id: number; members: number[]; start: number; end: number };
/**
 * `groups` are in the order they are drawn. `before` holds what the tests have shown about the first bars:
 * "x<y" when bar x was found to end before bar y starts.
 */
export type State = { bars: Bar[]; groups: Group[]; before: Set<string>; sorted: boolean };

const fact = (x: number, y: number) => `${x}<${y}`;

export const start = (bars: Bar[]): State => ({ bars, groups: bars.map((bar, id) => ({ id, members: [id], ...bar })), before: new Set(), sorted: false });

/**
 * Settled: known to be apart. Unsorted, that takes every bar inside the one found apart from every bar inside
 * the other. Sorted, `a` starts first, so it is enough that its latest-ending bar was found to end before the
 * earliest bar of `b` starts.
 */
export function settled(s: State, a: Group, b: Group): boolean {
  if (!s.sorted) return a.members.every((x) => b.members.every((y) => s.before.has(fact(x, y)) || s.before.has(fact(y, x))));
  const [first, second] = a.start <= b.start ? [a, b] : [b, a];
  const last = first.members.reduce((x, y) => (s.bars[y].end > s.bars[x].end ? y : x));
  const earliest = second.members.reduce((x, y) => (s.bars[y].start < s.bars[x].start ? y : x));
  return s.before.has(fact(last, earliest));
}

/** The pairs of standing bars that still have to be tested: all of them, or only neighbors once sorted. */
export function open(s: State): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < s.groups.length; i++) {
    for (let j = i + 1; j < (s.sorted ? Math.min(i + 2, s.groups.length) : s.groups.length); j++) {
      if (!settled(s, s.groups[i], s.groups[j])) out.push([s.groups[i].id, s.groups[j].id]);
    }
  }
  return out;
}

/** True when "nothing overlaps" can be said. */
export const sure = (s: State) => open(s).length === 0;

/**
 * Test two standing bars. If they overlap they fuse into the first one named, which keeps its place (or, once
 * sorted, the place of whichever started first). `known` is true when the pair was settled already.
 */
export function test(s: State, a: number, b: number): { state: State; fused: boolean; known: boolean } {
  const x = s.groups.find((g) => g.id === a);
  const y = s.groups.find((g) => g.id === b);
  if (!x || !y || x === y) return { state: s, fused: false, known: true };
  if (!overlap(x, y)) {
    const known = settled(s, x, y);
    const [first, second] = x.end < y.start ? [x, y] : [y, x];
    const before = new Set(s.before);
    for (const i of first.members) for (const j of second.members) before.add(fact(i, j));
    return { state: { ...s, before }, fused: false, known };
  }
  const both: Group = { id: x.id, members: [...x.members, ...y.members], start: Math.min(x.start, y.start), end: Math.max(x.end, y.end) };
  const at = s.sorted ? Math.min(s.groups.indexOf(x), s.groups.indexOf(y)) : s.groups.indexOf(x) - (s.groups.indexOf(y) < s.groups.indexOf(x) ? 1 : 0);
  const groups = s.groups.filter((g) => g !== x && g !== y);
  groups.splice(at, 0, both);
  return { state: { ...s, groups }, fused: true, known: false };
}

/** Line the bars up by start. */
export const sort = (s: State): State => (s.sorted ? s : { ...s, sorted: true, groups: [...s.groups].sort((a, b) => a.start - b.start) });

// ---------- rooms ----------

/**
 * The most meetings open at one moment: sweep the starts and ends in order. A meeting that starts at the
 * moment another ends counts as overlapping it, as everywhere else in this game.
 */
export function depth(bars: Bar[]): number {
  const marks = bars.flatMap((b) => [[b.start, 1], [b.end, -1]]).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let now = 0;
  let most = 0;
  for (const [, step] of marks) most = Math.max(most, (now += step));
  return most;
}

/** Whether a meeting can go in a lane without overlapping what is there. `lanes[i]` is the lane of meeting i. */
export const fits = (bars: Bar[], lanes: number[], meeting: number, lane: number) => bars.every((other, i) => i === meeting || lanes[i] !== lane || !overlap(other, bars[meeting]));

export const lanesUsed = (lanes: number[]) => new Set(lanes).size;

/** Meetings in order of start, each into the first lane that is free: this never needs more than `depth`. */
export function assign(bars: Bar[]): number[] {
  const lanes = bars.map(() => -1);
  for (const i of bars.map((_, k) => k).sort((a, b) => bars[a].start - bars[b].start)) {
    let lane = 0;
    while (!fits(bars, lanes, i, lane)) lane++;
    lanes[i] = lane;
  }
  return lanes;
}

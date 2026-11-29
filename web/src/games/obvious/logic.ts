// The obvious one: two problems where the best-looking piece is taken now and never given back.
//   meetings: bars on a day, one room. Keep as many as possible with no two overlapping. The cost is how
//             many short of the true most the kept set is.
//   coins:    make an amount with as few coins as possible. The cost is the coins beyond the fewest.
// Each obvious rule is here as code, so a level can be shown to trap it.

export type Meeting = { start: number; end: number };
export type Rule = 'start' | 'short' | 'clashes' | 'end';

/** Two meetings clash when they overlap. One may start the moment another ends. */
export const clash = (a: Meeting, b: Meeting) => a.start < b.end && b.start < a.end;

/** The meetings a meeting clashes with. */
export const clashes = (meetings: Meeting[], i: number) => meetings.map((_, j) => j).filter((j) => j !== i && clash(meetings[i], meetings[j]));

/** Whether a meeting can still be kept next to the ones already kept. */
export const fits = (meetings: Meeting[], kept: number[], i: number) => kept.every((k) => !clash(meetings[k], meetings[i]));

/** Keep a meeting, or let a kept one go. A meeting that clashes with a kept one is refused. */
export function toggle(meetings: Meeting[], kept: number[], i: number): { kept: number[]; ok: boolean } {
  if (kept.includes(i)) return { kept: kept.filter((k) => k !== i), ok: true };
  if (!fits(meetings, kept, i)) return { kept, ok: false };
  return { kept: [...kept, i], ok: true };
}

/** What a rule looks at: a smaller number is taken sooner. */
export function rank(meetings: Meeting[], rule: Rule, i: number): number {
  const m = meetings[i];
  return rule === 'start' ? m.start : rule === 'short' ? m.end - m.start : rule === 'clashes' ? clashes(meetings, i).length : m.end;
}

/**
 * Follow a rule: take the meetings in the rule's order, each one that still fits. Ties go to the meeting
 * listed first, or last when `late` is set.
 */
export function follow(meetings: Meeting[], rule: Rule, late = false): number[] {
  const order = meetings.map((_, i) => i).sort((a, b) => rank(meetings, rule, a) - rank(meetings, rule, b) || (late ? b - a : a - b));
  const kept: number[] = [];
  for (const i of order) if (fits(meetings, kept, i)) kept.push(i);
  return kept;
}

/** The true most, by trying every set of meetings. */
export function most(meetings: Meeting[]): number {
  let best = 0;
  const grow = (from: number, kept: number[]) => {
    best = Math.max(best, kept.length);
    for (let i = from; i < meetings.length; i++) if (fits(meetings, kept, i)) grow(i + 1, [...kept, i]);
  };
  grow(0, []);
  return best;
}

/** Rows for drawing: each meeting on the first row where it clashes with nothing already there. */
export function rows(meetings: Meeting[]): number[] {
  const order = meetings.map((_, i) => i).sort((a, b) => meetings[a].start - meetings[b].start || meetings[a].end - meetings[b].end);
  const ends: number[] = [];
  const out = meetings.map(() => 0);
  for (const i of order) {
    let row = ends.findIndex((end) => end <= meetings[i].start);
    if (row < 0) row = ends.length;
    ends[row] = meetings[i].end;
    out[i] = row;
  }
  return out;
}

// ---------- coins ----------

/** The fewest coins that make an amount, or Infinity when it cannot be made. */
export function fewestCoins(coins: number[], amount: number): number {
  const need = [0, ...Array.from({ length: amount }, () => Infinity)];
  for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a) need[a] = Math.min(need[a], need[a - c] + 1);
  return need[amount];
}

/** The obvious rule: the largest coin that still fits, again and again. */
export function largestFirst(coins: number[], amount: number): number[] {
  const out: number[] = [];
  let left = amount;
  for (const c of [...coins].sort((a, b) => b - a)) {
    while (c <= left) {
      out.push(c);
      left -= c;
    }
  }
  return left === 0 ? out : [];
}

export const sum = (pile: number[]) => pile.reduce((a, b) => a + b, 0);

/** Add a coin to the pile. A coin that would pass the amount is refused. */
export const add = (pile: number[], coin: number, amount: number) => (sum(pile) + coin > amount ? pile : [...pile, coin]);

// A round, as a time budget: a level's units (five minutes each) are placed on its steps, and each step earns
// the interviewer's notes by its own table. Rules link the steps: one needs another, one is reworked unless
// another had time, one is cut off by the interviewer, one counts twice. Pure: no React, no DOM, no timers.

export type Phase = {
  id: string;
  name: string;
  /** earn[u] = notes this step earns with u units. Non-decreasing. More units than earn.length - 1 earn the last value. */
  earn: number[];
  /** The notes, in the order they are earned. Its length is the largest value in `earn`. */
  notes: string[];
};
export type Rule =
  /** If `of` has fewer than `units` effective units, `phase` loses `lose` notes (never below 0). */
  | { kind: 'needs'; phase: string; of: string; units: number; lose: number; says: string }
  /** If `unless.phase` has fewer than `unless.units` effective units, `from` loses `units` effective units (never below 0). */
  | { kind: 'rework'; unless: { phase: string; units: number }; from: string; units: number; says: string }
  /** The steps run in order, one unit after another, counted from 0. Units of `phase` at index `at` or later are lost. */
  | { kind: 'cut'; phase: string; at: number; says: string }
  /** The notes of `phase` count twice. */
  | { kind: 'double'; phase: string };
export type RoundLevel = {
  /** Units to place. A unit is five minutes. */
  units: number;
  phases: Phase[];
  rules: Rule[];
  /** An offer the player may take: `phase` earns as if it had `adds` more units, and `costs` notes are taken off the total. */
  offer?: { phase: string; adds: number; costs: number; label: string; says: string };
};
export type Plan = { units: number[]; offer: boolean };
export type Scored = { total: number; phases: { id: string; effective: number; earned: number; said: string[] }[]; offer: boolean };

const earnAt = (p: Phase, u: number) => p.earn[Math.max(0, Math.min(u, p.earn.length - 1))];

/** Scores a plan, in the order the rules say: cuts, reworks, the offer, the tables, needs, doubles, the total. */
export function score(level: RoundLevel, plan: Plan): Scored {
  const { phases, rules } = level;
  const at = (id: string) => phases.findIndex((p) => p.id === id);
  // 1. Effective units start as placed.
  const effective = phases.map((_, i) => plan.units[i] ?? 0);
  const said: string[][] = phases.map(() => []);
  const cutSays: { i: number; says: string }[] = [];
  // 2. Cuts: the steps laid end to end; units at or past `at` are lost.
  for (const r of rules) {
    if (r.kind !== 'cut') continue;
    const i = at(r.phase);
    const start = effective.slice(0, i).reduce((a, b) => a + b, 0);
    const kept = Math.max(0, Math.min(effective[i], r.at - start));
    if (kept < effective[i]) cutSays.push({ i, says: r.says });
    effective[i] = kept;
  }
  // 3. Reworks, in the order written.
  for (const r of rules) {
    if (r.kind !== 'rework') continue;
    if (effective[at(r.unless.phase)] < r.unless.units) {
      const i = at(r.from);
      effective[i] = Math.max(0, effective[i] - r.units);
      said[i].push(r.says);
    }
  }
  // 4 and 5. The tables, with the offer's extra units on its step.
  const taken = !!(level.offer && plan.offer);
  const offerAt = taken ? at(level.offer!.phase) : -1;
  const earned = phases.map((p, i) => earnAt(p, effective[i] + (i === offerAt ? level.offer!.adds : 0)));
  // 6. Needs, in the order written; then a cut that removed a unit says so on its step.
  for (const r of rules) {
    if (r.kind !== 'needs') continue;
    if (effective[at(r.of)] < r.units) {
      const i = at(r.phase);
      earned[i] = Math.max(0, earned[i] - r.lose);
      said[i].push(r.says);
    }
  }
  for (const c of cutSays) said[c.i].push(c.says);
  // 7. Doubles.
  for (const r of rules) if (r.kind === 'double') earned[at(r.phase)] *= 2;
  // 8. The total.
  const total = earned.reduce((a, b) => a + b, 0) - (taken ? level.offer!.costs : 0);
  return { total, offer: taken, phases: phases.map((p, i) => ({ id: p.id, effective: effective[i], earned: earned[i], said: said[i] })) };
}

/** Every way of placing `total` units on `k` steps, zeros allowed, in lexicographic order. */
export function compositions(total: number, k: number): number[][] {
  if (k === 1) return [[total]];
  const out: number[][] = [];
  for (let first = 0; first <= total; first++) for (const rest of compositions(total - first, k - 1)) out.push([first, ...rest]);
  return out;
}

/** The highest total any plan reaches, by trying every plan, and every plan that reaches it. */
export function best(level: RoundLevel): { total: number; plans: Plan[] } {
  let top = -Infinity;
  let plans: Plan[] = [];
  for (const offer of level.offer ? [false, true] : [false]) {
    for (const units of compositions(level.units, level.phases.length)) {
      const plan = { units, offer };
      const t = score(level, plan).total;
      if (t > top) {
        top = t;
        plans = [plan];
      } else if (t === top) plans.push(plan);
    }
  }
  return { total: top, plans };
}

/** What a kept plan costs: how many notes short of the best it fell. */
export const cost = (level: RoundLevel, plan: Plan) => best(level).total - score(level, plan).total;

/** How a step's dots are drawn after a run: notes earned (before any double), then notes a rule took away. */
export function dots(level: RoundLevel, plan: Plan, scored: Scored): { earned: number; lost: number }[] {
  const doubled = new Set(level.rules.flatMap((r) => (r.kind === 'double' ? [r.phase] : [])));
  return level.phases.map((p, i) => {
    const adds = scored.offer && level.offer?.phase === p.id ? level.offer.adds : 0;
    const raw = Math.min(p.notes.length, earnAt(p, (plan.units[i] ?? 0) + adds));
    const shown = scored.phases[i].earned / (doubled.has(p.id) ? 2 : 1);
    const earned = Math.min(p.notes.length, shown);
    return { earned, lost: Math.max(0, raw - earned) };
  });
}

/** The status line for a step after a run. */
export function line(level: RoundLevel, scored: Scored, i: number, earned: number): string {
  const p = level.phases[i];
  const labels = p.notes.slice(0, earned);
  const says = scored.phases[i].said;
  if (!labels.length && !says.length) return `${p.name}: nothing for the pad.`;
  return `${p.name}: ${[labels.length ? `${labels.join('; ')}.` : '', ...says].filter(Boolean).join(' ')}`;
}

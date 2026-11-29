// Bridges: islands that each report to one other island, or to themselves (a captain). A bridge joins two
// groups: one captain starts reporting to the other. "Are X and Y joined?" is answered by walking from each
// to its captain, one step per island, and seeing whether both walks end on the same one. The steps are
// the cost. What a walk costs is how deep the island sits, and that is decided by who was hung under whom.

/** f[i] is the island that i reports to. A captain reports to itself. */
export type Forest = number[];

export type Event = { kind: 'bridge' | 'ask'; a: number; b: number };

export const fresh = (n: number): Forest => Array.from({ length: n }, (_, i) => i);

/** The islands on the way from i to its captain, both included. */
export function path(f: Forest, i: number): number[] {
  const out = [i];
  for (let at = i; f[at] !== at; at = f[at]) out.push(f[at]);
  return out;
}

export const captain = (f: Forest, i: number) => path(f, i)[path(f, i).length - 1];

/** How many steps the walk from i to its captain takes. */
export const depth = (f: Forest, i: number) => path(f, i).length - 1;

/** The longest walk any island has to its captain. */
export const longest = (f: Forest) => Math.max(...f.map((_, i) => depth(f, i)));

/** How many islands are in the group this captain leads, itself included. */
export const crew = (f: Forest, c: number) => f.filter((_, i) => captain(f, i) === c).length;

export const joined = (f: Forest, a: number, b: number) => captain(f, a) === captain(f, b);

/** A bridge between a and b: `keep`, one of their two captains, stays captain and the other reports to it. */
export function join(f: Forest, a: number, b: number, keep: number): Forest {
  const [ca, cb] = [captain(f, a), captain(f, b)];
  if (ca === cb || (keep !== ca && keep !== cb)) return f;
  const out = [...f];
  out[keep === ca ? cb : ca] = keep;
  return out;
}

/** Flatten a walk: every island it passed reports straight to the captain it ended on. */
export function flatten(f: Forest, walked: number[]): Forest {
  const top = walked[walked.length - 1];
  const out = [...f];
  for (const i of walked) if (i !== top) out[i] = top;
  return out;
}

/** What a question costs, and the forest after it: both walks, flattened if that is on. */
export function ask(f: Forest, a: number, b: number, flat: boolean): { forest: Forest; steps: number; joined: boolean } {
  const [wa, wb] = [path(f, a), path(f, b)];
  const forest = flat ? flatten(flatten(f, wa), wb) : f;
  return { forest, steps: wa.length - 1 + wb.length - 1, joined: wa[wa.length - 1] === wb[wb.length - 1] };
}

/** Which of the two captains stays captain when a bridge joins a and b. */
export type Rule = (f: Forest, a: number, b: number) => number;

/** The captain of the larger group stays; on a tie, the captain on the first island's side. */
export const larger: Rule = (f, a, b) => (crew(f, captain(f, b)) > crew(f, captain(f, a)) ? captain(f, b) : captain(f, a));
/** The captain of the smaller group stays: the wrong way round. */
export const smaller: Rule = (f, a, b) => (crew(f, captain(f, b)) < crew(f, captain(f, a)) ? captain(f, b) : captain(f, a));
/** Whoever is on the second island's side stays, whatever the sizes: the careless way. */
export const second: Rule = (f, _a, b) => captain(f, b);

/** The steps a whole script costs under one rule. */
export function cost(start: Forest, script: Event[], rule: Rule, flat: boolean): number {
  let f = start;
  let steps = 0;
  for (const e of script) {
    if (e.kind === 'bridge') f = join(f, e.a, e.b, rule(f, e.a, e.b));
    else {
      const r = ask(f, e.a, e.b, flat);
      f = r.forest;
      steps += r.steps;
    }
  }
  return steps;
}

/**
 * The least and the most a script can cost over the ways of choosing a captain at each bridge. With `only`,
 * the choices are held to those a rule allows (both captains when it has no preference).
 */
export function range(start: Forest, script: Event[], flat: boolean, only?: (f: Forest, a: number, b: number) => number[]): { least: number; most: number } {
  const from = (f: Forest, at: number): [number, number] => {
    for (let steps = 0; ; at++) {
      const e = script[at];
      if (!e) return [steps, steps];
      if (e.kind === 'ask') {
        const r = ask(f, e.a, e.b, flat);
        f = r.forest;
        steps += r.steps;
        continue;
      }
      const [ca, cb] = [captain(f, e.a), captain(f, e.b)];
      if (ca === cb) continue;
      let least = Infinity;
      let most = -Infinity;
      for (const keep of only ? only(f, e.a, e.b) : [ca, cb]) {
        const [lo, hi] = from(join(f, e.a, e.b, keep), at + 1);
        least = Math.min(least, lo);
        most = Math.max(most, hi);
      }
      return [steps + least, steps + most];
    }
  };
  const [least, most] = from(start, 0);
  return { least, most };
}

/** The captains union by size allows: the larger group's, or either one when the groups are the same size. */
export function bySize(f: Forest, a: number, b: number): number[] {
  const [ca, cb] = [captain(f, a), captain(f, b)];
  const [na, nb] = [crew(f, ca), crew(f, cb)];
  return na === nb ? [ca, cb] : [na > nb ? ca : cb];
}

/** The fewest steps a script can be answered for: every choice at every bridge is tried. */
export const fewest = (start: Forest, script: Event[], flat: boolean) => range(start, script, flat).least;

// ---------- a script being played ----------

export type Play = {
  forest: Forest;
  /** Which event of the script is live. Past the end, the script is finished. */
  at: number;
  /** During a question, where its two walks stand; null during a bridge. */
  walk: [number, number] | null;
  /** The islands each walk has stood on, in order. */
  passed: [number[], number[]];
  /** Steps walked so far. */
  steps: number;
  /** Walks are flattened when they end. */
  flat: boolean;
};

/** Makes the event at `at` the live one: a question puts a walk on each of its two islands. */
function arrive(p: Omit<Play, 'walk' | 'passed'>, script: Event[]): Play {
  const e = script[p.at];
  return e?.kind === 'ask' ? { ...p, walk: [e.a, e.b], passed: [[e.a], [e.b]] } : { ...p, walk: null, passed: [[], []] };
}

export const begin = (start: Forest, script: Event[], flat: boolean): Play => arrive({ forest: start, at: 0, steps: 0, flat }, script);

export const finished = (p: Play, script: Event[]) => p.at >= script.length;

/** The two captains a live bridge chooses between; empty when the live event is not a bridge. */
export function choices(p: Play, script: Event[]): number[] {
  const e = script[p.at];
  return e?.kind === 'bridge' ? [captain(p.forest, e.a), captain(p.forest, e.b)] : [];
}

/** A bridge is live: `who` stays captain and the other captain reports to it. Null if that is not on offer. */
export function keep(p: Play, script: Event[], who: number): Play | null {
  const e = script[p.at];
  if (!choices(p, script).includes(who) || !e) return null;
  return arrive({ ...p, forest: join(p.forest, e.a, e.b, who), at: p.at + 1 }, script);
}

/** A question is live: the walk standing on `island` takes one step. Null if no walk stands there, or it is on its captain. */
export function step(p: Play, island: number): Play | null {
  if (!p.walk) return null;
  const which = p.walk[0] === island && p.forest[island] !== island ? 0 : p.walk[1] === island && p.forest[island] !== island ? 1 : -1;
  if (which < 0) return null;
  const to = p.forest[island];
  const walk: [number, number] = which === 0 ? [to, p.walk[1]] : [p.walk[0], to];
  const passed: [number[], number[]] = which === 0 ? [[...p.passed[0], to], p.passed[1]] : [p.passed[0], [...p.passed[1], to]];
  return { ...p, walk, passed, steps: p.steps + 1 };
}

/** Both walks of the live question stand on captains: it can be answered. */
export const settled = (p: Play) => p.walk !== null && p.walk.every((island) => p.forest[island] === island);

/** Answer a settled question: same captain or not. The walks are flattened if that is on, and the script moves on. */
export function answer(p: Play, script: Event[]): { play: Play; joined: boolean } | null {
  if (!settled(p) || !p.walk) return null;
  const forest = p.flat ? flatten(flatten(p.forest, p.passed[0]), p.passed[1]) : p.forest;
  return { play: arrive({ ...p, forest, at: p.at + 1 }, script), joined: p.walk[0] === p.walk[1] };
}

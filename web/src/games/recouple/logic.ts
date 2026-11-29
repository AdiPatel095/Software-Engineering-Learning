// Recouple: a train of beads in which each bead has one coupling, to the next bead or to nothing (a linked
// list). The first bead is tied to the head; everything else is only held by couplings and by hands.
//   reverse: the player has three hands. A hand can rest on the head bead, or on any bead that couplings lead
//            to from the head or from a bead a hand is on; moving it is free. Re-pointing the coupling of a
//            bead under a hand, at a bead under another hand or at nothing, costs 1. A bead that neither the
//            head nor any hand can reach by couplings drifts away, and the run is lost. Each re-pointing
//            changes one bead's coupling, so the fewest is the number of beads whose coupling has to change.
//   loop:    the train may couple back onto itself and its beads cannot be marked. Two runners start at the
//            head; each tick (1) the slow one takes a step and the fast one takes two. They prove a loop by
//            landing on the same bead, and an end by the fast one running off it (Floyd's method).

export type Link = number | null;
export type Setup =
  /** Seats `from` to `to` (counted from 0, both included) are to be turned around. */
  | { mode: 'reverse'; n: number; from: number; to: number }
  /** The last bead is coupled to seat `back`, or to nothing. */
  | { mode: 'loop'; n: number; back: Link };

export const HANDS = 3;

/** `next[i]` is what bead i is coupled to. `hands[h]` is the bead hand h rests on. `adrift` is what was lost. */
export type State = { next: Link[]; hands: Link[]; adrift: number[] };
export type Act = { type: 'move'; hand: number; to: number } | { type: 'point'; from: number; to: Link };

export const start = (n: number): State => ({ next: Array.from({ length: n }, (_, i) => (i < n - 1 ? i + 1 : null)), hands: Array.from({ length: HANDS }, () => null), adrift: [] });

/** The order the train should run in once the seats are turned around. */
export function wantedOrder(setup: { n: number; from: number; to: number }): number[] {
  const seats = Array.from({ length: setup.n }, (_, i) => i);
  return [...seats.slice(0, setup.from), ...seats.slice(setup.from, setup.to + 1).reverse(), ...seats.slice(setup.to + 1)];
}

/** What each bead should be coupled to in the end. */
export function wanted(setup: { n: number; from: number; to: number }): Link[] {
  const order = wantedOrder(setup);
  const out: Link[] = Array.from({ length: setup.n }, () => null);
  order.forEach((bead, k) => (out[bead] = order[k + 1] ?? null));
  return out;
}

/** Every bead couplings lead to from the head or from a bead under a hand. */
export function reach(s: State): Set<number> {
  const seen = new Set<number>();
  for (const root of [0, ...s.hands]) for (let at: Link = root; at !== null && !seen.has(at); at = s.next[at]) seen.add(at);
  return seen;
}

/** With the beads that can no longer be reached set adrift. */
function settle(s: State): State {
  const held = reach(s);
  const adrift = s.next.map((_, i) => i).filter((i) => !held.has(i));
  return adrift.length ? { ...s, adrift } : s;
}

export const lost = (s: State) => s.adrift.length > 0;

/** Beads whose coupling is not yet the one wanted. */
export const stillOld = (s: State, want: Link[]) => s.next.filter((to, i) => to !== want[i]).length;

export const solved = (s: State, want: Link[]) => !lost(s) && stillOld(s, want) === 0;

/** Make a move. `ok` is false, and nothing changes, when the move is not open. Only a re-pointing costs. */
export function apply(s: State, act: Act): { state: State; ok: boolean; cost: number } {
  const no = { state: s, ok: false, cost: 0 };
  if (lost(s)) return no;
  if (act.type === 'move') {
    if (act.hand < 0 || act.hand >= HANDS || !reach(s).has(act.to)) return no;
    return { state: settle({ ...s, hands: s.hands.map((at, h) => (h === act.hand ? act.to : at)) }), ok: true, cost: 0 };
  }
  // Both ends have to be in hand, in two different hands: a bead cannot be pointed at itself.
  if (!s.hands.includes(act.from) || act.to === act.from || (act.to !== null && !s.hands.includes(act.to))) return no;
  return { state: settle({ ...s, next: s.next.map((to, i) => (i === act.from ? act.to : to)) }), ok: true, cost: 1 };
}

/**
 * The three-hand method: before a coupling is cut, a hand is already on the bead it led to. Each bead is given
 * its final coupling straight away, so this spends exactly one re-pointing for every coupling that changes.
 */
export function plan(setup: { n: number; from: number; to: number }): Act[] {
  const { n, from, to } = setup;
  const acts: Act[] = [];
  const at: Link[] = [null, null, null];
  const put = (hand: number, bead: number) => {
    if (at[hand] === bead) return;
    at[hand] = bead;
    acts.push({ type: 'move', hand, to: bead });
  };
  if (from >= to) return acts;
  // One hand on the first seat to turn, one on the seat after it, one on what the turned run will lead to.
  put(0, from);
  put(2, from + 1);
  if (to + 1 < n) put(1, to + 1);
  acts.push({ type: 'point', from, to: to + 1 < n ? to + 1 : null });
  for (let i = from + 1; i <= to; i++) {
    // The hand that is on neither this seat nor the one before it goes ahead to hold the rest.
    const spare = [0, 1, 2].find((h) => at[h] !== i && at[h] !== i - 1)!;
    if (i < to) put(spare, i + 1);
    acts.push({ type: 'point', from: i, to: i - 1 });
  }
  if (from > 0) {
    put([0, 1, 2].find((h) => at[h] !== to)!, from - 1);
    acts.push({ type: 'point', from: from - 1, to });
  }
  return acts;
}

// ---------- the loop ----------

/** `fast` is null once the fast runner has run off the end. `shown` is whether the last coupling has been taken. */
export type Race = { slow: number; fast: Link; ticks: number; met: boolean; shown: boolean };

export const race = (): Race => ({ slow: 0, fast: 0, ticks: 0, met: false, shown: false });

const after = (setup: { n: number; back: Link }, bead: number): Link => (bead < setup.n - 1 ? bead + 1 : setup.back);

/** One tick: the slow runner takes a step, the fast one takes two. Nothing happens once the fast one is off. */
export function tick(setup: { n: number; back: Link }, r: Race): Race {
  if (r.fast === null) return r;
  const last = setup.n - 1;
  const step = after(setup, r.fast);
  const fast = step === null ? null : after(setup, step);
  const slow = fast === null ? r.slow : (after(setup, r.slow) ?? r.slow);
  const shown = r.shown || (setup.back !== null && (r.fast === last || step === last || r.slow === last));
  return { slow, fast, ticks: r.ticks + 1, met: fast !== null && fast === slow, shown };
}

/** Where the fast runner stands halfway through a tick. */
export const midStep = (setup: { n: number; back: Link }, r: Race): Link => (r.fast === null ? null : after(setup, r.fast));

/** Floyd's method: tick until the runners land on one bead or the fast one runs off. */
export function floyd(setup: { n: number; back: Link }): { ticks: number; loops: boolean } {
  let r = race();
  while (!r.met && r.fast !== null) r = tick(setup, r);
  return { ticks: r.ticks, loops: r.met };
}

/** How many couplings lead from one bead to another, or null if none do. */
export function steps(setup: { n: number; back: Link }, from: number, to: number): number | null {
  let at: Link = from;
  for (let count = 0; count <= setup.n && at !== null; count++, at = after(setup, at)) if (at === to) return count;
  return null;
}

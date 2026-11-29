// The last seat: two buyers, A (0) and B (1), and one seat. Each buyer looks, chooses, pays and gets the
// ticket. In a plain checkout nothing checks again at the moment of booking, so both can book. The remedies
// change the steps; the game searches every schedule for the worst one against each. Then a late payment and
// a waiting room.

export type Remedy = 'plain' | 'hold' | 'guard' | 'relook';
export type Fix = Exclude<Remedy, 'plain'>;
export type Step = 'look' | 'choose' | 'pay' | 'ticket' | 'relook';

export const REMEDY_LABEL: Record<Fix, string> = {
  hold: 'Hold the seat when it is chosen',
  guard: 'Book only if it is still free',
  relook: 'Look again before paying',
};
export const FIXES: Fix[] = ['hold', 'guard', 'relook'];

export const STEP_LABEL: Record<Step, string> = { look: 'look', choose: 'choose', pay: 'pay', ticket: 'get the ticket', relook: 'look again' };

export function stepsOf(r: Remedy): Step[] {
  return r === 'relook' ? ['look', 'choose', 'relook', 'pay', 'ticket'] : ['look', 'choose', 'pay', 'ticket'];
}

export type Buyer = { pc: number; saw: 'free' | 'sold' | null; stopped: boolean; ticket: boolean; refunded: boolean };
export type State = { buyers: [Buyer, Buyer]; sold: boolean; holder: number | null; tickets: number; owner: number | null };

const fresh = (): Buyer => ({ pc: 0, saw: null, stopped: false, ticket: false, refunded: false });
export const start = (): State => ({ buyers: [fresh(), fresh()], sold: false, holder: null, tickets: 0, owner: null });

export const canRun = (r: Remedy, s: State, b: number) => !s.buyers[b].stopped && s.buyers[b].pc < stepsOf(r).length;
export const finished = (r: Remedy, s: State) => !canRun(r, s, 0) && !canRun(r, s, 1);

/** Run buyer b's next step. */
export function step(r: Remedy, s: State, b: number): State {
  if (!canRun(r, s, b)) return s;
  const kind = stepsOf(r)[s.buyers[b].pc];
  const me: Buyer = { ...s.buyers[b], pc: s.buyers[b].pc + 1 };
  let next: State = { ...s, buyers: [...s.buyers] as [Buyer, Buyer] };
  if (kind === 'look' || kind === 'relook') {
    me.saw = s.sold ? 'sold' : 'free';
    if (s.sold) me.stopped = true;
  } else if (kind === 'choose') {
    if (r === 'hold') {
      if (s.sold || (s.holder !== null && s.holder !== b)) me.stopped = true;
      else next.holder = b;
    }
  } else if (kind === 'ticket') {
    if (r === 'hold' && s.holder !== b) me.stopped = true;
    else if (r === 'guard' && s.sold) {
      me.stopped = true;
      me.refunded = true;
    } else {
      me.ticket = true;
      next = { ...next, sold: true, tickets: s.tickets + 1, owner: s.owner ?? b };
    }
  }
  next.buyers[b] = me;
  return next;
}

export function play(r: Remedy, schedule: number[], from: State = start()): State {
  return schedule.reduce((s, b) => step(r, s, b), from);
}

/** Every schedule that runs until both buyers have finished or stopped, A before B at each choice. */
export function schedules(r: Remedy): number[][] {
  const out: number[][] = [];
  const walk = (s: State, path: number[]) => {
    if (finished(r, s)) {
      out.push(path);
      return;
    }
    for (const b of [0, 1]) if (canRun(r, s, b)) walk(step(r, s, b), [...path, b]);
  };
  walk(start(), []);
  return out;
}

/** The schedule that ends with the most tickets; ties go to the shortest, then to the first in order. */
export function worst(r: Remedy): { schedule: number[]; tickets: number } {
  let best: { schedule: number[]; tickets: number } | null = null;
  for (const sc of schedules(r)) {
    const t = play(r, sc).tickets;
    if (!best || t > best.tickets || (t === best.tickets && sc.length < best.schedule.length)) best = { schedule: sc, tickets: t };
  }
  return best!;
}

/** Level 1's par: the fewest steps of any schedule that ends with two tickets. */
export function fewestToDouble(): number {
  return Math.min(...schedules('plain').filter((sc) => play('plain', sc).tickets === 2).map((sc) => sc.length));
}

/** A buyer's note under their name. */
export function noteOf(s: State, b: number): string {
  const me = s.buyers[b];
  if (me.ticket) return 'has a ticket';
  if (me.stopped) return 'stopped';
  if (s.holder === b && !s.sold) return 'holds it';
  if (me.saw === 'free') return 'saw it free';
  if (me.saw === 'sold') return 'saw it sold';
  return '';
}

export const NAMES = ['A', 'B'] as const;

/** The seat, in words. */
export function seatWords(s: State): string {
  if (s.tickets >= 2) return 'sold twice';
  if (s.sold) return `sold to ${NAMES[s.owner ?? 0]}`;
  if (s.holder !== null) return `held by ${NAMES[s.holder]}`;
  return 'free';
}

/** Level 3: A held the seat and is about to pay; the hold ran out and B booked it. */
export function lateState(): State {
  return {
    buyers: [
      { pc: 2, saw: 'free', stopped: false, ticket: false, refunded: false },
      { pc: 4, saw: 'free', stopped: false, ticket: true, refunded: false },
    ],
    sold: true,
    holder: null,
    tickets: 1,
    owner: 1,
  };
}

export type LateChoice = 'both' | 'takeback' | 'refund';
export const LATE: { id: LateChoice; label: string; right: boolean; status: string }[] = [
  { id: 'both', label: 'Give A a ticket as well', right: false, status: 'two tickets for one seat' },
  { id: 'takeback', label: 'Take the seat back from B', right: false, status: 'B already holds a ticket' },
  { id: 'refund', label: 'Refuse A and refund', right: true, status: '' },
];

// ---------- the waiting room ----------

export const CROWD = 200;
export const SEATS = 20;
export const LIMIT = 25;
export const TURNS = 10;
export const RATES = [5, 10, 15, 20, 25, 30, 40, 50];

/** Ten turns at a rate: who was let in each turn, the turns over the limit, who is left and the cost. */
export function rush(rate: number): { admitted: number[]; over: number; left: number; cost: number } {
  let waiting = CROWD;
  const admitted: number[] = [];
  for (let t = 0; t < TURNS; t++) {
    const n = Math.min(rate, waiting);
    admitted.push(n);
    waiting -= n;
  }
  const over = admitted.filter((n) => n > LIMIT).length;
  return { admitted, over, left: waiting, cost: over + Math.ceil(waiting / 10) };
}

export const rushPar = () => Math.min(...RATES.map((r) => rush(r).cost));

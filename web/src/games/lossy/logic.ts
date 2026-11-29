// Lossy line: eight numbered beads, a line that takes two turns to cross and loses some of what it carries,
// and a far end. You are the sender, and every bead you put on the line costs one.
//   stream: every bead must arrive (TCP). The far end keeps what comes out of order to itself and says only
//           how far its unbroken run reaches: "everything up to 3". A bead stays in your tray until that
//           number passes it.
//   call:   every bead is a moment of speech (UDP). Nothing is acknowledged. The far end waits two turns for a
//           bead and then plays on without it, and a second copy needs three turns to get there.
// A turn: one bead goes on the line (or none, once every bead has been sent once), the bead that has been on
// it for two turns leaves it, and the far end answers.

export type Mode = 'stream' | 'call';

/**
 * What the line does to the copies of a bead, first copy first: 'x' loses it, '1' or '2' holds it back that
 * many turns. Copies past the end of the string, and beads not named, are carried.
 */
export type Plan = Record<number, string>;
export type Setup = { mode: Mode; plan: Plan };

export const BEADS = 8;
/** Turns a bead spends on the line. */
export const CROSSING = 2;
/** Stream: the most turns the line holds a bead back. Call: the turns the far end waits for a bead. */
export const SLACK = 2;

export type Flight = { id: number; bead: number; fate: string };

export type State = {
  mode: Mode;
  plan: Plan;
  turn: number;
  sends: number;
  /** copies[b]: how many copies of bead b have been put on the line. Beads count from 1. */
  copies: number[];
  /** The line: the bead put on it this turn, then the one put on it the turn before. */
  line: (Flight | null)[];
  /** The bead that left the line this turn, whatever became of it. */
  left: Flight | null;
  /** Beads the line is holding back, and the turn they come in. */
  held: { bead: number; due: number }[];
  /** What the far end has: in a stream every bead that arrived, in a call every bead it played. */
  has: boolean[];
  /** Stream: the far end has every bead up to this one. */
  ack: number;
  /** How many turns in a row the far end has said that same number again. */
  repeats: number;
  /** This turn at the far end: beads that came in, copies of beads it already had, beads that came too late. */
  came: number[];
  again: number[];
  late: number[];
};

export const start = ({ mode, plan }: Setup): State => ({
  mode,
  plan,
  turn: 0,
  sends: 0,
  copies: Array.from({ length: BEADS + 1 }, () => 0),
  line: Array.from({ length: CROSSING }, () => null),
  left: null,
  held: [],
  has: Array.from({ length: BEADS + 1 }, () => false),
  ack: 0,
  repeats: 0,
  came: [],
  again: [],
  late: [],
});

export const onLine = (s: State, bead: number) => s.line.some((f) => f?.bead === bead);
const allSent = (s: State) => s.copies.every((c, b) => b === 0 || c > 0);

/** A stream is done when the far end has all of it; a call when every moment has been sent and the line is clear. */
export const done = (s: State) => (s.mode === 'stream' ? s.ack === BEADS : allSent(s) && s.line.every((f) => !f));

/** The far end speaks from the turn the first bead could have reached it. */
export const speaking = (s: State) => s.turn > CROSSING;

/**
 * A bead can go on the line when no copy of it is there already. In a stream the tray holds what is not yet
 * acknowledged; in a call bead b exists from turn b on, the moment it is spoken.
 */
export function canSend(s: State, bead: number): boolean {
  if (done(s) || bead < 1 || bead > BEADS || onLine(s, bead)) return false;
  return s.mode === 'stream' ? bead > s.ack : bead <= s.turn + 1;
}

/** A sender with beads it has never sent keeps sending; after that it may let a turn pass. */
export const canWait = (s: State) => !done(s) && allSent(s);

function step(s: State, bead: number | null): State {
  const turn = s.turn + 1;
  const copies = [...s.copies];
  let entering: Flight | null = null;
  if (bead !== null) {
    entering = { id: s.sends + 1, bead, fate: s.plan[bead]?.[copies[bead]] ?? '.' };
    copies[bead]++;
  }
  const left = s.line[CROSSING - 1];
  const line = [entering, ...s.line.slice(0, CROSSING - 1)];
  const coming = s.held.filter((h) => h.due <= turn).map((h) => h.bead);
  const held = s.held.filter((h) => h.due > turn);
  if (left?.fate === '.') coming.push(left.bead);
  else if (left && left.fate !== 'x') held.push({ bead: left.bead, due: turn + Number(left.fate) });

  const has = [...s.has];
  const came: number[] = [];
  const again: number[] = [];
  const late: number[] = [];
  for (const b of coming) {
    if (has[b]) again.push(b);
    else if (s.mode === 'call' && turn > b + CROSSING + SLACK) late.push(b);
    else {
      has[b] = true;
      came.push(b);
    }
  }
  let ack = 0;
  while (ack < BEADS && has[ack + 1]) ack++;
  const repeats = turn > CROSSING + 1 && ack === s.ack ? s.repeats + 1 : 0;
  return { ...s, turn, sends: s.sends + (bead === null ? 0 : 1), copies, line, left, held, has, ack, repeats, came, again, late };
}

export const send = (s: State, bead: number): State => (canSend(s, bead) ? step(s, bead) : s);
export const wait = (s: State): State => (canWait(s) ? step(s, null) : s);

export const played = (s: State) => s.has.filter(Boolean).length;

/** How many copies of a bead must be sent before one gets through. */
export const needed = (plan: Plan, bead: number) => (plan[bead]?.match(/^x*/)?.[0].length ?? 0) + 1;

/** Call: the moments that can be heard at all. A bead whose first copy is lost never is. */
export const playable = (plan: Plan) => Array.from({ length: BEADS }, (_, i) => i + 1).filter((b) => needed(plan, b) === 1).length;

/** What a run came to: the sends, and in a call also every moment that could have been heard and was not. */
export const cost = (s: State) => s.sends + (s.mode === 'call' ? playable(s.plan) - played(s) : 0);

/** The fewest any sender can spend: a stream needs every lost copy sent again, a call one send a moment. */
export function par({ mode, plan }: Setup): number {
  if (mode === 'call') return BEADS;
  let sum = 0;
  for (let b = 1; b <= BEADS; b++) sum += needed(plan, b);
  return sum;
}

/** A bead in your tray: never sent, on the line now, sent and not heard of since, no longer kept, not spoken yet. */
export type Kept = 'fresh' | 'away' | 'out' | 'gone' | 'later';

export function kept(s: State, bead: number): Kept {
  if (s.mode === 'stream' && bead <= s.ack) return 'gone';
  if (s.mode === 'call' && bead > s.turn + 1) return 'later';
  if (onLine(s, bead)) return 'away';
  return s.copies[bead] ? 'out' : 'fresh';
}

/** A seat at the far end: holding its bead, still open, or closed because the call has moved past it. */
export type Seat = 'in' | 'open' | 'closed';

export function seat(s: State, bead: number): Seat {
  if (s.mode === 'stream') return bead <= s.ack ? 'in' : 'open';
  if (s.has[bead]) return 'in';
  return done(s) || s.turn >= bead + CROSSING + SLACK ? 'closed' : 'open';
}

/** Call: the last seat the far end has moved past. */
export const playhead = (s: State) => Math.max(0, Math.min(BEADS, s.turn - CROSSING - SLACK));

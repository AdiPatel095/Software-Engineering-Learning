// Two logs: SEL's own sync, played by hand. Two devices each hold a log of events; the player builds the
// one log they both end up with. The rules are SEL's real ones, imported, not copied: `compareEnvelopes`
// (time, then id), `mergeLog` (an id that is already there is dropped) and `replay` (state is the fold of
// the ordered log). The state shown is two things the real reducer computes: points (xp) and the day streak.

import { compareEnvelopes, mergeLog, replay, sortLog, type Envelope, type Event } from '../../core/engine.ts';

export type Device = 'phone' | 'laptop';

export type Setup = {
  /** What each device holds, in the order it holds it. */
  phone: Envelope[];
  laptop: Envelope[];
  /** Events that are on the one log already. */
  rod: Envelope[];
  /** The laptop had replayed `rod` before the phone's events reached it. */
  late?: boolean;
  /** What is going on as the level starts. */
  opening: string;
};

export type Fold = { points: number; streak: number };

/** Fold a log, in the order given, with SEL's reducer. */
export function fold(log: Envelope[]): Fold {
  const s = replay(log);
  return { points: s.xp, streak: s.streak.count };
}

export const sameFold = (a: Fold, b: Fold) => a.points === b.points && a.streak === b.streak;

/** Every event once, in replay order: what both devices hold after a full sync. */
export function merged(setup: Setup): Envelope[] {
  let log = sortLog(setup.rod);
  for (const more of [setup.phone, setup.laptop]) log = mergeLog(log, more).log;
  return log;
}

export const truth = (setup: Setup): Fold => fold(merged(setup));

/** What a device computes from its own log alone. */
export const alone = (setup: Setup, device: Device): Fold => fold(mergeLog([], setup[device]).log);

/** In the late level: what the laptop gets if it applies the late events on top of what it had. */
export const patched = (setup: Setup): Fold => fold([...setup.rod, ...setup.phone]);

/** Does the arrival of the phone's events force a replay on the laptop? SEL's own test. */
export const replayNeeded = (setup: Setup): boolean => mergeLog(sortLog(setup.rod), setup.phone).replayNeeded;

/**
 * What a device computes now. Whatever is on the one log has reached both devices, and each device sorts
 * and dedupes for itself. In the late level the phone already holds everything in order, and the laptop
 * has patched until the log is replayed.
 */
export function deviceNow(setup: Setup, device: Device, onRod: Envelope[], replayed: boolean): Fold {
  if (setup.late) return device === 'phone' || replayed ? truth(setup) : patched(setup);
  return fold(mergeLog(mergeLog([], setup[device]).log, onRod).log);
}

/** Devices whose state is the state of the whole ordered log. */
export function agreeing(setup: Setup, onRod: Envelope[], replayed: boolean): number {
  const t = truth(setup);
  return (['phone', 'laptop'] as const).filter((d) => sameFold(deviceNow(setup, d, onRod, replayed), t)).length;
}

export type Verdict = {
  /** Beads that are not where replay order puts them: the fewest that would have to move. */
  out: number;
  /** Beads whose id is on the log already. */
  copies: number;
  /** Events that are on no log at all: dropped, though nothing else carries them. */
  lost: number;
  cost: number;
  /** Per place on the log: is this bead one of the faults. */
  bad: boolean[];
};

/** Judge a log as the player built it. */
export function judge(setup: Setup, rod: Envelope[]): Verdict {
  const bad = rod.map(() => false);
  const seen = new Set<string>();
  const firsts: number[] = [];
  let copies = 0;
  rod.forEach((x, i) => {
    if (seen.has(x.id)) {
      bad[i] = true;
      copies++;
    } else {
      seen.add(x.id);
      firsts.push(i);
    }
  });
  // The longest run already in replay order stays; everything else is out of place.
  const best = firsts.map(() => 1);
  const from = firsts.map(() => -1);
  firsts.forEach((i, a) => {
    for (let b = 0; b < a; b++) {
      if (compareEnvelopes(rod[firsts[b]], rod[i]) < 0 && best[b] + 1 > best[a]) {
        best[a] = best[b] + 1;
        from[a] = b;
      }
    }
  });
  let end = -1;
  best.forEach((v, a) => {
    if (end < 0 || v > best[end]) end = a;
  });
  const keep = new Set<number>();
  for (let a = end; a >= 0; a = from[a]) keep.add(firsts[a]);
  let out = 0;
  for (const i of firsts) {
    if (!keep.has(i)) {
      bad[i] = true;
      out++;
    }
  }
  const lost = merged(setup).filter((x) => !seen.has(x.id)).length;
  return { out, copies, lost, cost: out + copies + lost, bad };
}

// ---------- what a bead shows ----------

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon 8:10": the day and the time of an event, in the device's own time. */
export function stamp(at: number): string {
  const d = new Date(at);
  return `${DAYS[d.getDay()]} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** What happened, as it reads on the bead. */
export function face(e: Event): string {
  if (e.type === 'answer') return e.correct ? '+10' : '0';
  if (e.type === 'conceptDone') return '+25';
  if (e.type === 'reset') return 'reset';
  return '';
}

// ---------- building levels ----------

/** A moment in the first week of November 2026, in local time: day 0 is Monday the 2nd. */
export const at = (day: number, hour: number, minute: number) => new Date(2026, 10, 2 + day, hour, minute).getTime();

const DEVICE = { ph: 'phone', web: 'laptop' } as const;

/** An event bead: `id` is "ph-1" or "web-2"; `what` is +10 (a right answer), +25 (a lesson done) or reset. */
export function bead(id: string, time: number, what: '+10' | '+25' | 'reset'): Envelope {
  const device = DEVICE[id.split('-')[0] as keyof typeof DEVICE];
  const e: Event =
    what === '+10'
      ? { type: 'answer', questionId: `q-${id}`, correct: true, firstTry: true, lens: null, mode: 'lesson', combo: 0 }
      : what === '+25'
        ? { type: 'conceptDone', conceptId: `c-${id}`, title: 'A lesson', accuracy: 0.8 }
        : { type: 'reset' };
  return { id, device, at: time, e };
}

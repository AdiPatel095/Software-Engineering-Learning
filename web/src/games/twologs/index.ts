import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { at, bead, type Setup } from './logic.ts';

export type { Setup } from './logic.ts';

// SEL itself (tracks/projects/04-sel.ts: pj-sel-event-sourcing, pj-sel-sync). Every number the board shows
// is computed by the real reducer from these events: a right first answer is 10 points, a finished lesson
// 25, a reset wipes what sorts before it, and the streak counts days in the order the log is folded.

const MON = 0;
const TUE = 1;
const WED = 2;

const APART: Setup = {
  opening: 'Both devices were offline. Neither has seen the other\'s events.',
  phone: [bead('ph-1', at(MON, 8, 10), '+10'), bead('ph-2', at(MON, 8, 30), '+10'), bead('ph-3', at(TUE, 7, 50), '+25')],
  laptop: [bead('web-1', at(MON, 8, 20), '+10'), bead('web-2', at(TUE, 7, 40), '+10'), bead('web-3', at(TUE, 8, 5), '+10')],
  rod: [],
};

const monday = [bead('ph-1', at(MON, 8, 10), '+10'), bead('web-1', at(MON, 8, 20), '+10')];
const OVERLAP: Setup = {
  opening: 'Monday was synced: both devices hold those two events. Tuesday was not.',
  phone: [...monday, bead('ph-2', at(TUE, 9, 0), '+10'), bead('ph-3', at(TUE, 9, 30), '+25')],
  laptop: [...monday, bead('web-2', at(TUE, 9, 15), '+10')],
  rod: [],
};

const TIE: Setup = {
  opening: 'At 9:20 the phone records an answer and the laptop a reset: erase everything.',
  phone: [bead('ph-1', at(MON, 9, 0), '+10'), bead('ph-2', at(MON, 9, 20), '+10'), bead('ph-3', at(MON, 9, 40), '+25')],
  laptop: [bead('web-1', at(MON, 9, 10), '+10'), bead('web-2', at(MON, 9, 20), 'reset'), bead('web-3', at(MON, 9, 50), '+10')],
  rod: [],
};

const LATE: Setup = {
  opening: 'The laptop replayed Monday and Wednesday. Now Tuesday arrives from a phone that was offline.',
  phone: [bead('ph-2', at(TUE, 8, 10), '+10'), bead('ph-3', at(TUE, 8, 20), '+10')],
  laptop: [],
  rod: [bead('web-1', at(MON, 8, 0), '+10'), bead('ph-1', at(MON, 8, 30), '+10'), bead('web-2', at(WED, 7, 30), '+10'), bead('web-3', at(WED, 7, 45), '+25')],
  late: true,
};

const HINT = 'Order by time. When two times are equal, the smaller id goes first. A bead whose id is already on the log is a copy: drop it.';

const level = (id: string, name: string, n: number, goal: string, how: string, insight: string, setup: Setup): Level<Setup> => ({ id, name, n, par: 0, fair: 2, goal, how, hint: HINT, insight, setup });

const HOW = 'Drag each phone and laptop bead onto the one log, or into dropped. Press Replay until no bead is off.';

const game: GameDef<Setup> = {
  id: 'twologs',
  title: 'Two logs',
  pitch: 'Merge two devices\' event logs so that they agree.',
  track: 'projects',
  unit: 'pj-sel',
  concepts: ['pj-sel-event-sourcing', 'pj-sel-sync'],
  minutes: 8,
  counts: ['bead off', 'beads off'],
  aim: 'Each Replay counts the beads out of order, copied twice or lost. None is perfect.',
  levels: [
    level(
      'apart',
      'Two short logs',
      6,
      'Event-sourced sync: a phone and a laptop were used offline. Merge their events into one log, in replay order, so both agree.',
      HOW,
      'Each device was right about its own events and wrong about the whole. In order by time, the two logs fold into one state, and both devices reach it.',
      APART,
    ),
    level(
      'overlap',
      'Overlap',
      7,
      'Event-sourced sync: a phone and a laptop share a few events synced before. Merge all their events into one log, in replay order.',
      HOW,
      'Two beads were on the log already. An id that is already there adds nothing, so a push or a pull can be repeated and nothing is counted twice.',
      OVERLAP,
    ),
    level(
      'tie',
      'The same minute',
      6,
      'Event-sourced sync: a phone and a laptop logged events, two in the same minute. Merge them into the log every device would build.',
      HOW,
      'One time, two events: the id decides, and it decides the same way on every device. Here that order is the difference between 35 points and 45.',
      TIE,
    ),
    level(
      'late',
      'Late',
      6,
      'Event-sourced sync: the laptop had replayed its log when two older phone events arrived. Put them where they belong, then replay.',
      'Drag each phone bead onto the one log where it belongs. Press Replay until no bead is off.',
      'Applied on top, the late events left a streak of 1. Replayed from the start, the same events give 3. A log is folded in its own order, not in the order things arrived.',
      LATE,
    ),
  ],
  lesson: {
    name: 'Event sourcing and deterministic replay',
    principle:
      'State is not stored, it is folded from an ordered log of events. So two devices that hold the same events compute the same state, whatever order the events reached them in. Ids make sync idempotent: an event that is already there is ignored. And an event that sorts before something already applied means replaying from the start, not patching.',
    interview:
      'Say there is no merge function: the merge is union by id and one total order, time then id, and a pure reducer does the rest. Then give the limits before you are asked: a full replay is linear in the log, clocks decide what the order means, and a reducer that reads the wall clock breaks the whole argument.',
    code: `// engine/sync/log.ts, abridged: SEL's own merge.
const compareEnvelopes = (a: Envelope, b: Envelope) =>
  a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function mergeLog(log: Envelope[], incoming: Envelope[]) {
  const byId = new Map(log.map((x) => [x.id, x]));
  const added: Envelope[] = [];
  for (const x of incoming) {
    if (byId.has(x.id)) continue; // a copy: dropped
    byId.set(x.id, x);
    added.push(x);
  }
  const merged = [...byId.values()].sort(compareEnvelopes);
  const last = log.length ? log[log.length - 1] : null;
  // Something sorts before what was applied: replay.
  const replayNeeded =
    !!last && added.some((x) => compareEnvelopes(x, last) < 0);
  return { log: merged, replayNeeded };
}

// State is the fold. apply never reads the clock.
const state = merged.reduce(
  (s, x) => apply(s, x.e, x.at), initialState());`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

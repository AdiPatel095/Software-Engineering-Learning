// The board: a design round's 45 minutes as nine beads of five minutes, placed on the five steps of the
// delivery framework. The engine is round.ts (shared with fortyfive); this file holds this game's levels.

import type { Phase, RoundLevel, Rule } from './round.ts';

export * from './round.ts';

const REQ: Phase = { id: 'req', name: 'Requirements', earn: [0, 2, 2], notes: ['Confirmed what users must be able to do', 'Put numbers on scale, latency and consistency'] };
const API: Phase = { id: 'api', name: 'Entities and API', earn: [0, 1, 2, 2], notes: ['Named the entities', 'Wrote the endpoints'] };
const HLD: Phase = { id: 'hld', name: 'High-level design', earn: [0, 1, 2, 4, 4], notes: ['Drew the boxes', 'Followed a request through them', 'Every endpoint has a path', 'The design works end to end'] };
const DEEP: Phase = { id: 'deep', name: 'Deep dives', earn: [0, 1, 3, 4, 4], notes: ['Named the hard part', 'Went deep on it with numbers', 'Covered what happens when it fails', 'Took a second deep dive'] };
const WRAP: Phase = { id: 'wrap', name: 'Wrap-up', earn: [0, 1, 1], notes: ['Named the trade-offs and what to change'] };

export const PHASES: Phase[] = [REQ, API, HLD, DEEP, WRAP];

export const NEEDS: Rule[] = [
  { kind: 'needs', phase: 'hld', of: 'req', units: 1, lose: 2, says: 'The design answered requirements nobody confirmed.' },
  { kind: 'needs', phase: 'deep', of: 'hld', units: 3, lose: 2, says: 'The deep dive was on a design that did not work yet.' },
];

const VAGUE_REQ: Phase = { ...REQ, earn: [0, 2, 3], notes: [...REQ.notes, 'Found the requirement nobody stated'] };

export const LEVELS: Record<'plain' | 'vague' | 'asked' | 'late' | 'senior', RoundLevel> = {
  plain: { units: 9, phases: PHASES, rules: NEEDS },
  vague: {
    units: 9,
    phases: [VAGUE_REQ, API, HLD, DEEP, WRAP],
    rules: [{ kind: 'rework', unless: { phase: 'req', units: 2 }, from: 'deep', units: 2, says: 'A requirement surfaced at minute 30 and the design had to be redrawn.' }, ...NEEDS],
  },
  asked: { units: 9, phases: PHASES, rules: [{ kind: 'cut', phase: 'hld', at: 5, says: 'The interviewer asked to go deep at minute 25, with the design half drawn.' }, ...NEEDS] },
  late: { units: 7, phases: PHASES, rules: NEEDS },
  senior: { units: 9, phases: PHASES, rules: [...NEEDS, { kind: 'double', phase: 'deep' }] },
};

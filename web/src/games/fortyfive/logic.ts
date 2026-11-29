// Forty-five minutes: a coding round as nine beads of five minutes, placed on the steps of the problem-solving
// process. The engine is the one `whiteboard` is built on; this file holds this game's levels.

import type { Phase, RoundLevel, Rule } from '../whiteboard/round.ts';

export * from '../whiteboard/round.ts';

const CLARIFY: Phase = { id: 'clarify', name: 'Clarify and examples', earn: [0, 2, 2], notes: ['Asked about inputs, sizes and edge cases', 'Solved an example by hand'] };
const BRUTE: Phase = { id: 'brute', name: 'Brute force', earn: [0, 1, 1], notes: ['Stated the brute force and its Big-O'] };
const OPT: Phase = { id: 'opt', name: 'Optimize', earn: [0, 1, 2, 2], notes: ['Named the bottleneck', 'Chose the pattern and the target Big-O'] };
const WALK: Phase = { id: 'walk', name: 'Walk through', earn: [0, 1, 1], notes: ['Traced the idea on the example'] };
const CODE: Phase = { id: 'code', name: 'Code', earn: [0, 0, 1, 3, 4, 4], notes: ['Code on the board', 'It runs on the example', 'It handles the edge cases', 'Clean names and helpers'] };
const TEST: Phase = { id: 'test', name: 'Test', earn: [0, 2, 2], notes: ['Traced the code by hand', 'Tried the edge cases and fixed a bug'] };

export const PHASES: Phase[] = [CLARIFY, BRUTE, OPT, WALK, CODE, TEST];

const NO_PLAN = 'Coded without a plan and rewrote it halfway.';
const NO_CODE = 'There was no working code to test.';

export const NEEDS: Rule[] = [
  { kind: 'needs', phase: 'code', of: 'walk', units: 1, lose: 2, says: NO_PLAN },
  { kind: 'needs', phase: 'test', of: 'code', units: 3, lose: 2, says: NO_CODE },
];

export const LEVELS: Record<'fair' | 'twist' | 'easy' | 'late' | 'hard', RoundLevel> = {
  fair: { units: 9, phases: PHASES, rules: NEEDS },
  twist: {
    units: 9,
    phases: [{ ...CLARIFY, earn: [0, 2, 3], notes: [...CLARIFY.notes, 'Tried the awkward example'] }, BRUTE, OPT, WALK, CODE, TEST],
    rules: [{ kind: 'needs', phase: 'code', of: 'clarify', units: 2, lose: 2, says: 'A hidden test failed on a case nobody asked about.' }, ...NEEDS],
  },
  easy: {
    units: 9,
    phases: [
      CLARIFY,
      BRUTE,
      OPT,
      WALK,
      { ...CODE, earn: [0, 1, 3, 3], notes: ['Code on the board', 'It runs on the example', 'It handles the edge cases'] },
      TEST,
      { id: 'follow', name: 'Follow-up', earn: [0, 2, 3], notes: ['Answered the follow-up', 'Extended the solution for it', 'Said what it costs now'] },
    ],
    rules: [
      { kind: 'needs', phase: 'code', of: 'walk', units: 1, lose: 2, says: NO_PLAN },
      { kind: 'needs', phase: 'test', of: 'code', units: 2, lose: 2, says: NO_CODE },
    ],
  },
  late: { units: 7, phases: PHASES, rules: NEEDS },
  hard: {
    units: 9,
    phases: [CLARIFY, BRUTE, { ...OPT, earn: [0, 0, 1, 2, 3], notes: ['Named the bottleneck', 'Chose the pattern and the target Big-O', 'Proved it on a second example'] }, WALK, CODE, TEST],
    rules: NEEDS,
    offer: { phase: 'opt', adds: 2, costs: 1, label: 'Ask for a hint', says: 'You asked for a hint: one note less, and ten minutes back.' },
  },
};

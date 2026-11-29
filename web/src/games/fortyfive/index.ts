import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { RoundLevel } from '../whiteboard/round.ts';
import { LEVELS } from './logic.ts';

export type Setup = RoundLevel;

const HINT = 'Run the round as often as you like: only the plan you keep is scored. Find the step whose last bead earned nothing and move that bead.';

const level = (id: keyof typeof LEVELS, name: string, goal: string, how: string, insight: string): Level<Setup> => ({ id, name, par: 0, fair: 2, goal, how, hint: HINT, insight, setup: LEVELS[id] });

const game: GameDef<Setup> = {
  id: 'fortyfive',
  title: 'Forty-five minutes',
  pitch: "Spend a coding interview's 45 minutes where the notes are.",
  track: 'coding',
  unit: 'cd-foundations',
  concepts: ['cd-process'],
  minutes: 8,
  counts: ['note missed', 'notes missed'],
  aim: 'Counts the notes your kept plan earns fewer than the best plan could. None missed is perfect.',
  levels: [
    level(
      'fair',
      'A fair problem',
      'A 45-minute coding interview on a medium problem: share nine 5-minute beads among the steps of solving it so the interviewer writes the most notes.',
      'Tap + or − beside a step to give or take five minutes. With every bead placed, press Run the round, then Keep this plan to finish.',
      'Eleven notes, and most of them came before or after the coding: clarifying, the brute force, the plan, the trace and the tests.',
    ),
    level(
      'twist',
      'The twist',
      'A 45-minute coding interview on a problem with a case nobody mentions: share nine 5-minute beads among the steps so the interviewer writes the most notes.',
      'Tap + or − beside a step to give or take five minutes. With every bead placed, press Run the round, then Keep this plan to finish.',
      'The second bead on clarifying found the case the hidden test was waiting with. Five more minutes of questions were worth more than five more of code.',
    ),
    level(
      'easy',
      'An easy one',
      'A 45-minute coding interview on an easy problem, with a follow-up ready: share nine 5-minute beads among the steps so the interviewer writes the most notes.',
      'Tap + or − beside a step to give or take five minutes. With every bead placed, press Run the round, then Keep this plan to finish.',
      'The problem was easy, so the notes were in what came after it: the tests, then the follow-up. Finishing early is only worth something if you use the time.',
    ),
    level(
      'late',
      'Ten minutes late',
      'A coding interview you joined ten minutes late: share seven 5-minute beads among the steps of solving the problem so the interviewer writes the most notes.',
      'Tap + or − beside a step to give or take five minutes. With every bead placed, press Run the round, then Keep this plan to finish.',
      'With seven beads you kept the questions, the plan, working code and the tests. One of the middle steps had to go, and it cost a single note.',
    ),
    level(
      'hard',
      'A hard one',
      'A 45-minute coding interview on a hard problem: share nine 5-minute beads among the steps so the interviewer writes the most notes. A hint costs one note.',
      'Tap + or − by a step to move five minutes; Ask for a hint is optional. With all placed, press Run the round, then Keep this plan.',
      'Asking for the hint cost one note and bought back ten minutes. Sitting silent on the hard step would have cost more.',
    ),
  ],
  lesson: {
    name: 'The coding round, step by step',
    principle:
      'A coding round is scored at every step, not only on the final code: how you clarified, how you got from the brute force to a better idea, how clean the code is, whether you tested it. A fixed order means you never have to decide what to do next while you are nervous: clarify, examples, brute force, optimize, walk through, code, test.',
    interview:
      'Do not start coding until the idea is agreed and traced on an example. Say the brute force and its Big-O first: that is credit already earned. Leave five minutes to trace your code by hand. Silence gives the interviewer nothing to write down.',
    code: `1 Clarify       inputs, sizes, edges   ~3 min
2 Examples      one normal, one edge
3 Brute force   say it and its Big-O   ~5 min
4 Optimize      bottleneck, pattern    ~5-10
5 Walk through  trace it on an example
6 Code          narrate as you write   ~15-20
7 Test          by hand, then edges    ~5 min`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import { LEVELS } from './logic.ts';
import type { RoundLevel } from './round.ts';

export type Setup = RoundLevel;

const HINT = 'Run the round as often as you like: only the plan you keep is scored. Find the step whose last bead earned nothing and move that bead.';

const HOW = 'Tap plus or minus beside each step until no bead is left to place. Press Run the round as often as you like, then Keep this plan.';

const level = (id: keyof typeof LEVELS, name: string, goal: string, how: string, insight: string): Level<Setup> => ({ id, name, par: 0, fair: 2, goal, how, hint: HINT, insight, setup: LEVELS[id] });

const game: GameDef<Setup> = {
  id: 'whiteboard',
  title: 'The board',
  pitch: "Spend a design interview's 45 minutes where the notes are.",
  track: 'system-design',
  unit: 'sd-framework',
  concepts: ['sd-delivery-framework', 'sd-level-signals'],
  minutes: 8,
  counts: ['note missed', 'notes missed'],
  aim: 'Counts the interviewer notes your kept plan earns short of the best plan. None is perfect.',
  levels: [
    level(
      'plain',
      'A plain round',
      'Time budget for a 45-minute system design interview: design a link shortener. Split nine 5-minute beads over the five steps to earn the most interviewer notes.',
      HOW,
      'Twelve notes, and three plans reach them. What they share: one bead on requirements, three on a design that works end to end, and deep dives that start by minute 30.',
    ),
    level(
      'vague',
      'A vague prompt',
      'Time budget for a 45-minute system design interview with a one-line prompt, design a feed. Split nine 5-minute beads over the five steps for the most notes.',
      HOW,
      'The second bead on requirements found what nobody had said. Without it the surprise came at minute 30 and ate the deep dive.',
    ),
    level(
      'asked',
      'Go deeper, now',
      'Time budget for a 45-minute system design interview whose interviewer likes to cut in. Split nine 5-minute beads over the five steps for the most notes.',
      HOW,
      'Entities and API in five minutes left the whole design standing by minute 25. Twenty minutes on the schema makes even a senior candidate read as mid-level.',
    ),
    level(
      'late',
      'Ten minutes late',
      'Time budget for a system design interview you joined ten minutes late. Split seven 5-minute beads over the five steps to earn the most interviewer notes.',
      HOW,
      'With seven beads, requirements and a design that works end to end were not for cutting. The API, the wrap-up and the second deep dive were.',
    ),
    level(
      'senior',
      'The senior bar',
      'Time budget for a 45-minute system design interview hiring at the senior bar. Split nine 5-minute beads over the five steps to earn the most interviewer notes.',
      HOW,
      'At the senior bar the deep dives counted double, so the third bead there was worth more than a second on the API or one on the wrap-up.',
    ),
  ],
  lesson: {
    name: "The design round's time budget",
    principle:
      'A design round is graded on evidence: you understood the problem, the design works end to end, you went deep on the hard part, you explained your choices. The framework is a time budget that gets each of those onto the board: about 5 minutes of requirements, 7 of entities and API, 15 of high-level design, 10 of deep dives.',
    interview:
      'Say the plan at the start and keep to it. Breadth first, then depth: a complete simple design beats a half-finished clever one. Name the hard part yourself during requirements and budget the time to go deep on it. That is what reads as senior.',
    code: `Requirements        ~5 min
  3 things users do, 3-5 numbers
Entities and API    ~7 min
High-level design   ~15 min
  every endpoint has a path
Deep dives          ~10 min
  the hard part, numbers, failure
Wrap-up             what you would change`,
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

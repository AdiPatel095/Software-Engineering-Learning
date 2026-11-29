import { lazy } from '../../ui/view.ts';

import type { GameDef, Level } from '../types.ts';
import type { Sentence } from './logic.ts';

export type Setup = {
  /** The row of the rubric this answer is heard for. */
  rubric: string;
  /** What the interviewer asked. */
  question: string;
  /** What the interviewer has in front of them, when a sentence can only be judged against it. */
  sheet?: string;
  answer: Sentence[];
};

const note = (text: string, pad: string): Sentence => ({ text, mark: 'note', pad });
const flag = (text: string, pad: string): Sentence => ({ text, mark: 'flag', pad });
const blank = (text: string, pad: string): Sentence => ({ text, mark: 'none', pad });

const GOAL = (row: string, n: number) => `As the interviewer, score this answer for ${row}: mark each of its ${n} sentences as a note (evidence), a flag (a claim that would break) or nothing.`;
const HOW = 'Tap a sentence once for a note, twice for a flag, a third time to clear. Press Compare, then Close the pad to finish.';

const level = (id: string, name: string, setup: Setup, goal: string, how: string, hint: string, insight: string): Level<Setup> => ({
  id,
  name,
  par: 0,
  fair: 2,
  goal,
  how,
  hint,
  insight,
  setup,
});

// Every sentence is a story of Sam, the sample learner, as the story bank tells it; the weak ones are the curriculum's
// pitfalls ("we", a claim with no method, "it went well", an invented figure, blame, a stretched gap).
const game: GameDef<Setup> = {
  id: 'otherchair',
  title: 'The other chair',
  pitch: 'Be the interviewer: mark what an answer earns.',
  track: 'behavioral',
  unit: 'bh-craft',
  concepts: ['bh-scoring', 'bh-honest-gaps'],
  minutes: 9,
  counts: ['sentence marked differently', 'sentences marked differently'],
  aim: 'Counts each sentence you marked differently from the bar raiser. None is perfect.',
  levels: [
    level(
      'ownership',
      'Ownership',
      {
        rubric: 'Ownership',
        question: 'Tell me about a time you took initiative beyond your assigned work.',
        answer: [
          blank('Other teams kept adding new carriers to the tracking platform.', 'Background, nothing Sam did'),
          blank('We worked really hard and built a library for loading feeds.', 'We: whose work was it'),
          note('I proposed one reusable import library instead of a new importer for every carrier.', 'Proposed the shared library themself'),
          note('I built the first version in about two weeks.', 'Built version one in about two weeks'),
          note('Making it shared was not my call alone, so I took it to my manager and the platform lead and got it approved.', 'Won approval to make it shared'),
          flag('Honestly, nobody else would have done it; I did nearly everything myself.', 'Solo hero, puts the team down'),
          note('Two other teams adopted it for their next carriers.', 'Adopted by two other teams'),
          blank('We got it done and everyone was happy with it.', 'No outcome, and we again'),
        ],
      },
      GOAL('Ownership', 8),
      HOW,
      'A note needs something Sam did. A sentence in "we" tells the pad nothing about them.',
      'Eight sentences, four notes. Every "we" left the ownership row empty: the pad only filled when Sam said what they did themself.',
    ),
    level(
      'depth',
      'Depth',
      {
        rubric: 'Depth',
        question: 'You said the endpoints got faster. How did you do it, and how do you know?',
        answer: [
          blank('We optimized some queries and things got a lot faster.', 'A claim, no method'),
          blank('I dug into it and found the problem.', 'Found it how'),
          note('I timed each endpoint before and after.', 'Timed every endpoint, before and after'),
          note('I compared the PostgreSQL query plans for the slowest queries.', 'Read the query plans'),
          note('That showed most of the time was in a handful of queries.', 'Bottleneck: a handful of queries'),
          note('I made one change at a time and ran the same measurement after each.', 'One change at a time, measured again'),
          flag('The best endpoint went from 900 to 300 milliseconds or so; I never wrote it down.', 'A figure Sam just made up'),
          note('Response times dropped 30 to 60 percent, depending on the endpoint.', 'Result: 30 to 60 percent'),
        ],
      },
      GOAL('Depth', 8),
      HOW,
      'Write down how, not that. A claim with no method behind it is a blank line, even when it starts with "I".',
      'A claim earned nothing until the method came with it: timing, query plans, one change at a time. The made-up milliseconds were worse than a blank.',
    ),
    level(
      'impact',
      'Impact',
      {
        rubric: 'Impact',
        question: 'What came of your work in the last two years?',
        sheet: 'Their resume says: a proof of concept targeting half as many false delay alerts.',
        answer: [
          blank('The import library went really well and everyone was excited about it.', 'Excitement is not an outcome'),
          note('Two other teams adopted it instead of writing their own importers.', 'Adopted by two other teams'),
          flag('I would guess it saved each team about 60 percent of their import work.', 'A guess told as a number'),
          note('On the performance work, response times dropped 30 to 60 percent depending on the endpoint.', 'Result: 30 to 60 percent'),
          blank('The users were a lot happier after that.', 'Nothing measured'),
          flag('With machine learning I cut false delay alerts in half.', 'A target told as a result'),
          note('At Brightside, the booking API I built is used by about 300 clinics.', 'Used by about 300 clinics'),
          blank('Overall it was a great couple of years.', 'Nothing to write'),
        ],
      },
      GOAL('Impact', 8),
      HOW,
      'A result is a number that was measured or something that visibly changed. Check each figure against what Sam could have measured.',
      'Adoption, 30 to 60 percent, about 300 clinics: three results Sam can defend. "It went well" left the row empty, and a target told as a result was a flag.',
    ),
    level(
      'reflection',
      'Reflection',
      {
        rubric: 'Reflection',
        question: 'Tell me about a time you failed.',
        answer: [
          note('On Tidewatch, my own side project, I let its logs grow with no limit and had no alert on disk space.', 'Their mistake, owned'),
          note('One night the disk filled up, and no site was checked until the next morning.', 'Consequence: blind until morning'),
          flag("It was probably a problem on the hosting provider's side.", 'Blames a cause Sam never confirmed'),
          blank('It was a stressful night, honestly.', 'Nothing to write'),
          note('I added log rotation and a disk check that pages me at 80 percent full.', 'Fix: rotation and a disk alert'),
          blank('I learned to be more careful.', 'No change named'),
          note('Now limits and alerts go in before I add load, not after the first outage.', 'What Sam does differently now'),
          note('Later I added a second monitor that checks Tidewatch itself every five minutes.', 'The change stuck: a second monitor'),
        ],
      },
      GOAL('Reflection', 8),
      HOW,
      'Listen for the mistake owned and for a change Sam still makes. "More careful" is not a change.',
      '"I learned to be more careful" gave the pad nothing. "Limits and alerts go in before I add load" is a change Sam can be quoted on, and blaming a cause they never confirmed was the flag.',
    ),
    level(
      'gap',
      'An honest gap',
      {
        rubric: 'Leading others',
        question: 'Tell me about a time you led a team or mentored someone.',
        answer: [
          note('I have not had a formal lead role yet, so here is the closest real example.', 'Names the gap once, plainly'),
          note('At Acme Freight I wrote the guide for adding a carrier with the import library.', 'Wrote the onboarding guide'),
          note('I had no authority over other teams, so leading meant making the library easy to adopt.', 'Led by making adoption easy'),
          note('Two teams adopted it, and I paired with each on their first carrier.', 'Paired with two adopting teams'),
          flag('So in practice I led a cross-team initiative.', 'Stretches it past what Sam said'),
          blank('Sorry, I know that is not quite what you asked.', 'A second apology'),
          flag('On mentoring, I do it all the time, though no example comes to mind right now.', 'A claim with no example behind it'),
        ],
      },
      GOAL('Leading others', 7),
      HOW,
      'Saying what you have not done is evidence too, when the closest real thing follows. Flag what the next follow-up would break.',
      '"Not yet; the closest is" went on the pad as evidence, and so did the real example behind it. Stretching it into a cross-team initiative, and mentoring with no example, were the flags.',
    ),
  ],
  lesson: {
    name: 'How a behavioral answer is scored',
    principle:
      'An interviewer writes down evidence against a rubric: what you did, how, what came of it, what you learned. Sentences that give none of these are time spent for nothing. A bluff is a flag, where "I have not done that; here is the closest thing" is a note.',
    interview:
      'The people who decide often never met you: they read the pad. So say "I" for what you did, name the method, close on a number or something that visibly changed, and name a gap once before giving the closest real example. If the interviewer asks "what did you do, specifically?", the pad is still empty.',
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

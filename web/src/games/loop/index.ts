import { lazy } from '../../ui/view.ts';

import { COMPANIES, type CompanyId } from '../../../../engine/content/companies.ts';
import { TRACKS } from '../../../../engine/content/tracks.ts';
import { rng, shuffled } from '../kit/rng.ts';
import type { GameDef, Level } from '../types.ts';
import { follow, outOfPlace, type Setup, type Step, type Track } from './logic.ts';

export type { Setup } from './logic.ts';

export const HOURS = 20;

/**
 * Each company's process, in the order the curriculum's "loop" lesson draws it. Where the lesson says a step
 * is reported, optional or only sometimes there, the note says so too.
 */
export const LOOPS: { id: CompanyId; steps: [name: string, note?: string][]; insight: (h: Record<string, number>) => string }[] = [
  {
    id: 'amazon',
    steps: [
      ['Online assessment', '2 coding questions, design scenarios, a work style survey'],
      ['A loop round opens', 'introductions, about 5 minutes, as candidates describe it'],
      ['Leadership Principle questions', '15 to 25 minutes of the round, with follow-ups'],
      ['One coding problem', '25 to 30 minutes, written as real code'],
      ['Decision', 'within 5 business days'],
    ],
    insight: (h) => `Leadership Principle questions are reported in every round, often for half the hour. That is why behavioral gets ${h.behavioral} of the 20 hours, more than coding.`,
  },
  {
    id: 'google',
    steps: [
      ['Hiring assessment', 'an online work-style questionnaire'],
      ['Recruiter call'],
      ['Phone screen', '45 to 60 minutes, one coding problem'],
      ['Onsite', '2 or 3 coding rounds and Googleyness and Leadership, as reported'],
      ['Hiring committee and team match', 'the order of the two varies'],
    ],
    insight: (h) => `${h.coding} of the 20 hours go to coding: candidates report 2 or 3 coding rounds at L4, and a committee that never met you decides from what the interviewers wrote.`,
  },
  {
    id: 'meta',
    steps: [
      ['Recruiter call'],
      ['CodeSignal assessment', 'sometimes: 90 minutes, one problem in four stages'],
      ['Phone screen', '45 minutes, two problems'],
      ['Full loop', 'classic coding, AI-enabled coding, design, behavioral'],
      ['Team selection', 'after the loop'],
    ],
    insight: (h) => `Coding takes ${h.coding} hours and design ${h['system-design']}: the loop is reported as two coding rounds, one of them AI-enabled, a design round, and a behavioral round that weighs on your level.`,
  },
  {
    id: 'openai',
    steps: [
      ['Recruiter call'],
      ['Hiring-manager screen'],
      ['Coding and system design screens', 'or a take-home with a live review, as reported'],
      ['Final interviews', '4 to 6 hours with 4 to 6 people, over 1 or 2 days'],
      ['References', 'may be requested'],
    ],
    insight: (h) => `Projects get ${h.projects} hours and ML ${h['ml-ai']}: the finals are reported to include a 45-minute presentation of a project you must truly own.`,
  },
  {
    id: 'anthropic',
    steps: [
      ['Application', 'with a written answer to "Why Anthropic?"'],
      ['Recruiter call', '30 minutes; it can reject on fit'],
      ['CodeSignal assessment', 'about 90 minutes: one task, growing through about four levels'],
      ['Hiring-manager call', 'a project deep dive'],
      ['Onsite', '4 or 5 sessions: two coding, system design, values, hiring manager'],
      ['References', 'taken seriously'],
      ['Team match'],
    ],
    insight: (h) => `Seven steps, as candidates report them, and three of them check values: the written answer, the recruiter call and the values round. Behavioral gets ${h.behavioral} hours, as do projects and ML.`,
  },
  {
    id: 'spacex',
    steps: [
      ['Recruiter call', '15 minutes'],
      ['Hiring-manager call', '1 hour'],
      ['Codility assessment', 'about 3 hours of work, in a two-week window'],
      ['The onsite opens: project presentation', '1 hour, to the whole team'],
      ['The rest of the onsite', 'two coding rounds, system design, behavioral'],
    ],
    insight: (h) => `The presentation opens the onsite and is reported to end the day early if it goes badly: projects get ${h.projects} hours, and fundamentals ${h.fundamentals}.`,
  },
  {
    id: 'microsoft',
    steps: [
      ['Recruiter'],
      ['Codility assessment', 'optional: 90 minutes, 2 problems'],
      ['Technical screen', 'more common at level 62 and up'],
      ['Loop on Teams', '4 or 5 rounds of 45 to 60 minutes'],
      ['As Appropriate round', 'with a senior leader; not always'],
      ['Decision'],
    ],
    insight: (h) => `Each team designs its own loop, so this order is what candidates report. Coding gets ${h.coding} hours: medium problems in two or three of the rounds.`,
  },
  {
    id: 'apple',
    steps: [
      ['Recruiter'],
      ['Hiring-manager screen', 'with a project deep dive'],
      ['Technical phone screen', 'one or two'],
      ['Onsite or virtual', '4 to 8 rounds, often 5 or 6 in one day'],
      ['Offer or a templated rejection', 'after 2 to 3 weeks of waiting'],
    ],
    insight: (h) => `At Apple the hiring manager comes before the technical screens, with a project deep dive. Fundamentals get ${h.fundamentals} hours: the team you apply to probes its own domain.`,
  },
  {
    id: 'netflix',
    steps: [
      ['Recruiter'],
      ['Technical screen', 'reported example: build a TTL cache'],
      ['Hiring-manager conversation'],
      ['Onsite', '4 or 5 rounds, sometimes up to 8; often two on culture'],
      ['Decision', 'about 3 to 5 weeks in all'],
    ],
    insight: (h) => `At Netflix the technical screen comes before the hiring manager, and culture is reported to take two onsite rounds: behavioral gets ${h.behavioral} hours, and design ${h['system-design']}.`,
  },
  {
    id: 'stripe',
    steps: [
      ['Recruiter screen', 'it counts as a real round'],
      ['Technical screen', 'practical coding'],
      ['Onsite', 'about 5 rounds: coding, Bug Squash, Integration, behavioral'],
    ],
    insight: (h) => `Three steps, and the recruiter screen already counts. Coding gets ${h.coding} hours: the onsite is reported as practical work, much of it in your own editor.`,
  },
  {
    id: 'nvidia',
    steps: [
      ['Recruiter'],
      ['Technical screens', 'one or two, often on HackerRank'],
      ['Panel', '3 to 5 sessions of 30 to 60 minutes'],
      ['In-person onsite', 'at an NVIDIA office, required before any offer'],
      ['Decision'],
    ],
    insight: (h) => `The in-person onsite comes after the panel, and no offer is made without it. Fundamentals get ${h.fundamentals} hours: memory, threads and locks.`,
  },
];

/** A deal in which no step lies in its own seat, the same every time the level is played. */
function jumbled(n: number, seed: number): number[] {
  const random = rng(seed);
  const seats = Array.from({ length: n }, (_, i) => i);
  for (;;) {
    const order = shuffled(seats, random);
    if (outOfPlace(order) === n) return order;
  }
}

const levels: Level<Setup>[] = LOOPS.map((loop, at) => {
  const company = COMPANIES.find((c) => c.id === loop.id)!;
  const tracks: Track[] = Object.entries(company.weights).map(([id, weight]) => ({ id, name: TRACKS.find((t) => t.id === id)!.short, pct: Math.round(weight * 100) }));
  const steps: Step[] = loop.steps.map(([name, note]) => ({ name, note }));
  const hours = Object.fromEntries(follow(tracks, HOURS).map((h, i) => [tracks[i].id, h]));
  return {
    id: loop.id,
    name: company.name,
    par: 0,
    fair: 3,
    goal: `${company.name}'s hiring loop: put its ${steps.length} steps in the order they happen, then split ${HOURS} prep hours across the tracks to match the loop's weights.`,
    how: 'Tap two steps to swap them, then press Set the order and Spread the hours. Tap + or - on each track, then Lock the hours.',
    hint: 'The cheap filters come first and the long day late. For the hours, 5 in 100 is one hour of 20, so a track at 33 is nearer 7 hours than 6.',
    insight: loop.insight(hours),
    setup: { company: company.name, steps, jumble: jumbled(steps.length, 4100 + at), tracks, hours: HOURS },
  };
});

const game: GameDef<Setup> = {
  id: 'loop',
  title: 'The loop',
  pitch: "Put each company's rounds in order and spend your prep hours where they count.",
  track: 'companies',
  unit: 'co-amazon',
  concepts: LOOPS.map((l) => `co-${l.id}-loop`),
  minutes: 16,
  counts: ['bead out of place', 'beads out of place'],
  aim: 'Counts each step out of place and each prep hour that would have to move. None is perfect.',
  levels,
  lesson: {
    name: 'A loop is a known sequence with known weights',
    principle:
      "Every company's process is a known sequence: what comes first, what the long day holds, who decides. What each loop spends its rounds on is known too, so prep time should follow those weights instead of being spread evenly: a third on stories for Amazon, nearly half on coding for Google and Meta.",
    interview:
      'Formats change every 6 to 12 months and many are only reported by candidates, so confirm the round list with your recruiter before you plan the hours. Ask which rounds are coding and which are design, which language and editor, and whether any AI tools are allowed.',
  },
  Board: lazy(() => import('./Board.tsx')),
};

export default game;

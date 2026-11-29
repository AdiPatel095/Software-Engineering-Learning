// The learner's starting point, applied by onboarding as one `baseline` event. One learner's is built from their
// resume and their own messages; the public checkout knows nothing about its learner, so its starting point is
// blank: every track at zero, no targets, no assessments. A personal overlay replaces this file with one
// learner's own (README, "Your own content").

import type { CompanyId } from './companies.ts';
import type { TrackId } from './types.ts';

export type Baseline = {
  version: string;
  /** Where the evidence came from, shown on the onboarding screen. */
  sources: string;
  name: string;
  /** Level the prep bar is set to (coaching aims one band above where the evidence sits today). */
  level: 'entry' | 'mid' | 'senior';
  dailyMinutes: number;
  mathComfort: 'low' | 'some' | 'high';
  /** 0-4 per track: seeds track readiness until lessons replace it. */
  self: Record<TrackId, number>;
  targets: { company: CompanyId; date: string | null }[];
  strengths: string[];
  gaps: string[];
  /** One-paragraph leveling read: where the evidence puts you and what it takes to go higher. */
  leveling: string;
  assessments: { skill: string; level: number; note: string }[];
};

export const BASELINE: Baseline = {
  version: '2026-11-29',
  sources: 'a blank slate: nothing is known about you yet, so every track starts at zero and your own results build the picture',
  name: '',
  level: 'mid',
  dailyMinutes: 30,
  mathComfort: 'some',
  self: {
    coding: 0,
    'system-design': 0,
    behavioral: 0,
    companies: 0,
    projects: 0,
    fundamentals: 0,
    'ml-ai': 0,
  },
  targets: [],
  strengths: [],
  gaps: [],
  leveling: 'Play the games, answer the checks and talk to the tutor: what you show here decides what comes next, and anything you already know drops out of the plan.',
  assessments: [],
};

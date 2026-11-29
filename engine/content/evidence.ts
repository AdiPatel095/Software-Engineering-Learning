// The chat evidence: what the learner's own messages show about ideas of the curriculum, and a first guess at
// which ways of learning suit them. The public checkout knows nothing about its learner, so it has no rows and the
// same first guess for everyone; a personal overlay replaces this file with one learner's own (README, "Your own
// content"). Pure data: no React, no storage.
//
// `level`: 0-1, how well the messages show the idea is known. `anchor`: where it shows in their own work.
// `gap`: what is missing, when something is. `said`: their own words.

import type { Way } from './types.ts';

export type IdeaEvidence = { level: number; anchor: string; gap: string | null; said: string };

export const EVIDENCE_META = { messages: 0, from: '', to: '', analysed: '' };

export const EVIDENCE: Record<string, IdeaEvidence> = {};

/**
 * The starting guess for each way, before any idea has come back: how likely it is that the way suits this
 * learner. Later results replace it as they accumulate (see `wayValue` in the learner engine).
 */
export const WAY_PRIOR: Record<Way, number> = { play: 0.6, fault: 0.55, recall: 0.55, tell: 0.5, call: 0.5, rebuild: 0.45, pick: 0.4 };

/** Why each starting guess is what it is, as the app says it. */
export const WAY_BASIS: Record<Way, string> = {
  play: 'A starting guess for everyone: doing a thing with your own hands tends to stick best.',
  fault: 'A starting guess for everyone: finding what is wrong makes you check every step.',
  recall: 'A starting guess for everyone: saying it from memory is stronger than recognizing it.',
  tell: 'A starting guess for everyone: explaining it out loud shows what you can really say.',
  call: 'A starting guess for everyone: guessing the count first, then checking, sharpens your sense of it.',
  rebuild: 'A starting guess for everyone: writing the code again without help is hard, and proves the most.',
  pick: 'A starting guess for everyone: choosing among options is the lightest check.',
};

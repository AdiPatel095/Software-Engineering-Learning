// What the app says about why an idea is, or is not, put in front of the learner.

import { focusStatement } from '../../../engine/content/focus.ts';
import type { Kind, Standing } from './need.ts';
import { PROOF_VERB } from './ways.ts';

export const KIND_WORD: Record<Kind, string> = { lacking: 'Lacking', shaky: 'Shaky', have: 'You have this' };

/** The first sentence of a note: assessments run long, and the first clause carries the finding. */
const lead = (note: string) => {
  const cut = note.split(/(?<=[.;])\s/)[0].replace(/;$/, '.');
  return /[.?]$/.test(cut) ? cut : `${cut}.`;
};

/** A fragment as a sentence: trimmed, capitalised, and closed with a full stop unless it already ends. */
const sentence = (text: string) => {
  const t = text.trim();
  const s = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.?"]$/.test(s) ? s : `${s}.`;
};

/** The evidence behind a standing, as one sentence. `gaps` are the baseline's own gap sentences. */
export function evidence(st: Standing, gaps: string[], full = false): string {
  const note = st.note ? (full ? st.note : lead(st.note)) : '';
  switch (st.basis) {
    case 'played':
      if (st.slipped) return 'Shown here before. The last try did not hold.';
      if (st.proof && !st.proof.done) return `Worked here. It counts as yours once you ${PROOF_VERB[st.proof.way]}.`;
      return 'Shown here, in play and in answers.';
    case 'tried':
      return 'Tried here, and it did not hold yet.';
    case 'chats':
      if (st.gap) return `Missing in your messages: ${sentence(st.gap)}`;
      return `In your own work: ${sentence(st.anchor ? (full ? st.anchor : lead(st.anchor)) : '')}`;
    case 'tutor':
      return `Your tutor: ${note}`;
    case 'self':
      return `You said: ${note}`;
    case 'baseline':
      return `In your history: ${note}`;
    case 'gap':
      return st.focus ? focusStatement(st.focus, gaps) : 'Named as a gap in your starting assessment.';
    case 'track':
      return 'Nothing in your history speaks to this yet.';
  }
}

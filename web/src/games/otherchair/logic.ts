// The other chair: a candidate's answer is a string of sentences, and the player marks it the way the
// interviewer does. A sentence earns a note (evidence that can be copied down: what they did, how, what came of
// it, what they changed), a flag (a claim the next follow-up would break) or nothing. The cost of a marking is
// the number of sentences it marks differently from the bar raiser's.

export type Mark = 'none' | 'note' | 'flag';

export type Sentence = {
  text: string;
  /** What the bar raiser makes of it. */
  mark: Mark;
  /** What the bar raiser's pad says for it, in a few words. */
  pad: string;
};

export const MARKS: Mark[] = ['none', 'note', 'flag'];

/** A fresh pad: nothing marked. */
export const start = (n: number): Mark[] => Array.from({ length: n }, () => 'none');

/** One tap on a sentence: a note, then a flag, then clear again. */
export const next = (m: Mark): Mark => (m === 'none' ? 'note' : m === 'note' ? 'flag' : 'none');

export function tap(marks: Mark[], i: number): Mark[] {
  const out = [...marks];
  out[i] = next(out[i]);
  return out;
}

/** How many sentences the pad holds a note for. */
export const notes = (marks: Mark[]) => marks.filter((m) => m === 'note').length;

/** The bar raiser's marking. */
export const key = (answer: Sentence[]): Mark[] => answer.map((s) => s.mark);

/** Which sentences the two pads mark differently. */
export const differs = (marks: Mark[], answer: Sentence[]): boolean[] => answer.map((s, i) => s.mark !== marks[i]);

/** Sentences marked differently from the bar raiser's pad. */
export const cost = (marks: Mark[], answer: Sentence[]) => differs(marks, answer).filter(Boolean).length;

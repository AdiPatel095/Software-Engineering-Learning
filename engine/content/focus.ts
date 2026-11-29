// What the learner's starting assessment says they lack, tied to the ideas it covers. `baseline.ts` states
// the gaps as sentences; this file says which units and concepts each sentence is about, so the app can put
// those ideas first and say why. It is about one person: the public checkout states no gaps (its baseline is
// blank), and a personal overlay replaces this file with one learner's own (README, "Your own content").
//
// `level` is what a gap's sentence implies for an idea nothing else speaks to ("no evidence" is lower than
// "strong raw material, needs structure"). `cap` is how far evidence from real work counts for an idea in the
// gap until it has been shown in the interview's own form: knowing how to scope a cache in production is not
// yet writing an LRU cache by hand.

export type Focus = {
  id: 'coding' | 'internals' | 'design-format' | 'delivery' | 'serving';
  /** A short name, as the app shows it. */
  title: string;
  /** Finds this gap's own sentence among the baseline's `gaps`. */
  match: RegExp;
  /** The sentence to use when the baseline has none for it. */
  statement: string;
  units: string[];
  concepts: string[];
  /** Ideas inside those units that the gap does not cover. */
  except?: string[];
  level: number;
  cap: number;
};

export const FOCUS: Focus[] = [];

/** The gap an idea falls under, if any. */
export function focusOf(conceptId: string, unitId: string): Focus | undefined {
  return FOCUS.find((f) => !f.except?.includes(conceptId) && (f.concepts.includes(conceptId) || f.units.includes(unitId)));
}

/** A gap's sentence as the baseline wrote it, or the one given here. */
export function focusStatement(f: Focus, gaps: string[]): string {
  return gaps.find((g) => f.match.test(g)) ?? f.statement;
}

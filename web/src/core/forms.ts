// Which ways an idea can be learned by, from what its content holds, and which of them proves an idea inside a
// stated gap. An idea in a gap counts as had only once it has been shown in that gap's own form: writing the
// code, telling it aloud, saying it from memory. Pure: no React, no storage.

import type { Focus } from '../../../engine/content/focus.ts';
import { rebuildSource } from '../../../engine/content/rebuild.ts';
import { WAYS, type Concept, type Question, type Way } from '../../../engine/content/types.ts';
import type { LearnerState } from '../../../engine/learner/model.ts';
import type { GameMeta } from './play.ts';

/** The score in a gap's proof form from which the idea counts as shown there. */
export const PROVE = 0.8;

// The rules of the code to rebuild live with the curriculum (spec rebuild-problems §3.1); re-exported here.
export { commentOnly, movable, rebuildSource, taskOf, writes, type Problem } from '../../../engine/content/rebuild.ts';
export type { Task } from '../../../engine/content/types.ts';

const single = (q: Question) => q.kind === 'choice' && q.options.filter((o) => o.correct).length === 1;

/** Checks that still make sense with the options hidden: one right answer, and a prompt that does not point at the options. */
export function recallChecks(concept: Concept): Question[] {
  return concept.checks.filter((q) => single(q) && !/\b(which|following|select|pick|choose|these|options?|statements?|below)\b/i.test(q.prompt));
}

/** Checks with one right answer and a wrong one to judge. */
export function faultChecks(concept: Concept): Question[] {
  return concept.checks.filter((q) => single(q) && q.options.length >= 2);
}

/** The ways this idea supports, in `WAYS` order. `games` are the app's games; those teaching the idea count. */
export function available(concept: Concept, games: GameMeta[]): Way[] {
  const teaching = games.filter((g) => g.concepts.includes(concept.id));
  const ok: Record<Way, boolean> = {
    play: teaching.length > 0,
    call: teaching.some((g) => g.levels.some((l) => l.par > 0)),
    rebuild: rebuildSource(concept) !== null,
    fault: faultChecks(concept).length >= 2,
    recall: recallChecks(concept).length >= 2,
    pick: concept.checks.length >= 1,
    tell: (concept.rehearse?.length ?? 0) >= 1,
  };
  return WAYS.filter((w) => ok[w]);
}

/** The forms that prove an idea inside a gap, preferred first. */
export function proofWays(focus: Focus | null): Way[] {
  switch (focus?.id) {
    case 'coding':
      return ['rebuild', 'recall'];
    case 'internals':
    case 'design-format':
    case 'delivery':
      return ['tell', 'recall'];
    case 'serving':
      return ['recall'];
    default:
      return [];
  }
}

/** The form this idea is proved in: the first of its gap's that the idea supports. Null outside every gap. */
export function proofWay(concept: Concept, focus: Focus | null): Way | null {
  const can = available(concept, []);
  return proofWays(focus).find((w) => can.includes(w)) ?? null;
}

/** The idea has been shown in its gap's form. False when there is nothing to prove. */
export function proved(s: LearnerState, concept: Concept, focus: Focus | null): boolean {
  const way = proofWay(concept, focus);
  return way !== null && (s.ideas?.[concept.id]?.by[way] ?? 0) >= PROVE;
}

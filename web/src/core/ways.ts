// Which way to learn an idea by now. Not a "learning style": the choice adapts to what is known about the idea
// (new, slipped, inside a gap and not yet proved, or due to come back) and, among the ways that fit that stage,
// to how ideas held up later after each way, starting from a guess drawn from the learner's messages
// (`WAY_PRIOR`) and moving off it only as returns accumulate (`wayValue`). Pure: no React, no storage.

import { WAYS, WAY_INFO, type Concept, type Unit, type Way } from '../../../engine/content/types.ts';
import { PRIOR_WEIGHT, SESSION_FAIL, wayValue, type LearnerState } from '../../../engine/learner/model.ts';
import { available } from './forms.ts';
import { learnerData, standing } from './need.ts';
import { gameProgress, type GameMeta } from './play.ts';

export type Stage = 'new' | 'down' | 'prove' | 'return';
export type WayOption = { way: Way; value: number; because: string; path: string };
/** `options`: best first, one to three. */
export type WayPlan = { stage: Stage; why: string; options: WayOption[] };

/** What proving an idea in its gap's form takes, as the end of a sentence. */
export const PROOF_VERB: Partial<Record<Way, string>> = {
  rebuild: 'rebuild its code without help',
  tell: 'tell it aloud and hit the beats',
  recall: 'say it from memory',
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** By value, best first; ties in `WAYS` order. */
const byValue = (s: LearnerState, ways: Way[]) => {
  const v = (w: Way) => wayValue(s, w, learnerData().prior[w]);
  return [...ways].sort((a, b) => v(b) - v(a) || WAYS.indexOf(a) - WAYS.indexOf(b));
};

/** The ways to offer for one idea, the stage it is in, and why. `games` in curriculum order. */
export function waysFor(s: LearnerState, concept: Concept, unit: Unit, games: GameMeta[], now: number): WayPlan {
  const st = standing(s, concept, unit);
  const idea = s.ideas?.[concept.id];
  const last = idea?.recent[idea.recent.length - 1];
  const can = available(concept, games);
  const stage: Stage = !idea ? 'new' : idea.last < SESSION_FAIL ? 'down' : st.proof && !st.proof.done ? 'prove' : 'return';

  let lead: Way | null = null;
  let rest: Way[];
  let why: string;
  if (stage === 'new' && st.kind === 'lacking') {
    lead = 'play';
    rest = ['call', 'fault', 'pick'];
    why = 'New to you, so it starts with doing.';
  } else if (stage === 'new' && st.kind === 'shaky') {
    rest = ['fault', 'call', 'play', 'recall', 'pick'];
    why = 'Half known, so it starts with a test, not an explanation.';
  } else if (stage === 'new') {
    lead = st.proof?.way ?? null;
    rest = ['tell', 'rebuild', 'recall'];
    why = 'Your history says you have this. One unaided try settles it.';
  } else if (stage === 'down') {
    rest = ['play', 'pick', 'fault'];
    why = last
      ? `Last time it did not hold: ${pct(last.score)} when ${WAY_INFO[last.way].noun}. A step down, with the notes first.`
      : 'Last time it did not hold. A step down, with the notes first.';
  } else if (stage === 'prove') {
    lead = st.proof!.way;
    rest = ['recall', 'rebuild', 'tell', 'call', 'fault'];
    why = `${st.focus?.title ?? 'This'} is one of your stated gaps. It counts as yours once you ${PROOF_VERB[lead] ?? 'show it in that form'}.`;
  } else {
    rest = WAYS.filter((w) => w !== 'pick');
    why = last
      ? `Due to come back. Last time was ${WAY_INFO[last.way].noun}, so this time is a different way.`
      : 'Due to come back, so this time is a different way.';
  }

  const ranked = byValue(s, rest.filter((w) => can.includes(w) && w !== lead));
  let candidates: Way[] = lead && can.includes(lead) ? [lead, ...ranked] : ranked;

  // No way twice in a row; in `prove` the proof form stays, one place down.
  if (last) {
    const others = candidates.filter((w) => w !== last.way);
    if (others.length && others.length < candidates.length) {
      if (stage === 'prove' && lead === last.way && candidates[0] === lead) candidates = [others[0], last.way, ...others.slice(1)];
      else candidates = others;
    }
  }
  if (!candidates.length) {
    const all = byValue(s, can);
    const others = last ? all.filter((w) => w !== last.way) : all;
    candidates = others.length ? others : all;
  }

  const options = candidates.slice(0, 3).map((way): WayOption => {
    const w = s.ways?.[way];
    const because = w && w.laterN >= 3
      ? `After ${WAY_INFO[way].noun}, ideas have come back at ${pct(w.laterSum / w.laterN)} on average, over ${w.laterN} returns.`
      : learnerData().basis[way];
    return { way, value: wayValue(s, way, learnerData().prior[way]), because, path: wayPath(s, way, concept, unit, games, now) };
  });
  return { stage, why, options };
}

/** A way's record as Progress shows it: `mean` is null until three returns; `shrunk` has no exploring bonus. */
export function wayRecord(s: LearnerState, way: Way): { n: number; laterN: number; mean: number | null; shrunk: number } {
  const w = s.ways?.[way] ?? { n: 0, sum: 0, laterN: 0, laterSum: 0 };
  return {
    n: w.n,
    laterN: w.laterN,
    mean: w.laterN >= 3 ? w.laterSum / w.laterN : null,
    shrunk: (learnerData().prior[way] * PRIOR_WEIGHT + w.laterSum) / (PRIOR_WEIGHT + w.laterN),
  };
}

/** Where a way of learning this idea opens. A way the idea does not support opens its sheet. */
export function wayPath(s: LearnerState, way: Way, concept: Concept, unit: Unit, games: GameMeta[], now: number): string {
  const sheet = `/play/${unit.track}/${unit.id}/${concept.id}`;
  if (!available(concept, games).includes(way)) return sheet;
  const teaching = games.filter((g) => g.concepts.includes(concept.id));
  const pickGame = (gs: GameMeta[]) => gs.find((g) => !gameProgress(s, g).finished) ?? gs[0];
  switch (way) {
    case 'play':
      return `/game/${pickGame(teaching).id}`;
    case 'call':
      return `/game/${pickGame(teaching.filter((g) => g.levels.some((l) => l.par > 0))).id}/call`;
    case 'rebuild':
    case 'fault':
    case 'recall':
      return `/learn/${concept.id}/${way}`;
    case 'pick':
      return `${sheet}/check`;
    case 'tell': {
      const scripts = concept.rehearse ?? [];
      const r =
        scripts.find((x) => s.rehearsals[x.id] !== undefined && s.rehearsals[x.id].due <= now) ??
        scripts.find((x) => s.rehearsals[x.id] === undefined) ??
        scripts[0];
      return `/speak/${r.id}`;
    }
  }
}

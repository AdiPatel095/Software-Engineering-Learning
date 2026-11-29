// What this learner lacks. SEL is not a course in software engineering: an idea is put in front of the
// learner because the evidence says they do not have it yet, and left alone when the evidence says they do.
// The evidence, strongest first: what they have shown in the app; what a tutor or they themselves said; the
// starting assessment built from their resume and their own messages; and, where nothing speaks to an idea,
// how they stand in its track as a whole. Their chat history speaks to some ideas directly (`evidence.ts`).
// Inside a stated gap an idea counts as had only once it has been shown in the gap's own form (`forms.ts`).
// Pure: no React, no storage.

import { focusOf, type Focus } from '../../../engine/content/focus.ts';
import { EVIDENCE, WAY_BASIS, WAY_PRIOR, type IdeaEvidence } from '../../../engine/content/evidence.ts';
import { SESSION_FAIL, conceptMastery, focusWeights, type LearnerState } from '../../../engine/learner/model.ts';
import type { Concept, TrackId, Unit, Way } from '../../../engine/content/types.ts';
import { proofWay, proved } from './forms.ts';
import type { GameMeta } from './play.ts';

export type Kind = 'lacking' | 'shaky' | 'have';

export type Standing = {
  /** 0-1: how well the evidence says the idea is known. */
  known: number;
  kind: Kind;
  /**
   * Where that comes from. `gap`: the starting assessment names this area as a gap and nothing more specific
   * speaks to the idea. `track`: nothing speaks to it at all, so the track's own standing is used. `chats`: the
   * learner's own messages speak to it. `tried`: worked here, not yet completed, and the last try did not hold.
   */
  basis: 'played' | 'tutor' | 'self' | 'baseline' | 'gap' | 'track' | 'chats' | 'tried';
  /** What was seen, in a sentence, when something was. */
  note: string | null;
  /** The stated gap the idea falls under, if any. */
  focus: Focus | null;
  /** From the chat evidence, whatever the basis: where the idea shows in their work, what is missing, their words. */
  anchor: string | null;
  gap: string | null;
  said: string | null;
  /** Inside a stated gap: the form that proves the idea, and whether it has been shown in it. */
  proof: { way: Way; done: boolean } | null;
  /** The newest session on the idea did not hold. */
  slipped: boolean;
};

/** From here up an idea counts as already had, and is kept out of the plan. */
export const HAVE = 0.6;
/** From here up it is known but not solid. */
export const SHAKY = 0.4;
/** With nothing speaking to an idea it is never assumed had: the track's standing counts only up to here. */
export const UNTESTED = 0.55;
/** The most an idea can stand at while it is not yet counted as had (just under `HAVE`). */
export const NOT_YET = 0.58;

export const kindOf = (known: number): Kind => (known >= HAVE ? 'have' : known >= SHAKY ? 'shaky' : 'lacking');

/** Company playbooks are in no loop's weights (they are about the loops), so they get a small share of their own. */
const COMPANIES_SHARE = 0.08;

/**
 * What is known of this learner before the app: their chat evidence, the gaps their starting assessment states,
 * and the first guess at each way of learning. The learner's own (`evidence.ts`, `focus.ts`) are empty in the
 * public checkout and filled by a personal overlay.
 */
export type LearnerData = {
  evidence: Record<string, IdeaEvidence>;
  focusOf: (conceptId: string, unitId: string) => Focus | undefined;
  prior: Record<Way, number>;
  basis: Record<Way, string>;
};
const OWN: LearnerData = { evidence: EVIDENCE, focusOf, prior: WAY_PRIOR, basis: WAY_BASIS };
let current = OWN;
/** The learner data every rule here reads. */
export const learnerData = () => current;
/** For tests: read `data` instead of the learner's own (null puts the learner's own back). */
export function setLearnerData(data: LearnerData | null) {
  current = data ?? OWN;
}

export function standing(s: LearnerState, concept: Concept, unit: Unit): Standing {
  const own = s.assessments[concept.id];
  const said = own ?? s.assessments[unit.id];
  const chat = current.evidence[concept.id];
  const idea = s.ideas?.[concept.id];
  const focus = current.focusOf(concept.id, unit.id) ?? null;
  const way = proofWay(concept, focus);
  const proof = way ? { way, done: proved(s, concept, focus) } : null;
  const newest = idea?.recent[idea.recent.length - 1];
  const slipped = !!newest && newest.score < SESSION_FAIL;
  const cap = (x: number) => (focus ? Math.min(x, focus.cap) : x);
  const make = (known: number, basis: Standing['basis'], note: string | null): Standing => ({
    known,
    kind: kindOf(known),
    basis,
    note,
    focus,
    anchor: chat?.anchor ?? null,
    gap: chat?.gap ?? null,
    said: chat?.said ?? null,
    proof,
    slipped,
  });
  // Shown in the app: that is the idea done in the form it will be asked for, unless the last try slipped or,
  // inside a gap, it has not yet been shown in the gap's own form.
  if (s.concepts[concept.id]?.completed) {
    const known = conceptMastery(s, concept, unit.id);
    return make(slipped || (proof && !proof.done) ? Math.min(known, NOT_YET) : known, 'played', said?.note ?? null);
  }
  const before = (): Standing => {
    // A tutor's or the learner's own word is recent and specific.
    if (said && said.source !== 'baseline') return make(said.level, said.source, said.note);
    // The starting assessment and the chat evidence both speak: the lower counts.
    if (own && chat) return make(Math.min(cap(own.level), cap(chat.level)), 'baseline', own.note);
    // Their own messages speak to the idea directly.
    if (chat) return make(cap(chat.level), 'chats', chat.gap ?? chat.anchor);
    // The starting assessment: evidence from real work, which inside a stated gap counts only so far.
    if (said) return make(cap(said.level), 'baseline', said.note);
    if (focus) return make(focus.level, 'gap', null);
    const track = s.assessments[unit.track]?.level ?? (s.profile.self[unit.track] ?? 0) / 4;
    return make(Math.min(track, UNTESTED), 'track', null);
  };
  const k = before();
  // Tried here and it did not hold: whatever else says, it is not yet had.
  if (slipped) return make(Math.min(k.known, NOT_YET), 'tried', k.note);
  return k;
}

export type GameStanding = Standing & {
  /** The idea the game is most needed for: the least known of those it teaches. */
  concept: Concept;
  unit: Unit;
};

/**
 * How a game stands: mostly by the least known idea it teaches (a game is needed if any of its ideas is),
 * pulled a little toward the average so a game on five known ideas and one shaky one ranks below a game on
 * six unknown ones.
 */
export function gameStanding(s: LearnerState, game: GameMeta, units: Unit[]): GameStanding | null {
  const all: GameStanding[] = [];
  for (const id of game.concepts) {
    const unit = units.find((u) => u.concepts.some((c) => c.id === id));
    const concept = unit?.concepts.find((c) => c.id === id);
    if (unit && concept) all.push({ ...standing(s, concept, unit), concept, unit });
  }
  if (!all.length) return null;
  const least = all.reduce((a, b) => (b.known < a.known ? b : a));
  const mean = all.reduce((a, b) => a + b.known, 0) / all.length;
  const known = 0.7 * least.known + 0.3 * mean;
  return { ...least, known, kind: kindOf(known) };
}

/** What each track weighs in the loops being aimed at. */
export function loopWeights(s: LearnerState): Partial<Record<TrackId, number>> {
  return { companies: COMPANIES_SHARE, ...focusWeights(s) };
}

export type TrackNeed = { track: TrackId; weight: number; need: number; lacking: number; shaky: number; have: number };

/** Tracks in the order an hour of work closes the most of what is lacked: loop weight times how much is lacked. */
export function needByTrack(s: LearnerState, units: Unit[]): TrackNeed[] {
  const weights = loopWeights(s);
  const out: TrackNeed[] = [];
  for (const [track, weight] of Object.entries(weights) as [TrackId, number][]) {
    const all = units.filter((u) => u.track === track).flatMap((u) => u.concepts.map((c) => standing(s, c, u)));
    if (!all.length) continue;
    out.push({
      track,
      weight,
      need: all.reduce((a, st) => a + (1 - st.known), 0) / all.length,
      lacking: all.filter((st) => st.kind === 'lacking').length,
      shaky: all.filter((st) => st.kind === 'shaky').length,
      have: all.filter((st) => st.kind === 'have').length,
    });
  }
  return out.sort((a, b) => b.weight * b.need - a.weight * a.need);
}

export type Lack = Standing & { concept: Concept; unit: Unit; weight: number };

/** Every idea not yet had, the ones that cost the most in the loops first. */
export function lacks(s: LearnerState, units: Unit[]): Lack[] {
  const weights = loopWeights(s);
  return units
    .flatMap((unit) => unit.concepts.map((concept) => ({ ...standing(s, concept, unit), concept, unit, weight: weights[unit.track] ?? 0 })))
    .filter((l) => l.kind !== 'have' && l.weight > 0)
    .sort((a, b) => b.weight * (1 - b.known) - a.weight * (1 - a.known));
}

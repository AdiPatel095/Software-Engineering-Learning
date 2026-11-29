// What one session of a way is made of: the questions to say from memory, the answers to judge, the code to
// put back in order, the level to call before playing it, and how each is scored. A session is dealt from a
// seed of the idea and how many sessions it has had, so a repeat deals differently. Pure: no React, no storage.

import type { Concept, Option, Question } from '../../../engine/content/types.ts';
import type { LearnerState } from '../../../engine/learner/model.ts';
import { rng, shuffled } from '../games/kit/rng.ts';
import { commentOnly, faultChecks, movable, rebuildSource, recallChecks } from './forms.ts';
import { levelRecord, type GameMeta } from './play.ts';

/** FNV-1a, 32 bits, of `${conceptId}:${n}`. */
export const seedOf = (conceptId: string, n: number): number => {
  const text = `${conceptId}:${n}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
};

const seedFor = (s: LearnerState, concept: Concept) => seedOf(concept.id, s.ideas?.[concept.id]?.n ?? 0);

/** Least known first: the question's box (unseen first), then its level, then curriculum order. */
function order(s: LearnerState, checks: Question[]): Question[] {
  return checks
    .map((q, i) => ({ q, i }))
    .sort((a, b) => (s.questions?.[a.q.id]?.box ?? -1) - (s.questions?.[b.q.id]?.box ?? -1) || a.q.level - b.q.level || a.i - b.i)
    .map((x) => x.q);
}

const correctOf = (q: Question) => q.options.find((o) => o.correct)!;

export type RecallItem = { question: Question; answer: string; why: string };

/** Two or three questions to answer with nothing to choose from, each with the strong answer to compare with. */
export function recallItems(s: LearnerState, concept: Concept): RecallItem[] {
  return order(s, recallChecks(concept))
    .slice(0, 3)
    .map((question) => {
      const right = correctOf(question);
      return { question, answer: right.text, why: right.why };
    });
}

export type FaultItem = { question: Question; shown: Option; sound: boolean; right: Option };

/**
 * Two to four answers to judge. Most are flawed (a wrong option shown as if it were the answer) and one is
 * sound: the third, or the last when there are only two.
 */
export function faultItems(s: LearnerState, concept: Concept): FaultItem[] {
  const random = rng(seedFor(s, concept));
  const checks = order(s, faultChecks(concept)).slice(0, 4);
  const soundAt = Math.min(2, checks.length - 1);
  const items = checks.map((question, i) => {
    const right = correctOf(question);
    const sound = i === soundAt;
    const wrong = question.options.filter((o) => !o.correct);
    const shown = sound ? right : wrong[Math.floor(random() * wrong.length)];
    return { question, shown, sound, right };
  });
  return shuffled(items, random);
}

export type FaultResult = 'right' | 'caught' | 'spotted' | 'wrong';

export type RebuildLine = { text: string; indent: number; slot: number | null };
export type RebuildPuzzle = { lines: RebuildLine[]; pool: { id: number; text: string }[]; slots: number };

/** At most this many lines are taken out to be put back. */
const MOST = 9;

/**
 * The idea's code with some lines taken out, to be put back in order. The first line that could move stays as
 * an anchor; comments, blank lines and closing brackets stay too. Null when the idea has no code to rebuild.
 */
export function rebuildPuzzle(s: LearnerState, concept: Concept): RebuildPuzzle | null {
  const source = rebuildSource(concept);
  if (source === null) return null;
  return puzzleFrom(source, seedFor(s, concept));
}

/** A puzzle from any code: the same rules as rebuildPuzzle, which now calls this. */
export function puzzleFrom(source: string, seed: number): RebuildPuzzle {
  const random = rng(seed);
  const raw = source.split('\n').map((l) => l.trimEnd());
  const candidates = raw.map((l, i) => (movable(l) && !commentOnly(l) ? i : -1)).filter((i) => i >= 0).slice(1);
  const start = candidates.length > MOST ? seed % (candidates.length - MOST + 1) : 0;
  const taken = candidates.slice(start, start + MOST);
  const lines: RebuildLine[] = raw.map((line, i) => {
    const lead = /^[ \t]*/.exec(line)![0];
    const indent = [...lead].reduce((n, ch) => n + (ch === '\t' ? 2 : 1), 0);
    const slot = taken.indexOf(i);
    return { text: line.slice(lead.length), indent, slot: slot >= 0 ? slot : null };
  });
  let pool = shuffled(
    taken.map((_, slot) => ({ id: slot, text: lines[taken[slot]].text })),
    random,
  );
  if (pool.every((p, i) => p.id === i)) pool = [...pool.slice(1), pool[0]];
  return { lines, pool, slots: taken.length };
}

/** The pool line belongs in that place. Identical lines are interchangeable. */
export function fits(p: RebuildPuzzle, slot: number, poolId: number): boolean {
  const place = p.lines.find((l) => l.slot === slot);
  const line = p.pool.find((l) => l.id === poolId);
  return !!place && !!line && place.text === line.text;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Marks are 1 (had it), 0.5 (partly) or 0 (missed it). */
export const recallScore = (marks: number[]) => mean(marks);

const FAULT_POINTS: Record<FaultResult, number> = { right: 1, caught: 1, spotted: 0.5, wrong: 0 };
export const faultScore = (results: FaultResult[]) => mean(results.map((r) => FAULT_POINTS[r]));

export const rebuildScore = (slots: number, misses: number) => Math.max(0, 1 - misses / slots);

/** The level to call before playing: the first never solved among those with a par, else the weakest. -1 when none has a par. */
export function callLevel(s: LearnerState, game: GameMeta): number {
  const costed = game.levels.map((l, i) => ({ i, marks: levelRecord(s, game.id, l.id)?.stars ?? 0, par: l.par })).filter((l) => l.par > 0);
  if (!costed.length) return -1;
  const open = costed.find((l) => l.marks === 0);
  if (open) return open.i;
  return costed.reduce((a, b) => (b.marks < a.marks ? b : a)).i;
}

// What to do now. The plan is built from what the learner lacks (`need.ts`), not from the order of a course:
// tracks are taken in the order that closes the most of what is lacked in the loops being aimed at, and in
// each the first game, in curriculum order, that teaches something not yet had. Ideas the evidence says are
// already had are never offered. A track with no such game offers its next lacking idea as notes and
// questions. Each idea offered carries the ways to learn it (`ways.ts`). Ideas, levels, questions and scripts
// that are due to come back are added on top. Pure.

import { SESSION_FAIL, dueIdeas, duePlays, dueQuestions, dueRehearsals, type LearnerState } from '../../../engine/learner/model.ts';
import type { Concept, Unit } from '../../../engine/content/types.ts';
import { gameStanding, needByTrack, standing, type Standing, type TrackNeed } from './need.ts';
import { gameProgress, playKey, type GameMeta } from './play.ts';
import { waysFor, type WayPlan } from './ways.ts';

/** Why something is offered: the evidence about the idea, and what its track weighs in the loops. */
export type Reason = { standing: Standing; track: TrackNeed };

export type Next =
  /** `concept` and `unit`: the idea the game is offered for, its least known. */
  | { kind: 'game'; game: GameMeta; level: number; reason: Reason; unit: Unit; concept: Concept; plan: WayPlan }
  /** Levels played before whose turn has come round again. `level` is the first of them. */
  | { kind: 'replay'; game: GameMeta; level: number; count: number }
  | { kind: 'lesson'; unit: Unit; concept: Concept; reason: Reason; plan: WayPlan }
  /** Ideas worked before whose turn has come round again. `concept` is the first of them; `count` how many. */
  | { kind: 'return'; unit: Unit; concept: Concept; plan: WayPlan; count: number }
  | { kind: 'challenge'; unit: Unit }
  | { kind: 'review'; count: number }
  | { kind: 'speak'; ids: string[] };

/** Games in the order of the curriculum: by unit, then by the first concept each teaches. */
export function inOrder<G extends GameMeta>(games: G[], units: Unit[]): G[] {
  const place = (g: GameMeta) => {
    const u = units.findIndex((x) => x.id === g.unit);
    const c = u < 0 ? -1 : Math.min(...g.concepts.map((id) => units[u].concepts.findIndex((x) => x.id === id)).filter((i) => i >= 0), 999);
    return (u < 0 ? 9999 : u) * 1000 + c;
  };
  return [...games].sort((a, b) => place(a) - place(b) || (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title));
}

export function nextUp(s: LearnerState, units: Unit[], games: GameMeta[], now: number): Next[] {
  const out: Next[] = [];
  const ordered = inOrder(games, units);

  for (const track of needByTrack(s, units)) {
    // In the track: the first unfinished game, in curriculum order, on something lacking; failing that, on
    // something shaky. Never one on what is already had.
    const open = ordered
      .filter((game) => game.track === track.track && !gameProgress(s, game).finished)
      .map((game) => ({ game, st: gameStanding(s, game, units) }))
      .filter((x) => x.st && x.st.kind !== 'have');
    const pick = open.find((x) => x.st!.kind === 'lacking') ?? open[0];
    const offered = !!pick;
    if (pick) {
      const st = pick.st!;
      out.push({ kind: 'game', game: pick.game, level: gameProgress(s, pick.game).next, reason: { standing: st, track }, unit: st.unit, concept: st.concept, plan: waysFor(s, st.concept, st.unit, ordered, now) });
    }
    if (!offered) {
      // No game left for what is lacked here: the next lacking idea, as notes and questions.
      const mine = units.filter((u) => u.track === track.track);
      const open = mine
        .flatMap((unit) => unit.concepts.map((concept) => ({ unit, concept, st: standing(s, concept, unit) })))
        .filter((x) => !s.concepts[x.concept.id]?.completed && x.st.kind !== 'have');
      const found = open.find((x) => x.st.kind === 'lacking') ?? open[0];
      if (found) out.push({ kind: 'lesson', unit: found.unit, concept: found.concept, reason: { standing: found.st, track }, plan: waysFor(s, found.concept, found.unit, ordered, now) });
      else {
        const unit = mine.find((u) => u.boss.length > 0 && s.crowns[u.id] === undefined && u.concepts.every((c) => s.concepts[c.id]?.completed));
        if (unit) out.push({ kind: 'challenge', unit });
      }
    }
    if (out.length >= 3) break;
  }

  // Ideas due to come back: completed ones, and ones whose last session failed; not one already offered above.
  const offeredFor = new Set(out.flatMap((n) => (n.kind === 'game' || n.kind === 'lesson' ? [n.concept.id] : [])));
  const returning = dueIdeas(s, now)
    .map((id) => {
      const unit = units.find((u) => u.concepts.some((c) => c.id === id));
      const concept = unit?.concepts.find((c) => c.id === id);
      return unit && concept ? { unit, concept } : null;
    })
    .filter((x) => x !== null)
    .filter((x) => !offeredFor.has(x.concept.id) && (s.concepts[x.concept.id]?.completed || (s.ideas?.[x.concept.id]?.last ?? 1) < SESSION_FAIL));

  const due = duePlays(s, now)
    .map((key) => {
      const game = games.find((g) => g.levels.some((l) => playKey(g.id, l.id) === key));
      return game ? { game, level: game.levels.findIndex((l) => playKey(game.id, l.id) === key) } : null;
    })
    .filter((x) => x !== null);
  const extra: Next[] = [];
  if (returning.length) {
    const { unit, concept } = returning[0];
    extra.push({ kind: 'return', unit, concept, plan: waysFor(s, concept, unit, ordered, now), count: returning.length });
  }
  if (due.length) extra.push({ kind: 'replay', game: due[0].game, level: due[0].level, count: due.length });
  const questions = dueQuestions(s, now, 99).length;
  if (questions >= 5) extra.push({ kind: 'review', count: questions });
  const scripts = dueRehearsals(s, now);
  if (scripts.length >= 2) extra.push({ kind: 'speak', ids: scripts });
  // What is due goes right after the first thing to play: new ground first, then what is slipping.
  return [...out.slice(0, 1), ...extra, ...out.slice(1)];
}

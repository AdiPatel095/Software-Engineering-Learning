// What a game is to the learner engine, and what the learner's record says about it. Pure: no React, no
// storage. A game teaches some of the curriculum's concepts; each of its levels is solved for a number of beads
// against a par. Fewer is always better: a game that maximizes something reports how far short it fell.

import type { Event, LearnerState, PlayState } from '../../../engine/learner/model.ts';
import type { TrackId } from '../../../engine/content/types.ts';

export type LevelMeta = {
  id: string;
  /** The fewest beads the level can be solved for: three marks. */
  par: number;
  /** What a sound but not optimal method spends: two marks. Anything solved earns one. */
  fair: number;
};

export type GameMeta = {
  id: string;
  title: string;
  track: TrackId;
  /** The unit of the curriculum it sits in. */
  unit: string;
  /** Concept ids it teaches; they are done when every level is solved. */
  concepts: string[];
  /** Rough minutes for a first pass. */
  minutes: number;
  /** Where it comes among games that teach the same idea: lower first. Games without one follow by title. */
  order?: number;
  levels: LevelMeta[];
};

export const playKey = (game: string, level: string) => `${game}/${level}`;

/** Marks for a run: 3 at par, 2 within the fair count, 1 for solving it at all, 0 for giving up. */
export function marksFor(cost: number, level: LevelMeta, solved = true): 0 | 1 | 2 | 3 {
  if (!solved) return 0;
  return cost <= level.par ? 3 : cost <= level.fair ? 2 : 1;
}

export const levelRecord = (s: LearnerState, game: string, level: string): PlayState | undefined => s.plays?.[playKey(game, level)];

export type GameProgress = {
  /** Levels solved at least once. */
  solved: number;
  total: number;
  /** Best marks per level, in level order (0 = not solved). */
  marks: number[];
  /** Mean of the best marks over 3: 0-1. */
  score: number;
  finished: boolean;
  /** Index of the first level not solved yet, or of the weakest level once all are. */
  next: number;
};

/** The marks a proving run earned for the whole game, or 0 when the game was never proved that way. */
export function provedMarks(s: LearnerState, game: GameMeta): number {
  return Math.max(0, ...game.levels.map((l) => (levelRecord(s, game.id, l.id)?.proved ? levelRecord(s, game.id, l.id)!.stars : 0)));
}

export function gameProgress(s: LearnerState, game: GameMeta): GameProgress {
  // A game proved on its last level counts every level as solved for those marks.
  const proved = provedMarks(s, game);
  const marks = game.levels.map((l) => Math.max(proved, levelRecord(s, game.id, l.id)?.stars ?? 0));
  const solved = marks.filter((m) => m > 0).length;
  const total = marks.length;
  const firstOpen = marks.findIndex((m) => m === 0);
  const weakest = marks.indexOf(Math.min(...marks));
  return {
    solved,
    total,
    marks,
    score: total ? marks.reduce((a, b) => a + b, 0) / (3 * total) : 0,
    finished: total > 0 && solved === total,
    next: firstOpen >= 0 ? firstOpen : Math.max(0, weakest),
  };
}

/**
 * The event for a run that just ended, with the game's standing as it will be once the run counts.
 * `cap` holds a run that took the hint to two marks. `proves`: the run was the last level played first to
 * show the idea is already known; at two marks or more it stands for every level. `call`: the cost the learner
 * called before playing, when the run began with a call.
 */
export function playEvent(s: LearnerState, game: GameMeta, level: LevelMeta, cost: number, seconds: number, solved: boolean, cap: 1 | 2 | 3 = 3, proves = false, call?: number): Event {
  const stars = Math.min(cap, marksFor(cost, level, solved));
  const proved = Math.max(provedMarks(s, game), proves && stars >= 2 ? stars : 0);
  const marks = game.levels.map((l) => Math.max(proved, levelRecord(s, game.id, l.id)?.stars ?? 0, l.id === level.id ? stars : 0));
  return {
    type: 'play',
    game: game.id,
    level: level.id,
    title: game.title,
    concepts: game.concepts,
    cost,
    par: level.par,
    stars,
    seconds: Math.round(seconds),
    finished: marks.every((m) => m > 0),
    score: marks.reduce((a, b) => a + b, 0) / (3 * Math.max(1, marks.length)),
    ...(proves ? { proves: true } : {}),
    ...(call !== undefined ? { call } : {}),
  };
}

/** Concept id → the games that teach it. */
export function gamesByConcept(games: GameMeta[]) {
  const out = new Map<string, GameMeta[]>();
  for (const g of games) for (const c of g.concepts) out.set(c, [...(out.get(c) ?? []), g]);
  return out;
}

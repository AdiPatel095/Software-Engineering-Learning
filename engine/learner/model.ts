// Learner state and everything that changes it. Pure functions only (no React, no storage),
// so the same reducer runs on the phone, in the browser and on the SEL server, and the
// adaptive behaviour is unit-tested in tests/learner.test.ts.
//
// State is never edited directly: every change is an Event, and the state is the fold of the
// event log (`apply` over events sorted by time). That is what lets the phone and the web app
// work offline and still merge cleanly through the server (see src/sync/).
//
// Adaptation works on evidence, not a fixed "learning style" label:
//  - Lenses: for each way of explaining we track how often the learner says it clicked and how
//    well they answer right after reading it; lessons lead with the best lens (UCB exploration).
//  - Difficulty: recent accuracy picks how many check questions to ask and at which level.
//  - Memory: questions and spoken scripts sit in spaced-repetition boxes; misses come back soon.
//  - Priorities: readiness per target company weighs each track by how much that loop tests it,
//    and the next lesson comes from the track with the biggest weighted gap.

import { COMPANIES, companyOf, type CompanyId } from '../content/companies.ts';
import { LENSES, WAYS, type Concept, type Lens, type Question, type TrackId, type Unit, type Way } from '../content/types.ts';

export type MathComfort = 'low' | 'some' | 'high';
export type Level = 'entry' | 'mid' | 'senior';

/** Where time was spent. Track ids, plus app areas that are not a track. */
export type Area = TrackId | 'tutor' | 'review' | 'practice' | 'other';

export type Profile = {
  onboarded: boolean;
  name: string;
  level: Level;
  mathComfort: MathComfort;
  /** Daily study goal in minutes. */
  dailyMinutes: number;
  /** Self-ratings 0-4 per track from onboarding / settings (0 = new to it, 4 = interview-ready). */
  self: Partial<Record<TrackId, number>>;
};

export type Stage = 'researching' | 'applied' | 'screen' | 'onsite' | 'offer' | 'closed';
export const STAGES: Stage[] = ['researching', 'applied', 'screen', 'onsite', 'offer', 'closed'];

export type Target = {
  id: string;
  company: CompanyId;
  role: string;
  /** Interview (or target) day, `YYYY-MM-DD` local. Null while unscheduled. */
  date: string | null;
  stage: Stage;
  notes: string;
};

export type LensStat = { shown: number; clicked: number; attempts: number; correct: number };
export type QuestionState = { box: number; due: number; seen: number; correct: number; lastCorrect: boolean };
export type ConceptState = { completed: boolean; stars: number; accuracy: number; labSolved: boolean; briefScore: number | null; at: number };
export type RehearsalState = { box: number; due: number; attempts: number; best: number; last: number; lastAt: number };
export type Assessment = { level: number; at: number; note: string; source: 'tutor' | 'self' | 'baseline' };
/** One level of a game: the fewest beads it was solved for, and where it sits on the replay schedule. */
export type PlayState = { best: number; stars: number; runs: number; last: number; at: number; box: number; due: number; /** This level's run proved the whole game: its other levels count as solved for the same marks. */ proved?: boolean };
/** How a way of learning has done: right after its sessions (`n`, `sum`) and when the ideas it taught came back 12 hours or more later (`laterN`, `laterSum`). Scores are 0-1. */
export type WayStat = { n: number; sum: number; laterN: number; laterSum: number };
/** One session on an idea: the way it was learned by, when, and how it went (0-1). */
export type Session = { way: Way; at: number; score: number };
/**
 * An idea's own record across every way it was worked: a spaced schedule (`box`, `due`), how many sessions and
 * how the last went, the best score per way, and the newest sessions (at most `SESSIONS_KEPT`).
 */
export type IdeaState = { box: number; due: number; n: number; last: number; at: number; by: Partial<Record<Way, number>>; recent: Session[] };
export type Milestone = { at: number; kind: 'lesson' | 'unit' | 'target' | 'rehearsal' | 'assessment' | 'start'; label: string };

export type LearnerState = {
  version: 2;
  profile: Profile;
  targets: Record<string, Target>;
  xp: number;
  streak: { count: number; best: number; lastDay: string | null };
  /** Seconds of active study per local day, per area. */
  time: Record<string, Partial<Record<Area, number>>>;
  lenses: Record<Lens, LensStat>;
  concepts: Record<string, ConceptState>;
  questions: Record<string, QuestionState>;
  rehearsals: Record<string, RehearsalState>;
  /** Game levels played, by `${game}/${level}`. */
  plays: Record<string, PlayState>;
  /** Which played levels teach a concept (keys of `plays`): replaying them keeps the concept's retention up. */
  conceptPlays: Record<string, string[]>;
  /** Mastered units (unit challenge passed), with the time it happened. */
  crowns: Record<string, number>;
  badges: Record<string, number>;
  /** Evidence from the tutor or the learner about a skill (concept, unit or track id), 0-1. */
  assessments: Record<string, Assessment>;
  /** Last 20 answers (1 = correct), newest last: drives difficulty. */
  recent: number[];
  /** Newest last, capped. Feeds the timeline. */
  milestones: Milestone[];
  /** Results per way of learning, all seven always present. */
  ways: Record<Way, WayStat>;
  /** Every idea worked in any way, by concept id. */
  ideas: Record<string, IdeaState>;
  stats: { answered: number; correct: number; labs: number; briefs: number; lessons: number; reviews: number; rehearsals: number; bestCombo: number; comebacks: number; plays: number; sessions: number };
};

export const XP = { star: 12, replay: 3, correct: 10, retry: 4, review: 6, combo: 2, lab: 20, briefBase: 10, briefPerGood: 5, lesson: 25, perfect: 15, boss: 50, rehearsal: 15, learn: 15 } as const;

/** Spaced-repetition intervals by box, in minutes: 10 min, 1 day, 3 days, 1 week, 2 weeks, 1 month. */
export const BOX_MINUTES = [10, 60 * 24, 60 * 24 * 3, 60 * 24 * 7, 60 * 24 * 14, 60 * 24 * 30];
/** A day counts toward the streak after this much active time (or any XP). */
export const STREAK_SECONDS = 10 * 60;
const MILESTONES_KEPT = 300;

/** A session at or above this counts as a pass: the idea moves up its schedule and, in `learn`, is completed. */
export const SESSION_PASS = 0.6;
/** A session below this did not hold: the idea goes back to the first box. */
export const SESSION_FAIL = 0.5;
/** A session this long after the last sitting on an idea tests what that sitting left behind. */
export const LATER_MS = 12 * 3600 * 1000;
/** Sessions kept per idea. */
export const SESSIONS_KEPT = 6;
/** How many returns the starting guess for a way is worth. */
export const PRIOR_WEIGHT = 4;
/** Bonus for ways little tried, so each gets a fair chance. */
export const EXPLORE = 0.15;

const emptyWays = () => {
  const ways = {} as Record<Way, WayStat>;
  for (const w of WAYS) ways[w] = { n: 0, sum: 0, laterN: 0, laterSum: 0 };
  return ways;
};

export function initialState(): LearnerState {
  const lenses = {} as Record<Lens, LensStat>;
  for (const l of LENSES) lenses[l] = { shown: 0, clicked: 0, attempts: 0, correct: 0 };
  return {
    version: 2,
    profile: { onboarded: false, name: '', level: 'mid', mathComfort: 'some', dailyMinutes: 60, self: {} },
    targets: {},
    xp: 0,
    streak: { count: 0, best: 0, lastDay: null },
    time: {},
    lenses,
    concepts: {},
    questions: {},
    rehearsals: {},
    plays: {},
    conceptPlays: {},
    crowns: {},
    badges: {},
    assessments: {},
    recent: [],
    milestones: [],
    ways: emptyWays(),
    ideas: {},
    stats: { answered: 0, correct: 0, labs: 0, briefs: 0, lessons: 0, reviews: 0, rehearsals: 0, bestCombo: 0, comebacks: 0, plays: 0, sessions: 0 },
  };
}

// ---------- days and streaks ----------

export const dayKey = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Local midnight of a `YYYY-MM-DD` key. */
export const dayStart = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

const previousDay = (now: number) => dayKey(new Date(now).setHours(0, 0, 0, 0) - 12 * 3600 * 1000);

/** Streak as the learner should see it now: a streak whose last day is before yesterday is broken. */
export function currentStreak(s: LearnerState, now: number) {
  const { lastDay, count } = s.streak;
  if (lastDay === dayKey(now)) return { count, doneToday: true, atRisk: false };
  if (lastDay === previousDay(now)) return { count, doneToday: false, atRisk: true };
  return { count: 0, doneToday: false, atRisk: false };
}

function touchStreak(s: LearnerState, now: number): LearnerState {
  const day = dayKey(now);
  let { count, best, lastDay } = s.streak;
  if (lastDay === day) return s;
  count = lastDay === previousDay(now) ? count + 1 : 1;
  best = Math.max(best, count);
  return { ...s, streak: { count, best, lastDay: day } };
}

function gainXp(s: LearnerState, amount: number, now: number): LearnerState {
  return touchStreak({ ...s, xp: s.xp + amount }, now);
}

const daySeconds = (s: LearnerState, day: string) => Object.values(s.time[day] ?? {}).reduce((a, b) => a + (b ?? 0), 0);

export const minutesOn = (s: LearnerState, day: string) => Math.round(daySeconds(s, day) / 60);
export const todayMinutes = (s: LearnerState, now: number) => minutesOn(s, dayKey(now));

/** Minutes per day for the last `days` days, oldest first. */
export function dailyMinutes(s: LearnerState, now: number, days: number) {
  const out: { day: string; minutes: number; areas: Partial<Record<Area, number>> }[] = [];
  const base = new Date(now);
  base.setHours(12, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const day = dayKey(base.getTime() - i * 86_400_000);
    const areas: Partial<Record<Area, number>> = {};
    for (const [a, sec] of Object.entries(s.time[day] ?? {})) areas[a as Area] = Math.round((sec ?? 0) / 60);
    out.push({ day, minutes: minutesOn(s, day), areas });
  }
  return out;
}

/** Total minutes per area over all time. */
export function minutesByArea(s: LearnerState) {
  const out: Partial<Record<Area, number>> = {};
  for (const day of Object.values(s.time)) for (const [a, sec] of Object.entries(day)) out[a as Area] = (out[a as Area] ?? 0) + (sec ?? 0) / 60;
  return out;
}

// ---------- levels ----------

const TITLES = ['Starting out', 'Warming up', 'Building', 'Solid', 'Sharp', 'Strong', 'Interview-ready', 'Bar raiser', 'Staff-level'];
const levelStart = (n: number) => 40 * n * (n - 1);

export function levelFor(xp: number) {
  let level = 1;
  while (xp >= levelStart(level + 1)) level++;
  const start = levelStart(level);
  const next = levelStart(level + 1);
  return { level, title: TITLES[Math.min(level - 1, TITLES.length - 1)], into: xp - start, needed: next - start, progress: (xp - start) / (next - start) };
}

// ---------- lenses ----------

function lensPrior(l: Lens, p: Profile) {
  if (l !== 'math') return 0;
  return p.mathComfort === 'low' ? -0.15 : p.mathComfort === 'high' ? 0.1 : 0;
}

/** Estimated chance this lens works for the learner (0-1): mix of "it clicked" and accuracy after reading it. */
export function lensScore(s: LearnerState, l: Lens) {
  const st = s.lenses[l];
  const click = (st.clicked + 1) / (st.shown + 2);
  const acc = (st.correct + 1) / (st.attempts + 2);
  return Math.max(0, Math.min(1, 0.5 * click + 0.5 * acc + lensPrior(l, s.profile)));
}

/** Order the lenses a concept offers: best first, with a bonus for lenses we know little about. */
export function rankLenses(s: LearnerState, available: Lens[]) {
  const total = available.reduce((n, l) => n + s.lenses[l].shown, 0);
  const ucb = (l: Lens) => lensScore(s, l) + 0.12 * Math.sqrt(Math.log(total + 1) / (s.lenses[l].shown + 1));
  return [...available].sort((a, b) => ucb(b) - ucb(a) || LENSES.indexOf(a) - LENSES.indexOf(b));
}

export const lensesOf = (c: Concept) => LENSES.filter((l) => c.explain[l]);

export function lensInsights(s: LearnerState) {
  const ranked = [...LENSES].sort((a, b) => lensScore(s, b) - lensScore(s, a));
  const evidence = LENSES.reduce((n, l) => n + s.lenses[l].attempts + s.lenses[l].shown, 0);
  return { ranked, confident: evidence >= 24 };
}

// ---------- difficulty and question choice ----------

export const recentAccuracy = (s: LearnerState) => (s.recent.length < 3 ? null : s.recent.reduce((a, b) => a + b, 0) / s.recent.length);

/** Strong recent accuracy: fewer, harder questions. Struggling: start at recall level and ask more. */
export function pickChecks(s: LearnerState, concept: Concept): Question[] {
  const acc = recentAccuracy(s);
  const sorted = [...concept.checks].sort((a, b) => a.level - b.level);
  if (acc !== null && acc >= 0.85 && sorted.length > 2) {
    const hard = sorted.filter((q) => q.level >= 2);
    return (hard.length >= 2 ? hard : sorted.slice(-2)).slice(-3);
  }
  if (acc !== null && acc < 0.6) return sorted.slice(0, 4);
  return sorted.slice(0, 3);
}

// ---------- events ----------

export type Event =
  | { type: 'onboard'; name: string; level: Level; mathComfort: MathComfort; dailyMinutes: number; self: Partial<Record<TrackId, number>>; clicked: Lens[] }
  | { type: 'settings'; name?: string; level?: Level; mathComfort?: MathComfort; dailyMinutes?: number; self?: Partial<Record<TrackId, number>> }
  | { type: 'target'; target: Target }
  | { type: 'targetRemove'; id: string }
  | { type: 'time'; day: string; area: Area; seconds: number }
  | { type: 'lensShown'; lens: Lens }
  | { type: 'lensClicked'; lens: Lens }
  | { type: 'answer'; questionId: string; correct: boolean; firstTry: boolean; lens: Lens | null; mode: 'lesson' | 'review' | 'boss'; combo: number }
  | { type: 'labSolved'; conceptId: string }
  | { type: 'brief'; conceptId: string; good: number; total: number }
  | { type: 'conceptDone'; conceptId: string; title: string; accuracy: number }
  | { type: 'bossDone'; unitId: string; title: string; accuracy: number }
  /** `concept`: the idea the script belongs to; with it, the run counts as a session on that idea. */
  | { type: 'rehearse'; id: string; prompt: string; hit: number; total: number; seconds: number; concept?: string }
  /**
   * One finished run of a game level. `cost` is what the run spent against the level's `par`; `stars` is 0-3
   * (0 = gave up). `finished` and `score` describe the whole game as of this run: every level solved, and the
   * mean of its levels' best stars over 3. The concepts the game teaches are done once it is finished.
   * `proves`: the run was the game's last level played first, to show the idea is already known; solved for
   * two marks or more, it stands for the levels before it. `call`: the cost the learner called before playing.
   */
  | { type: 'play'; game: string; level: string; title: string; concepts: string[]; cost: number; par: number; stars: number; seconds: number; finished: boolean; score: number; proves?: boolean; call?: number }
  /** One session on an idea by a way other than its game or its option questions. `score` is 0-1; at a pass the idea is completed. */
  | { type: 'learn'; concept: string; title: string; way: Way; score: number; seconds: number }
  | { type: 'assess'; skill: string; label: string; level: number; note: string; source: 'tutor' | 'self' }
  /** Starting skill estimates built from the resume and chat history; never overrides newer evidence. */
  | { type: 'baseline'; version: string; summary: string; assessments: { skill: string; level: number; note: string }[] }
  | { type: 'reset' };

export const BOSS_PASS = 0.66;
export const starsFor = (accuracy: number) => (accuracy >= 0.99 ? 3 : accuracy >= 0.66 ? 2 : 1);

const conceptState = (s: LearnerState, id: string): ConceptState =>
  s.concepts[id] ?? { completed: false, stars: 0, accuracy: 0, labSolved: false, briefScore: null, at: 0 };

const milestone = (s: LearnerState, m: Milestone): LearnerState => ({ ...s, milestones: [...s.milestones, m].slice(-MILESTONES_KEPT) });

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Event types this build understands; anything else (newer builds, corrupt data) is skipped on replay. */
export const EVENT_TYPES = ['onboard', 'settings', 'target', 'targetRemove', 'time', 'lensShown', 'lensClicked', 'answer', 'labSolved', 'brief', 'conceptDone', 'bossDone', 'rehearse', 'play', 'assess', 'baseline', 'reset', 'learn'] as const;

type FieldType = 'string' | 'number' | 'boolean' | 'object' | 'array' | 'string?' | 'number?' | 'boolean?' | 'object?' | 'lens' | 'lens?';
/** Required fields per event type. Malformed events are skipped, exactly as the Swift engine's strict decoding does. */
const SHAPES: Record<(typeof EVENT_TYPES)[number], Record<string, FieldType>> = {
  onboard: { name: 'string', level: 'string', mathComfort: 'string', dailyMinutes: 'number', self: 'object', clicked: 'array' },
  settings: { name: 'string?', level: 'string?', mathComfort: 'string?', dailyMinutes: 'number?', self: 'object?' },
  target: { target: 'object' },
  targetRemove: { id: 'string' },
  time: { day: 'string', area: 'string', seconds: 'number' },
  lensShown: { lens: 'lens' },
  lensClicked: { lens: 'lens' },
  answer: { questionId: 'string', correct: 'boolean', firstTry: 'boolean', lens: 'lens?', mode: 'string', combo: 'number' },
  labSolved: { conceptId: 'string' },
  brief: { conceptId: 'string', good: 'number', total: 'number' },
  conceptDone: { conceptId: 'string', title: 'string', accuracy: 'number' },
  bossDone: { unitId: 'string', title: 'string', accuracy: 'number' },
  rehearse: { id: 'string', prompt: 'string', hit: 'number', total: 'number', seconds: 'number', concept: 'string?' },
  play: { game: 'string', level: 'string', title: 'string', concepts: 'array', cost: 'number', par: 'number', stars: 'number', seconds: 'number', finished: 'boolean', score: 'number', proves: 'boolean?', call: 'number?' },
  assess: { skill: 'string', label: 'string', level: 'number', note: 'string', source: 'string' },
  baseline: { version: 'string', summary: 'string', assessments: 'array' },
  reset: {},
  learn: { concept: 'string', title: 'string', way: 'string', score: 'number', seconds: 'number' },
};
const TARGET_SHAPE: Record<string, FieldType> = { id: 'string', company: 'string', role: 'string', date: 'string?', stage: 'string', notes: 'string' };

function fieldOk(v: unknown, t: FieldType) {
  if (t.endsWith('?') && (v === undefined || v === null)) return true;
  switch (t.replace('?', '')) {
    case 'string': return typeof v === 'string';
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'boolean': return typeof v === 'boolean';
    case 'object': return !!v && typeof v === 'object' && !Array.isArray(v);
    case 'array': return Array.isArray(v);
    case 'lens': return LENSES.includes(v as Lens);
  }
  return false;
}

const shapeOk = (o: Record<string, unknown>, shape: Record<string, FieldType>) => Object.entries(shape).every(([k, t]) => fieldOk(o[k], t));

/** True when an event has the type and fields this build understands. */
export function isValidEvent(e: unknown): e is Event {
  if (!e || typeof e !== 'object') return false;
  const o = e as Record<string, unknown>;
  const shape = SHAPES[o.type as keyof typeof SHAPES];
  if (!shape || !shapeOk(o, shape)) return false;
  if (o.type === 'target') return shapeOk(o.target as Record<string, unknown>, TARGET_SHAPE);
  if (o.type === 'onboard') return (o.clicked as unknown[]).every((l) => LENSES.includes(l as Lens)) && Object.values(o.self as object).every((v) => typeof v === 'number');
  if (o.type === 'learn') return WAYS.includes(o.way as Way);
  if (o.type === 'play') return (o.concepts as unknown[]).every((c) => typeof c === 'string');
  if (o.type === 'baseline') return (o.assessments as unknown[]).every((a) => !!a && typeof a === 'object' && shapeOk(a as Record<string, unknown>, { skill: 'string', level: 'number', note: 'string' }));
  return true;
}

export function apply(s: LearnerState, e: Event, now: number): LearnerState {
  if (!isValidEvent(e)) return s;
  try {
    return applyUnsafe(s, e, now) ?? s;
  } catch {
    return s; // a malformed event must never break replay on every device
  }
}

/**
 * One session on some ideas by one way, as several events record it. A session long enough after an idea's
 * last sitting is also the later test of the ways that sitting used: that is how a way earns its value.
 */
function sessions(s: LearnerState, concepts: string[], way: Way, raw: number, now: number): LearnerState {
  const score = clamp01(raw);
  const ways = { ...emptyWays(), ...(s.ways ?? {}) };
  const ideas = { ...(s.ideas ?? {}) };
  // Later credit. Choosing among options is recognition, too weak a test to credit anything with.
  if (way !== 'pick') {
    const credited = new Set<Way>();
    for (const id of concepts) {
      const recent = ideas[id]?.recent ?? [];
      if (!recent.length) continue;
      const lastAt = recent[recent.length - 1].at;
      if (now - lastAt < LATER_MS) continue;
      // The last sitting: the sessions within 12 hours of the newest one.
      for (const r of recent) if (lastAt - r.at < LATER_MS) credited.add(r.way);
    }
    for (const w of credited) if (ways[w]) ways[w] = { ...ways[w], laterN: ways[w].laterN + 1, laterSum: ways[w].laterSum + score };
  }
  ways[way] = { ...ways[way], n: ways[way].n + 1, sum: ways[way].sum + score };
  for (const id of new Set(concepts)) {
    const prev = ideas[id];
    let box: number;
    let due: number;
    if (!prev) {
      box = score >= SESSION_PASS ? 1 : 0;
      due = now + BOX_MINUTES[box] * 60_000;
    } else {
      const ready = now >= prev.due;
      box = score < SESSION_FAIL ? 0 : score >= SESSION_PASS && ready ? Math.min(prev.box + 1, 5) : prev.box;
      due = box !== prev.box || ready ? now + BOX_MINUTES[box] * 60_000 : prev.due;
    }
    const by = { ...(prev?.by ?? {}) };
    by[way] = Math.max(by[way] ?? 0, score);
    ideas[id] = { box, due, n: (prev?.n ?? 0) + 1, last: score, at: now, by, recent: [...(prev?.recent ?? []), { way, at: now, score }].slice(-SESSIONS_KEPT) };
  }
  return { ...s, ways, ideas, stats: { ...s.stats, sessions: (s.stats.sessions ?? 0) + 1 } };
}

function applyUnsafe(s: LearnerState, e: Event, now: number): LearnerState | undefined {
  if (e.type === 'lensShown' || e.type === 'lensClicked') if (!LENSES.includes(e.lens)) return s;
  switch (e.type) {
    case 'reset':
      return initialState();

    case 'onboard': {
      const lenses = { ...s.lenses };
      for (const l of LENSES) {
        const picked = e.clicked.includes(l);
        lenses[l] = { ...lenses[l], shown: lenses[l].shown + 1, clicked: lenses[l].clicked + (picked ? 1 : 0) };
      }
      const profile: Profile = { onboarded: true, name: e.name, level: e.level, mathComfort: e.mathComfort, dailyMinutes: e.dailyMinutes, self: e.self };
      return milestone({ ...s, lenses, profile }, { at: now, kind: 'start', label: 'Started SEL' });
    }

    case 'settings': {
      const { type: _t, ...rest } = e;
      const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
      return { ...s, profile: { ...s.profile, ...defined, self: { ...s.profile.self, ...(e.self ?? {}) } } };
    }

    case 'target': {
      const before = s.targets[e.target.id];
      const next = { ...s, targets: { ...s.targets, [e.target.id]: e.target } };
      const name = companyOf(e.target.company).name;
      if (!before) return milestone(next, { at: now, kind: 'target', label: `Added ${name}${e.target.date ? ` (interview ${e.target.date})` : ''}` });
      if (before.stage !== e.target.stage) return milestone(next, { at: now, kind: 'target', label: `${name}: ${e.target.stage}` });
      return next;
    }

    case 'targetRemove': {
      const { [e.id]: _gone, ...targets } = s.targets;
      return { ...s, targets };
    }

    case 'time': {
      if (!(e.seconds > 0)) return s;
      const day = { ...(s.time[e.day] ?? {}) };
      const before = Object.values(day).reduce((a, b) => a + (b ?? 0), 0);
      day[e.area] = (day[e.area] ?? 0) + e.seconds;
      const next = { ...s, time: { ...s.time, [e.day]: day } };
      // Crossing the daily threshold counts the day toward the streak.
      return before < STREAK_SECONDS && before + e.seconds >= STREAK_SECONDS && e.day === dayKey(now) ? touchStreak(next, now) : next;
    }

    case 'lensShown':
      return { ...s, lenses: { ...s.lenses, [e.lens]: { ...s.lenses[e.lens], shown: s.lenses[e.lens].shown + 1 } } };

    case 'lensClicked':
      return { ...s, lenses: { ...s.lenses, [e.lens]: { ...s.lenses[e.lens], clicked: s.lenses[e.lens].clicked + 1 } } };

    case 'answer': {
      const prev = s.questions[e.questionId];
      // Only first tries move the spaced-repetition box; a retry after seeing the answer proves little.
      let q: QuestionState = prev ?? { box: 0, due: now, seen: 0, correct: 0, lastCorrect: false };
      if (e.firstTry) {
        const box = e.correct ? Math.min(q.box + 1, BOX_MINUTES.length - 1) : 0;
        q = { box, due: now + BOX_MINUTES[e.correct ? box : 0] * 60_000, seen: q.seen + 1, correct: q.correct + (e.correct ? 1 : 0), lastCorrect: e.correct };
      }
      const comeback = e.mode === 'review' && e.firstTry && e.correct && prev !== undefined && !prev.lastCorrect;
      let next: LearnerState = {
        ...s,
        questions: { ...s.questions, [e.questionId]: q },
        recent: e.firstTry ? [...s.recent, e.correct ? 1 : 0].slice(-20) : s.recent,
        stats: {
          ...s.stats,
          answered: s.stats.answered + (e.firstTry ? 1 : 0),
          correct: s.stats.correct + (e.firstTry && e.correct ? 1 : 0),
          reviews: s.stats.reviews + (e.mode === 'review' ? 1 : 0),
          bestCombo: Math.max(s.stats.bestCombo, e.combo),
          comebacks: s.stats.comebacks + (comeback ? 1 : 0),
        },
      };
      if (e.lens && e.firstTry) {
        const st = next.lenses[e.lens];
        next = { ...next, lenses: { ...next.lenses, [e.lens]: { ...st, attempts: st.attempts + 1, correct: st.correct + (e.correct ? 1 : 0) } } };
      }
      if (!e.correct) return next;
      const base = !e.firstTry ? XP.retry : e.mode === 'review' ? XP.review : XP.correct;
      return gainXp(next, base + (e.combo >= 3 ? XP.combo : 0), now);
    }

    case 'labSolved': {
      const c = conceptState(s, e.conceptId);
      if (c.labSolved) return s;
      const next = { ...s, concepts: { ...s.concepts, [e.conceptId]: { ...c, labSolved: true } }, stats: { ...s.stats, labs: s.stats.labs + 1 } };
      return gainXp(next, XP.lab, now);
    }

    case 'brief': {
      const c = conceptState(s, e.conceptId);
      const score = e.total ? e.good / e.total : 0;
      const first = c.briefScore === null;
      const next = {
        ...s,
        concepts: { ...s.concepts, [e.conceptId]: { ...c, briefScore: Math.max(score, c.briefScore ?? 0) } },
        stats: { ...s.stats, briefs: s.stats.briefs + (first ? 1 : 0) },
      };
      return gainXp(next, first ? XP.briefBase + XP.briefPerGood * e.good : XP.briefPerGood, now);
    }

    case 'conceptDone': {
      const c = conceptState(s, e.conceptId);
      const stars = Math.max(c.stars, starsFor(e.accuracy));
      let next: LearnerState = {
        ...s,
        concepts: { ...s.concepts, [e.conceptId]: { ...c, completed: true, stars, accuracy: Math.max(c.accuracy, e.accuracy), at: now } },
        stats: { ...s.stats, lessons: s.stats.lessons + 1 },
      };
      if (!c.completed) next = milestone(next, { at: now, kind: 'lesson', label: e.title });
      next = sessions(next, [e.conceptId], 'pick', e.accuracy, now);
      return gainXp(next, (c.completed ? 10 : XP.lesson) + (e.accuracy >= 0.99 ? XP.perfect : 0), now);
    }

    case 'bossDone': {
      if (e.accuracy < BOSS_PASS) return s;
      const had = s.crowns[e.unitId] !== undefined;
      let next: LearnerState = { ...s, crowns: { ...s.crowns, [e.unitId]: s.crowns[e.unitId] ?? now } };
      if (!had) next = milestone(next, { at: now, kind: 'unit', label: `Mastered ${e.title}` });
      return gainXp(next, had ? 15 : XP.boss, now);
    }

    case 'rehearse': {
      const prev = s.rehearsals[e.id] ?? { box: 0, due: now, attempts: 0, best: 0, last: 0, lastAt: 0 };
      const score = e.total ? e.hit / e.total : 0;
      // Hitting most beats moves the script up a box; a weak run brings it back tomorrow-ish.
      const box = score >= 0.8 ? Math.min(prev.box + 1, BOX_MINUTES.length - 1) : score >= 0.5 ? prev.box : 0;
      const r: RehearsalState = { box, due: now + BOX_MINUTES[box] * 60_000, attempts: prev.attempts + 1, best: Math.max(prev.best, score), last: score, lastAt: now };
      let next: LearnerState = { ...s, rehearsals: { ...s.rehearsals, [e.id]: r }, stats: { ...s.stats, rehearsals: s.stats.rehearsals + 1 } };
      if (prev.attempts === 0) next = milestone(next, { at: now, kind: 'rehearsal', label: `Rehearsed "${e.prompt}"` });
      if (typeof e.concept === 'string') next = sessions(next, [e.concept], 'tell', score, now);
      return gainXp(next, Math.round(XP.rehearsal * (0.4 + 0.6 * score)), now);
    }

    case 'play': {
      const key = `${e.game}/${e.level}`;
      const stars = Math.max(0, Math.min(3, Math.round(e.stars)));
      const prev = s.plays[key];
      // A run at par moves the level up a box; a solved one waits a day at least; a miss comes straight back.
      const box = stars >= 3 ? Math.min((prev?.box ?? 0) + 1, BOX_MINUTES.length - 1) : stars === 2 ? Math.max(prev?.box ?? 0, 1) : 0;
      const p: PlayState = {
        best: prev && prev.stars > 0 && (stars === 0 || prev.best <= e.cost) ? prev.best : stars > 0 ? e.cost : (prev?.best ?? e.cost),
        stars: Math.max(prev?.stars ?? 0, stars),
        runs: (prev?.runs ?? 0) + 1,
        last: stars,
        at: now,
        box,
        due: now + BOX_MINUTES[box] * 60_000,
        ...(prev?.proved || (e.proves && stars >= 2) ? { proved: true } : {}),
      };
      const conceptPlays = { ...s.conceptPlays };
      for (const id of e.concepts) if (!(conceptPlays[id] ?? []).includes(key)) conceptPlays[id] = [...(conceptPlays[id] ?? []), key];
      let next: LearnerState = { ...s, plays: { ...s.plays, [key]: p }, conceptPlays, stats: { ...s.stats, plays: (s.stats.plays ?? 0) + 1 } };
      let first = false;
      if (e.finished) {
        const score = clamp01(e.score);
        const concepts = { ...next.concepts };
        for (const id of e.concepts) {
          const c = conceptState(next, id);
          if (!c.completed) first = true;
          concepts[id] = { ...c, completed: true, stars: Math.max(c.stars, starsFor(score)), accuracy: Math.max(c.accuracy, score), at: now };
        }
        next = { ...next, concepts };
        if (first) next = milestone({ ...next, stats: { ...next.stats, lessons: next.stats.lessons + 1 } }, { at: now, kind: 'lesson', label: `Played ${e.title}` });
      }
      next = sessions(next, e.concepts, e.call !== undefined && e.call !== null ? 'call' : 'play', stars / 3, now);
      const gained = Math.max(0, stars - (prev?.stars ?? 0));
      const xp = XP.star * gained + (first ? XP.lesson : 0) + (stars > 0 && !gained ? XP.replay : 0);
      return xp > 0 ? gainXp(next, xp, now) : next;
    }

    case 'learn': {
      const score = clamp01(e.score);
      let next = sessions(s, [e.concept], e.way, score, now);
      let first = false;
      if (score >= SESSION_PASS) {
        const c = conceptState(next, e.concept);
        first = !c.completed;
        next = { ...next, concepts: { ...next.concepts, [e.concept]: { ...c, completed: true, stars: Math.max(c.stars, starsFor(score)), accuracy: Math.max(c.accuracy, score), at: now } } };
        if (first) next = milestone({ ...next, stats: { ...next.stats, lessons: next.stats.lessons + 1 } }, { at: now, kind: 'lesson', label: e.title });
      }
      return gainXp(next, Math.round(XP.learn * (0.4 + 0.6 * score)) + (first ? XP.lesson : 0), now);
    }

    case 'baseline': {
      const assessments = { ...s.assessments };
      for (const a of e.assessments) {
        const prev = assessments[a.skill];
        if (prev && prev.source !== 'baseline') continue;
        assessments[a.skill] = { level: clamp01(a.level), at: now, note: a.note, source: 'baseline' };
      }
      return milestone({ ...s, assessments }, { at: now, kind: 'assessment', label: e.summary });
    }

    case 'assess': {
      const a: Assessment = { level: clamp01(e.level), at: now, note: e.note, source: e.source };
      return milestone({ ...s, assessments: { ...s.assessments, [e.skill]: a } }, { at: now, kind: 'assessment', label: `${e.label}: ${Math.round(a.level * 100)}%${e.source === 'tutor' ? ' (tutor)' : ''}` });
    }
  }
}

/** Fold an ordered event log into state. */
export function replay(events: { at: number; e: Event }[], from: LearnerState = initialState()) {
  let s = from;
  for (const { at, e } of events) s = apply(s, e, at);
  return s;
}

// ---------- mastery and readiness ----------

/** 0-1 estimate of how well a concept is known: lesson accuracy, retention in review, tutor evidence. */
export function conceptMastery(s: LearnerState, c: Concept, unitId?: string) {
  const st = s.concepts[c.id];
  const qs = c.checks.map((q) => s.questions[q.id]).filter(Boolean) as QuestionState[];
  const ps = (s.conceptPlays?.[c.id] ?? []).map((k) => s.plays[k]).filter(Boolean) as PlayState[];
  // Retention is what has survived the spaced schedule: answered checks and replayed game levels count alike.
  // So does the idea's own record, kept across every way it was worked.
  const held: { box: number }[] = [...qs, ...ps, ...(s.ideas?.[c.id] ? [s.ideas[c.id]] : [])];
  const retention = held.length ? held.reduce((a, q) => a + Math.min(q.box, 3) / 3, 0) / held.length : 0;
  const learned = st?.completed ? 0.55 * st.accuracy + 0.25 * retention + 0.2 : 0.4 * retention;
  const a = s.assessments[c.id] ?? (unitId ? s.assessments[unitId] : undefined);
  // Baseline estimates only raise the floor; tutor/self evidence is newer and can also lower it.
  if (!a) return clamp01(learned);
  return clamp01(a.source === 'baseline' ? Math.max(learned, 0.5 * learned + 0.5 * a.level) : 0.5 * learned + 0.5 * a.level);
}

export function unitMastery(s: LearnerState, u: Unit) {
  if (!u.concepts.length) return 0;
  const avg = u.concepts.reduce((a, c) => a + conceptMastery(s, c, u.id), 0) / u.concepts.length;
  return clamp01(s.crowns[u.id] !== undefined ? Math.max(avg, 0.75) : avg);
}

/**
 * 0-1 readiness for a track. Lessons are the main evidence; the learner's own rating and the
 * tutor's assessment fill in for areas the app has not covered yet.
 */
export function trackMastery(s: LearnerState, units: Unit[], track: TrackId) {
  const us = units.filter((u) => u.track === track);
  const learned = us.length ? us.reduce((a, u) => a + unitMastery(s, u), 0) / us.length : 0;
  const self = (s.profile.self[track] ?? 0) / 4;
  const tutor = s.assessments[track]?.level;
  const prior = tutor !== undefined ? 0.4 * self + 0.6 * tutor : self;
  // Prior counts for up to 35%, fading as lessons accumulate.
  const done = us.flatMap((u) => u.concepts).filter((c) => s.concepts[c.id]?.completed).length;
  const total = Math.max(1, us.reduce((n, u) => n + u.concepts.length, 0));
  const w = 0.35 * (1 - Math.min(1, done / total));
  return clamp01((1 - w) * learned + w * prior);
}

export function readiness(s: LearnerState, units: Unit[], company: CompanyId) {
  const weights = companyOf(company).weights;
  let total = 0;
  const parts: { track: TrackId; weight: number; mastery: number }[] = [];
  for (const [track, weight] of Object.entries(weights) as [TrackId, number][]) {
    const mastery = trackMastery(s, units, track);
    parts.push({ track, weight, mastery });
    total += weight * mastery;
  }
  parts.sort((a, b) => b.weight * (1 - b.mastery) - a.weight * (1 - a.mastery));
  return { score: clamp01(total), gaps: parts };
}

/** Active targets, soonest interview first; unscheduled ones last. */
export function activeTargets(s: LearnerState) {
  return Object.values(s.targets)
    .filter((t) => t.stage !== 'closed' && t.stage !== 'offer')
    .sort((a, b) => (a.date ?? '9999') .localeCompare(b.date ?? '9999'));
}

export const daysUntil = (date: string, now: number) => Math.round((dayStart(date) - dayStart(dayKey(now))) / 86_400_000);

/** Track weights to prioritize by: the nearest target's loop, or an even blend when there is none. */
export function focusWeights(s: LearnerState): Partial<Record<TrackId, number>> {
  const targets = activeTargets(s);
  // A dated interview focuses the plan on that loop; undated targets are blended equally.
  if (targets[0]?.date) return companyOf(targets[0].company).weights;
  const out: Partial<Record<TrackId, number>> = {};
  const cs = targets.length ? targets.map((t) => companyOf(t.company)) : COMPANIES.filter((c) => c.id !== 'other');
  for (const c of cs) for (const [k, v] of Object.entries(c.weights) as [TrackId, number][]) out[k] = (out[k] ?? 0) + v / cs.length;
  return out;
}

// ---------- what to do next ----------

export function dueQuestions(s: LearnerState, now: number, limit = 8): string[] {
  return Object.entries(s.questions)
    .filter(([, q]) => q.due <= now)
    .sort(([, a], [, b]) => Number(a.lastCorrect) - Number(b.lastCorrect) || a.due - b.due)
    .slice(0, limit)
    .map(([id]) => id);
}

/** Game levels whose replay is due, weakest last run first. Keys are `${game}/${level}`. */
export function duePlays(s: LearnerState, now: number): string[] {
  return Object.entries(s.plays ?? {})
    .filter(([, p]) => p.due <= now)
    .sort(([, a], [, b]) => a.last - b.last || a.due - b.due)
    .map(([key]) => key);
}

/** Ideas whose turn has come round: lowest last score first, then earliest due. */
export function dueIdeas(s: LearnerState, now: number): string[] {
  return Object.entries(s.ideas ?? {})
    .filter(([, i]) => i.due <= now)
    .sort(([, a], [, b]) => a.last - b.last || a.due - b.due)
    .map(([id]) => id);
}

/** How a way is valued: its later results, shrunk toward the starting guess, plus a bonus while little tried. */
export function wayValue(s: LearnerState, way: Way, prior: number): number {
  const all = s.ways ?? emptyWays();
  const w = all[way] ?? { n: 0, sum: 0, laterN: 0, laterSum: 0 };
  const total = WAYS.reduce((a, x) => a + (all[x]?.n ?? 0), 0);
  return (prior * PRIOR_WEIGHT + w.laterSum) / (PRIOR_WEIGHT + w.laterN) + EXPLORE * Math.sqrt(Math.log(total + 1) / (w.n + 1));
}

export function dueRehearsals(s: LearnerState, now: number) {
  return Object.entries(s.rehearsals)
    .filter(([, r]) => r.due <= now)
    .sort(([, a], [, b]) => a.last - b.last || a.due - b.due)
    .map(([id]) => id);
}

export const unitComplete = (s: LearnerState, u: Unit) => u.concepts.every((c) => s.concepts[c.id]?.completed);

export type NextUp =
  | { kind: 'review'; count: number }
  | { kind: 'rehearse'; ids: string[] }
  | { kind: 'concept'; unit: Unit; concept: Concept; why: string }
  | { kind: 'boss'; unit: Unit; why: string }
  | { kind: 'done' };

/** Tracks ordered by weighted gap for the current focus: where an hour of study helps readiness most. */
export function priorityTracks(s: LearnerState, units: Unit[]) {
  const w = focusWeights(s);
  return (Object.entries(w) as [TrackId, number][])
    .map(([track, weight]) => ({ track, weight, mastery: trackMastery(s, units, track) }))
    .filter((t) => units.some((u) => u.track === t.track))
    .sort((a, b) => b.weight * (1 - b.mastery) - a.weight * (1 - a.mastery));
}

/** Next lesson in a track: first unfinished concept in unit order, or a pending unit challenge. */
export function nextInTrack(s: LearnerState, units: Unit[], track: TrackId): { unit: Unit; concept?: Concept } | null {
  for (const u of units.filter((x) => x.track === track)) {
    const concept = u.concepts.find((c) => !s.concepts[c.id]?.completed);
    if (concept) return { unit: u, concept };
    if (s.crowns[u.id] === undefined && u.boss.length) return { unit: u };
  }
  return null;
}

/** The single best thing to do now, plus up to three alternatives from other tracks. */
export function plan(s: LearnerState, units: Unit[], trackTitle: (t: TrackId) => string, now: number) {
  const items: NextUp[] = [];
  const due = dueQuestions(s, now, 99).length;
  const scripts = dueRehearsals(s, now);
  if (due >= 5) items.push({ kind: 'review', count: due });
  if (scripts.length >= 2) items.push({ kind: 'rehearse', ids: scripts });
  const target = activeTargets(s).find((t) => t.date);
  for (const p of priorityTracks(s, units)) {
    const n = nextInTrack(s, units, p.track);
    if (!n) continue;
    const pct = Math.round(p.mastery * 100);
    const why = target
      ? `${trackTitle(p.track)} is ${Math.round(p.weight * 100)}% of the ${companyOf(target.company).name} loop and you're at ${pct}%.`
      : `${trackTitle(p.track)} is ${Math.round(p.weight * 100)}% of your target loops on average and you're at ${pct}%.`;
    items.push(n.concept ? { kind: 'concept', unit: n.unit, concept: n.concept, why } : { kind: 'boss', unit: n.unit, why });
    if (items.length >= 4) break;
  }
  if (!items.length && due > 0) items.push({ kind: 'review', count: due });
  if (!items.length && scripts.length) items.push({ kind: 'rehearse', ids: scripts });
  return items.length ? items : [{ kind: 'done' } as NextUp];
}

/**
 * Timeline projection for the nearest scheduled interview: remaining lesson minutes in the tracks
 * that loop tests, against the learner's recent pace.
 */
export function projection(s: LearnerState, units: Unit[], now: number) {
  const target = activeTargets(s).find((t) => t.date);
  const recent = dailyMinutes(s, now, 14);
  const pace = recent.reduce((a, d) => a + d.minutes, 0) / 14;
  if (!target?.date) return { target: null, pace, daysLeft: null, minutesLeft: 0, neededPerDay: 0, onTrack: true };
  const weights = companyOf(target.company).weights;
  const minutesLeft = units
    .filter((u) => (weights[u.track] ?? 0) > 0)
    .flatMap((u) => u.concepts)
    .filter((c) => !s.concepts[c.id]?.completed)
    .reduce((a, c) => a + (c.minutes ?? 15), 0);
  const daysLeft = Math.max(0, daysUntil(target.date, now));
  const neededPerDay = daysLeft > 0 ? Math.ceil(minutesLeft / daysLeft) : minutesLeft;
  return { target, pace, daysLeft, minutesLeft, neededPerDay, onTrack: pace >= neededPerDay * 0.9 };
}

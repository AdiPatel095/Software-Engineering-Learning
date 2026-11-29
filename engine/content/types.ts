// Curriculum data model. Content files only use these types (no React), so the
// learner engine, the server and the tests can load the whole curriculum in plain Node.

/** Ways of explaining the same idea. The learner engine learns which ones work for each person. */
export type Lens = 'visual' | 'story' | 'math' | 'example';

export const LENSES: Lens[] = ['visual', 'story', 'math', 'example'];

export const LENS_INFO: Record<Lens, { label: string; short: string; blurb: string }> = {
  visual: { label: 'Diagram', short: 'D', blurb: 'Boxes, arrows and what you would draw on the whiteboard' },
  story: { label: 'Intuition', short: 'I', blurb: 'Analogies and plain-language reasoning' },
  math: { label: 'Precise', short: 'P', blurb: 'Formal definitions, complexity, numbers and exact rules' },
  example: { label: 'Worked example', short: 'W', blurb: 'A concrete problem or scenario, step by step' },
};

/**
 * Kinds of exercise an idea can be learned by. Not a "learning style": the app tries the ways an idea supports
 * and keeps the ones after which ideas held up when they came back later.
 */
export type Way = 'play' | 'call' | 'rebuild' | 'fault' | 'recall' | 'pick' | 'tell';

export const WAYS: Way[] = ['play', 'call', 'rebuild', 'fault', 'recall', 'pick', 'tell'];

export const WAY_INFO: Record<Way, { label: string; noun: string; does: string }> = {
  play: { label: 'Play it', noun: 'playing it', does: 'Work it by hand before it is explained.' },
  call: { label: 'Call it first', noun: 'calling it first', does: 'Say the fewest it can take, then play it.' },
  rebuild: { label: 'Rebuild the code', noun: 'rebuilding the code', does: 'Put the lines of the solution back in order.' },
  fault: { label: 'Find the fault', noun: 'finding the fault', does: 'Judge an answer and say what is wrong with it.' },
  recall: { label: 'Say it from memory', noun: 'saying it from memory', does: 'Answer with nothing to choose from, then compare.' },
  pick: { label: 'Answer questions', noun: 'answering questions', does: 'Choose among options.' },
  tell: { label: 'Tell it back', noun: 'telling it back', does: 'Explain it aloud against the beats of a strong answer.' },
};

/** Top-level areas of interview preparation. */
export type TrackId = 'coding' | 'system-design' | 'behavioral' | 'companies' | 'projects' | 'fundamentals' | 'ml-ai';

export type Track = { id: TrackId; title: string; short: string; blurb: string };

export type Explanation = {
  /** Paragraphs. Keep each one short: two or three sentences. */
  body: string[];
  /** Optional formula or rule in a monospace block (plain text / unicode, no LaTeX). */
  formula?: string;
  /** Optional code or pseudo-code in a monospace block. Keep it under ~25 lines. */
  code?: string;
  /** Optional one-line takeaway shown highlighted at the end. */
  takeaway?: string;
  /** What this lens's code is for, when it is the code the learner rebuilds. */
  task?: Task;
};

/** What a piece of code to rebuild is for: shown above it on the rebuild screen. */
export type Task = {
  /** The problem's short name: "Group anagrams". */
  title: string;
  /** What the code must do, in one or two plain sentences: what goes in, what comes out. Never the technique. */
  problem: string;
  /** One small concrete input, written as the call's arguments. Omitted when the code takes no single input. */
  given?: string;
  /** Exactly what the code gives for `given`; without one, the outcome the code must leave. */
  result: string;
};

/** Interactive labs, implemented in src/labs/. */
export type LabId =
  | 'line-fit' // drag slope/intercept to fit points; MSE readout; options: outlier, MAE vs MSE
  | 'gradient-descent' // step down a 1D loss curve with a learning-rate slider
  | 'decision-boundary' // rotate/shift a linear classifier over 2D points, sigmoid confidence shading
  | 'overfitting' // polynomial degree slider; training vs validation error
  | 'threshold' // classification threshold slider; confusion matrix, precision, recall
  | 'neural-net' // train a tiny network live on 2D data; pick hidden units and activation
  | 'kmeans' // step k-means: assign points, move centroids
  | 'temperature' // softmax temperature over next-token probabilities, sample tokens
  | 'attention'; // tap a word to see what it attends to

export type LabStep = {
  kind: 'lab';
  lab: LabId;
  title: string;
  /** What to try, in one or two sentences. */
  instructions: string;
  /** Lab-specific challenge goal; each lab documents the variants it supports. */
  goal: string;
  /** Lab-specific options (see each lab's `Props['options']`). */
  options?: Record<string, string | number | boolean>;
  /** Shown after the goal is reached. */
  debrief: string;
};

export type Option = {
  text: string;
  correct?: boolean;
  /** Why this option is right or wrong. Shown after answering. Required: the feedback is the lesson. */
  why: string;
};

export type Question = {
  id: string;
  kind: 'choice' | 'multi'; // multi = select all that apply
  /** 1 = recall, 2 = apply, 3 = reason about a new situation. */
  level: 1 | 2 | 3;
  prompt: string;
  /** Optional context block, e.g. code, a design, a report or a results table (monospace). */
  context?: string;
  options: Option[];
};

/** "Brief the agent": the learner makes the design decisions, the app writes the spec a coding agent would get. */
export type BriefStep = {
  kind: 'brief';
  title: string;
  scenario: string;
  decisions: {
    id: string;
    label: string;
    options: { text: string; good: boolean; why: string }[];
  }[];
  /** Template for the generated brief. `{decisionId}` placeholders are replaced with the chosen option text. */
  template: string;
};

/**
 * Say-it-out-loud practice: an interviewer prompt, answered aloud against a timer, then checked
 * against the beats a strong answer hits. Scripts come back on a spaced schedule like questions.
 */
export type Rehearsal = {
  /** Globally unique, e.g. `beh-tmay`. */
  id: string;
  /** What the interviewer says. */
  prompt: string;
  /** Target spoken length in seconds (e.g. 60 for "tell me about yourself", 120-180 for a STAR story). */
  seconds: number;
  /** 3-7 beats a strong answer hits. The learner ticks the ones they hit after speaking. */
  outline: string[];
  /** A model answer / script in the learner's own voice, first person, ready to adapt. */
  model: string;
  /** Common mistakes that cost points with this question. */
  pitfalls?: string[];
  /** Likely follow-up questions from the interviewer. */
  followUps?: string[];
  /** True when the script is built from the resume and the learner should check details are accurate. */
  draft?: boolean;
};

export type Concept = {
  id: string;
  title: string;
  /** One sentence: what you will understand after this. */
  hook: string;
  /** At least `story` and two other lenses. */
  explain: Partial<Record<Lens, Explanation>>;
  /** Optional "predict first" question shown before the explanation (not graded, primes curiosity). */
  predict?: { prompt: string; options: string[]; reveal: string };
  lab?: LabStep;
  brief?: BriefStep;
  /** 3-5 questions across levels; the engine picks which to ask based on mastery. */
  checks: Question[];
  /** Optional spoken practice tied to this concept. */
  rehearse?: Rehearsal[];
  /** Rough minutes for a first pass, shown in the path and used for plan estimates. */
  minutes?: number;
};

export type Unit = {
  id: string;
  track: TrackId;
  title: string;
  /** Two or three letters shown in the unit badge (no emoji), e.g. "DP", "SD". */
  icon: string;
  blurb: string;
  concepts: Concept[];
  /** Unit challenge: harder, mixed questions. Passing it marks the unit as mastered. */
  boss: Question[];
};

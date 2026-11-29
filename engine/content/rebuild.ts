// The rules of "rebuild the code", shared by the web app, the server and the tests (spec
// docs/specs/rebuild-problems.md §3): which code an idea is rebuilt from, what that code is for, which ideas can
// have new problems written, and whether a written problem can be dealt. Pure: no React, no Node APIs.

import type { Concept, Explanation, Task } from './types.ts';

/** A line worth placing: not blank and not just closing brackets or punctuation. */
export const movable = (line: string) => line.trim() !== '' && !/^[\]})\s;,]*$/.test(line.trim());
/** A line that is only a comment: it does not count toward the lines to place. */
export const commentOnly = (line: string) => /^\s*(\/\/|#|--|\/\*|\*)/.test(line);
const statementLike = (line: string) =>
  /[;{})]$/.test(line.replace(/\s*(\/\/|#|--).*$/, '').trimEnd()) || /^\s*(\/\/|#|--|\/\*|\*|@)/.test(line);

/** Code is worth rebuilding when it has lines to move and reads as code, not as a diagram or a table. */
function qualifies(code: string | undefined): code is string {
  if (!code) return false;
  const lines = code.split('\n').filter((l) => l.trim() !== '');
  if (!lines.length) return false;
  return lines.filter((l) => movable(l) && !commentOnly(l)).length >= 5 && lines.filter(statementLike).length >= 0.6 * lines.length;
}

/** The lens whose code is rebuilt: the worked example's, else the precise lens's. */
function rebuildLens(concept: Concept): Explanation | null {
  const example = concept.explain.example;
  if (qualifies(example?.code)) return example!;
  const math = concept.explain.math;
  if (qualifies(math?.code)) return math!;
  return null;
}

/** The code the learner puts back in order: the worked example's, else the precise lens's. Never a diagram's. */
export function rebuildSource(concept: Concept): string | null {
  return rebuildLens(concept)?.code ?? null;
}

// ---------- the task ----------

export const TASK_LIMITS = { title: 40, problem: 240, given: 100, result: 100 } as const;

/** Null when the task is well formed; else what is wrong, in a few words. */
export function checkTask(t: unknown): string | null {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return 'not an object';
  const o = t as Record<string, unknown>;
  for (const field of ['title', 'problem', 'given', 'result'] as const) {
    const v = o[field];
    if (field === 'given') {
      if (v === undefined) continue;
      if (typeof v !== 'string' || v.trim() === '') return 'given is empty';
    } else if (typeof v !== 'string' || v.trim() === '') {
      return `${field} is missing`;
    }
    if ((v as string).trim().length > TASK_LIMITS[field]) return `${field} is too long`;
  }
  return null;
}

/** The task of the code `rebuildSource` returns: the example lens's, else the precise lens's. Null when there is none. */
export function taskOf(concept: Concept): Task | null {
  return rebuildLens(concept)?.task ?? null;
}

// ---------- which ideas get new problems ----------

const METHOD = /^(?:(?:public|private|protected|static|final|synchronized)\s+)*[\w<>\[\],.? ]+\s+\w+\s*\([^)]*\)\s*(?:throws [\w., ]+)?\s*\{$/;
const CLASS = /^(?:(?:public|final|abstract)\s+)*class\s+\w+[^{]*\{$/;

/** A line with any trailing `// ...` comment and surrounding spaces removed. */
const bare = (line: string) => line.replace(/\s*\/\/.*$/, '').trim();
const opensCode = (line: string) => METHOD.test(bare(line)) || CLASS.test(bare(line));

/** New problems can be written for this idea: coding track, and its code opens with a method or a class. */
export function writes(concept: Concept, track: string): boolean {
  if (track !== 'coding') return false;
  const source = rebuildSource(concept);
  if (source === null) return false;
  const first = source.split('\n').find((l) => l.trim() !== '' && !commentOnly(l));
  return first !== undefined && opensCode(first);
}

// ---------- a written problem ----------

export type Problem = { title: string; problem: string; given: string; result: string; code: string };

/** Curly brackets balance outside string and character literals, and the count never goes below zero. */
function balanced(code: string): boolean {
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote || ch === '\n') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth < 0) return false;
  }
  return depth === 0;
}

/** The problem when it is well formed and its code can be dealt as a puzzle; else null. Never throws. */
export function checkProblem(p: unknown): Problem | null {
  try {
    if (checkTask(p) !== null) return null;
    const o = p as Record<string, unknown>;
    if (typeof o.given !== 'string' || typeof o.code !== 'string') return null;
    if (o.code.includes('\t')) return null;
    const lines = o.code.split('\n').map((l) => l.trimEnd());
    while (lines.length && lines[0] === '') lines.shift();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    if (lines.length < 6 || lines.length > 20) return null;
    if (lines.some((l) => l.trim() === '' || l.length > 80 || commentOnly(l))) return null;
    if (!opensCode(lines[0])) return null;
    if (lines.filter(movable).length < 6) return null;
    const code = lines.join('\n');
    if (!balanced(code)) return null;
    return {
      title: (o.title as string).trim(),
      problem: (o.problem as string).trim(),
      given: o.given.trim(),
      result: (o.result as string).trim(),
      code,
    };
  } catch {
    return null;
  }
}

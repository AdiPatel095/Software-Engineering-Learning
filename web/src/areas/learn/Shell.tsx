// What every session of a way is shown in: the questions screen's head and rod, the item or the result below.
// The result says how it went and, for an idea inside a stated gap, whether this way proved it.

import { createElement, Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { starsFor, WAY_INFO, type Concept, type Unit, type Way } from '../../core/engine.ts';
import type { Grade, Mark } from '../../core/grading.ts';
import { feel, still } from '../../ui/feel.ts';
import { percent } from '../../ui/format.ts';
import { Bead, Code, Icon, Marks, Press } from '../../ui/kit.tsx';

css('areas/play/play.css');
css('areas/learn/learn.css');

export type BeadState = 'here' | 'right' | 'part' | 'wrong' | undefined;
export type Result = { score: number; line: string };

/** What the result's figure counts, by way. */
const COUNTS: Partial<Record<Way, string>> = {
  recall: 'said from memory',
  fault: 'judged right',
  rebuild: 'placed at the first try',
};

/** The line under the result: whether the way proved the idea, else whether it held. */
export function resultLine(score: number, proofWay: Way | null, way: Way) {
  if (proofWay === way) return score >= 0.8 ? 'Proved. It counts as yours.' : 'Not yet at the 80% that proves it.';
  return score >= 0.6 ? 'It held.' : 'It did not hold yet.';
}

type Props = {
  concept: Concept;
  unit: Unit;
  way: Way;
  beads: BeadState[];
  result: Result | null;
  onLeave: () => void;
  onAgain: () => void;
  children: ReactNode;
};

export function Shell({ concept, unit, way, beads, result, onLeave, onAgain, children }: Props) {
  return (
    <div className="learn" data-way={way}>
      <div className="checks" data-track={unit.track}>
        <header className="checks__head">
          <button type="button" className="key" onClick={onLeave} aria-label="Leave" data-act="leave">
            <Icon name="back" />
          </button>
          <div className="learn__name">
            <h1 className="t-head">{concept.title}</h1>
            <p className="t-label">{WAY_INFO[way].label}</p>
          </div>
        </header>
        <div className="checks__rod" style={{ '--n': beads.length } as CSSProperties}>
          {beads.map((state, i) => (
            <i key={i} className="checks__bead" data-state={result && state === 'here' ? undefined : state} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
        {result ? (
          <div className="checks__body">
            <Marks n={starsFor(result.score)} />
            <p className="t-display">{percent(result.score)}</p>
            <p className="t-label">{COUNTS[way]}</p>
            <p className="t-quiet">{result.line}</p>
            <div className="checks__keys">
              <Press kind="hue" data-act="done" onClick={onLeave}>Done</Press>
              <Press kind="quiet" icon="again" data-act="again" onClick={onAgain}>Again</Press>
            </div>
          </div>
        ) : (
          <div className="checks__body">{children}</div>
        )}
      </div>
    </div>
  );
}

/** A question as asked: its prompt and, when it has one, its context. */
export function Prompt({ prompt, context }: { prompt: string; context?: string }) {
  return (
    <>
      <p className="checks__prompt selectable">{prompt}</p>
      {context && <Code>{context}</Code>}
    </>
  );
}

/** A captioned field to answer in, typed or said aloud, and the keys that have it checked or say it was said aloud. */
export function Answer({ caption, placeholder, text, onText, onCompare, autoFocus }: { caption: string; placeholder: string; text: string; onText: (t: string) => void; onCompare: (typed: boolean) => void; autoFocus: boolean }) {
  const typed = text.trim() !== '';
  return (
    <>
      <label className="field">
        <span>{caption}</span>
        <textarea
          className="input learn__answer"
          rows={4}
          placeholder={placeholder}
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && typed) {
              e.preventDefault();
              onCompare(true);
            }
          }}
        />
      </label>
      <div className="checks__keys">
        <Press kind="hue" data-act="check" disabled={!typed} onClick={() => onCompare(true)}>Check</Press>
        <Press kind="quiet" data-act="aloud" onClick={() => onCompare(false)}>I said it aloud</Press>
      </div>
    </>
  );
}

/** Where a typed answer's grade stands: being checked, graded, or not checked. */
export type Grading = { state: 'checking' } | { state: 'graded'; tone: 'right' | 'part' | 'wrong'; word: string; note: string } | { state: 'failed' };

/** The word and the tone each mark is shown with. */
const VERDICT: Record<Mark, { word: string; tone: 'right' | 'part' | 'wrong' }> = {
  had: { word: 'Had it.', tone: 'right' },
  partly: { word: 'Partly.', tone: 'part' },
  missed: { word: 'Missed it.', tone: 'wrong' },
  caught: { word: 'Caught it.', tone: 'right' },
  spotted: { word: 'Missed the reason.', tone: 'part' },
};

/** A grade as the region shows it. */
export const gradedOf = (g: Grade): Grading => ({ state: 'graded', ...VERDICT[g.mark], note: g.note });

/** The sound a grade makes when it appears: a bead for a mark had, a clack for one partly had, a thud else. */
export function feelGrade(g: Grade, index: number, n: number) {
  const tone = VERDICT[g.mark].tone;
  if (tone === 'right') feel.bead(index, n);
  else if (tone === 'part') feel.clack();
  else feel.thud();
}

/** The grade region: the waiting line, then the mark and the note, or the line that says to mark it yourself. */
export function Graded({ grading, waiting }: { grading: Grading; waiting: string }): JSX.Element {
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grading.state === 'checking') return;
    region.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  }, [grading.state]);
  return (
    <div ref={region} className="learn__grade" role="status" aria-live="polite">
      {grading.state === 'checking' && (
        <p className="learn__wait t-label">
          <Bead d={0.875} state="unknown" />
          {waiting}
        </p>
      )}
      {grading.state === 'graded' && (
        <>
          <p className="learn__verdict" data-state={grading.tone}>{grading.word}</p>
          {grading.note && <p className="t-quiet selectable">{grading.note}</p>}
        </>
      )}
      {grading.state === 'failed' && <p className="t-quiet">Could not check this one. Mark it yourself.</p>}
    </div>
  );
}

/** A captioned block of what was said or what a strong answer holds. */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="learn__block">
      <h2 className="t-label">{title}</h2>
      {children}
    </section>
  );
}

/** What the learner typed, kept as they wrote it. */
export function YouSaid({ text }: { text: string }) {
  if (!text.trim()) return null;
  return (
    <Block title="You said">
      <p className="selectable" style={{ whiteSpace: 'pre-wrap' }}>
        {text}
      </p>
    </Block>
  );
}

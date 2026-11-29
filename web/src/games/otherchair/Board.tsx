// The other chair, the board: the question, and under it the answer as a string of sentence beads. A tap on
// a sentence gives it a note, a second tap a flag, a third clears it. "Compare" lays the bar raiser's bead
// beside each of the player's, one sentence at a time, with what the bar raiser's pad says; a sentence the
// two pads mark differently costs a bead. Once the pad is closed the board keeps only the pad lines.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { cx, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { differs, notes, start, tap, type Mark } from './logic.ts';

css('games/otherchair/otherchair.css');

const SAYS: Record<Mark, string> = { none: 'no mark', note: 'a note', flag: 'a flag' };

/** A mark as a bead: hollow for nothing, the track's color for a note, hot for a flag. */
function MarkBead({ mark, className }: { mark: Mark; className?: string }) {
  return <i className={cx('bead oc__bead', className)} data-mark={mark} data-state={mark === 'none' ? 'seat' : mark === 'flag' ? 'hot' : undefined} aria-hidden />;
}

export default function Board({ level }: BoardProps<Setup>) {
  const { rubric, question, sheet, answer } = level.setup;
  const n = answer.length;
  const run = useRun();
  const [marks, setMarks] = useState<Mark[]>(() => start(n));
  /** How many sentences the bar raiser's pad has been laid beside, once the pads are compared. */
  const [shown, setShown] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const comparing = shown !== null;
  const compared = shown === n;
  const off = differs(marks, answer);
  const count = notes(marks);

  function mark(i: number) {
    if (run.over || comparing) return;
    const after = tap(marks, i);
    setMarks(after);
    if (after[i] === 'note') feel.bead(i, n);
    else if (after[i] === 'flag') feel.clack();
    else feel.bead();
  }

  function compare() {
    if (run.over || comparing) return;
    setShown(0);
    answer.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => {
          setShown(i + 1);
          if (off[i]) {
            run.spend();
            feel.thud();
          } else feel.bead(i, n);
        }, 260 + i * 190),
      );
    });
  }

  return (
    <div className="oc" data-phase={run.over ? 'over' : comparing ? 'compare' : 'mark'} style={{ '--n': n } as CSSProperties}>
      <header className="oc__top">
        <p className="oc__rubric">
          <span className="t-label">{rubric}</span>
          <span className="oc__legend t-label" aria-hidden>
            <span><MarkBead mark="note" /> note</span>
            <span><MarkBead mark="flag" /> flag</span>
          </span>
        </p>
        <h2 className="oc__ask">{question}</h2>
        {sheet && <p className="oc__sheet t-label">{sheet}</p>}
      </header>

      <div className="oc__scroll">
        {comparing && (
          <p className="oc__cols t-label" aria-hidden>
            <span>you</span>
            <span>bar raiser</span>
          </p>
        )}
        <ol className="oc__string">
          {answer.map((s, i) => {
            const laid = comparing && i < shown;
            return (
              <li key={i}>
                <button
                  type="button"
                  className="oc__s"
                  data-laid={laid ? '' : undefined}
                  data-off={laid && off[i] ? '' : undefined}
                  onClick={() => mark(i)}
                  aria-label={`${s.text} Your pad: ${SAYS[marks[i]]}.${laid ? ` The bar raiser's pad: ${SAYS[s.mark]}.` : ''}`}
                >
                  <span className="oc__beads">
                    <MarkBead mark={marks[i]} />
                    {laid && <MarkBead mark={s.mark} className="oc__theirs" />}
                  </span>
                  <span className="oc__words">
                    <span className="oc__text">{s.text}</span>
                    {laid && <span className="oc__pad">{s.pad}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <footer className="oc__foot">
        <Readout value={count} label={count === 1 ? 'note on the pad' : 'notes on the pad'} />
        {compared ? (
          <Press kind="hue" onClick={() => run.solve()}>Close the pad</Press>
        ) : (
          <Press kind="hue" onClick={compare} disabled={comparing || marks.every((m) => m === 'none')}>Compare</Press>
        )}
      </footer>
    </div>
  );
}

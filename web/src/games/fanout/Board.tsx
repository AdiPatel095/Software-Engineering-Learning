// Fan out, the board: one row per author, their numbers and the ways a post can travel. Choose a way for each,
// then run the day: the authors are counted one after another and the figure rolls up with the work done.

import { createElement, Fragment, useEffect, useRef, useState, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { bestCost, bestWay, costOf, describe, isRight, num, verdict, WAY_LABEL, waysOf, wrongCalls, type Setup, type Way } from './logic.ts';

css('games/fanout/fanout.css');

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  const { authors } = setup;
  const ways = waysOf(setup);
  const n = authors.length;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;

  const [plan, setPlan] = useState<Way[]>(() => authors.map(() => setup.start));
  /** How many authors have been counted; null before the run. */
  const [counted, setCounted] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  // Once the result panel has taken its share of the well, the first author sent the dear way is brought into view.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!run.over) return;
    const t = window.setTimeout(() => stage.current?.querySelector('[data-wrong]')?.closest('.fanout__row')?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }), 450);
    return () => clearTimeout(t);
  }, [run.over]);

  const open = counted === null && !run.over;
  const work = counted === null ? 0 : authors.slice(0, counted).reduce((s, a, i) => s + costOf(a, plan[i]), 0);
  const wrong = wrongCalls(setup, plan);

  function choose(i: number, way: Way) {
    if (!open || plan[i] === way) return;
    setPlan((p) => p.map((w, k) => (k === i ? way : w)));
    feel.bead(ways.indexOf(way), ways.length);
  }

  function key(i: number, e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const k = ways.indexOf(plan[i]);
    const next = ways[(k + (e.key === 'ArrowRight' ? 1 : ways.length - 1)) % ways.length];
    choose(i, next);
    const row = e.currentTarget as HTMLElement;
    requestAnimationFrame(() => row.querySelector<HTMLButtonElement>(`[data-way="${next}"]`)?.focus());
  }

  function runDay() {
    if (!open) return;
    const sound = (i: number) => (isRight(authors[i], plan[i], ways) ? feel.bead(i, n) : feel.thud());
    if (still()) {
      setCounted(n);
      authors.forEach((_, i) => sound(i));
      later(800, () => runNow.current.solve(wrong));
      return;
    }
    setCounted(0);
    authors.forEach((_, i) =>
      later(450 * (i + 1), () => {
        setCounted(i + 1);
        sound(i);
      }),
    );
    later(450 * n + 800, () => runNow.current.solve(wrong));
  }

  const finished = counted === n;
  return (
    <div className="fanout">
      <div className="fanout__head">
        <Readout value={work} label="writes and fetches" />
        <p className="fanout__status t-label" aria-live="polite">{finished ? verdict(wrong) : ''}</p>
      </div>

      <div className="fanout__stage" ref={stage}>
        <div className="fanout__rows">
          {authors.map((a, i) => {
            const shown = counted !== null && i < counted;
            const right = isRight(a, plan[i], ways);
            return (
              <div key={a.name} className="fanout__row" onKeyDown={(e) => key(i, e)}>
                <div className="fanout__line">
                  <Bead d={2.25} t={n > 1 ? i / (n - 1) : 0} label={`author ${a.name}`}>{a.name}</Bead>
                  <span className="t-label fanout__facts">{describe(a, setup.offerActive)}</span>
                  {shown && <span className="t-figure fanout__cost" data-wrong={right ? undefined : ''}>{num(costOf(a, plan[i]))}</span>}
                </div>
                <div className="fanout__ways" style={{ gridTemplateColumns: `repeat(${ways.length}, minmax(0, 1fr))` }}>
                  {ways.map((w) => {
                    const on = plan[i] === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        className="fanout__way"
                        data-way={w}
                        data-on={on ? '' : undefined}
                        data-wrong={on && shown && !right ? '' : undefined}
                        aria-pressed={on}
                        aria-label={`${a.name}: ${WAY_LABEL[w]}`}
                        disabled={!open}
                        onClick={() => choose(i, w)}
                      >
                        {WAY_LABEL[w]}
                      </button>
                    );
                  })}
                </div>
                {shown && !right && (
                  <span className="t-label fanout__better">
                    {WAY_LABEL[bestWay(a, ways)]} would cost {num(bestCost(a, ways))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="fanout__actions">
        <Press kind="hue" data-act="run" disabled={!open} onClick={runDay}>
          Run the day
        </Press>
      </div>
    </div>
  );
}

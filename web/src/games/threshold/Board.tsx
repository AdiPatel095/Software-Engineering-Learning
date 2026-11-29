// Where to cut, the board: the cases sit on one rod in order of score, colored by what they really are.
// Sliding the cut opens the rod: everything to its right is flagged. Below, the four counts are beads on
// four short rods, and precision, recall and accuracy read live above.

import { createElement, Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, Roll } from '../../ui/kit.tsx';
import { useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { accuracy, bestCuts, counts, f1, precision, recall } from './logic.ts';

css('games/threshold/threshold.css');

const percent = (n: number) => `${n}%`;
const hundredths = (n: number) => (n / 100).toFixed(2);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function Count({ label, value, total, tone }: { label: string; value: number; total: number; tone: 'real' | 'rest' | 'hot' }) {
  return (
    <div className="th__count" data-tone={tone}>
      <span className="t-label">{label}</span>
      <Roll value={value} className="t-figure" />
      <span className="th__tally" style={{ '--n': total } as CSSProperties} aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} data-on={i < value ? '' : undefined} style={{ '--i': i } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  const { cases, goal, words } = level.setup;
  const n = cases.length;
  const run = useRun();
  /** How many cases, from the lowest score up, are left alone. It starts with nothing flagged. */
  const [cut, setCut] = useState(n);
  const [kept, setKept] = useState(false);
  const rod = useRef<HTMLDivElement | null>(null);
  const cutRef = useRef(cut);
  cutRef.current = cut;

  const c = counts(cases, cut);
  const real = c.tp + c.fn;
  const locked = run.over || kept;
  const best = bestCuts(cases, goal);
  const nearest = best.reduce((a, b) => (Math.abs(b - cut) < Math.abs(a - cut) ? b : a));

  function move(to: number) {
    const next = clamp(to, 0, n);
    if (locked || next === cutRef.current) return;
    cutRef.current = next;
    setCut(next);
    feel.bead(n - next, n + 1);
  }

  function place(e: PointerEvent<HTMLDivElement>) {
    const box = rod.current?.getBoundingClientRect();
    if (!box) return;
    const gap = parseFloat(getComputedStyle(rod.current!).getPropertyValue('--gap')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    move(Math.round(((e.clientX - box.left - gap / 2) / (box.width - gap)) * n));
  }

  function keep() {
    if (locked) return;
    setKept(true);
    feel.clack();
    setTimeout(() => run.solve(Math.abs(nearest - cut)), 700);
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') move(cut - 1);
    else if (e.key === 'ArrowRight') move(cut + 1);
    else if (e.key === 'Enter') keep();
    else return;
    e.preventDefault();
  }

  const stats = [
    { label: 'precision', value: Math.round(precision(c) * 100), format: percent },
    { label: 'recall', value: Math.round(recall(c) * 100), format: percent },
    { label: 'accuracy', value: Math.round(accuracy(c) * 100), format: percent },
    ...(goal.kind === 'f1' ? [{ label: 'F1', value: Math.round(f1(c) * 100), format: hundredths }] : []),
  ];

  return (
    <div className="th" data-over={locked ? '' : undefined} tabIndex={0} onKeyDown={key}>
      <div className="th__stats">
        {stats.map((s) => (
          <p key={s.label} className="th__stat">
            <Roll value={s.value} format={s.format} className="t-figure" />
            <span className="t-label">{s.label}</span>
          </p>
        ))}
      </div>

      <div className="th__field">
        <p className="th__ends t-label">
          <span>{cut} not flagged</span>
          <span>{n - cut} flagged</span>
        </p>
        <div
          className="th__rod"
          ref={rod}
          style={{ '--n': n, '--cut': cut, '--best': nearest } as CSSProperties}
          onPointerDown={(e) => {
            if (locked) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            place(e);
          }}
          onPointerMove={(e) => e.buttons > 0 && !locked && place(e)}
        >
          {cases.map((k, i) => (
            <i key={i} className="th__case" data-real={k.label ? '' : undefined} data-flag={i >= cut ? '' : undefined} style={{ '--i': i } as CSSProperties} />
          ))}
          {kept && nearest !== cut && <span className="th__best" />}
          <span className="th__cut">
            <i className="bead" data-state="unknown" />
          </span>
        </div>
        <p className="th__ends t-label">
          <span>low score</span>
          {kept && <span>{nearest === cut ? 'this is the best cut' : 'the best cut is marked'}</span>}
          <span>high score</span>
        </p>
      </div>

      <div className="th__counts">
        <Count label={words.caught} value={c.tp} total={real} tone="real" />
        <Count label={words.missed} value={c.fn} total={real} tone="hot" />
        <Count label={words.alarms} value={c.fp} total={n - real} tone="hot" />
        <Count label={words.spared} value={c.tn} total={n - real} tone="rest" />
      </div>

      <div className="th__keys">
        <Press kind="quiet" onClick={() => move(cut - 1)} aria-label="Move the cut one case left" disabled={cut <= 0}>-</Press>
        <Press kind="hue" onClick={keep} disabled={kept}>Cut here</Press>
        <Press kind="quiet" onClick={() => move(cut + 1)} aria-label="Move the cut one case right" disabled={cut >= n}>+</Press>
      </div>
    </div>
  );
}

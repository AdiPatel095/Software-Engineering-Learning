// Napkin, the board: every factor of the estimate is a rod. The bead on the left picks its leading digit
// (1, 2 or 5); on the right, every bead slid over is one zero. The figure above is the product of the whole
// chain, live, in its unit, so sliding one more zero is seen to turn GB into TB.

import { createElement, Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { DIGITS, doublings, estimate, ratio, reference, say, sensible, show, valueOf, ZEROS, type Dial } from './logic.ts';

css('games/napkin/napkin.css');

/** A rod of zeros: slide the gap along it. Every bead left of the gap is one zero on the factor. */
function Zeros({ value, onChange, label, locked }: { value: number; onChange: (zeros: number) => void; label: string; locked: boolean }) {
  const rod = useRef<HTMLDivElement>(null);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = rod.current!.getBoundingClientRect();
    return Math.max(0, Math.min(ZEROS, Math.round(((e.clientX - box.left) / box.width) * (ZEROS + 2) - 1)));
  };
  const set = (zeros: number) => {
    if (!locked && zeros !== value) onChange(zeros);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') set(Math.min(ZEROS, value + 1));
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') set(Math.max(0, value - 1));
    else return;
    e.preventDefault();
  };
  return (
    <div
      className="nk__zeros"
      ref={rod}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={ZEROS}
      aria-valuenow={value}
      style={{ '--n': ZEROS } as CSSProperties}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(at(e));
      }}
      onPointerMove={(e) => e.buttons > 0 && set(at(e))}
      onKeyDown={key}
    >
      {Array.from({ length: ZEROS }, (_, i) => (
        <i key={i} className="nk__zero" data-in={i < value ? '' : undefined} style={{ '--i': i } as CSSProperties} />
      ))}
    </div>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  const { factors, unit, what } = level.setup;
  const run = useRun();
  const [dials, setDials] = useState<Dial[]>(() => factors.map(() => ({ digit: 1, zeros: 0 })));
  const [verdict, setVerdict] = useState<{ text: string; hot: boolean } | null>(null);

  const est = estimate(factors, dials);
  const ref = reference(factors);
  const locked = run.over || verdict !== null;

  function turn(i: number, next: Partial<Dial>) {
    if (locked) return;
    setDials(dials.map((d, k) => (k === i ? { ...d, ...next } : d)));
    feel.bead(next.zeros ?? DIGITS.indexOf(next.digit ?? 1) * 3, ZEROS + 1);
  }

  function commit() {
    if (locked) return;
    const cost = doublings(est, ref);
    const times = ratio(est, ref);
    const off = `${times >= 10 ? Math.round(times).toLocaleString('en-US') : times.toFixed(1)} times too ${est > ref ? 'high' : 'low'}`;
    setVerdict({ text: cost === 0 ? `The reference is ${show(ref, unit)}: yours is within a factor of two` : `The reference is ${show(ref, unit)}: yours is ${off}`, hot: cost > 0 });
    if (cost === 0) feel.run(factors.length);
    else feel.thud();
    setTimeout(() => run.solve(cost), 1100);
  }

  return (
    <div className="nk" data-done={verdict ? '' : undefined}>
      <Readout value={est} format={(v) => show(v, unit)} label={what} />

      <ol className="nk__chain">
        {factors.map((f, i) => {
          const off = verdict !== null && !sensible(f, dials[i]);
          return (
            <li key={f.name} className="nk__factor" data-off={off ? '' : undefined}>
              <p className="nk__cap">
                <span className="nk__op" aria-hidden>{f.divide ? '÷' : i === 0 ? '' : '×'}</span>
                <span className="nk__name">{f.name}</span>
                <b className="t-figure">{say(valueOf(dials[i]))}</b>
              </p>
              {off && <p className="nk__range">sensible: {f.range[0] === f.range[1] ? say(f.range[0]) : `${say(f.range[0])} to ${say(f.range[1])}`}</p>}
              <div className="nk__rods" data-locked={locked ? '' : undefined}>
                <Pick label={`Leading digit of ${f.name}`} value={String(dials[i].digit)} onChange={(id) => turn(i, { digit: Number(id) as Dial['digit'] })} options={DIGITS.map((d) => ({ id: String(d), label: String(d) }))} />
                <Zeros value={dials[i].zeros} onChange={(zeros) => turn(i, { zeros })} label={`Zeros on ${f.name}`} locked={locked} />
              </div>
            </li>
          );
        })}
      </ol>

      {verdict ? (
        <p className="nk__said" data-hot={verdict.hot ? '' : undefined}>{verdict.text}</p>
      ) : (
        <div className="nk__foot">
          <dl className="nk__facts">
            <div><dt>a day</dt><dd>about 100,000 seconds</dd></div>
            <div><dt>a million a day</dt><dd>about 12 a second</dd></div>
            <div><dt>KB, MB, GB, TB</dt><dd>3, 6, 9, 12 zeros of bytes</dd></div>
          </dl>
          <Press kind="hue" onClick={commit}>That is my estimate</Press>
        </div>
      )}
    </div>
  );
}

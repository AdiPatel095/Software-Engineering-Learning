// Halve, the board: the rod is what is left of the row. Slide the bead to a place and look; what the look
// rules out falls off the rod and the rest stretches to fill it, so every look is seen to halve the row
// (or not). The figure counts the places the answer can still be.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { left, look, start, type Says } from './logic.ts';

css('games/halve/halve.css');

const num = (v: number) => Math.round(v).toLocaleString('en-US');
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export default function Board({ level }: BoardProps<Setup>) {
  const { n, mode, press, before, after } = level.setup;
  const run = useRun();
  const [s, setS] = useState(() => start(n, mode));
  const [at, setAt] = useState(1);
  /** What the rod shows, from place `a` to place `b`. It glides to what is left after each look. */
  const [view, setView] = useState({ a: 1, b: n });
  const [said, setSaid] = useState<{ says: Says; learned: boolean } | null>(null);
  const busy = useRef(false);
  const frame = useRef(0);
  const [rod, size] = useSize<HTMLDivElement>();

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const span = Math.max(1e-9, view.b - view.a);
  const x = (place: number) => (view.b === view.a ? 0.5 : (place - view.a) / span);
  const word = (says: Says) => (says === 'good' ? (before ?? 'good') : says === 'bad' ? (after ?? 'bad') : says);

  function glide(to: { a: number; b: number }) {
    cancelAnimationFrame(frame.current);
    if (still()) {
      setView(to);
      return;
    }
    const from = view;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 560);
      const e = 1 - (1 - k) ** 3;
      setView({ a: from.a + (to.a - from.a) * e, b: from.b + (to.b - from.b) * e });
      if (k < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function place(e: PointerEvent<HTMLDivElement>) {
    if (run.over || busy.current || s.found !== null || !size.width) return;
    const box = e.currentTarget.getBoundingClientRect();
    const next = clamp(Math.round(view.a + ((e.clientX - box.left) / box.width) * (view.b - view.a)), s.lo, s.hi);
    if (next !== at) {
      setAt(next);
      feel.bead();
    }
  }

  function doLook() {
    if (run.over || busy.current || s.found !== null) return;
    const r = look(s, at);
    busy.current = true;
    run.spend();
    setSaid({ says: r.says, learned: r.learned });
    if (r.learned) feel.clack();
    else feel.thud();
    setTimeout(() => {
      busy.current = false;
      setSaid(null);
      setS(r.state);
      setAt(clamp(at, r.state.lo, r.state.hi));
      glide({ a: r.state.lo, b: r.state.hi });
      if (r.state.found !== null) setTimeout(() => run.solve(), 900);
    }, 820);
  }

  function key(e: KeyboardEvent) {
    const by = e.shiftKey ? Math.max(1, Math.round(left(s) / 10)) : 1;
    if (e.key === 'ArrowLeft') setAt((v) => clamp(v - by, s.lo, s.hi));
    else if (e.key === 'ArrowRight') setAt((v) => clamp(v + by, s.lo, s.hi));
    else if (e.key === 'Enter') doLook();
    else return;
    e.preventDefault();
  }

  const remaining = left(s);
  const seats = view.b - view.a <= 40 ? Array.from({ length: Math.floor(view.b) - Math.ceil(view.a) + 1 }, (_, i) => Math.ceil(view.a) + i) : [];

  return (
    <div className="hv" tabIndex={0} onKeyDown={key}>
      <Readout value={s.found !== null ? 1 : remaining} label={s.found !== null ? `found: ${num(s.found)}` : level.setup.left} format={num} />

      <div className="hv__field">
        <div
          className="hv__rod"
          ref={rod}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            place(e);
          }}
          onPointerMove={(e) => e.buttons > 0 && place(e)}
        >
          {seats.map((p) => (
            <i key={p} className="hv__seat" style={{ '--x': x(p) } as CSSProperties} />
          ))}
          <span className="hv__probe" data-said={said ? (said.learned ? 'yes' : 'no') : undefined} style={{ '--x': clamp(x(at), 0, 1) } as CSSProperties}>
            <span className="hv__at t-figure">{said ? word(said.says) : num(at)}</span>
            <span className="bead" data-state="unknown" />
          </span>
        </div>
        <p className="hv__ends t-label">
          <span>{num(view.a)}</span>
          <span>{num(view.b)}</span>
        </p>
        {/* The whole row, with what is left lit. */}
        <div className="hv__row" style={{ '--from': (s.lo - 1) / n, '--to': s.hi / n } as CSSProperties} aria-hidden>
          <i />
        </div>
      </div>

      <div className="hv__keys">
        <Press kind="quiet" onClick={() => setAt((v) => clamp(v - 1, s.lo, s.hi))} aria-label="One place left" disabled={at <= s.lo}>-</Press>
        <Press kind="hue" onClick={doLook} disabled={s.found !== null}>
          {press} {num(at)}
        </Press>
        <Press kind="quiet" onClick={() => setAt((v) => clamp(v + 1, s.lo, s.hi))} aria-label="One place right" disabled={at >= s.hi}>+</Press>
      </div>
    </div>
  );
}

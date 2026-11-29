// Downhill in fog, the board: the curve is hidden. The bead stands on it, with the slope it is told drawn
// through it; the empty seat on the rod below is where a step of the chosen size would land. Each place
// the bead has stood shows the piece of curve under it. The figure is the slope reading.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { begin, domain, flatElsewhere, height, landing, lowest, RATES, reading, reseat, settled, step, type State } from './logic.ts';

css('games/downhill/downhill.css');

const signed = (hundredths: number) => (hundredths === 0 ? '0.00' : `${hundredths < 0 ? '−' : ''}${(Math.abs(hundredths) / 100).toFixed(2)}`);
const OPTIONS = RATES.map((r) => ({ id: String(r), label: String(r) }));

export default function Board({ level }: BoardProps<Setup>) {
  const curve = level.setup;
  const run = useRun();
  const [s, setS] = useState<State>(() => begin(curve));
  const [rate, setRate] = useState(curve.rate);
  /** Where the bead has stood, in order. A fresh start from a seat opens a new stretch. */
  const [trail, setTrail] = useState<number[][]>(() => [[curve.start]]);
  const [solved, setSolved] = useState(false);
  const [walled, setWalled] = useState(false);
  const busy = useRef(false);
  const [plot, size] = useSize<HTMLDivElement>();

  const [lo, hi] = domain(curve);
  const floor = height(curve, lowest(curve));
  const top = Math.max(height(curve, lo), height(curve, hi));
  /** Curve coordinates to the plot's 0-100 box. */
  const px = (w: number) => ((w - lo) / (hi - lo)) * 100;
  const py = (h: number) => 84 - ((h - floor) / (top - floor)) * 76;
  const path = (from: number, to: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
      .map((w) => `${px(w).toFixed(2)},${py(height(curve, w)).toFixed(2)}`)
      .join(' ');
  const whole = useMemo(() => path(lo, hi, 160), [curve]);
  const reach = (hi - lo) * 0.04;

  const told = reading(curve, s);
  const next = landing(curve, s, RATES[rate]);
  const over = run.over || solved;
  // The slope as an angle on the screen: the plot is not square, so a slope of 1 is not 45 degrees.
  const angle = size.width ? Math.atan((-told * ((size.height * 0.76) / (top - floor))) / (size.width / (hi - lo))) : 0;

  function arrive(to: State, from: State, stepped: boolean) {
    busy.current = true;
    run.spend();
    setS(to);
    setTrail((t) => (stepped ? [...t.slice(0, -1), [...t[t.length - 1], to.w]] : [...t, [to.w]]));
    const hitWall = stepped && (to.w === lo || to.w === hi);
    setWalled(hitWall);
    if (hitWall || height(curve, to.w) > height(curve, from.w) + 1e-9) setTimeout(() => feel.thud(), 300);
    const done = stepped && settled(curve, from, to);
    if (done) {
      setSolved(true);
      setTimeout(() => run.solve(), 1100);
    }
    setTimeout(() => (busy.current = false), 440);
  }

  function doStep() {
    if (over || busy.current) return;
    arrive(step(curve, s, RATES[rate]), s, true);
  }

  function sit(seat: number) {
    if (over || busy.current || seat === s.w) return;
    arrive(reseat(s, seat), s, false);
  }

  function choose(to: number) {
    if (over || to === rate || to < 0 || to >= RATES.length) return;
    setRate(to);
    feel.bead(to, RATES.length);
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') choose(rate - 1);
    else if (e.key === 'ArrowRight') choose(rate + 1);
    else if (e.key === 'Enter') doStep();
    else return;
    e.preventDefault();
  }

  const label = solved
    ? 'slope here: at rest at the lowest point'
    : curve.noise
      ? `slope here, give or take ${curve.noise}`
      : walled
        ? 'slope here, against the wall'
        : flatElsewhere(curve, s.w)
          ? 'slope here: flat, but not the lowest point'
          : 'slope here';

  return (
    <div className="dh" data-over={over ? '' : undefined} tabIndex={0} onKeyDown={key}>
      <Readout value={Math.round(told * 100)} format={signed} label={label} />

      <div className="dh__plot" ref={plot}>
        <svg className="dh__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <polyline className="dh__whole" data-on={over ? '' : undefined} points={whole} />
          {trail.map((stretch, i) => (
            <polyline key={`hops${i}`} className="dh__hops" points={stretch.map((w) => `${px(w)},${py(height(curve, w))}`).join(' ')} />
          ))}
          {trail.flat().map((w, i) => (
            <polyline key={`seen${i}`} className="dh__seen" points={path(Math.max(lo, w - reach), Math.min(hi, w + reach), 12)} />
          ))}
        </svg>

        <span className="dh__ground" />
        {curve.seats.map((seat) => (
          <button key={seat} type="button" className="bead dh__seat" data-state="seat" data-here={seat === s.w ? '' : undefined} style={{ '--x': px(seat) } as CSSProperties} onClick={() => sit(seat)} aria-label={`Set the bead down at ${seat}`} />
        ))}
        {!over && <i className="bead dh__landing" data-state="seat" style={{ '--x': px(next) } as CSSProperties} />}

        <span className="dh__at" style={{ '--x': px(s.w), '--y': py(height(curve, s.w)) } as CSSProperties}>
          <i className="dh__drop" />
          <i className="dh__slope" style={{ rotate: `${angle}rad` }} />
          <i className="bead dh__bead" />
        </span>
      </div>

      <div className="dh__rate">
        <p className="t-label">step size</p>
        <Pick options={OPTIONS} value={String(RATES[rate])} onChange={(id) => choose(RATES.indexOf(Number(id)))} label="Step size" />
      </div>

      <div className="dh__keys">
        <Press kind="hue" onClick={doStep} disabled={over}>Step</Press>
      </div>
    </div>
  );
}

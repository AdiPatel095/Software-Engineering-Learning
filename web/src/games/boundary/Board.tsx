// Draw the line, the board: two colors of points and a line held by two beads. The middle bead shifts the
// line, the end bead turns it about the middle one. The two small beads beside the middle show which color
// each side is called; a point on the wrong side goes hot. The band is where the model is unsure (between
// 20% and 80%); the rod below sets how sharply its confidence rises. The figure counts the wrong side.

import { createElement, Fragment, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { armEnd, band, called, facing, oneColor, SHARP, SHIFT, shifted, tally, turned, turnToward, unsure, type Line } from './logic.ts';

css('games/boundary/boundary.css');

/** The plane is drawn a little wider than the points reach, so none sits on the edge. */
const VIEW = 3.3;
const px = (x: number) => ((x + VIEW) / (2 * VIEW)) * 100;
const py = (y: number) => ((VIEW - y) / (2 * VIEW)) * 100;
const inView = (p: { x: number; y: number }) => Math.abs(p.x) <= VIEW - 0.25 && Math.abs(p.y) <= VIEW - 0.25;
const OPTIONS = SHARP.map((s) => ({ id: String(s), label: String(s) }));
/** The two colors, as places on the sunset ramp. */
const TONE = [0.1, 1];

type Grip = { kind: 'shift'; x: number; y: number; from: Line } | { kind: 'turn' };

export default function Board({ level }: BoardProps<Setup>) {
  const { points, fewest, start } = level.setup;
  const run = useRun();
  const [line, setLine] = useState<Line>(start);
  /** Which end of the line the turning bead is on: it changes ends when its own would leave the plane. */
  const [far, setFar] = useState<1 | -1>(1);
  const [sharp, setSharp] = useState(1);
  const [held, setHeld] = useState<Grip['kind'] | null>(null);
  const [claims, setClaims] = useState(0);
  const [refused, setRefused] = useState(false);
  const [ended, setEnded] = useState<'kept' | 'said' | null>(null);
  const plot = useRef<HTMLDivElement | null>(null);
  const grip = useRef<Grip | null>(null);
  const lineRef = useRef(line);
  lineRef.current = line;
  const farRef = useRef(far);
  farRef.current = far;
  const clip = useId();

  const { wrong, ones } = tally(points, line);
  const sorts = ones > 0 && ones < points.length;
  const locked = run.over || ended !== null;

  function set(next: Line) {
    const was = lineRef.current;
    if (next.cx === was.cx && next.cy === was.cy && next.turn === was.turn) return;
    lineRef.current = next;
    setLine(next);
    setRefused(false);
    feel.bead();
  }

  /** Keeps the turning bead on the plane: if its end has left and the other has not, it takes the other. */
  function settle(l: Line) {
    if (!inView(armEnd(l, farRef.current)) && inView(armEnd(l, farRef.current === 1 ? -1 : 1))) setFar(farRef.current === 1 ? -1 : 1);
  }

  function down(e: PointerEvent<HTMLButtonElement>, kind: Grip['kind']) {
    if (locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = kind === 'shift' ? { kind, x: e.clientX, y: e.clientY, from: lineRef.current } : { kind };
    setHeld(kind);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    const box = plot.current?.getBoundingClientRect();
    if (!g || !box || locked) return;
    const unit = box.width / (2 * VIEW);
    if (g.kind === 'shift') {
      const next = shifted(g.from, Math.round((e.clientX - g.x) / unit / SHIFT), Math.round((g.y - e.clientY) / unit / SHIFT));
      set(next);
      settle(next);
    } else {
      const x = (e.clientX - box.left) / unit - VIEW;
      const y = VIEW - (e.clientY - box.top) / unit;
      const l = lineRef.current;
      if (Math.hypot(x - l.cx * SHIFT, y - l.cy * SHIFT) < 0.2) return;
      set({ ...l, turn: turnToward(l, farRef.current, x, y) });
    }
  }

  function up() {
    grip.current = null;
    setHeld(null);
    settle(lineRef.current);
  }

  function key(e: KeyboardEvent, kind: Grip['kind']) {
    if (locked) return;
    const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const dy = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    const next = kind === 'shift' ? shifted(lineRef.current, dx, dy) : turned(lineRef.current, -dx || dy);
    set(next);
    settle(next);
  }

  function keep() {
    if (locked || !sorts) return;
    setEnded('kept');
    feel.clack();
    setTimeout(() => run.solve(wrong - fewest + 2 * claims), 700);
  }

  function say() {
    if (locked) return;
    // True only when no line does better than calling every point one color.
    if (fewest >= oneColor(points)) {
      setEnded('said');
      feel.clack();
      setTimeout(() => run.solve(2 * claims), 700);
      return;
    }
    setClaims((c) => c + 1);
    setRefused(true);
    run.spend(2);
    feel.thud();
  }

  const a = facing(line);
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  const cx = line.cx * SHIFT;
  const cy = line.cy * SHIFT;
  const end = armEnd(line, far);
  const half = band(SHARP[sharp]);
  // A long stretch of the line, and the strip either side of it: both are cut off at the plane's edge.
  const along = (t: number, off: number) => `${px(cx - ny * t + nx * off)},${py(cy + nx * t + ny * off)}`;

  const what = wrong === 1 ? 'point on the wrong side' : 'points on the wrong side';
  const label =
    ended === 'said'
      ? `${what}: no line can do better`
      : ended === 'kept'
        ? `${what}, the fewest a line can leave is ${fewest}`
        : refused
          ? `${what}: a line can do better than one color for all`
          : !sorts
            ? `${what}: every point is on one side`
            : what;

  return (
    <div className="bd" data-over={locked ? '' : undefined}>
      <Readout value={wrong} label={label} />

      <div className="bd__plot" ref={plot}>
        <svg className="bd__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <clipPath id={clip}>
            <rect x="0" y="0" width="100" height="100" />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            <polygon className="bd__band" points={[along(-12, -half), along(12, -half), along(12, half), along(-12, half)].join(' ')} />
            <line className="bd__line" x1={px(cx - ny * 12)} y1={py(cy + nx * 12)} x2={px(cx + ny * 12)} y2={py(cy - nx * 12)} />
          </g>
        </svg>

        {points.map((p, i) => (
          <i key={i} className="bead bd__point" data-t="" data-state={called(line, p) !== p.label ? 'hot' : undefined} style={{ '--t': TONE[p.label], '--x': px(p.x), '--y': py(p.y) } as CSSProperties} />
        ))}

        {[1, 0].map((color) => (
          <i key={color} className="bead bd__side" data-t="" style={{ '--t': TONE[color], '--x': px(cx + nx * (color ? 0.62 : -0.62)), '--y': py(cy + ny * (color ? 0.62 : -0.62)) } as CSSProperties} />
        ))}

        <button
          type="button"
          className="bead bd__grip"
          data-kind="shift"
          data-held={held === 'shift' ? '' : undefined}
          style={{ '--x': px(cx), '--y': py(cy) } as CSSProperties}
          onPointerDown={(e) => down(e, 'shift')}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => key(e, 'shift')}
          aria-label="Shift the line"
        />
        <button
          type="button"
          className="bead bd__grip"
          data-kind="turn"
          data-held={held === 'turn' ? '' : undefined}
          style={{ '--x': px(end.x), '--y': py(end.y) } as CSSProperties}
          onPointerDown={(e) => down(e, 'turn')}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => key(e, 'turn')}
          aria-label="Turn the line"
        />
      </div>

      <div className="bd__sharp">
        <p className="bd__sharpness t-label">
          <span>sharpness</span>
          <span>{unsure(points, line, SHARP[sharp])} in the unsure band</span>
        </p>
        <Pick
          options={OPTIONS}
          value={String(SHARP[sharp])}
          onChange={(id) => {
            if (locked) return;
            setSharp(SHARP.indexOf(Number(id)));
            feel.bead(SHARP.indexOf(Number(id)), SHARP.length);
          }}
          label="Sharpness"
        />
      </div>

      <div className="bd__keys">
        <Press kind="quiet" onClick={say} disabled={ended !== null}>No line can</Press>
        <Press kind="hue" onClick={keep} disabled={ended !== null || !sorts}>Keep it</Press>
      </div>
    </div>
  );
}

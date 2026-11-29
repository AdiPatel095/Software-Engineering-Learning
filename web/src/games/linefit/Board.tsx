// Fit the line, the board: points on a plane and a line held by two beads, each on its own upright rod.
// The middle bead lifts the whole line, the end bead tilts it about the middle one. Every point's miss is a
// rod to the line; under squared loss the miss is also drawn as the square it is counted as. The figure is
// the loss, live.

import { createElement, Fragment, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { ARM, best, heightAt, lift, loss, NOTCH, NOTCHES, PIVOT, shortfall, SIZE, START, tilt, weight, type Line } from './logic.ts';

css('games/linefit/linefit.css');

type Knob = 'lift' | 'tilt';

const two = (hundredths: number) => (hundredths / 100).toFixed(2);
/** Plane units to the plot's 0-100 box, with y running up. */
const px = (x: number) => (x / SIZE) * 100;
const py = (y: number) => (1 - y / SIZE) * 100;

export default function Board({ level }: BoardProps<Setup>) {
  const { points, loss: kind } = level.setup;
  const run = useRun();
  const [line, setLine] = useState<Line>(START);
  const [held, setHeld] = useState<Knob | null>(null);
  const [kept, setKept] = useState(false);
  const plot = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ knob: Knob; y: number; from: Line } | null>(null);
  const lineRef = useRef(line);
  lineRef.current = line;
  const clip = useId();

  const target = useMemo(() => best(points, kind), [points, kind]);
  const now = loss(points, line, kind);
  const locked = run.over || kept;

  function set(next: Line) {
    const was = lineRef.current;
    if (next.h === was.h && next.t === was.t) return;
    lineRef.current = next;
    setLine(next);
    feel.bead();
  }

  function down(e: PointerEvent<HTMLButtonElement>, knob: Knob) {
    if (locked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { knob, y: e.clientY, from: lineRef.current };
    setHeld(knob);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    const box = plot.current?.getBoundingClientRect();
    if (!d || !box || locked) return;
    const by = Math.round(((d.y - e.clientY) / box.height) * NOTCHES);
    set(d.knob === 'lift' ? lift(d.from, by) : tilt(d.from, by));
  }

  function up() {
    drag.current = null;
    setHeld(null);
  }

  function key(e: KeyboardEvent, knob: Knob) {
    if (locked) return;
    const by = (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0) * (e.shiftKey ? 4 : 1);
    if (!by) return;
    e.preventDefault();
    set(knob === 'lift' ? lift(lineRef.current, by) : tilt(lineRef.current, by));
  }

  function keep() {
    if (locked) return;
    setKept(true);
    feel.clack();
    const cost = shortfall(now, target.loss);
    setTimeout(() => run.solve(cost), 700);
  }

  const name = kind === 'mse' ? 'mean squared miss' : 'mean absolute miss';
  // A point's color is what it adds to the loss: pale when it adds little, deep when it adds a lot.
  const heavy = kind === 'mse' ? 9 : 3;

  return (
    <div className="lf" data-over={locked ? '' : undefined}>
      <Readout value={Math.round(now * 100)} format={two} label={kept ? `${name}, the best is ${target.loss.toFixed(2)}` : name} />

      <div className="lf__plot" ref={plot} data-kind={kind}>
        <svg className="lf__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <clipPath id={clip}>
            <rect x="0" y="0" width="100" height="100" />
          </clipPath>
          <line className="lf__upright" x1={px(PIVOT)} x2={px(PIVOT)} y1="0" y2="100" />
          <line className="lf__upright" x1={px(ARM)} x2={px(ARM)} y1="0" y2="100" />
          {/* A steep line runs off the plane: it is cut at the plane's edge. */}
          <g clipPath={`url(#${clip})`}>
            {points.map((p, i) => {
              const on = heightAt(line, p.x);
              const side = Math.abs(py(p.y) - py(on));
              return (
                <g key={i}>
                  {kind === 'mse' && <rect className="lf__square" x={p.x < SIZE / 2 ? px(p.x) : px(p.x) - side} y={Math.min(py(p.y), py(on))} width={side} height={side} />}
                  <line className="lf__miss" x1={px(p.x)} x2={px(p.x)} y1={py(p.y)} y2={py(on)} />
                </g>
              );
            })}
            <line className="lf__line" x1={px(0)} y1={py(heightAt(line, 0))} x2={px(SIZE)} y2={py(heightAt(line, SIZE))} />
          </g>
        </svg>

        {points.map((p, i) => (
          <i
            key={i}
            className="bead lf__point"
            data-t=""
            style={{ '--t': Math.min(1, weight(p.y - heightAt(line, p.x), kind) / heavy), '--x': px(p.x), '--y': py(p.y) } as CSSProperties}
          />
        ))}

        {(['lift', 'tilt'] as const).map((knob) => (
          <button
            key={knob}
            type="button"
            className="bead lf__knob"
            data-knob={knob}
            data-held={held === knob ? '' : undefined}
            style={{ '--x': px(knob === 'lift' ? PIVOT : ARM), '--y': py((knob === 'lift' ? line.h : line.t) * NOTCH) } as CSSProperties}
            onPointerDown={(e) => down(e, knob)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={(e) => key(e, knob)}
            aria-label={knob === 'lift' ? `Lift the line, now at ${(line.h * NOTCH).toFixed(2)}` : `Tilt the line, now at ${(line.t * NOTCH).toFixed(2)}`}
          />
        ))}
      </div>

      <div className="lf__keys">
        <Press kind="hue" onClick={keep} disabled={kept}>Keep this line</Press>
      </div>
    </div>
  );
}

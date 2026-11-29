// Gather, the board: points on a plane and the center beads. Before the first press the centers are
// dragged to where they should start; then Assign and Move are pressed in turn. A point takes the color
// of its center and a thread runs between them. The figure is the total squared distance. On the last
// level a row of uprights offers the number of centers, each with the best total it can reach.

import { createElement, Fragment, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { bank, begin, cost, press, snap, SPAN, total, type Pt, type Run } from './logic.ts';

css('games/kmeans/kmeans.css');

const px = (x: number) => ((x + SPAN) / (2 * SPAN)) * 100;
const py = (y: number) => ((SPAN - y) / (2 * SPAN)) * 100;
const tenths = (n: number) => (n / 10).toFixed(1);
/** A center's place on the sunset ramp, and that color for the threads. */
const tone = (i: number, k: number) => 0.12 + (0.88 * i) / Math.max(1, k - 1);
const ramp = (t: number) => `oklch(${0.93 - 0.29 * t} ${0.105 + 0.085 * t} ${100 - 150 * t})`;

export default function Board({ level }: BoardProps<Setup>) {
  const { points, ks, elbow, best, start } = level.setup;
  const run = useRun();
  const [r, setR] = useState<Run>(() => begin(start ?? bank(ks.length > 1 ? elbow - 1 : ks[0])));
  const [held, setHeld] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement | null>(null);
  const grip = useRef<{ i: number; x: number; y: number; from: Pt } | null>(null);
  const rRef = useRef(r);
  rRef.current = r;
  const busy = useRef(false);

  const k = r.centers.length;
  const placing = r.presses === 0 && !run.over;
  const dist = total(points, r);

  function choose(count: number) {
    if (!placing || count === k) return;
    setR(begin(bank(count)));
    feel.bead(ks.indexOf(count), ks.length);
  }

  function down(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!placing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { i, x: e.clientX, y: e.clientY, from: rRef.current.centers[i] };
    setHeld(i);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    const box = plot.current?.getBoundingClientRect();
    if (!g || !box || !placing) return;
    const unit = box.width / (2 * SPAN);
    const to = snap({ x: g.from.x + (e.clientX - g.x) / unit, y: g.from.y - (e.clientY - g.y) / unit });
    const was = rRef.current.centers[g.i];
    if (to.x === was.x && to.y === was.y) return;
    const next = { ...rRef.current, centers: rRef.current.centers.map((c, j) => (j === g.i ? to : c)) };
    rRef.current = next;
    setR(next);
  }

  function up() {
    if (grip.current) feel.bead(grip.current.i, k);
    grip.current = null;
    setHeld(null);
  }

  function nudge(e: KeyboardEvent, i: number) {
    const dx = e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0;
    const dy = e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowDown' ? -0.1 : 0;
    if (!placing || (!dx && !dy)) return;
    e.preventDefault();
    setR({ ...r, centers: r.centers.map((c, j) => (j === i ? snap({ x: c.x + dx, y: c.y + dy }) : c)) });
  }

  function go(step: Run['next']) {
    if (run.over || busy.current || r.settled || r.next !== step) return;
    const next = press(points, r);
    busy.current = true;
    setTimeout(() => (busy.current = false), step === 'move' ? 520 : 260);
    run.spend();
    setR(next);
    if (next.settled) {
      setTimeout(() => feel.run(k), 200);
      setTimeout(() => run.solve(cost(points, next, best, elbow)), 1100);
    } else if (step === 'move') feel.clack();
  }

  const label = r.settled
    ? `total squared distance, settled: the best ${elbow} centers can do is ${best[elbow].toFixed(1)}`
    : r.labels
      ? 'total squared distance to centers'
      : 'total squared distance to the nearest center';
  const tallest = Math.max(...ks.map((n) => best[n]));

  return (
    <div className="km" data-over={run.over || r.settled ? '' : undefined} data-choice={ks.length > 1 ? '' : undefined}>
      <Readout value={Math.round(dist * 10)} format={tenths} label={label} />

      <div className="km__plot" ref={plot}>
        {r.labels && (
          <svg key={r.presses} className="km__threads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {points.map((p, i) => (
              <line key={i} x1={px(p.x)} y1={py(p.y)} x2={px(r.centers[r.labels![i]].x)} y2={py(r.centers[r.labels![i]].y)} stroke={ramp(tone(r.labels![i], k))} />
            ))}
          </svg>
        )}

        {points.map((p, i) => (
          <i
            key={i}
            className="bead km__point"
            data-t={r.labels ? '' : undefined}
            data-state={r.labels ? undefined : 'dim'}
            style={{ '--t': r.labels ? tone(r.labels[i], k) : 0, '--x': px(p.x), '--y': py(p.y) } as CSSProperties}
          />
        ))}

        {r.centers.map((c, i) => (
          <button
            key={i}
            type="button"
            className="bead km__center"
            data-t=""
            data-held={held === i ? '' : undefined}
            data-set={placing ? undefined : ''}
            style={{ '--t': tone(i, k), '--x': px(c.x), '--y': py(c.y) } as CSSProperties}
            onPointerDown={(e) => down(e, i)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={(e) => nudge(e, i)}
            aria-label={`Center ${i + 1}`}
          />
        ))}
      </div>

      {ks.length > 1 && (
        <div className="km__counts" role="tablist" aria-label="How many centers">
          {ks.map((n) => (
            <button key={n} type="button" role="tab" aria-selected={n === k} className="km__count" disabled={!placing} onClick={() => choose(n)}>
              <span className="t-figure">{best[n].toFixed(0)}</span>
              <span className="km__upright" style={{ '--h': best[n] / tallest } as CSSProperties}>
                <i className="bead" />
              </span>
              <span className="t-label">{n} centers</span>
            </button>
          ))}
        </div>
      )}

      <div className="km__keys">
        <Press kind={r.next === 'assign' ? 'hue' : 'quiet'} onClick={() => go('assign')} disabled={r.settled || r.next !== 'assign'}>Assign</Press>
        <Press kind={r.next === 'move' ? 'hue' : 'quiet'} onClick={() => go('move')} disabled={r.settled || r.next !== 'move'}>Move</Press>
      </div>
    </div>
  );
}

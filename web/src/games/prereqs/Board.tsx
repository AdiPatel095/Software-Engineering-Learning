// Prerequisites, the board: tasks are beads in a tangle of links, each link pointing from a task to one
// that has to wait for it. Tap a bead to take it: if it waits for nothing it slides onto the done rod and
// its links go with it; if not, the links that hold it flash and the tap is wasted. From the third level a
// bead carries the number of tasks it is still waiting for.

import { createElement, Fragment, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { done, free, graph, loop as findLoop, missing, name, start, take } from './logic.ts';

css('games/prereqs/prereqs.css');

const LETTERS = 'ABCDEFGHIJKL';

export default function Board({ level }: BoardProps<Setup>) {
  const { n, links, at, counts, loop } = level.setup;
  const g = useRef(graph(n, links)).current;
  const run = useRun();
  const [s, setS] = useState(start);
  const now = useRef(s);
  /** The task that last refused a tap and the tasks that held it; `times` makes a second refusal play again. */
  const [held, setHeld] = useState<{ task: number; by: number[]; times: number } | null>(null);
  /** "There is a loop" said too soon: the tasks that could still be taken, and how many times it has happened. */
  const [early, setEarly] = useState(0);
  const [stage, size] = useSize<HTMLDivElement>();

  // Everything is placed in pixels from the size of the stage: a square field for the tangle, the done rod under it.
  const rem = typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const rodZone = 3.25 * rem;
  const side = Math.max(0, Math.min(size.width, size.height - rodZone - 0.5 * rem, 40 * rem));
  const d = side * (n > 9 ? 0.118 : 0.138);
  const x0 = (size.width - side) / 2;
  const y0 = (size.height - side - rodZone - 0.5 * rem) / 2;
  const seat = Math.min(d, 2.75 * rem, side / n - 4);
  // Once every task is on it, the done rod rises to the middle of the stage: it is all there is left to see.
  const rodY = s.taken.length === n ? size.height / 2 : y0 + side + 0.5 * rem + rodZone / 2;
  const spot = (t: number) => ({ x: x0 + at[t][0] * side, y: y0 + at[t][1] * side });

  const named = s.named ? findLoop(g) : [];
  const onLoop = (a: number, b: number) => named.length > 0 && named.includes(a) && named[(named.indexOf(a) + 1) % named.length] === b;
  const open = free(g, s);

  function finish(state: typeof s) {
    if (!done(g, state)) return;
    setTimeout(() => feel.run(state.taken.length), 260);
    setTimeout(() => run.solve(), state.named ? 1300 : 900);
  }

  function tap(t: number) {
    if (run.over || done(g, now.current)) return;
    const r = take(g, now.current, t);
    if (r.state === now.current) return;
    now.current = r.state;
    setS(r.state);
    run.spend();
    if (r.took) {
      feel.bead(r.state.taken.length - 1, n);
      finish(r.state);
    } else {
      feel.thud();
      setHeld((was) => ({ task: t, by: r.blocking, times: (was?.times ?? 0) + 1 }));
    }
  }

  function say() {
    if (run.over || done(g, now.current)) return;
    const r = name(g, now.current);
    now.current = r.state;
    setS(r.state);
    run.spend();
    if (r.right) {
      feel.clack();
      finish(r.state);
    } else {
      feel.thud();
      setEarly((times) => times + 1);
    }
  }

  return (
    <div className="pq" data-loop={loop ? '' : undefined}>
      <Readout value={s.wasted} label={s.wasted === 1 ? 'tap wasted' : 'taps wasted'} />

      <div className="pq__stage" ref={stage}>
        {side > 0 && (
          <>
            <svg className="pq__links" width={size.width} height={size.height} aria-hidden>
              {links.map(([a, b]) => {
                const from = spot(a);
                const to = spot(b);
                const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
                const ux = (to.x - from.x) / length;
                const uy = (to.y - from.y) / length;
                const head = d * 0.2;
                // From the edge of one bead to just short of the edge of the other, where the head points.
                const sx = from.x + ux * (d / 2 + 3);
                const sy = from.y + uy * (d / 2 + 3);
                const tx = to.x - ux * (d / 2 + 4);
                const ty = to.y - uy * (d / 2 + 4);
                const bx = tx - ux * head;
                const by = ty - uy * head;
                const flash = held && held.task === b && held.by.includes(a) ? held.times % 2 : undefined;
                return (
                  <g key={`${a}-${b}`} className="pq__link" data-gone={s.taken.includes(a) ? '' : undefined} data-flash={flash} data-loop={onLoop(a, b) ? '' : undefined}>
                    <line x1={sx} y1={sy} x2={bx} y2={by} />
                    <polygon points={`${tx},${ty} ${bx - uy * head * 0.62},${by + ux * head * 0.62} ${bx + uy * head * 0.62},${by - ux * head * 0.62}`} />
                  </g>
                );
              })}
            </svg>

            <div className="pq__rod" style={{ left: x0, top: rodY, width: side }} aria-hidden>
              {Array.from({ length: n }, (_, i) => (
                <i key={i} className="pq__seat" style={{ left: (i + 0.5) * (side / n) }} data-filled={i < s.taken.length ? '' : undefined} />
              ))}
            </div>

            {at.map((_, t) => {
              const place = s.taken.indexOf(t);
              const waits = missing(g, s, t).length;
              const taken = place >= 0;
              const where = taken ? { x: x0 + (place + 0.5) * (side / n), y: rodY } : spot(t);
              const shake = held?.task === t && !taken ? held.times % 2 : undefined;
              return (
                <button
                  key={t}
                  type="button"
                  className="bead pq__bead"
                  data-t={taken ? '' : undefined}
                  data-state={taken ? undefined : counts ? (waits === 0 ? undefined : 'dim') : 'unknown'}
                  data-taken={taken ? '' : undefined}
                  data-shake={shake}
                  data-nudge={early > 0 && !taken && open.includes(t) ? early % 2 : undefined}
                  data-task={t}
                  style={{ left: where.x, top: where.y, '--d': `${taken ? seat : d}px`, '--t': n > 1 ? Math.max(0, place) / (n - 1) : 0 } as CSSProperties}
                  onClick={() => tap(t)}
                  disabled={taken}
                  aria-label={taken ? `Task ${LETTERS[t]}, taken, number ${place + 1}` : counts ? `Task ${LETTERS[t]}, waiting for ${waits}` : `Task ${LETTERS[t]}`}
                >
                  {counts && !taken ? waits : ''}
                </button>
              );
            })}
          </>
        )}
      </div>

      {loop && (
        <div className="pq__keys">
          <Press kind="hue" className="pq__say" onClick={say} disabled={s.named} data-early={early > 0 ? early % 2 : undefined}>
            There is a loop
          </Press>
        </div>
      )}
    </div>
  );
}

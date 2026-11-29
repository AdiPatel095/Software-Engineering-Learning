// Rings, the board: a floor plan with a bead in every room. Tap a room beside a numbered one and it takes
// one more than its lowest numbered neighbor; a number that a later label undercuts turns hot and has to be
// tapped again. Beads are colored by their number, so a floor numbered in order of distance shows rings.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { cheapest, done, floor, offer, stale, staleNow, start, tap } from './logic.ts';

css('games/rings/rings.css');

/** One step north, east, south, west, as [columns, rows]. */
const WAY = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export default function Board({ level }: BoardProps<Setup>) {
  const f = useMemo(() => floor(level.setup.plan), [level.setup.plan]);
  /** The largest true label on the floor: the deep end of the color ramp. */
  const far = useMemo(() => Math.max(...f.rooms.map((room) => cheapest(f)[room])), [f]);
  const run = useRun();
  const [s, setS] = useState(() => start(f));
  const now = useRef(s);
  /** The room whose label was written last: it lands with a clack. */
  const [last, setLast] = useState(-1);
  /** The room that last refused a tap, and how many taps have been refused: it shakes its head. */
  const [refused, setRefused] = useState({ room: -1, times: 0 });

  function press(room: number) {
    if (run.over) return;
    const before = now.current;
    const r = tap(f, before, room);
    if (!r.did) {
      feel.thud();
      setRefused((was) => ({ room, times: was.times + 1 }));
      return;
    }
    now.current = r.state;
    setS(r.state);
    setLast(room);
    run.spend();
    // A label that leaves others too high is the mistake being made: it sounds like one.
    const sore = staleNow(f, r.state) - staleNow(f, before) + (r.did === 'redo' ? 1 : 0);
    if (sore > 0) feel.thud();
    else feel.bead(r.state.label[room] ?? 0, far + 1);
    if (done(f, r.state)) setTimeout(() => run.solve(), 700);
  }

  function keys(e: KeyboardEvent<HTMLDivElement>) {
    const side = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key);
    const from = Number((e.target as HTMLElement).dataset.room);
    if (side < 0 || !Number.isInteger(from)) return;
    e.preventDefault();
    const c = (from % f.cols) + WAY[side][0];
    const r = Math.floor(from / f.cols) + WAY[side][1];
    if (c < 0 || r < 0 || c >= f.cols || r >= f.rows) return;
    e.currentTarget.querySelector<HTMLElement>(`[data-room="${r * f.cols + c}"]`)?.focus();
  }

  const doorX = (f.door % f.cols) + 0.5;
  const doorY = Math.floor(f.door / f.cols) + 0.5;

  return (
    <div className="rg" style={{ '--cols': f.cols, '--rows': f.rows } as CSSProperties}>
      <Readout value={s.redone} label={s.redone === 1 ? 'label that had to be redone' : 'labels that had to be redone'} />

      <div className="rg__floor" onKeyDown={keys}>
        <svg className="rg__walls" viewBox={`0 0 ${f.cols} ${f.rows}`} preserveAspectRatio="none" aria-hidden>
          {f.entry >= 0 && <line className="rg__way" x1={doorX} y1={doorY} x2={doorX + WAY[f.entry][0] * 0.82} y2={doorY + WAY[f.entry][1] * 0.82} />}
          {f.walls.map(([x1, y1, x2, y2]) => (
            <line key={`${x1},${y1},${x2},${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </svg>
        {f.rooms.map((room) => {
          const label = s.label[room];
          const sore = stale(f, s, room);
          const open = label === null && offer(f, s, room) !== null;
          const row = Math.floor(room / f.cols);
          const col = room % f.cols;
          const says = room === f.door ? 'the door' : label === null ? (open ? 'not numbered, can be numbered' : 'not numbered') : sore ? `${label}, too high` : `${label}`;
          return (
            <button
              key={room}
              type="button"
              className="rg__room"
              data-room={room}
              data-open={open || sore ? '' : undefined}
              data-refused={refused.room === room ? refused.times % 2 : undefined}
              style={{ '--c': col, '--r': row } as CSSProperties}
              onClick={() => press(room)}
              aria-label={`Row ${row + 1}, column ${col + 1}: ${says}`}
            >
              <span
                className="bead rg__bead"
                data-t={label !== null && !sore ? '' : undefined}
                data-state={label === null ? 'seat' : sore ? 'hot' : undefined}
                data-fresh={last === room ? '' : undefined}
                style={label !== null ? ({ '--t': Math.min(1, label / far) } as CSSProperties) : undefined}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

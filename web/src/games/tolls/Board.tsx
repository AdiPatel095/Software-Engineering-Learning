// Tolls, the board: the floor from Rings with a price on stepping into a room. A room that can be labeled
// now shows the total it would get; tap it, or its bead on the rod below, where the same rooms wait in
// order of that total, the cheapest first. A label that something later undercuts turns hot.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Icon, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { cheapest, done, floor, stale, staleNow, start, tap, waiting } from './logic.ts';

css('games/tolls/tolls.css');

/** One step north, east, south, west, as [columns, rows]. */
const WAY = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const TAG = { door: '', plain: '', mud: '+3', water: '+6', slide: '-5' } as const;
const NAME = { door: 'the door', plain: 'plain', mud: 'mud, costs 3', water: 'water, costs 6', slide: 'a slide, pays 5' } as const;

export default function Board({ level }: BoardProps<Setup>) {
  const f = useMemo(() => floor(level.setup.plan), [level.setup.plan]);
  /** The largest true label on the floor: the deep end of the color ramp. */
  const far = useMemo(() => Math.max(...f.rooms.map((room) => cheapest(f)[room])), [f]);
  const run = useRun();
  const [s, setS] = useState(() => start(f));
  const now = useRef(s);
  /** The room whose label was written last: it lands with a clack. */
  const [last, setLast] = useState(-1);
  /** The room that last refused a tap, and how many taps have been refused. */
  const [refused, setRefused] = useState({ room: -1, times: 0 });
  const [rod, size] = useSize<HTMLDivElement>();

  const line = waiting(f, s);
  const offers = new Map(line.map((w) => [w.room, w.offer]));
  // As many beads as the rod holds at a size a thumb can hit; the rest of the line waits as small ones.
  const rem = typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const holds = Math.max(3, Math.min(9, Math.floor((size.width - 2.5 * rem) / (3.125 * rem))));
  const shade = (total: number) => Math.max(0, Math.min(1, total / far));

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
    else feel.bead(Math.max(0, r.state.label[room] ?? 0), far + 1);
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
    <div className="tl" style={{ '--cols': f.cols, '--rows': f.rows } as CSSProperties}>
      <Readout value={s.redone} label={s.redone === 1 ? 'label that had to be redone' : 'labels that had to be redone'} />

      <div className="tl__floor" onKeyDown={keys}>
        {f.rooms.map((room) => {
          const kind = f.kind[room]!;
          return kind === 'plain' || kind === 'door' ? null : <i key={room} className="tl__tile" data-kind={kind} style={{ '--c': room % f.cols, '--r': Math.floor(room / f.cols) } as CSSProperties} />;
        })}
        <svg className="tl__walls" viewBox={`0 0 ${f.cols} ${f.rows}`} preserveAspectRatio="none" aria-hidden>
          {f.entry >= 0 && <line className="tl__way" x1={doorX} y1={doorY} x2={doorX + WAY[f.entry][0] * 0.82} y2={doorY + WAY[f.entry][1] * 0.82} />}
          {f.walls.map(([x1, y1, x2, y2]) => (
            <line key={`${x1},${y1},${x2},${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </svg>
        {/* A slide lets in on one side and out on the other: a mark on each of those two sides, pointing the way it runs. */}
        {f.slides.flatMap(({ at, side }) =>
          [-0.5, 0.5].map((along) => (
            <span
              key={`${at}:${along}`}
              className="tl__runs"
              style={{ '--x': (at % f.cols) + 0.5 + WAY[side][0] * along, '--y': Math.floor(at / f.cols) + 0.5 + WAY[side][1] * along, '--turn': `${(side - 1) * 90}deg` } as CSSProperties}
              aria-hidden
            >
              <Icon name="next" size={1} />
            </span>
          )),
        )}
        {f.rooms.map((room) => {
          const kind = f.kind[room]!;
          const label = s.label[room];
          const sore = stale(f, s, room);
          const would = offers.get(room);
          const open = label === null && would !== undefined;
          const row = Math.floor(room / f.cols);
          const col = room % f.cols;
          const says = room === f.door ? 'the door' : label === null ? (open ? `${NAME[kind]}, would be ${would}` : `${NAME[kind]}, no label`) : sore ? `${NAME[kind]}, ${label}, too high` : `${NAME[kind]}, ${label}`;
          return (
            <button
              key={room}
              type="button"
              className="tl__room"
              data-room={room}
              data-open={open || sore ? '' : undefined}
              data-refused={refused.room === room ? refused.times % 2 : undefined}
              style={{ '--c': col, '--r': row } as CSSProperties}
              onClick={() => press(room)}
              aria-label={`Row ${row + 1}, column ${col + 1}: ${says}`}
            >
              <span
                className="bead tl__bead"
                data-t={label !== null && !sore ? '' : undefined}
                data-state={label === null ? 'seat' : sore ? 'hot' : undefined}
                data-fresh={last === room ? '' : undefined}
                data-tag={label === null && !open ? '' : undefined}
                style={label !== null ? ({ '--t': shade(label) } as CSSProperties) : undefined}
              >
                {label ?? would ?? TAG[kind]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="tl__line">
        <p className="t-label">Could be labeled next, cheapest first</p>
        <div className="tl__rod" ref={rod}>
          {line.map((w, i) =>
            i < holds ? (
              <button
                key={w.room}
                type="button"
                className="bead tl__next"
                data-t=""
                data-state={w.stale ? 'hot' : undefined}
                style={{ '--i': i, '--t': shade(w.offer) } as CSSProperties}
                onClick={() => press(w.room)}
                aria-label={`Label row ${Math.floor(w.room / f.cols) + 1}, column ${(w.room % f.cols) + 1} with ${w.offer}`}
              >
                {w.offer}
              </button>
            ) : (
              <i key={w.room} className="tl__more" style={{ '--i': holds, '--j': i - holds } as CSSProperties} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}

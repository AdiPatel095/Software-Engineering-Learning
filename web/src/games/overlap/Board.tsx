// Overlap, the board: a time line running left to right, one bar to a line. A bar is a rod with a bead at
// each end, colored by when it starts. Tap a bar to pick it up (its span is shown down the whole board), then
// tap others to test them against it: bars that overlap fuse into the picked one, and bars already settled
// with it are dimmed. The figure at the end of a line is how many pairs that bar still has to settle. A bar
// with none left is put down by itself.
// On the last level the lines are rooms: drag a meeting to another line, or tap it and then a line.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { depth, fits, lanesUsed, open, sort, sortCost, start, sure, test, type Bar } from './logic.ts';

css('games/overlap/overlap.css');

/** The lines of the board and the scale of its time line (0 to 100), from the size of the stage. */
function useLines(count: number, tallest: number, margin: number) {
  const [stage, size] = useSize<HTMLDivElement>();
  const g = useMemo(() => {
    const { width: W, height: H } = size;
    if (!W || !H) return null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const line = Math.min(tallest * rem, H / count);
    const pad = 0.625 * rem;
    const span = W - 2 * pad - margin * rem;
    return { W, H, rem, line, x: (t: number) => pad + (t / 100) * span, y: (row: number, rows: number) => (H - rows * line) / 2 + (row + 0.5) * line };
  }, [size, count, tallest, margin]);
  return [stage, g] as const;
}

/** A bar: the rod and its two end beads, drawn inside its span so that what looks apart is apart. */
function Rod() {
  return (
    <>
      <i className="ov__rod" />
      <i className="bead ov__end" data-t="" />
      <i className="bead ov__end" data-t="" />
    </>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'rooms' ? <Rooms bars={level.setup.bars} /> : <Merge bars={level.setup.bars} />;
}

// ---------- fuse what overlaps, and be sure of the rest ----------

function Merge({ bars }: { bars: Bar[] }) {
  const n = bars.length;
  const run = useRun();
  const [s, setS] = useState(() => start(bars));
  const [picked, setPicked] = useState<number | null>(null);
  /** What the last test said, shown for a moment on the two bars it touched. */
  const [said, setSaid] = useState<{ ids: number[]; what: 'fused' | 'apart' | 'known' } | null>(null);
  const [refused, setRefused] = useState(false);
  const live = useRef(s);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, g] = useLines(n, 3.25, 1.75);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  const left = useMemo(() => open(s), [s]);
  const price = sortCost(n);
  const held = s.groups.find((group) => group.id === picked);

  function tap(id: number) {
    if (run.over) return;
    if (picked === null || picked === id) {
      setPicked(picked === id ? null : id);
      feel.bead();
      return;
    }
    const r = test(live.current, picked, id);
    live.current = r.state;
    setS(r.state);
    run.spend();
    setSaid({ ids: [picked, id], what: r.fused ? 'fused' : r.known ? 'known' : 'apart' });
    later(460, () => setSaid(null));
    // A bar with nothing left to settle is put down, and the one it was tested against is picked up in its
    // place if it still has pairs to settle: one tap a test, down a sorted line or across the board.
    const owes = (bar: number) => open(r.state).some(([a, b]) => a === bar || b === bar);
    if (!owes(picked)) setPicked(!r.fused && owes(id) ? id : null);
    if (r.fused) feel.clack();
    else if (r.known) feel.thud();
    else feel.bead();
  }

  function sortNow() {
    if (run.over || live.current.sorted) return;
    live.current = sort(live.current);
    setS(live.current);
    run.spend(price);
    feel.run(Math.min(n, 12));
  }

  function claim() {
    if (run.over) return;
    if (sure(live.current)) {
      setPicked(null);
      feel.run(live.current.groups.length);
      later(650, () => run.solve());
      return;
    }
    run.spend(2);
    feel.thud();
    setRefused(true);
    later(460, () => setRefused(false));
  }

  return (
    <div className="ov">
      <Readout value={left.length} label={left.length === 1 ? 'pair not yet settled' : 'pairs not yet settled'} />

      <div className="ov__stage" ref={stage}>
        {g && held && <i className="ov__span" style={{ left: g.x(held.start), inlineSize: g.x(held.end) - g.x(held.start) }} />}
        {g &&
          s.groups.map((group, row) => {
            const mine = left.filter(([a, b]) => a === group.id || b === group.id);
            const off = picked !== null && picked !== group.id && !mine.some(([a, b]) => a === picked || b === picked);
            return (
              <button
                key={group.id}
                type="button"
                className="ov__line"
                data-id={group.id}
                data-held={picked === group.id ? '' : undefined}
                data-off={off ? '' : undefined}
                data-said={said?.ids.includes(group.id) ? said.what : undefined}
                style={{ top: g.y(row, s.groups.length), blockSize: g.line, '--t': group.start / 100, '--d': `${Math.max(6, Math.min(g.line * 0.34, 0.8 * g.rem, (g.x(group.end) - g.x(group.start)) / 2))}px` } as CSSProperties}
                onClick={() => tap(group.id)}
                aria-label={`Bar from ${group.start} to ${group.end}, ${mine.length} ${mine.length === 1 ? 'pair' : 'pairs'} to settle`}
              >
                <span className="ov__bar" style={{ left: g.x(group.start), inlineSize: g.x(group.end) - g.x(group.start) }}>
                  <Rod />
                </span>
                {mine.length > 0 && <span className="ov__owes t-figure">{mine.length}</span>}
              </button>
            );
          })}
      </div>

      <div className="ov__keys">
        {!s.sorted && <Press kind="quiet" onClick={sortNow}>Sort by start for {price}</Press>}
        <Press kind="hue" onClick={claim} data-no={refused ? '' : undefined}>Nothing overlaps</Press>
      </div>
    </div>
  );
}

// ---------- rooms ----------

function Rooms({ bars }: { bars: Bar[] }) {
  const n = bars.length;
  const run = useRun();
  /** The room each meeting is in. They start one to a room, in no order. */
  const [lanes, setLanes] = useState(() => bars.map((_, i) => i));
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: number; dy: number } | null>(null);
  const [refused, setRefused] = useState<number | null>(null);
  const press = useRef<{ id: number; y: number; moved: boolean } | null>(null);
  const live = useRef(lanes);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, g] = useLines(n, 3.5, 0);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  const used = lanesUsed(lanes);

  function place(id: number, lane: number) {
    if (lane === live.current[id]) return;
    if (!fits(bars, live.current, id, lane)) {
      feel.thud();
      setRefused(id);
      later(420, () => setRefused(null));
      return;
    }
    live.current = live.current.map((at, i) => (i === id ? lane : at));
    setLanes(live.current);
    feel.clack();
  }

  function down(e: PointerEvent<HTMLButtonElement>, id: number) {
    if (run.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { id, y: e.clientY, moved: false };
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const p = press.current;
    if (!p || run.over) return;
    const dy = e.clientY - p.y;
    if (Math.abs(dy) > 6) p.moved = true;
    if (p.moved) setDrag({ id: p.id, dy });
  }

  function up(e: PointerEvent<HTMLButtonElement>, id: number) {
    const p = press.current;
    press.current = null;
    setDrag(null);
    if (!p || run.over || !g) return;
    if (!p.moved) {
      // A tap: pick the meeting up, to be sent to a room with a second tap.
      setPicked(picked === id ? null : id);
      feel.bead();
      return;
    }
    setPicked(null);
    place(id, Math.max(0, Math.min(n - 1, live.current[id] + Math.round((e.clientY - p.y) / g.line))));
  }

  function tapLane(lane: number) {
    if (run.over || picked === null) return;
    place(picked, lane);
    setPicked(null);
  }

  function claim() {
    if (run.over) return;
    feel.run(used);
    later(500, () => run.solve(lanesUsed(live.current) - depth(bars)));
  }

  return (
    <div className="ov ov--rooms">
      <Readout value={used} label={used === 1 ? 'room in use' : 'rooms in use'} />

      <div className="ov__stage" ref={stage}>
        {g &&
          bars.map((_, lane) => (
            <button key={lane} type="button" className="ov__room" data-lane={lane} data-empty={lanes.includes(lane) ? undefined : ''} style={{ top: g.y(lane, n), blockSize: g.line }} onClick={() => tapLane(lane)} aria-label={`Room ${lane + 1}`} />
          ))}
        {g &&
          bars.map((bar, id) => (
            <button
              key={id}
              type="button"
              className="ov__bar ov__meeting"
              data-id={id}
              data-held={picked === id || drag?.id === id ? '' : undefined}
              data-drag={drag?.id === id ? '' : undefined}
              data-no={refused === id ? '' : undefined}
              style={{ left: g.x(bar.start), inlineSize: g.x(bar.end) - g.x(bar.start), top: g.y(lanes[id], n) + (drag?.id === id ? drag.dy : 0), blockSize: g.line, '--t': bar.start / 100, '--d': `${Math.min(g.line * 0.5, 1.375 * g.rem, (g.x(bar.end) - g.x(bar.start)) / 2)}px` } as CSSProperties}
              onPointerDown={(e) => down(e, id)}
              onPointerMove={move}
              onPointerUp={(e) => up(e, id)}
              onPointerCancel={(e) => up(e, id)}
              aria-label={`Meeting from ${bar.start} to ${bar.end}, room ${lanes[id] + 1}`}
            >
              <Rod />
            </button>
          ))}
      </div>

      <div className="ov__keys">
        <Press kind="hue" onClick={claim}>These rooms will do</Press>
      </div>
    </div>
  );
}

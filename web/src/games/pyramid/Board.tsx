// Pyramid, the board: the heap as a pyramid of beads joined to their parents, the same beads as a row under
// it (the array), and along the bottom a rod with what the script does next on its left and what has left on
// its right. A press plays the next operation; the bead it leaves out of place is ringed, and a tap on the
// bead above it or on one of the two below trades them. Edges turn hot where a parent is larger than a child.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { apply, asks, broken, done, kids, parent, play, rowOf, start, type Move, type Setup } from './logic.ts';

css('games/pyramid/pyramid.css');

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  const run = useRun();
  const [s, setS] = useState(() => start(setup));
  /** The top bead, when it has just refused a wrong call. */
  const [refused, setRefused] = useState(false);
  const live = useRef(s);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, size] = useSize<HTMLDivElement>();

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  const beads = useMemo(() => [...setup.start, ...setup.ops.filter((op): op is number => op !== 'take')], [setup]);
  const lowest = Math.min(...beads);
  const span = Math.max(1, Math.max(...beads) - lowest);
  const t = (bead: number) => (bead - lowest) / span;
  /** Rows and seats of the frame: enough for the most beads the script ever holds. */
  const rows = useMemo(() => Math.max(2, rowOf(play(setup).most - 1) + 1), [setup]);
  const seats = 2 ** rows - 1;

  // Every length on the stage, from its width and height.
  const g = useMemo(() => {
    const { width: W, height: H } = size;
    if (!W || !H) return null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const lineH = 2.75 * rem;
    const arrayH = 3 * rem;
    const rowH = Math.min(5.5 * rem, (H - lineH - arrayH - 0.5 * rem) / rows);
    const bottom = 2 ** (rows - 1);
    const d = Math.max(10, Math.min(rowH - 0.5 * rem, W / bottom - 0.375 * rem, 4 * rem));
    const treeW = Math.min(W, bottom * d * 1.5);
    const top = Math.max(0, (H - lineH - arrayH - rows * rowH) / 2);
    const cellW = Math.min(2.375 * rem, W / seats);
    const copy = Math.min(1.75 * rem, cellW - 0.2 * rem);
    const steps = setup.ops.length;
    const small = Math.min(2 * rem, 0.074 * W, (W - 2 * (steps - 1)) / (steps + 1.5));
    const step = Math.min(1.5 * small, (W - 2.5 * small) / Math.max(1, steps - 1));
    return {
      W,
      H,
      d,
      copy,
      small,
      cellW,
      seat: (i: number) => {
        const row = rowOf(i);
        return { x: W / 2 + ((i + 1 - 2 ** row + 0.5) / 2 ** row - 0.5) * treeW, y: top + (row + 0.5) * rowH };
      },
      cell: (i: number) => W / 2 + (i - (seats - 1) / 2) * cellW,
      arrayY: top + rows * rowH + 0.375 * rem + copy / 2,
      lineY: H - lineH / 2,
      line: (j: number) => (j === 0 ? 0.7 * small : 2 * small + (j - 1) * step),
      gone: (k: number, of: number) => W - small / 2 - (of - 1 - k) * Math.min(step, small + 0.1875 * rem),
    };
  }, [size, rows, seats, setup]);

  function act(m: Move) {
    const now = live.current;
    if (run.over || done(setup, now)) return;
    const r = apply(setup, now, m);
    if (r.cost) run.spend(r.cost);
    if (!r.ok) {
      // A tap that trades nothing is only worth a sound while a bead is loose.
      if (m.type !== 'trade' || now.loose !== null) feel.thud();
      if (r.cost) {
        setRefused(true);
        later(420, () => setRefused(false));
      }
      return;
    }
    live.current = r.state;
    setS(r.state);
    if (m.type === 'trade') feel.bead(Math.round(t(now.heap[now.loose!]) * 9), 10);
    else feel.bead();
    if (r.state.loose === null && (m.type === 'trade' || now.loose !== null)) later(220, () => feel.clack());
    if (done(setup, r.state)) {
      later(360, () => feel.run(Math.max(2, Math.min(8, r.state.heap.length))));
      later(1050, () => run.solve());
    }
  }

  function key(e: KeyboardEvent) {
    const i = live.current.loose;
    if (i === null) return;
    if (e.key === 'ArrowUp') act({ type: 'trade', with: parent(i) });
    else if (e.key === 'ArrowLeft') act({ type: 'trade', with: 2 * i + 1 });
    else if (e.key === 'ArrowRight') act({ type: 'trade', with: 2 * i + 2 });
    else return;
    e.preventDefault();
  }

  const out = broken(s.heap);
  const ask = asks(setup, s);
  const op = setup.ops[s.at];
  /** The press, or pair of presses, for the operation that comes next; it waits while a bead is loose. */
  const form = op === undefined ? null : op === 'take' ? 'take' : setup.keep !== undefined && s.heap.length >= setup.keep ? 'choose' : 'add';
  const near = s.loose === null ? [] : [parent(s.loose), ...kids(s.loose, s.heap.length)];

  return (
    <div className="py" tabIndex={0} onKeyDown={key}>
      <Readout value={out} label={out === 1 ? 'parent larger than a child' : 'parents larger than a child'} />

      <div className="py__stage" ref={stage}>
        {g && (
          <>
            <svg className="py__lines" width={g.W} height={g.H} aria-hidden>
              {Array.from({ length: seats - 1 }, (_, k) => {
                const i = k + 1;
                const a = g.seat(parent(i));
                const b = g.seat(i);
                const held = i < s.heap.length;
                return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} data-hot={held && s.heap[parent(i)] > s.heap[i] ? '' : undefined} data-empty={held ? undefined : ''} />;
              })}
              <line x1={g.cell(0) - g.cellW / 2} x2={g.cell(seats - 1) + g.cellW / 2} y1={g.arrayY} y2={g.arrayY} />
              <line x1={0} x2={g.W} y1={g.lineY} y2={g.lineY} />
            </svg>

            {Array.from({ length: seats }, (_, i) => (
              <span key={i}>
                {i >= s.heap.length && <i className="py__seat" style={{ left: g.seat(i).x, top: g.seat(i).y, '--d': `${g.d * 0.42}px` } as CSSProperties} />}
                <i className="py__seat" style={{ left: g.cell(i), top: g.arrayY, '--d': `${g.copy * 0.5}px` } as CSSProperties} />
                <span className="py__index" style={{ left: g.cell(i), top: g.arrayY + g.copy / 2 }}>{i}</span>
              </span>
            ))}

            {setup.ops.map((o, index) => {
              const j = index - s.at;
              return o === 'take' && j >= 0 ? <i key={index} className="py__want" style={{ left: g.line(j), top: g.lineY, '--d': `${g.small * (j === 0 ? 1.35 : 1)}px` } as CSSProperties} /> : null;
            })}

            {beads.map((bead) => {
              const seat = s.heap.indexOf(bead);
              const left = s.gone.indexOf(bead);
              const j = setup.ops.indexOf(bead) - s.at;
              const at = seat >= 0 ? g.seat(seat) : left >= 0 ? { x: g.gone(left, s.gone.length), y: g.lineY } : { x: g.line(j), y: g.lineY };
              const d = seat >= 0 ? g.d * (0.74 + 0.26 * t(bead)) : g.small * (left < 0 && j === 0 ? 1.35 : 1);
              return (
                <button
                  key={bead}
                  type="button"
                  className="bead py__bead"
                  data-t=""
                  data-held={seat >= 0 && seat === s.loose ? '' : undefined}
                  data-near={seat >= 0 && near.includes(seat) ? '' : undefined}
                  data-no={refused && seat === 0 ? '' : undefined}
                  disabled={seat < 0}
                  style={{ left: at.x, top: at.y, '--d': `${d}px`, '--t': t(bead) } as CSSProperties}
                  onClick={() => act({ type: 'trade', with: seat })}
                  aria-label={seat >= 0 ? `Bead ${bead}, seat ${seat}${seat === s.loose ? ', out of place' : ''}` : `Bead ${bead}`}
                >
                  {bead}
                </button>
              );
            })}

            {s.heap.map((bead, i) => (
              <span key={bead} className="bead py__copy" data-t="" data-held={i === s.loose ? '' : undefined} style={{ left: g.cell(i), top: g.arrayY, '--d': `${g.copy}px`, '--t': t(bead) } as CSSProperties}>
                {bead}
              </span>
            ))}
          </>
        )}
      </div>

      <div className="py__keys">
        {form === 'choose' ? (
          <>
            <Press kind="quiet" onClick={() => act({ type: 'pass' })} disabled={ask === null}>Let {op} pass</Press>
            <Press kind="hue" onClick={() => act({ type: 'put' })} disabled={ask === null}>Put {op} on top</Press>
          </>
        ) : form ? (
          <Press kind="hue" onClick={() => act({ type: 'next' })} disabled={ask === null}>{form === 'take' ? 'Take the smallest' : `Add ${op}`}</Press>
        ) : null}
      </div>
    </div>
  );
}

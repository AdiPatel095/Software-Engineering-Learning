// Neighbors, the board: one rod, beads sized and colored by value. Under the neighbors rule a bead is
// dragged along the rod and trades places with each bead it passes (one swap each); under the other rule
// two taps trade any two. The figure above counts the pairs still out of order.

import { createElement, Fragment, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { inOrder, inversions, swapped } from './logic.ts';

css('games/neighbors/neighbors.css');

export default function Board({ level }: BoardProps<Setup>) {
  const { beads, rule } = level.setup;
  const n = beads.length;
  const run = useRun();
  const [row, setRow] = useState(beads);
  const [picked, setPicked] = useState<number | null>(null);
  /** The bead under the finger and how far it sits from its seat, in px. */
  const [held, setHeld] = useState<{ value: number; dx: number } | null>(null);
  const drag = useRef<{ value: number; x: number; moved: boolean } | null>(null);
  const rowRef = useRef(row);
  rowRef.current = row;
  const [rod, size] = useSize<HTMLDivElement>();
  const step = size.width / n;
  const out = inversions(row);

  function trade(i: number, j: number) {
    const next = swapped(rowRef.current, i, j);
    rowRef.current = next;
    setRow(next);
    run.spend();
    feel.bead(next[j] - 1, n);
    if (inOrder(next)) {
      setTimeout(() => feel.run(n), 250);
      setTimeout(() => run.solve(), 950);
    }
  }

  function down(e: PointerEvent<HTMLButtonElement>, value: number) {
    if (run.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { value, x: e.clientX, moved: false };
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || rule !== 'neighbors' || run.over) return;
    let dx = e.clientX - d.x;
    const at = rowRef.current.indexOf(d.value);
    // Passing the middle of a neighbor trades places with it. The finger keeps the bead; the neighbor moves.
    if (dx > step * 0.55 && at < n - 1) {
      trade(at, at + 1);
      d.x += step;
      dx -= step;
      d.moved = true;
    } else if (dx < -step * 0.55 && at > 0) {
      trade(at, at - 1);
      d.x -= step;
      dx += step;
      d.moved = true;
    }
    if (Math.abs(dx) > 4) d.moved = true;
    const edge = (at === 0 && dx < 0) || (at === n - 1 && dx > 0);
    setHeld({ value: d.value, dx: edge ? dx * 0.2 : dx });
  }

  function up(value: number) {
    const d = drag.current;
    drag.current = null;
    setHeld(null);
    if (!d || d.moved || run.over) return;
    // A tap: pick a bead, then tap the one to trade with.
    const at = rowRef.current.indexOf(value);
    if (picked === null) {
      setPicked(value);
      feel.bead(value - 1, n);
      return;
    }
    const from = rowRef.current.indexOf(picked);
    setPicked(null);
    if (from === at) return;
    if (rule === 'neighbors' && Math.abs(from - at) !== 1) {
      feel.thud();
      return;
    }
    trade(from, at);
  }

  function key(e: KeyboardEvent, value: number) {
    if (run.over || rule !== 'neighbors') return;
    const at = rowRef.current.indexOf(value);
    if (e.key === 'ArrowRight' && at < n - 1) trade(at, at + 1);
    if (e.key === 'ArrowLeft' && at > 0) trade(at, at - 1);
  }

  return (
    <div className="nb" style={{ '--n': n } as CSSProperties}>
      <Readout value={out} label={out === 1 ? 'pair out of order' : 'pairs out of order'} />
      <div className="nb__rod" ref={rod}>
        {beads.map((value) => {
          const at = row.indexOf(value);
          const mine = held?.value === value;
          return (
            <button
              key={value}
              type="button"
              className="bead nb__bead"
              data-t=""
              data-held={mine || picked === value ? '' : undefined}
              data-drag={mine ? '' : undefined}
              style={{ '--t': (value - 1) / (n - 1), '--at': at, '--dx': mine ? `${held.dx}px` : '0px' } as CSSProperties}
              onPointerDown={(e) => down(e, value)}
              onPointerMove={move}
              onPointerUp={() => up(value)}
              onPointerCancel={() => up(value)}
              onKeyDown={(e) => key(e, value)}
              aria-label={`Bead ${value}, seat ${at + 1}`}
            >
              {value}
            </button>
          );
        })}
      </div>
    </div>
  );
}

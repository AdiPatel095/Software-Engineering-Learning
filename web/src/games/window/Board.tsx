// Window, the board: a strip of beads with a frame over it. The frame's two edges are bone bars; each has a
// grip on the rod under the strip that can be dragged, and a pair of keys. The window says what it holds (a
// color twice, or its sum), the figure is the best stretch found so far, and a line under the strip marks
// where that stretch is. "That is the best" ends the run when it is true and costs two steps when it is not.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { claim, move, PENALTY, start, total, twice, type Claim, type Edge } from './logic.ts';

css('games/window/window.css');

/** Timers that die with the board, so a restart never hears from the run before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
}

const LETTERS = 'ABCDEF';
const beadsOf = (k: number) => (k === 1 ? '1 bead' : `${k} beads`);

export default function Board({ level }: BoardProps<Setup>) {
  const { strip } = level.setup;
  const n = strip.beads.length;
  const run = useRun();
  const live = useRef(run);
  live.current = run;
  const later = useLater();
  const [s, setS] = useState(start);
  /** The state as of the last step, for a drag that takes several steps between two paints. */
  const now = useRef(s);
  const over = useRef(false);
  const [done, setDone] = useState(false);
  /** Why the last claim was wrong, until the window moves again. */
  const [refused, setRefused] = useState<Exclude<Claim, 'right'> | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  const dragging = useRef<Edge | null>(null);

  function step(edge: Edge, by: -1 | 1): boolean {
    if (live.current.over || over.current) return false;
    const r = move(strip, now.current, edge, by);
    if (!r.moved) {
      feel.thud();
      return false;
    }
    const found = r.state.best !== now.current.best;
    now.current = r.state;
    setS(r.state);
    setRefused(null);
    live.current.spend();
    if (found) feel.clack();
    else feel.bead(edge === 'left' ? r.state.l : r.state.r, n + 1);
    return true;
  }

  function say() {
    if (live.current.over || over.current) return;
    const verdict = claim(strip, now.current);
    if (verdict === 'right') {
      over.current = true;
      setDone(true);
      setRefused(null);
      const best = now.current.best!;
      feel.run(best[1] - best[0]);
      later(() => live.current.solve(), 900);
    } else {
      live.current.spend(PENALTY);
      setRefused(verdict);
      feel.thud();
    }
  }

  const box = () => track.current!.getBoundingClientRect();

  /** An edge follows the finger, one seat and one step at a time. */
  function follow(edge: Edge, x: number) {
    const b = box();
    const to = Math.max(0, Math.min(n, Math.round(((x - b.left) / b.width) * n)));
    for (let guard = 0; guard <= n; guard++) {
      const at = edge === 'left' ? now.current.l : now.current.r;
      if (at === to || !step(edge, to > at ? 1 : -1)) break;
    }
  }

  function grab(e: PointerEvent<HTMLButtonElement>, edge: Edge) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = edge;
  }

  /** A tap on the strip: outside the window, the edge on that side takes the bead in; inside, the nearer edge lets go. */
  function tap(e: PointerEvent<HTMLDivElement>) {
    const b = box();
    const seat = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n)));
    const { l, r } = now.current;
    if (seat >= r) step('right', 1);
    else if (seat < l) step('left', -1);
    else {
      const middle = b.left + ((l + r) / 2 / n) * b.width;
      const fromLeft = seat - l;
      const fromRight = r - 1 - seat;
      if (fromLeft < fromRight || (fromLeft === fromRight && e.clientX < middle)) step('left', 1);
      else step('right', -1);
    }
  }

  function key(e: KeyboardEvent, edge: Edge) {
    if (e.key === 'ArrowLeft') step(edge, -1);
    else if (e.key === 'ArrowRight') step(edge, 1);
    else if (e.key === 'Enter') say();
    else return;
    e.preventDefault();
  }

  const size = s.r - s.l;
  const repeats = strip.kind === 'clean' ? twice(strip, s.l, s.r) : [];
  const sum = total(strip, s.l, s.r);
  const best = s.best ? s.best[1] - s.best[0] : 0;

  const holds =
    size === 0
      ? 'the window is empty'
      : strip.kind === 'clean'
        ? `${beadsOf(size)}, ${repeats.length ? `${repeats.map((c) => LETTERS[c]).join(' and ')} twice` : 'no color twice'}`
        : `${beadsOf(size)}, sum ${sum}: ${sum >= strip.need ? `at least ${strip.need}` : `under ${strip.need}`}`;
  const why: Record<Exclude<Claim, 'right'>, string> = {
    unseen: 'not yet: beads right of the window are unseen',
    open: strip.kind === 'clean' ? 'not yet: the window holds a color twice' : `not yet: the window still holds ${strip.need} or more`,
    short: strip.kind === 'clean' ? 'not yet: a longer stretch is still unseen' : 'not yet: a shorter stretch is still unseen',
  };
  const label = done
    ? strip.kind === 'clean'
      ? 'beads: the longest stretch with no color twice'
      : `beads: the shortest stretch that reaches ${strip.need}`
    : best === 0
      ? 'no stretch found yet'
      : strip.kind === 'clean'
        ? 'beads in the longest stretch found'
        : 'beads in the shortest stretch found';

  return (
    <div className="wd" data-kind={strip.kind} style={{ '--n': n, '--l': s.l, '--r': s.r } as CSSProperties}>
      <Readout value={best} label={label} />

      <div className="wd__field">
        <p className="wd__holds t-label" data-refused={refused ? '' : undefined} aria-live="polite">{refused ? why[refused] : holds}</p>
        <div className="wd__strip" ref={track} onPointerDown={tap}>
          <i className="wd__band" />
          {strip.beads.map((v, i) => {
            const inside = i >= s.l && i < s.r;
            return (
              <span
                key={i}
                className="bead wd__bead"
                data-i={i}
                data-c={strip.kind === 'clean' ? v : undefined}
                data-t={strip.kind === 'sum' ? '' : undefined}
                data-in={inside ? '' : undefined}
                data-twice={inside && repeats.includes(v) ? '' : undefined}
                data-best={done && s.best && i >= s.best[0] && i < s.best[1] ? '' : undefined}
                style={{ '--at': i, ...(strip.kind === 'sum' && { '--t': (v - 1) / 8 }) } as CSSProperties}
              >
                {strip.kind === 'clean' ? LETTERS[v] : v}
              </span>
            );
          })}
          <i className="wd__edge" data-edge="left" />
          <i className="wd__edge" data-edge="right" />
          {s.best && <i className="wd__best" style={{ '--from': s.best[0], '--to': s.best[1] } as CSSProperties} />}
        </div>
        <div className="wd__rail" onPointerDown={tap}>
          {(['left', 'right'] as const).map((edge) => (
            <button
              key={edge}
              type="button"
              className="bead wd__grip"
              data-state="unknown"
              data-edge={edge}
              onPointerDown={(e) => grab(e, edge)}
              onPointerMove={(e) => dragging.current === edge && follow(edge, e.clientX)}
              onPointerUp={() => (dragging.current = null)}
              onPointerCancel={() => (dragging.current = null)}
              onKeyDown={(e) => key(e, edge)}
              aria-label={`The ${edge} edge of the window`}
            />
          ))}
        </div>
      </div>

      <div className="wd__keys">
        <div className="wd__group">
          <Press kind="quiet" icon="back" className="wd__key" data-move="left-back" onClick={() => step('left', -1)} disabled={s.l === 0} aria-label="Left edge one seat left" />
          <Press kind="quiet" icon="next" className="wd__key" data-move="left-fwd" onClick={() => step('left', 1)} disabled={s.l === s.r} aria-label="Left edge one seat right" />
          <span className="t-label">left edge</span>
        </div>
        <div className="wd__group">
          <Press kind="quiet" icon="back" className="wd__key" data-move="right-back" onClick={() => step('right', -1)} disabled={s.r === s.l} aria-label="Right edge one seat left" />
          <Press kind="quiet" icon="next" className="wd__key" data-move="right-fwd" onClick={() => step('right', 1)} disabled={s.r === n} aria-label="Right edge one seat right" />
          <span className="t-label">right edge</span>
        </div>
      </div>

      <Press kind="hue" className="wd__claim" onClick={say} disabled={done}>That is the best</Press>
    </div>
  );
}

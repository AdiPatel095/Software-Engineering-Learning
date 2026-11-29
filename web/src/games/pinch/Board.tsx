// Pinch, the board: a beam over a sorted rod. The two held beads sit on one end of the beam and the target
// on the other, so the beam tips toward whichever is heavier. Under the rod, two hands slide on a rod of
// their own: drag one, tap beside it, or use its keys. The figure counts the pairs the beam has not ruled
// out, and a bead dims once no pair that uses it is left.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { beam, hasPair, held, open, solved, spent, start, step, type Hand } from './logic.ts';

css('games/pinch/pinch.css');

/** Timers that die with the board, so a restart never hears from the run before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
}

const WORDS = { heavy: 'too heavy', light: 'too light', level: 'level', met: '' } as const;

export default function Board({ level }: BoardProps<Setup>) {
  const { beads, target } = level.setup;
  const n = beads.length;
  const exists = hasPair(beads, target);
  const run = useRun();
  const live = useRef(run);
  live.current = run;
  const later = useLater();
  const [s, setS] = useState(() => start(beads, target));
  /** The state as of the last step, for a drag that takes several steps between two paints. */
  const now = useRef(s);
  const over = useRef(false);
  /** What the last step did to the pairs. */
  const [note, setNote] = useState<{ text: string; waste: boolean } | null>(null);
  const rod = useRef<HTMLDivElement | null>(null);
  const dragging = useRef<Hand | null>(null);

  function move(hand: Hand, by: -1 | 1): boolean {
    if (live.current.over || over.current) return false;
    const r = step(now.current, hand, by);
    if (!r.moved) {
      feel.thud();
      return false;
    }
    now.current = r.state;
    setS(r.state);
    live.current.spend();
    feel.bead(hand === 'left' ? r.state.left : r.state.right, n);
    const left = open(r.state);
    if (solved(r.state)) {
      over.current = true;
      setNote(null);
      later(() => feel.run(exists ? 2 : n), 220);
      later(() => live.current.solve(), 950);
    } else if (r.state.left === r.state.right) {
      setNote({ text: `the hands met with ${left === 1 ? '1 pair' : `${left} pairs`} not ruled out`, waste: true });
    } else if (r.ruled > 0) {
      setNote({ text: `${r.ruled === 1 ? '1 pair' : `${r.ruled} pairs`} ruled out`, waste: false });
    } else {
      setNote({ text: 'nothing ruled out', waste: true });
    }
    return true;
  }

  /** The seat under a pointer. */
  function seatAt(x: number): number {
    const box = rod.current!.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.floor(((x - box.left) / box.width) * n)));
  }

  /** A hand follows the finger, one seat and one step at a time. */
  function follow(hand: Hand, x: number) {
    const to = seatAt(x);
    for (let guard = 0; guard < n; guard++) {
      const at = hand === 'left' ? now.current.left : now.current.right;
      if (at === to || !move(hand, to > at ? 1 : -1)) break;
    }
  }

  function grab(e: PointerEvent<HTMLButtonElement>, hand: Hand) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = hand;
  }

  /** A tap on the rod: the hand nearer to it takes one step toward it. */
  function tap(e: PointerEvent<HTMLDivElement>) {
    const to = seatAt(e.clientX);
    const { left, right } = now.current;
    if (to < left) move('left', -1);
    else if (to > right) move('right', 1);
    else if (to > left && to < right) {
      const box = rod.current!.getBoundingClientRect();
      const middle = box.left + ((left + right + 1) / 2 / n) * box.width;
      if (to - left < right - to || (to - left === right - to && e.clientX < middle)) move('left', 1);
      else move('right', -1);
    }
  }

  function key(e: KeyboardEvent, hand: Hand) {
    if (e.key === 'ArrowLeft') move(hand, -1);
    else if (e.key === 'ArrowRight') move(hand, 1);
    else return;
    e.preventDefault();
  }

  const reading = beam(s);
  const done = solved(s);
  const left = open(s);
  const sum = held(s);
  // The beam tips toward the heavier side, further the further off the sum is.
  const tilt = reading === 'heavy' ? -Math.min(9, 3 + (sum - target) * 0.5) : reading === 'light' ? Math.min(9, 3 + (target - sum) * 0.5) : 0;
  const t = (i: number) => i / (n - 1);

  const label = done
    ? exists
      ? `pair makes ${target}: ${beads[s.left]} + ${beads[s.right]}`
      : `pairs left: no two beads make ${target}`
    : left === 1
      ? 'pair not yet ruled out'
      : 'pairs not yet ruled out';

  return (
    <div className="pn" style={{ '--n': n, '--left': s.left, '--right': s.right } as CSSProperties}>
      <div className="pn__top">
        <Readout value={done && exists ? 1 : left} label={label} />
        <p className="pn__note t-label" data-waste={note?.waste ? '' : undefined} aria-live="polite">{note?.text ?? ''}</p>
      </div>

      <div className="pn__scale" data-beam={reading} style={{ '--tilt': `${tilt}deg` } as CSSProperties}>
        <div className="pn__beam">
          <span className="pn__pan pn__pan--pair">
            {reading !== 'met' && (
              <>
                <Bead t={t(s.left)}>{beads[s.left]}</Bead>
                <Bead t={t(s.right)}>{beads[s.right]}</Bead>
              </>
            )}
          </span>
          <span className="pn__pan pn__pan--target">
            <Bead state="unknown">{target}</Bead>
          </span>
        </div>
        <span className="pn__post" />
        <p className="pn__word" aria-live="polite">
          {reading === 'met' ? (done ? `no pair makes ${target}` : 'one bead is not a pair') : (
            <>
              <span className="t-figure">{sum}</span> {WORDS[reading]}
            </>
          )}
        </p>
      </div>

      <div className="pn__rods">
        <div className="pn__rod" ref={rod} onPointerDown={tap}>
          {beads.map((v, i) => {
            const mine = i === s.left || i === s.right;
            return (
              <span
                key={i}
                className="bead pn__bead"
                data-t=""
                data-i={i}
                data-held={mine && reading !== 'met' ? '' : undefined}
                data-found={done && exists && mine ? '' : undefined}
                data-state={!mine && (i < s.left || i > s.right) && spent(s, i) ? 'dim' : undefined}
                style={{ '--t': t(i), '--at': i } as CSSProperties}
              >
                {v}
              </span>
            );
          })}
        </div>
        <div className="pn__hands" onPointerDown={tap}>
          {(['left', 'right'] as const).map((hand) => (
            <button
              key={hand}
              type="button"
              className="bead pn__hand"
              data-state="unknown"
              data-hand={hand}
              onPointerDown={(e) => grab(e, hand)}
              onPointerMove={(e) => dragging.current === hand && follow(hand, e.clientX)}
              onPointerUp={() => (dragging.current = null)}
              onPointerCancel={() => (dragging.current = null)}
              onKeyDown={(e) => key(e, hand)}
              aria-label={`The ${hand} hand, on ${beads[hand === 'left' ? s.left : s.right]}`}
            />
          ))}
        </div>
      </div>

      <div className="pn__keys">
        <div className="pn__group">
          <Press kind="quiet" icon="back" className="pn__key" data-move="left-out" onClick={() => move('left', -1)} disabled={s.left === 0} aria-label="Left hand one seat left" />
          <Press icon="next" className="pn__key" data-move="left-in" onClick={() => move('left', 1)} disabled={s.left === s.right} aria-label="Left hand one seat right" />
          <span className="t-label">left hand</span>
        </div>
        <div className="pn__group">
          <Press icon="back" className="pn__key" data-move="right-in" onClick={() => move('right', -1)} disabled={s.left === s.right} aria-label="Right hand one seat left" />
          <Press kind="quiet" icon="next" className="pn__key" data-move="right-out" onClick={() => move('right', 1)} disabled={s.right === n - 1} aria-label="Right hand one seat right" />
          <span className="t-label">right hand</span>
        </div>
      </div>
    </div>
  );
}

// The loop, the board, in two parts. First the steps of the company's process lie in a jumble down a rod: tap
// one, then another, and they trade seats; "Set the order" counts the steps out of place and slides each to
// its own seat. Then a rod of 20 hour beads is spread across the tracks the loop weighs, each shown with its
// weight; "Lock the hours" counts the hours that would have to move, and shows where.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { follow, misplaced, placed, surplus, swapped, type Setup } from './logic.ts';

css('games/loop/loop.css');

type Phase = 'order' | 'checked' | 'hours' | 'locked';

export default function Board({ level }: BoardProps<Setup>) {
  const { steps, jumble, tracks, hours } = level.setup;
  const n = steps.length;
  const run = useRun();
  const [phase, setPhase] = useState<Phase>('order');
  /** `order[seat]` is the index of the step lying in that seat. */
  const [order, setOrder] = useState(jumble);
  const [picked, setPicked] = useState<number | null>(null);
  /** Steps that were out of place when the order was set, by step index. */
  const [strays, setStrays] = useState<boolean[]>(() => steps.map(() => false));
  const [spread, setSpread] = useState<number[]>(() => tracks.map(() => 0));
  /** Hours counted as adrift so far, once the hours are locked. */
  const [counted, setCounted] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const target = follow(tracks, hours);
  const on = placed(spread);
  const extra = surplus(spread, target);

  function tapStep(seat: number) {
    if (run.over || phase !== 'order') return;
    if (picked === null) {
      setPicked(seat);
      feel.bead(seat, n);
      return;
    }
    if (picked !== seat) {
      setOrder(swapped(order, picked, seat));
      feel.clack();
    }
    setPicked(null);
  }

  function setTheOrder() {
    if (run.over || phase !== 'order') return;
    const off = misplaced(order);
    const wrong = steps.map((_, step) => off[order.indexOf(step)]);
    setPicked(null);
    setStrays(wrong);
    setPhase('checked');
    let k = 0;
    order.forEach((_, seat) => {
      if (!off[seat]) return;
      later(200 + k++ * 170, () => {
        run.spend();
        feel.thud();
      });
    });
    // Every step slides to its own seat, and the rod plays in order.
    later(260 + k * 170, () => {
      setOrder(steps.map((_, i) => i));
      feel.run(n);
    });
  }

  function move(track: number, by: 1 | -1) {
    if (run.over || phase !== 'hours') return;
    if ((by > 0 && on >= hours) || (by < 0 && spread[track] === 0)) {
      feel.thud();
      return;
    }
    setSpread(spread.map((h, i) => (i === track ? h + by : h)));
    feel.bead(spread[track] + by, 10);
  }

  function lock() {
    if (run.over || phase !== 'hours' || on !== hours) return;
    setPhase('locked');
    const adrift = extra.reduce((a, b) => a + b, 0);
    for (let k = 0; k < adrift; k++) {
      later(250 + k * 170, () => {
        run.spend();
        setCounted(k + 1);
        feel.thud();
      });
    }
    if (!adrift) later(250, () => feel.run(tracks.length));
    later(900 + adrift * 170, () => run.solve());
  }

  const sorting = phase === 'order' || phase === 'checked';
  const locked = phase === 'locked';
  // Hours adrift light up one by one, track after track, as they are counted.
  let before = 0;

  return (
    <div className="lp" data-phase={phase} data-over={run.over ? '' : undefined} style={{ '--n': n, '--tracks': tracks.length } as CSSProperties}>
      <Readout value={on} label={on === 1 ? 'hour placed' : 'hours placed'} />

      {sorting && (
        <>
          <ol className="lp__steps">
            {steps.map((s, step) => {
              const seat = order.indexOf(step);
              return (
                <li key={step} style={{ '--at': seat } as CSSProperties}>
                  <button type="button" className="lp__step" onClick={() => tapStep(seat)} aria-pressed={picked === seat} aria-label={`Seat ${seat + 1}: ${s.name}${s.note ? `, ${s.note}` : ''}`}>
                    <i
                      className="bead lp__bead"
                      data-t={phase === 'checked' ? '' : undefined}
                      data-state={phase === 'checked' ? undefined : 'unknown'}
                      data-held={picked === seat ? '' : undefined}
                      data-stray={strays[step] ? '' : undefined}
                      style={{ '--t': step / Math.max(1, n - 1) } as CSSProperties}
                      aria-hidden
                    >
                      {phase === 'checked' ? step + 1 : ''}
                    </i>
                    <span className="lp__words">
                      <b>{s.name}</b>
                      {s.note && <span className="t-label">{s.note}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="lp__keys">
            {phase === 'order' ? (
              <Press kind="hue" onClick={setTheOrder}>Set the order</Press>
            ) : (
              <Press kind="hue" onClick={() => setPhase('hours')}>Spread the hours</Press>
            )}
          </div>
        </>
      )}

      {!sorting && (
        <>
          <div className="lp__pool" role="img" aria-label={`${hours - on} hours left to place`}>
            {Array.from({ length: hours }, (_, i) => (
              <i key={i} data-gone={i >= hours - on ? '' : undefined} />
            ))}
          </div>
          <ul className="lp__tracks">
            {tracks.map((t, i) => {
              const kept = locked ? Math.min(spread[i], target[i]) : spread[i];
              const over = locked ? extra[i] : 0;
              const missing = locked ? Math.max(0, target[i] - spread[i]) : 0;
              const from = before;
              before += over;
              return (
                <li key={t.id} className="lp__track">
                  <p className="lp__name">
                    <b>{t.name}</b>
                    <span className="t-label">{t.pct}%</span>
                  </p>
                  {!locked && <Press kind="quiet" size="small" onClick={() => move(i, -1)} disabled={spread[i] === 0} aria-label={`One hour less on ${t.name}`}>-</Press>}
                  <div className="lp__rod" role="img" aria-label={`${spread[i]} hours on ${t.name}`}>
                    {Array.from({ length: kept }, (_, k) => (
                      <i key={k} className="lp__hour" />
                    ))}
                    {Array.from({ length: over }, (_, k) => (
                      <i key={`o${k}`} className="lp__hour" data-adrift={from + k < counted ? '' : undefined} />
                    ))}
                    {Array.from({ length: missing }, (_, k) => (
                      <i key={`m${k}`} className="lp__hour" data-seat="" />
                    ))}
                  </div>
                  {locked ? (
                    <span className="lp__due t-figure">{target[i]}</span>
                  ) : (
                    <Press kind="quiet" size="small" onClick={() => move(i, 1)} disabled={on >= hours} aria-label={`One hour more on ${t.name}`}>+</Press>
                  )}
                </li>
              );
            })}
          </ul>
          {!locked && (
            <div className="lp__keys">
              <Press kind="hue" onClick={lock} disabled={on !== hours}>Lock the hours</Press>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Echoes, the board: a question is a ring holding the number of steps it asks about; an answer is a bead
// holding the number of ways. Tapping a ring splits it into the two questions below it, and answers climb
// back up as sums. Beads asking the same question light together. With a notebook, a rod under the tree
// keeps the first answer to each question, and a ring whose question is on it is read for nothing. On the
// last level there is no tree: only the notebook, filled from the left.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { asked, canFill, emptyTable, fill, plan, repeats, solved, start, tap, TOP, tree } from './logic.ts';

css('games/echoes/echoes.css');

/** How much of a bead's width one character of its number may take. */
const fit = (text: string | number) => [0.5, 0.5, 0.42, 0.34, 0.28, 0.23][Math.min(5, String(text).length)];
const times = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'table' ? <Table level={level} /> : <Tree level={level} />;
}

function Tree({ level }: BoardProps<Setup>) {
  const { n, mode } = level.setup;
  const book = mode === 'book';
  const run = useRun();
  const [s, setS] = useState(() => start(n, book));
  /** The question last touched: every bead asking it lights. */
  const [echo, setEcho] = useState<number | null>(null);
  /** Beads that have their answer in the rules but not yet on the board: an answer climbs one bead at a time. */
  const [veiled, setVeiled] = useState<Record<string, true>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [box, size] = useSize<HTMLDivElement>();

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Without a notebook the whole tree will be asked for, so every bead has its place from the start. With
  // one, the tree is drawn as it stands and closes up around what was never asked.
  const whole = useMemo(() => plan(tree(n), n), [n]);
  const p = useMemo(() => (book ? plan(s.order.map((id) => s.beads[id]), n) : whole), [book, s, n, whole]);
  const rem = useMemo(() => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, [size.width, size.height]);

  const scale = Math.min(Math.min(5 * rem, size.width * 0.2) / TOP, size.width / p.width, size.height / p.height);
  const wide = Math.min(1.8, size.width / (p.width * scale));
  const tall = Math.min(1.9, size.height / (p.height * scale));
  const at = (id: string) => {
    const spot = p.spots[id];
    return { x: size.width / 2 + (spot.x - p.width / 2) * scale * wide, y: size.height / 2 + (spot.y - p.height / 2) * scale * tall, d: spot.d * scale };
  };

  const shown = (id: string) => s.beads[id].answer !== null && !veiled[id];
  /** The notebook shows a question once a bead that answered it shows its answer. */
  const written = (k: number) => book && s.known[k] !== null && (k < 2 || s.order.some((id) => s.beads[id].k === k && shown(id)));

  function act(id: string) {
    const bead = s.beads[id];
    setEcho(bead.k);
    if (run.over) return;
    const echoed = s.order.some((other) => other !== id && s.beads[other].k === bead.k && s.beads[other].split);
    const r = tap(s, id);
    if (r.did === 'none') {
      feel.bead(bead.k, n + 1);
      return;
    }
    setS(r.state);
    const climb = r.answered.filter((a) => r.state.beads[a].k >= 2);
    if (r.did === 'split') {
      run.spend();
      if (echoed) feel.thud();
      else feel.bead(bead.k, n + 1);
    } else feel.clack();
    // The first answer shows at once; each bead above it takes its sum a beat later.
    const later = r.did === 'split' ? climb : climb.slice(1);
    if (later.length) {
      setVeiled((v) => ({ ...v, ...Object.fromEntries(later.map((a) => [a, true as const])) }));
      later.forEach((a, i) => {
        timers.current.push(
          setTimeout(() => {
            setVeiled(({ [a]: _, ...rest }) => rest);
            feel.bead(r.state.beads[a].k, n + 1);
          }, (i + 1) * 130),
        );
      });
    }
    if (solved(r.state)) timers.current.push(setTimeout(() => run.solve(), later.length * 130 + 700));
  }

  /** A touch that lands beside a small ring still counts for the nearest one. */
  function near(e: MouseEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    const frame = e.currentTarget.getBoundingClientRect();
    let best: string | null = null;
    let gap = 0.875 * rem;
    for (const id of s.order) {
      if (s.beads[id].split || s.beads[id].answer !== null) continue;
      const spot = at(id);
      const away = Math.hypot(spot.x - (e.clientX - frame.left), spot.y - (e.clientY - frame.top)) - spot.d / 2;
      if (away < gap) {
        gap = away;
        best = id;
      }
    }
    if (best !== null) act(best);
  }

  return (
    <div className="ec">
      <Readout value={repeats(s)} label={repeats(s) === 1 ? 'question asked again' : 'questions asked again'} />

      <div className="ec__tree" ref={box} onClick={near}>
        {size.width > 0 &&
          s.order.map((id) => {
            const bead = s.beads[id];
            const spot = at(id);
            const above = id === '' ? spot : at(id.slice(0, -1));
            const done = shown(id);
            const state = done ? 'done' : bead.split || bead.answer !== null ? 'wait' : written(bead.k) ? 'free' : 'ask';
            const text = done ? bead.answer! : bead.k;
            return (
              <button
                key={id}
                type="button"
                className="bead ec__node"
                data-id={id || 'top'}
                data-s={state}
                data-echo={echo === bead.k ? '' : undefined}
                style={{ '--d': `${spot.d}px`, '--t': bead.k / n, '--fs': bead.k < 2 ? 0.62 : fit(text), left: spot.x, top: spot.y, '--ec-px': `${above.x - spot.x}px`, '--ec-py': `${above.y - spot.y}px`, '--ec-fx': `${above.x}px`, '--ec-fy': `${above.y}px` } as CSSProperties}
                onClick={() => act(id)}
                aria-label={`ways(${bead.k}), ${done ? bead.answer : 'no answer yet'}`}
              >
                {spot.d >= 15 ? text : null}
              </button>
            );
          })}
      </div>

      <p className="ec__status t-label">{echo === null ? ' ' : `ways(${echo}) asked ${times(asked(s, echo))}`}</p>

      {book && (
        <div className="ec__book" style={{ '--n': n + 1 } as CSSProperties}>
          <div className="ec__seats">
            {s.known.map((value, k) => (
              <span key={k} className="ec__seat">
                <span className="bead ec__entry" data-t="" data-state={written(k) ? undefined : 'seat'} data-echo={echo === k ? '' : undefined} style={{ '--t': k / n, '--fs': fit(written(k) ? value! : '') } as CSSProperties}>
                  {written(k) ? value : null}
                </span>
                <span className="t-label">{k}</span>
              </span>
            ))}
          </div>
          <span className="t-label">notebook</span>
        </div>
      )}
    </div>
  );
}

function Table({ level }: BoardProps<Setup>) {
  const { n } = level.setup;
  const run = useRun();
  const [t, setT] = useState(() => emptyTable(n));
  const last = t.findLastIndex((v) => v !== null);

  function press(k: number) {
    if (run.over || t[k] !== null) return;
    if (!canFill(t, k)) {
      feel.thud();
      return;
    }
    setT(fill(t, k));
    run.spend();
    feel.bead(k, n + 1);
    if (k === n) setTimeout(() => run.solve(), 800);
  }

  return (
    <div
      className="ec ec--table"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        press(last + 1);
        e.preventDefault();
      }}
    >
      <Readout value={t[last]!} label={`${t[last] === 1 ? 'way' : 'ways'} to climb ${last} ${last === 1 ? 'step' : 'steps'}`} />

      <div className="ec__table">
        {t.map((value, k) => (
          <button key={k} type="button" className="ec__cell" onClick={() => press(k)} aria-label={`ways(${k}), ${value ?? 'empty'}`}>
            {/* Only the last two answers are ever looked at again: the older ones go quiet. */}
            <span className="bead ec__entry" data-t="" data-state={value === null ? 'seat' : k < last - 1 ? 'dim' : undefined} data-next={k === last + 1 ? '' : undefined} style={{ '--t': k / n, '--fs': fit(value ?? '') } as CSSProperties}>
              {value}
            </span>
            <span className="t-label">{k}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Dead ends, the board. Queens: every row is a rod; a ring is a square no queen attacks, a dot is one under
// attack, and a queen is a bead. Tap a ring in the next row to place a queen, tap the last queen to lift it.
// Sum: a rod of numbers decided from the left; a taken bead drops to the rod below. The figure counts the
// choices that had to be undone.

import { createElement, Fragment, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { attacked, attackers, blocked, decide, fate, left, lift, place, queensDone, startQueens, startSum, taken, undo } from './logic.ts';

css('games/deadends/deadends.css');

type SumSetup = Extract<Setup, { kind: 'sum' }>;
const undoneLabel = (count: number) => (count === 1 ? 'choice that had to be undone' : 'choices that had to be undone');

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.kind === 'queens' ? <Queens n={level.setup.n} /> : <Sum setup={level.setup} />;
}

function Queens({ n }: { n: number }) {
  const run = useRun();
  const [q, setQ] = useState(() => startQueens(n));
  /** A refused placement: the square, and the rows whose queens attack it. */
  const [refused, setRefused] = useState<{ row: number; col: number; by: number[] } | null>(null);
  const next = q.cols.length;
  const stuck = blocked(q);

  function tap(row: number, col: number) {
    if (run.over) return;
    if (row === next - 1 && q.cols[row] === col) {
      setQ(lift(q));
      feel.bead();
      return;
    }
    if (row !== next) {
      feel.thud();
      return;
    }
    run.spend();
    const placed = place(q, col);
    if (!placed.ok) {
      feel.thud();
      setRefused({ row, col, by: attackers(q.cols, row, col) });
      setTimeout(() => setRefused(null), 560);
      return;
    }
    setQ(placed.q);
    feel.bead(col, n);
    if (queensDone(placed.q)) {
      setTimeout(() => feel.run(n), 250);
      setTimeout(() => run.solve(), 950);
    }
  }

  return (
    <div className="de" style={{ '--n': n } as CSSProperties}>
      <Readout value={q.undone} label={undoneLabel(q.undone)} />

      <div className="de__board">
        {Array.from({ length: n }, (_, row) => (
          <div key={row} className="de__row" data-next={row === next ? '' : undefined}>
            {Array.from({ length: n }, (_, col) => {
              const queen = q.cols[row] === col;
              const under = row >= next && attacked(q.cols, row, col);
              const state = queen ? 'queen' : row < next ? 'past' : under ? 'attacked' : 'free';
              return (
                <button
                  key={col}
                  type="button"
                  className="de__square"
                  data-at={`${row},${col}`}
                  data-s={state}
                  data-last={queen && row === next - 1 && !queensDone(q) ? '' : undefined}
                  data-tried={!queen && row >= next && q.tried[row].includes(col) ? '' : undefined}
                  data-no={refused && refused.row === row && refused.col === col ? '' : undefined}
                  data-by={queen && refused?.by.includes(row) ? '' : undefined}
                  onClick={() => tap(row, col)}
                  aria-label={`Row ${row + 1}, square ${col + 1}: ${queen ? 'queen' : state === 'attacked' ? 'under attack' : state === 'free' ? 'free' : 'empty'}`}
                >
                  <i className={queen ? 'bead' : undefined} />
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="de__status t-label" data-dead={stuck ? '' : undefined}>
        {queensDone(q) ? `${n} queens, none attacked` : stuck ? `no free square in row ${next + 1}: lift the last queen` : `row ${next + 1} of ${n}`}
      </p>
    </div>
  );
}

function Sum({ setup }: { setup: SumSetup }) {
  const run = useRun();
  const [s, setS] = useState(() => startSum(setup.beads, setup.target));
  const at = s.picks.length;
  const total = taken(s);
  const state = fate(s);
  const most = Math.max(...setup.beads);
  const bead = setup.beads[at];

  function choose(take: boolean) {
    if (run.over) return;
    if (state !== 'open') {
      feel.thud();
      return;
    }
    const after = decide(s, take);
    run.spend();
    setS(after);
    const then = fate(after);
    if (then === 'hit') {
      feel.clack();
      setTimeout(() => run.solve(), 900);
    } else if (then === 'open') feel.bead(setup.beads[at], most + 1);
    else feel.thud();
  }

  function back() {
    if (run.over || !s.picks.length) return;
    setS(undo(s));
    feel.bead();
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === 'ArrowDown') choose(true);
    else if (e.key === 'ArrowRight' || e.key === ' ') choose(false);
    else if (e.key === 'Backspace' || e.key === 'ArrowLeft') back();
    else return;
    e.preventDefault();
  }

  const dead = state === 'over' || state === 'short';

  return (
    <div className="de de--sum" style={{ '--n': setup.beads.length } as CSSProperties} tabIndex={0} onKeyDown={key}>
      <Readout value={s.undone} label={undoneLabel(s.undone)} />

      <div className="de__sum">
        <div className="de__rods">
          {setup.beads.map((value, i) => (
            <span key={i} className="de__slot" data-s={i >= at ? (i === at && state === 'open' ? 'next' : 'wait') : s.picks[i] ? 'taken' : 'skipped'}>
              <span className="bead" data-t="" data-state={i < at && !s.picks[i] ? 'dim' : undefined} style={{ '--t': (value - 1) / Math.max(1, most - 1), '--size': 0.5 + (0.5 * value) / most } as CSSProperties}>
                {value}
              </span>
            </span>
          ))}
        </div>
        <p className="de__total" data-dead={dead ? '' : undefined}>
          <span className="t-figure">{total}</span>
          <span className="t-label">of {setup.target}</span>
        </p>
        <p className="de__status t-label" data-dead={dead ? '' : undefined}>
          {state === 'hit' ? `exactly ${setup.target}` : state === 'over' ? `dead end: past ${setup.target}` : state === 'short' ? (left(s) === 0 ? 'dead end: no beads left' : `dead end: the ${left(s)} left is not enough`) : `${left(s)} left to choose from`}
        </p>
      </div>

      <div className="de__keys">
        <Press kind="quiet" onClick={back} disabled={!s.picks.length || state === 'hit'}>
          Undo
        </Press>
        <Press kind="quiet" onClick={() => choose(false)} disabled={state !== 'open'}>
          Skip {state === 'open' ? bead : ''}
        </Press>
        <Press kind="hue" onClick={() => choose(true)} disabled={state !== 'open'}>
          Take {state === 'open' ? bead : ''}
        </Press>
      </div>
    </div>
  );
}

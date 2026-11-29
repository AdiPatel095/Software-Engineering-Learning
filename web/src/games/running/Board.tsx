// Running total, the board: the questions as bars stacked over the rod of numbers (the one being asked
// lies on the rod), a second rod under it for the running totals, and between the two a line that shows
// which seats the sum holds so far. Tap a bead to read it into the sum; tap the next empty seat below to
// write a total; tap a total to read it, and a second to take away what that one covers. When the line
// under the numbers matches the bar over them, the question is answered and the stack drops by one.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { answers, coverage, prefix, rangeSum, sumOf, type Question } from './logic.ts';

css('games/running/running.css');

/** Timers that die with the board, so a restart never hears from the run before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
}

const seatsOf = ([from, to]: Question) => (from === to ? `seat ${from + 1}` : `seats ${from + 1} to ${to + 1}`);

export default function Board({ level }: BoardProps<Setup>) {
  const { beads, questions } = level.setup;
  const n = beads.length;
  const sums = useMemo(() => prefix(beads), [beads]);
  const low = Math.min(...beads);
  const high = Math.max(...beads);
  const run = useRun();
  const live = useRef(run);
  live.current = run;
  const later = useLater();
  /** The question being asked. */
  const [at, setAt] = useState(0);
  /** How many totals are written. */
  const [built, setBuilt] = useState(0);
  /** What is in the sum: the seats read directly, and the totals read (two at most). */
  const [picked, setPicked] = useState<number[]>([]);
  const [totals, setTotals] = useState<number[]>([]);
  const [reads, setReads] = useState(0);
  /** The answer just made, shown for a moment before the next question. */
  const [made, setMade] = useState<string | null>(null);
  const busy = useRef(false);

  const q = at < questions.length ? questions[at] : null;

  /** Put the sum in a new state and see whether it answers the question. */
  function settle(nextPicked: number[], nextTotals: number[]) {
    setPicked(nextPicked);
    setTotals(nextTotals);
    if (!q || !answers(n, q, nextPicked, nextTotals)) return;
    busy.current = true;
    const last = at + 1 === questions.length;
    setMade(q[0] === q[1] ? `${seatsOf(q)} holds ${rangeSum(beads, q)}` : `${seatsOf(q)} add up to ${rangeSum(beads, q)}`);
    later(() => feel.run(Math.min(8, q[1] - q[0] + 1)), 120);
    later(() => {
      setAt(at + 1);
      if (last) {
        // The last answer stays on the board.
        later(() => live.current.solve(), 400);
        return;
      }
      setMade(null);
      setPicked([]);
      setTotals([]);
      busy.current = false;
    }, 1000);
  }

  function tapBead(k: number) {
    if (run.over || busy.current || !q) return;
    if (picked.includes(k)) {
      // Taking a bead back out is free; the read is already spent.
      feel.bead();
      settle(picked.filter((x) => x !== k), totals);
      return;
    }
    run.spend();
    setReads((r) => r + 1);
    feel.bead(beads[k] - low, high - low + 1);
    settle([...picked, k], totals);
  }

  function tapTotal(t: number) {
    if (run.over || busy.current || !q) return;
    if (t === built) {
      run.spend();
      setBuilt(built + 1);
      feel.clack();
      return;
    }
    if (t > built) {
      feel.thud();
      return;
    }
    if (totals.includes(t)) {
      feel.bead();
      settle(picked, totals.filter((x) => x !== t));
      return;
    }
    if (totals.length === 2) {
      feel.thud();
      return;
    }
    run.spend();
    setReads((r) => r + 1);
    feel.bead(t, n);
    settle(picked, [...totals, t]);
  }

  const cover = coverage(n, picked, totals);
  const value = sumOf(beads, picked, totals);
  const pair = [...totals].sort((a, b) => a - b);
  const terms = [...(pair.length === 2 ? [`${sums[pair[1]]} − ${sums[pair[0]]}`] : pair.length === 1 ? [`${sums[pair[0]]}`] : []), ...[...picked].sort((a, b) => a - b).map((k) => `${beads[k]}`)];
  const working = terms.length === 0 ? 'nothing in the sum' : terms.length === 1 && pair.length < 2 ? `sum ${value}` : `${terms.join(' + ')} = ${value}`;

  return (
    <div className="rt" style={{ '--n': n, '--asks': questions.length } as CSSProperties}>
      <div className="rt__top">
        <Readout value={reads} label={reads === 1 ? 'bead read' : 'beads read'} />
        <p className="rt__ask t-label" aria-live="polite">
          {q ? `question ${at + 1} of ${questions.length}: ${seatsOf(q)}` : 'every question answered'}
        </p>
      </div>

      <div className="rt__field">
        <div className="rt__stack" aria-hidden>
          {questions.map((ask, i) =>
            i < at ? null : (
              <i key={i} className="rt__bar" data-now={i === at ? '' : undefined} data-made={i === at && made ? '' : undefined} style={{ '--from': ask[0], '--to': ask[1], '--row': i - at } as CSSProperties} />
            ),
          )}
        </div>
        <div className="rt__rod">
          {beads.map((v, k) => (
            <button
              key={k}
              type="button"
              className="bead rt__bead"
              data-t=""
              data-i={k}
              data-held={picked.includes(k) ? '' : undefined}
              style={{ '--t': (v - low) / Math.max(1, high - low), '--at': k } as CSSProperties}
              onClick={() => tapBead(k)}
              aria-label={`Seat ${k + 1}: ${v}${picked.includes(k) ? ', in the sum' : ''}`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="rt__cover" aria-hidden>
          {cover.map((times, k) => (
            <i key={k} className="rt__tick" data-times={Math.min(2, times)} style={{ '--at': k } as CSSProperties} />
          ))}
        </div>
        <div className="rt__rod rt__rod--totals">
          {beads.map((_, t) =>
            t < built ? (
              <button key={t} type="button" className="bead rt__total" data-i={t} data-held={totals.includes(t) ? '' : undefined} style={{ '--at': t } as CSSProperties} onClick={() => tapTotal(t)} aria-label={`Running total at seat ${t + 1}: ${sums[t]}${totals.includes(t) ? ', in the sum' : ''}`}>
                {sums[t]}
              </button>
            ) : (
              <button key={t} type="button" className="bead rt__total" data-i={t} data-state="seat" data-next={t === built ? '' : undefined} style={{ '--at': t } as CSSProperties} onClick={() => tapTotal(t)} tabIndex={t === built ? 0 : -1} aria-label={t === built ? `Write the running total at seat ${t + 1}` : `Seat ${t + 1}: no total yet`}>
                {t === built ? '+' : ''}
              </button>
            ),
          )}
        </div>
        <p className="rt__name t-label">running totals</p>
      </div>

      <p className="rt__sum" data-made={made ? '' : undefined} aria-live="polite">{made ?? working}</p>
    </div>
  );
}

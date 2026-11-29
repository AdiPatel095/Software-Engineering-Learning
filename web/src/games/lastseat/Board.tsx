// The last seat, the board. Levels 1 to 3: the seat over the two buyers' steps (lostupdate's Threads). Level 1:
// tap a buyer to run their next step. Level 2: press a remedy and watch the worst schedule played against it.
// Level 3: choose what happens to a late payment. Level 4: a waiting room and the rate it lets people in.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press, Tally } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import { Threads, type Col } from '../lostupdate/Threads.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import {
  canRun, CROWD, FIXES, LATE, lateState, LIMIT, NAMES, noteOf, RATES, REMEDY_LABEL, rush, seatWords, start, step, STEP_LABEL, stepsOf, TURNS, worst,
  type Fix, type LateChoice, type Remedy, type State,
} from './logic.ts';

css('games/lastseat/lastseat.css');

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  const kind = level.setup.kind;
  if (kind === 'rush') return <Rush />;
  return <SeatBoard kind={kind} />;
}

function Seat({ s }: { s: State }) {
  const twice = s.tickets >= 2;
  const who = s.sold ? s.owner : s.holder;
  return (
    <Bead d={3} state={twice ? 'hot' : who === null ? 'seat' : undefined} label={`the seat: ${seatWords(s)}`}>
      {who === null ? '' : NAMES[who]}
    </Bead>
  );
}

function columns(r: Remedy, s: State, running: boolean): Col[] {
  const pills = stepsOf(r).map((st, i) => ({ id: `${st}${i}`, label: STEP_LABEL[st] }));
  return [0, 1].map((b) => {
    const me = s.buyers[b];
    const ended = !canRun(r, s, b);
    return {
      name: NAMES[b],
      note: noteOf(s, b),
      pills,
      done: me.pc,
      mood: ended ? 'ended' : running ? 'ready' : 'still',
      hot: s.tickets >= 2,
    };
  });
}

function SeatBoard({ kind }: { kind: 'break' | 'fix' | 'late' }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [s, setS] = useState<State>(() => (kind === 'late' ? lateState() : start()));
  const [remedy, setRemedy] = useState<Remedy>('plain');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [marked, setMarked] = useState<Partial<Record<Fix | LateChoice, 'right' | 'wrong'>>>({});
  const ended = useRef(false);

  // ---------- level 1: the player is the scheduler ----------
  function onRun(b: number) {
    if (kind !== 'break' || run.over || busy || ended.current) return;
    if (!canRun('plain', s, b)) {
      feel.thud();
      return;
    }
    run.spend();
    const next = step('plain', s, b);
    setS(next);
    setStatus('');
    if (next.tickets > s.tickets) feel.clack();
    else feel.bead(next.buyers[b].pc - 1, 4);
    if (next.tickets >= 2) {
      ended.current = true;
      later(1000, () => runNow.current.solve());
    } else if (!canRun('plain', next, 0) && !canRun('plain', next, 1)) {
      setBusy(true);
      setStatus('one ticket: nothing went wrong');
      feel.thud();
      later(900, () => {
        setS(start());
        setStatus('');
        setBusy(false);
      });
    }
  }

  // ---------- level 2: the game plays its worst schedule against a remedy ----------
  function tryFix(f: Fix) {
    if (run.over || busy || ended.current || marked[f]) return;
    const w = worst(f);
    setRemedy(f);
    setBusy(true);
    setStatus('');
    let cur = start();
    setS(cur);
    const gap = still() ? 0 : 400;
    const finish = () => {
      const right = cur.tickets < 2;
      setStatus(`${REMEDY_LABEL[f]}: ${right ? 'one ticket' : 'two tickets'}`);
      const nextMarks = { ...marked, [f]: right ? 'right' : 'wrong' } as typeof marked;
      setMarked(nextMarks);
      setBusy(false);
      if (right) feel.run(2);
      else {
        feel.thud();
        runNow.current.spend();
      }
      if (nextMarks.hold === 'right' && nextMarks.guard === 'right') {
        ended.current = true;
        later(1000, () => runNow.current.solve());
      }
    };
    if (still()) {
      cur = w.schedule.reduce((x, b) => step(f, x, b), cur);
      setS(cur);
      finish();
      return;
    }
    w.schedule.forEach((b, i) =>
      later(gap * (i + 1), () => {
        cur = step(f, cur, b);
        setS(cur);
        feel.bead(i, w.schedule.length);
      }),
    );
    later(gap * (w.schedule.length + 1), finish);
  }

  // ---------- level 3: the late payment ----------
  function decide(id: LateChoice) {
    if (run.over || ended.current || marked[id]) return;
    const c = LATE.find((x) => x.id === id)!;
    setMarked((m) => ({ ...m, [id]: c.right ? 'right' : 'wrong' }));
    setStatus(c.status);
    if (!c.right) {
      run.spend();
      feel.thud();
      return;
    }
    ended.current = true;
    setS((x) => ({ ...x, buyers: [{ ...x.buyers[0], stopped: true, refunded: true }, x.buyers[1]] }));
    feel.clack();
    later(1000, () => runNow.current.solve());
  }

  const cols = columns(remedy, s, kind === 'break' && !busy && !run.over);
  // Level 3 shows A waiting at pay.
  if (kind === 'late' && !ended.current) cols[0].mood = 'asleep';

  return (
    <div className="lastseat" data-kind={kind}>
      <div className="lastseat__head">
        <Readout value={s.tickets} label="tickets for this seat" />
        <p className="lastseat__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="lastseat__stage lastseat__stage--seat">
        <Seat s={s} />
        <Threads className="lastseat__threads" cols={cols} slots={6} onRun={kind === 'break' ? onRun : undefined} />
      </div>

      <div className="lastseat__actions">
        {kind === 'fix' && (
          <div className="lastseat__rows lastseat__rows--fix">
            {FIXES.map((f) => (
              <button key={f} type="button" className="lastseat__row" data-remedy={f} data-result={marked[f]} disabled={run.over || busy || ended.current || !!marked[f]} onClick={() => tryFix(f)}>
                {REMEDY_LABEL[f]}
              </button>
            ))}
          </div>
        )}
        {kind === 'late' && (
          <div className="lastseat__rows">
            {LATE.map((c) => (
              <button key={c.id} type="button" className="lastseat__row" data-choice={c.id} data-result={marked[c.id]} disabled={run.over || ended.current || !!marked[c.id]} onClick={() => decide(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- level 4: the waiting room ----------

function Rush() {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [rate, setRate] = useState<number | null>(null);
  /** Turns played; null before the doors open. */
  const [turn, setTurn] = useState<number | null>(null);

  const plan = rate === null ? null : rush(rate);
  const played = turn ?? 0;
  const waiting = plan ? CROWD - plan.admitted.slice(0, played).reduce((a, b) => a + b, 0) : CROWD;
  const thisTurn = plan && played > 0 ? plan.admitted[played - 1] : 0;

  function open() {
    if (run.over || rate === null || turn !== null) return;
    const p = rush(rate);
    if (still()) {
      setTurn(TURNS);
      later(800, () => runNow.current.solve(p.cost));
      return;
    }
    setTurn(0);
    for (let t = 1; t <= TURNS; t++)
      later(300 * t, () => {
        setTurn(t);
        if (p.admitted[t - 1] > LIMIT) feel.thud();
        else if (p.admitted[t - 1] > 0) feel.bead(t - 1, TURNS);
      });
    later(300 * TURNS + 800, () => runNow.current.solve(p.cost));
  }

  const lit = Math.ceil(thisTurn / 5);
  return (
    <div className="lastseat" data-kind="rush">
      <div className="lastseat__head">
        <Readout value={waiting} label="still waiting" />
        <p className="lastseat__status t-label" aria-live="polite" />
      </div>

      <div className="lastseat__stage">
        <div className="lastseat__room">
          <div className="lastseat__line">
            <span className="t-label">waiting room</span>
            <Tally total={20} count={Math.ceil(waiting / 10)} label={`${waiting} waiting, a bead for every 10`} />
          </div>
          <div className="lastseat__line">
            <span className="t-label">let in this turn</span>
            <span className="lastseat__lane" role="img" aria-label={`${thisTurn} let in this turn, a bead for every 5`}>
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} data-in={i < lit ? '' : undefined} data-over={i < lit && i >= LIMIT / 5 ? '' : undefined} style={{ '--i': i } as CSSProperties} />
              ))}
            </span>
          </div>
          <p className="t-label lastseat__turn">turn {played} of {TURNS}</p>
        </div>
      </div>

      <div className="lastseat__actions lastseat__actions--rush">
        <div className="lastseat__rates">
          {RATES.map((r) => (
            <button
              key={r}
              type="button"
              className="lastseat__rate t-figure"
              data-rate={r}
              data-on={rate === r ? '' : undefined}
              aria-pressed={rate === r}
              aria-label={`let in ${r} a turn`}
              disabled={run.over || turn !== null}
              onClick={() => {
                setRate(r);
                feel.bead(RATES.indexOf(r), RATES.length);
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <Press kind="hue" data-act="open" disabled={rate === null || turn !== null || run.over} onClick={open}>
          Open the doors
        </Press>
      </div>
    </div>
  );
}

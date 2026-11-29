// Isolation, the board: the ladder of isolation levels with a bead on the one in force, the table as a rod
// of beads (bone while a write is still open), and the two transactions as rods of steps. Tap a transaction
// to run its next step. When the anomaly has happened, the level is raised by one and the same schedule is
// run again, to show the step that now waits or the transaction that is aborted.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Icon, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { ISO_NAME, LADDER, begin, finished, happened, lowest, peek, replay, run, type Db, type Did, type Iso, type Setup } from './logic.ts';

css('games/anomalies/anomalies.css');

const NAME = ['transaction 1', 'transaction 2'];

/** Timers that die with the board, so a run that was restarted is never finished by the one before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
}

const shown = (setup: Setup, value: number | undefined) => (value === undefined ? '' : (setup.show?.[value] ?? String(value)));
/** A value's place on the ramp. A count can be larger than any value in the table. */
const ramp = (setup: Setup, value: number) => ({ '--t': Math.min(1, value / setup.top) }) as CSSProperties;
/** Where values are words, zero is the bead that is off. */
const off = (setup: Setup, value: number) => !!setup.show && value === 0;

/** What a transaction's last move came to, in a few words. */
function tell(setup: Setup, db: Db, t: number, did: Did): string {
  const txn = db.txns[t];
  if (did === 'waits') return `${NAME[t]} waits for ${NAME[1 - t]}`;
  if (did === 'aborted') return `${NAME[t]} is aborted: ${txn.why}`;
  const op = db.programs[t][txn.pc - 1];
  const mark = txn.marks[txn.pc - 1];
  switch (op.do) {
    case 'read':
      return `${NAME[t]} read ${shown(setup, mark.value)}`;
    case 'count':
      return `${NAME[t]} counted ${mark.value}`;
    case 'write':
      return mark.state === 'skipped' ? `${NAME[t]}: ${op.otherwise ?? 'no change'}` : `${NAME[t]} wrote ${shown(setup, mark.value)}, not committed yet`;
    case 'insert':
      return `${NAME[t]} added a row, not committed yet`;
    case 'commit':
      return `${NAME[t]} committed`;
    case 'rollback':
      return `${NAME[t]} rolled back`;
  }
}

function Ladder({ iso, onPick }: { iso: Iso; onPick?: (iso: Iso) => void }) {
  return (
    <div className="an__ladder" style={{ '--i': LADDER.indexOf(iso) } as CSSProperties} role="radiogroup" aria-label="Isolation level">
      <span className="bead an__level" aria-hidden />
      {LADDER.map((l) => (
        <button key={l} type="button" className="an__rung" role="radio" aria-checked={l === iso} data-on={l === iso ? '' : undefined} data-fixed={onPick ? undefined : ''} tabIndex={onPick ? 0 : -1} onClick={() => onPick?.(l)}>
          {ISO_NAME[l]}
        </button>
      ))}
    </div>
  );
}

function Table({ setup, db }: { setup: Setup; db: Db }) {
  return (
    <div className="an__table">
      {db.order.map((name) => {
        const kept = db.rows[name].findLast((v) => v.at !== null);
        const open = db.rows[name].find((v) => v.at === null);
        return (
          <span key={name} className="an__row">
            <span className="an__versions">
              {kept && (
                <span key={kept.at} className="bead an__kept" data-t={off(setup, kept.value) ? undefined : ''} data-state={off(setup, kept.value) ? 'dim' : undefined} style={ramp(setup, kept.value)}>
                  {shown(setup, kept.value)}
                </span>
              )}
              {open && (
                <span className="bead an__open" data-state="unknown">
                  {shown(setup, open.value)}
                </span>
              )}
            </span>
            <span className="t-label">{name}</span>
          </span>
        );
      })}
    </div>
  );
}

function Txns({ setup, db, onRun, order }: { setup: Setup; db: Db; onRun?: (t: number) => void; order?: number[][] }) {
  return (
    <div className="an__txns">
      {[0, 1].map((t) => {
        const txn = db.txns[t];
        const ended = txn.state === 'committed' || txn.state === 'aborted';
        const steps = db.programs[t].map((op, i) => {
          const mark = txn.marks[i];
          const flagged = db.flags.some((f) => f.anomaly === setup.anomaly && f.txn === t && f.step === i);
          const plain = mark?.value === undefined || (op.do !== 'count' && off(setup, mark.value));
          const state = !mark ? 'seat' : mark.state === 'waiting' ? 'seat' : mark.state === 'aborted' || flagged ? 'hot' : plain ? 'dim' : undefined;
          return (
            <span key={i} className="an__step" data-next={!ended && i === txn.pc ? '' : undefined} data-done={mark && mark.state !== 'waiting' ? '' : undefined} data-off={ended && !mark ? '' : undefined}>
              <span className="bead" data-state={state} data-t={state ? undefined : ''} style={state ? undefined : ramp(setup, mark!.value!)}>
                {!mark ? (
                  order?.[t][i]
                ) : mark.state === 'waiting' ? (
                  <Icon name="lock" size={1} />
                ) : mark.state === 'aborted' || op.do === 'rollback' ? (
                  <Icon name="close" size={1} />
                ) : mark.value !== undefined ? (
                  op.do === 'count' ? mark.value : shown(setup, mark.value)
                ) : mark.state === 'done' ? (
                  <Icon name="check" size={1} />
                ) : null}
              </span>
              <span className="an__say">{mark?.state === 'skipped' && op.do === 'write' && op.otherwise ? op.otherwise : op.say}</span>
            </span>
          );
        });
        const name = (
          <span className="t-label an__name" data-hot={txn.why && txn.why !== 'rolled back' ? '' : undefined}>
            {NAME[t]}
            {txn.why ? `: ${txn.why}` : ''}
          </span>
        );
        return onRun ? (
          <button key={t} type="button" className="an__txn" data-txn={t} data-ended={ended ? '' : undefined} onClick={() => onRun(t)} aria-label={`Run the next step of ${NAME[t]}`}>
            {name}
            {steps}
          </button>
        ) : (
          <div key={t} className="an__txn" data-ended={ended ? '' : undefined}>
            {name}
            {steps}
          </div>
        );
      })}
    </div>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.given ? <Chooser setup={level.setup} schedule={level.setup.given} /> : <Scheduler setup={level.setup} />;
}

// ---------- make it break, then raise the level ----------

function Scheduler({ setup }: { setup: Setup }) {
  const game = useRun();
  const later = useLater();
  const [db, setDb] = useState(() => begin(setup));
  /** Every tap of this schedule, waits included, so that it can be run again as it was. */
  const [taps, setTaps] = useState<number[]>([]);
  const [phase, setPhase] = useState<'play' | 'clean' | 'broken' | 'again' | 'held'>('play');
  const [said, setSaid] = useState('');
  const raised = LADDER[LADDER.indexOf(setup.iso) + 1];

  function step(t: number) {
    if (game.over || phase !== 'play') return;
    const r = run(db, t);
    if (r.did === 'nothing') return;
    setDb(r.db);
    setTaps([...taps, t]);
    setSaid(tell(setup, r.db, t, r.did));
    if (r.did === 'waits') {
      feel.thud();
      return;
    }
    game.spend();
    feel.bead(r.db.steps, 8);
    if (happened(setup, r.db)) {
      setPhase('broken');
      setSaid(setup.broke);
      later(250, () => feel.clack());
    } else if (finished(r.db)) {
      setPhase('clean');
      setSaid('both are done, and there was no anomaly');
    }
  }

  function again() {
    setDb(begin(setup));
    setTaps([]);
    setSaid('');
    setPhase('play');
  }

  /** The same schedule, one level up. */
  function raise() {
    if (game.over || phase !== 'broken') return;
    const frames = replay(setup, raised, taps);
    setPhase('again');
    setDb(begin(setup, raised));
    setSaid(`${ISO_NAME[raised]}: the same schedule`);
    feel.bead(LADDER.indexOf(raised), LADDER.length);
    frames.forEach((f, i) =>
      later(640 * (i + 1), () => {
        setDb(f.db);
        setSaid(tell(setup, f.db, f.txn, f.did));
        if (f.did === 'ran') feel.bead(f.db.steps, 8);
        else feel.thud();
      }),
    );
    later(640 * (frames.length + 1), () => {
      setPhase('held');
      setSaid(`no anomaly at ${ISO_NAME[raised]}`);
      later(1000, () => game.solve());
    });
  }

  const broken = phase === 'broken';
  return (
    <div className="an">
      <Ladder iso={db.iso} />
      <div className="an__top">
        <Table setup={setup} db={db} />
        <Readout value={peek(setup, db)} label="what transaction 2 can see" />
      </div>
      <Txns setup={setup} db={db} onRun={phase === 'play' ? step : undefined} />
      <p className="an__said" data-hot={broken ? '' : undefined} aria-live="polite">
        {said}
      </p>
      <div className="an__keys">
        {phase === 'clean' ? (
          <Press kind="quiet" icon="again" onClick={again}>
            Run them again
          </Press>
        ) : (
          <Press kind="hue" className="an__raise" data-off={broken ? undefined : ''} disabled={!broken} onClick={raise}>
            Raise it to {ISO_NAME[raised]}
          </Press>
        )}
      </div>
    </div>
  );
}

// ---------- a schedule is given: find the lowest level that makes it safe ----------

function Chooser({ setup, schedule }: { setup: Setup; schedule: number[] }) {
  const game = useRun();
  const later = useLater();
  const [iso, setIso] = useState<Iso>(setup.iso);
  const [db, setDb] = useState(() => begin(setup, setup.iso));
  const [running, setRunning] = useState(false);
  const [said, setSaid] = useState('');
  const [wrong, setWrong] = useState(false);

  /** The place of every step in the schedule, counted from 1. */
  const order: number[][] = [[], []];
  schedule.forEach((t, i) => order[t].push(i + 1));

  function pick(l: Iso) {
    if (game.over || running) return;
    setIso(l);
    setDb(begin(setup, l));
    setSaid('');
    setWrong(false);
    feel.bead(LADDER.indexOf(l), LADDER.length);
  }

  function go() {
    if (game.over || running) return;
    const frames = replay(setup, iso, schedule);
    setRunning(true);
    setWrong(false);
    setDb(begin(setup, iso));
    setSaid('');
    frames.forEach((f, i) =>
      later(620 * (i + 1), () => {
        setDb(f.db);
        setSaid(tell(setup, f.db, f.txn, f.did));
        if (f.did === 'ran') feel.bead(f.db.steps, 8);
        else feel.thud();
      }),
    );
    later(620 * (frames.length + 1), () => {
      const broke = frames.some((f) => happened(setup, f.db));
      if (!broke && iso === lowest(setup, schedule)) {
        setSaid(`safe at ${ISO_NAME[iso]}, and at nothing lower`);
        feel.clack();
        later(900, () => game.solve());
        return;
      }
      game.spend(2);
      feel.thud();
      setWrong(true);
      setSaid(broke ? `${ISO_NAME[iso]}: ${setup.broke}` : 'safe, but a lower level is safe too');
      setRunning(false);
    });
  }

  return (
    <div className="an">
      <Ladder iso={iso} onPick={pick} />
      <div className="an__top">
        <Table setup={setup} db={db} />
        <Readout value={peek(setup, db)} label="what transaction 2 can see" />
      </div>
      <Txns setup={setup} db={db} order={order} />
      <p className="an__said" data-hot={wrong ? '' : undefined} aria-live="polite">
        {said}
      </p>
      <div className="an__keys">
        <Press kind="hue" disabled={running} onClick={go}>
          Run it at {ISO_NAME[iso]}
        </Press>
      </div>
    </div>
  );
}

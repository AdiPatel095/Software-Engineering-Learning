// Through the proxy, the board. A path of four stops (caller, proxy, submit(), table) on one rod, the table
// under it, and the level's one setting. A call sends a small bead from the caller to submit(), through the
// proxy or under it; the proxy fills while a transaction is open and turns hot at a rollback; the rows are
// written, and a rollback takes away the ones it covers.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { meets, outcome, rows, sceneOf, type Outcome, type Scene, type Setup } from './logic.ts';

css('games/proxy/proxy.css');

const STOPS = ['caller', 'proxy', 'submit()', 'table'] as const;

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

/** A row of the table: absent, there, or being taken away by a rollback. */
type Row = 'none' | 'there' | 'leaving';

/** The scene field a level's setting changes, and its value for a way. */
function settingOf(setup: Setup, way: number): [keyof Scene, string] {
  const [key, value] = Object.entries(setup.ways[way].set)[0] as [keyof Scene, unknown];
  return [key, String(value)];
}

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [way, setWay] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  /** Where the travelling bead is: null when there is no call under way. */
  const [at, setAt] = useState<number | null>(null);
  /** How the call under way goes: through the proxy, or under it. */
  const [under, setUnder] = useState(false);
  const [proxy, setProxy] = useState<'seat' | 'open' | 'hot'>('seat');
  const [report, setReport] = useState<Row>('none');
  const [audit, setAudit] = useState<Row>('none');
  const [count, setCount] = useState(0);

  const hasAudit = setup.target.audit !== undefined;
  const scene = sceneOf(setup, way);

  function call() {
    if (run.over || busy) return;
    run.spend();
    const s = sceneOf(setup, way);
    const o = outcome(s);
    setBusy(true);
    setStatus('');
    setReport('none');
    setAudit('none');
    setProxy('seat');
    setUnder(s.via === 'self');
    setAt(0);
    const quick = still();
    const step = quick ? 0 : 300;
    const reach = (stop: number) => {
      setAt(stop);
      feel.bead(stop, STOPS.length);
      if (stop === 1 && o.tx) setProxy('open');
    };
    const write = () => {
      setReport('there');
      if (s.audit !== 'none') setAudit('there');
      feel.clack();
    };
    const leave = () => {
      setAt(null);
      setStatus(o.says);
      if (o.rolledBack) {
        setProxy('hot');
        setReport('leaving');
        if (s.audit === 'self') setAudit('leaving');
        later(() => {
          setReport(o.report ? 'there' : 'none');
          setAudit(o.audit ? 'there' : 'none');
          settle(o);
        }, quick ? 0 : 400);
      } else {
        setProxy('seat');
        settle(o);
      }
    };
    if (quick) {
      reach(1);
      reach(2);
      write();
      leave();
      return;
    }
    later(() => reach(1), step);
    later(() => reach(2), 2 * step);
    later(write, 2 * step + 100);
    later(leave, 3 * step + 100);
  }

  function settle(o: Outcome) {
    setCount(rows(o));
    if (meets(o, setup.target)) {
      feel.clack();
      later(() => runNow.current.solve(), 1000);
      return;
    }
    feel.thud();
    setBusy(false);
  }

  const [key] = settingOf(setup, 0);
  const locked = busy || run.over;

  return (
    <div className="proxy">
      <div className="proxy__head">
        <Readout value={count} label="rows in the table" />
        <p className="proxy__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="proxy__stage">
        <div className="proxy__path" data-under={scene.via === 'self' ? '' : undefined}>
          <i className="proxy__rod" aria-hidden />
          <i className="proxy__bypass" aria-hidden />
          {STOPS.map((name, i) => (
            <div key={name} className="proxy__stop">
              <Bead
                d={2.75}
                className="proxy__node"
                state={i === 1 ? (proxy === 'hot' ? 'hot' : proxy === 'open' ? undefined : 'seat') : 'dim'}
                label={i === 1 ? `proxy: ${proxy === 'open' ? 'transaction open' : proxy === 'hot' ? 'rolled back' : 'no transaction'}` : name}
              />
              <span className="t-label">{name}</span>
            </div>
          ))}
          {at !== null && (
            <span className="proxy__call" data-under={under ? '' : undefined} style={{ '--at': at } as CSSProperties}>
              <Bead d={1.25} state="unknown" label="the call" />
            </span>
          )}
        </div>

        <div className="proxy__table">
          <TableRow name="report" row={report} />
          {hasAudit && <TableRow name="audit" row={audit} />}
        </div>

        <div className="proxy__setting">
          <span className="t-label">{setup.setting}</span>
          <div className="proxy__ways">
            {setup.ways.map((w, i) => {
              const [, value] = settingOf(setup, i);
              return (
                <button
                  key={w.label}
                  type="button"
                  className="proxy__way t-code"
                  data-set={key}
                  data-way={value}
                  aria-pressed={way === i}
                  disabled={locked}
                  onClick={() => {
                    if (locked || way === i) return;
                    setWay(i);
                    feel.bead(i, 2);
                  }}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="proxy__actions">
        <Press kind="hue" data-act="call" disabled={locked} onClick={call}>
          Call
        </Press>
      </div>
    </div>
  );
}

function TableRow({ name, row }: { name: string; row: Row }) {
  return (
    <div className="proxy__row" data-row={name}>
      <span className="t-label">{name}</span>
      <span className="proxy__seat" aria-label={`${name} row: ${row === 'none' ? 'not there' : 'there'}`}>
        {row !== 'none' && <Bead d={2} state={row === 'leaving' ? 'hot' : undefined} className="proxy__rowbead" />}
      </span>
    </div>
  );
}

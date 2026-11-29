// Trace it, the board: the failing method, one long bead per line, with a hue bead at the line about to run,
// and the variables on top, under the status line. Step or run to a selected line until the failure shows, then accuse a line.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, cx, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { failAt, runTo, sameObject, stepTo, traceOf } from './logic.ts';

css('games/probe/probe.css');

export default function Board({ level }: BoardProps<Setup>) {
  const { method, code, test, failure, wrong, vars, boxed } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const { states } = useMemo(() => traceOf(method), [method]);
  const fail = useMemo(() => failAt(method, states), [method, states]);

  const [at, setAt] = useState(0);
  const [prev, setPrev] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const locked = run.over || done;
  const showing = at >= fail;
  const state = states[at];

  function move(to: number) {
    run.spend(1);
    if (to === at) {
      feel.thud();
      return;
    }
    setPrev(at);
    setAt(to);
    feel.bead(states[to].line - 1, code.length);
  }

  function step() {
    if (locked) return;
    const to = stepTo(states, at);
    if (to === null) {
      feel.thud();
      return;
    }
    move(to);
  }

  function runHere() {
    if (locked || selected === null) return;
    move(runTo(states, at, selected, fail));
  }

  function select(line: number) {
    if (locked) return;
    setSelected(selected === line ? null : line);
    feel.bead(line - 1, code.length);
  }

  function accuse() {
    if (locked || selected === null || !showing) return;
    if (wrong.includes(selected)) {
      setDone(true);
      feel.clack();
      later(() => runNow.current.solve(), 400);
      return;
    }
    run.spend(3);
    feel.thud();
    const line = selected;
    setFlash(line);
    setSaid('That line does what it should.');
    later(() => setFlash((f) => (f === line ? null : f)), 600);
    later(() => setSaid((s) => (s === 'That line does what it should.' ? null : s)), 1500);
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (locked) return;
    const k = e.key;
    if (k === 's' || k === 'S') step();
    else if (k === 'r' || k === 'R') runHere();
    else if (k === 'ArrowDown') setSelected((s) => Math.min(code.length, (s ?? 0) + 1));
    else if (k === 'ArrowUp') setSelected((s) => Math.max(1, (s ?? code.length + 1) - 1));
    else if (k === 'Enter' && (e.target === e.currentTarget || !(e.target instanceof HTMLButtonElement))) accuse();
    else return;
    e.preventDefault();
  }

  // The line about to run and the selected line are kept in view inside the stage whenever they change.
  const rows = useRef<Record<number, HTMLLIElement | null>>({});
  const reveal = (line: number | null) => {
    if (line === null) return;
    rows.current[line]?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  };
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) reveal(state.line);
  }, [state.line]);
  useEffect(() => {
    if (mounted.current) reveal(selected);
  }, [selected]);
  useEffect(() => {
    mounted.current = true;
  }, []);

  const status = said ?? (showing ? failure : test);

  return (
    <div className="probe" tabIndex={0} onKeyDown={key}>
      <div className="probe__top">
        <Readout value={state.line} label="line about to run" />
        <p className="t-label probe__status" aria-live="polite">{status}</p>
        <div className="probe__vars">
          {vars.map((name) => {
            const v = state.vars[name];
            const before = states[prev]?.vars[name];
            const text = v === undefined ? '' : v.toLocaleString('en-US', { useGrouping: false }).replace('-', '−');
            const long = text.length > 4;
            const changed = v !== before && at !== prev;
            return (
              <div key={name} className="probe__var">
                <span className="t-label">{name}</span>
                <Bead state={v === undefined ? 'seat' : 'unknown'} className={cx('probe__bead', !long && text.length >= 3 && 'probe__bead--mid')} key={`${name}:${changed ? at : 'still'}`}>
                  {long ? '' : text}
                </Bead>
                {long && <span className="t-figure probe__long">{text}</span>}
                {boxed && v !== undefined && name !== 'i' && (
                  <span className="t-label">{sameObject(states[at].vars['a.get(i)']!, states[at].vars['b.get(i)']!) ? 'one object' : 'its own object'}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="probe__stage">
        <ol className="probe__code">
          {code.map((text, i) => {
            const n = i + 1;
            return (
              <li key={n} ref={(el) => { rows.current[n] = el; }}>
                <button
                  type="button"
                  className="probe__row t-code"
                  data-here={state.line === n ? '' : undefined}
                  data-chosen={selected === n ? '' : undefined}
                  data-refused={flash === n ? '' : undefined}
                  disabled={locked}
                  onClick={() => select(n)}
                  aria-pressed={selected === n}
                  aria-label={`Line ${n}: ${text.trim()}`}
                >
                  <span className="probe__num">{n}</span>
                  <span className="probe__text">{text}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="probe__actions">
        <Press kind="quiet" disabled={locked} onClick={step}>Step</Press>
        <Press kind="quiet" disabled={locked || selected === null} onClick={runHere}>Run to here</Press>
        <Press kind="hue" disabled={locked || selected === null || !showing} onClick={accuse}>This line is wrong</Press>
      </div>
    </div>
  );
}

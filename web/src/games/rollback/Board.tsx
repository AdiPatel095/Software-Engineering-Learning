// Roll back, the board: the store is a rod of keys, each open transaction keeps a row of saved values under
// it, and the script is run one command at a time. Tapping a key saves its value into the innermost row.
// When a transaction rolls back, each saved value travels back to its key.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { canCopy, press, shown, start, step, unsaved, type Action, type State, type Value } from './logic.ts';

css('games/rollback/rollback.css');

const tOf = (v: Value) => (v === null ? undefined : (v - 1) / 8);
type Flyer = { key: string; value: Value; from: DOMRect; to: DOMRect; landed: boolean };

export default function Board({ level }: BoardProps<Setup>) {
  const { store, script } = level.setup;
  const keys = Object.keys(store);
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;

  const [s, setS] = useState<State>(() => start(store));
  const [busy, setBusy] = useState(false);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const done = s.pc >= script.length;
  const locked = run.over || busy || done || s.failed;
  const open = s.open.length > 0;
  const copyable = open && canCopy(script, s);

  function act(a: Action) {
    if (locked) return;
    const r = step(script, s, a);
    if (r.refused) {
      feel.thud();
      return;
    }
    if (r.cost) run.spend(r.cost);
    if (r.wasted) {
      feel.thud();
      return;
    }
    if (a.kind === 'save') feel.bead(keys.indexOf(a.key), keys.length);
    else if (a.kind === 'copy') feel.run(keys.length);
    else feel.clack();

    const finish = (next: State, wait: number) => {
      setBusy(true);
      later(() => {
        if (next.failed) runNow.current.fail('A value could not be put back.');
        else if (next.pc >= script.length) runNow.current.solve();
        else setBusy(false);
      }, wait);
    };

    if (r.restored && r.restored.length && !still() && root.current) {
      // Each restored value travels from its undo bead back to its key; the store takes it as it lands.
      const box = root.current.getBoundingClientRect();
      const rel = (el: Element | null) => {
        const b = el?.getBoundingClientRect();
        return b ? new DOMRect(b.left - box.left, b.top - box.top, b.width, b.height) : null;
      };
      const row = root.current.querySelectorAll('.rollback__row')[r.depth!];
      const fly: Flyer[] = [];
      for (const { key, value } of r.restored) {
        const from = rel(row?.querySelector(`[data-key="${key}"]`) ?? null);
        const to = rel(root.current.querySelector(`.rollback__key[data-key="${key}"] .bead`));
        if (from && to) fly.push({ key, value, from, to, landed: false });
      }
      setFlyers(fly);
      setBusy(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setFlyers((f) => f.map((x) => ({ ...x, landed: true })))));
      later(() => {
        setFlyers([]);
        setS(r.state);
        feel.clack();
        finish(r.state, 600);
      }, 300);
      return;
    }
    setS(r.state);
    if (a.kind === 'run' && (r.state.failed || r.state.pc >= script.length)) finish(r.state, r.restored ? 600 : 300);
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      act({ kind: 'run' });
    }
  }

  // The script so far and the current command; at most the last five lines.
  const upto = Math.min(script.length, s.pc + 1);
  const lines = script.slice(0, upto).map((c, i) => ({ i, c }));
  const visible = lines.slice(-5);
  const flying = new Set(flyers.map((f) => f.key));
  const d = keys.length;

  return (
    <div className="rollback" ref={root} tabIndex={0} onKeyDown={key} style={{ '--n': d } as CSSProperties}>
      <Readout value={unsaved(s)} label="changes you could not undo" />

      <div className="rollback__stage">
        <div className="rollback__store">
          {keys.map((k) => {
            const v = s.store[k] ?? null;
            return (
              <button key={k} type="button" className="rollback__key" data-key={k} disabled={run.over || busy || done || s.failed} onClick={() => act({ kind: 'save', key: k })} aria-label={`Save the value of ${k}`}>
                <span className="t-label">{k}</span>
                <Bead t={tOf(v)} state={v === null ? 'seat' : undefined} className="rollback__bead">
                  {v ?? ''}
                </Bead>
              </button>
            );
          })}
        </div>

        <div className="rollback__undo">
          {s.open.map((t, n) => (
            <div key={n} className="rollback__row">
              <span className="t-label">transaction {n + 1} keeps</span>
              <div className="rollback__saved">
                {Object.entries(t.row).map(([k, v]) => (
                  <span key={k} className="rollback__keep" data-key={k} data-gone={flying.has(k) && n === s.open.length - 1 ? '' : undefined}>
                    <Bead d={1.75} t={tOf(v)} state={v === null ? 'seat' : undefined}>
                      {v ?? ''}
                    </Bead>
                    <span className="t-label">{`${k} ${v ?? 'nothing'}`}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <ol className="rollback__script">
          {visible.map(({ i, c }) => {
            const ran = i < s.pc;
            const how = s.ended[i];
            return (
              <li key={i} className="t-code rollback__cmd" data-current={!ran ? '' : undefined} data-end={how}>
                {how ? how.toUpperCase() : shown(c)}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="rollback__actions">
        {!done && (
          <Press kind="hue" disabled={locked} onClick={() => act({ kind: 'run' })}>
            {press(script[s.pc])}
          </Press>
        )}
        {copyable && (
          <Press kind="quiet" disabled={locked} onClick={() => act({ kind: 'copy' })}>
            Copy the whole store
          </Press>
        )}
      </div>

      {flyers.map((f) => {
        const at = f.landed ? f.to : f.from;
        const size = f.landed ? f.to.width : f.from.width;
        return (
          <span key={f.key} className="rollback__flyer" style={{ left: at.left + at.width / 2, top: at.top + at.height / 2, '--d': `${size}px` } as CSSProperties} aria-hidden>
            <Bead t={tOf(f.value)} state={f.value === null ? 'seat' : undefined} style={{ '--d': `${size}px` } as CSSProperties}>
              {f.value ?? ''}
            </Bead>
          </span>
        );
      })}
    </div>
  );
}

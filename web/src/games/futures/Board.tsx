// Futures, the board. The tasks as beads with their length and what they need, the chart (a lane per
// thread, a column per turn), and the level's settings. One press runs it: the chart fills turn by turn;
// a get() task holding a thread while it waits is drawn hollow, and turns hot when the run starves.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { cost, lanes, longest, plan, SETTINGS, simulate, STARVED, type Result } from './logic.ts';

css('games/futures/futures.css');

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

const TURN_MS = 250;

export default function Board({ level }: BoardProps<Setup>) {
  const id = level.setup.plan;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const settings = SETTINGS[id];
  const [choice, setChoice] = useState<number[]>(() => settings.map(() => 0));
  /** The run, once pressed. */
  const [result, setResult] = useState<Result | null>(null);
  /** The turn the chart has been filled to. */
  const [now, setNow] = useState(0);
  const [status, setStatus] = useState('');
  const [starved, setStarved] = useState(false);

  const p = plan(id, choice);
  const rows = lanes(p);
  const turns = longest(id) + 1;
  const locked = result !== null || run.over;

  function go() {
    if (locked) return;
    const r = simulate(p);
    setResult(r);
    const c = cost(id, choice);
    if (r.finish === null) {
      // Nothing can move: the waits are drawn to the end of the chart, and they turn hot.
      setNow(r.starvedAt ?? 0);
      setStarved(true);
      setStatus(STARVED);
      feel.thud();
      later(() => runNow.current.fail(STARVED), 800);
      return;
    }
    const finish = r.finish;
    const close = () => {
      setStatus(`Finished at turn ${finish}`);
      later(() => runNow.current.solve(c ?? 0), 800);
    };
    if (still()) {
      setNow(finish);
      close();
      return;
    }
    for (let t = 1; t <= finish; t++) {
      later(() => {
        setNow(t);
        const ran = r.bars.filter((b) => b.kind === 'run');
        const starting = ran.filter((b) => b.from === t - 1);
        starting.forEach((b, i) => feel.bead(i, starting.length + 1));
        if (ran.some((b) => b.to === t)) feel.clack();
        if (t === finish) close();
      }, TURN_MS * t);
    }
  }

  // The bars as far as the chart has been filled.
  const shown = (result?.bars ?? [])
    .map((b) => (b.kind === 'wait' && b.to === Infinity ? { ...b, to: turns } : { ...b, to: Math.min(b.to, starved ? b.to : now) }))
    .filter((b) => b.to > b.from);

  return (
    <div className="futures">
      <div className="futures__head">
        <Readout value={now} label="turns" />
        <p className="futures__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="futures__stage">
        <div className="futures__tasks">
          {p.tasks.map((t) => (
            <div key={t.name} className="futures__taskhead">
              <Bead d={2.5} label={`${t.name}, ${t.len === 1 ? '1 turn' : `${t.len} turns`}${t.needs.length ? `, needs ${t.needs.join(' and ')}` : ''}`}>
                {t.name}
              </Bead>
              <span className="t-label">{t.len === 1 ? '1 turn' : `${t.len} turns`}</span>
              {t.needs.length > 0 && <span className="t-label">needs {t.needs.join(' and ')}</span>}
            </div>
          ))}
        </div>

        <div className="futures__chart" style={{ '--turns': turns } as CSSProperties} role="img" aria-label={status || 'The threads, before the run'}>
          {rows.map((r) => (
            <div key={`${r.pool}${r.lane}`} className="futures__lane">
              <span className="t-label futures__lanename">{r.label}</span>
              <div className="futures__track">
                <i className="futures__rod" aria-hidden />
                {shown
                  .filter((b) => b.pool === r.pool && b.lane === r.lane)
                  .map((b) => (
                    <span
                      key={`${b.task}${b.kind}`}
                      className="futures__task t-label"
                      data-kind={b.kind}
                      data-hot={starved && b.kind === 'wait' ? '' : undefined}
                      style={{ gridColumn: `${b.from + 1} / ${b.to + 1}` }}
                    >
                      {b.kind === 'wait' ? `${b.task} waits` : b.task}
                    </span>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="futures__settings">
          {settings.map((s, si) => (
            <div key={s.name} className="futures__setting">
              <span className="t-label">{s.name}</span>
              <div className="futures__ways">
                {s.ways.map((w, wi) => (
                  <button
                    key={w}
                    type="button"
                    className="futures__way t-code"
                    data-set={si + 1}
                    data-way={wi + 1}
                    aria-pressed={choice[si] === wi}
                    disabled={locked}
                    onClick={() => {
                      if (locked || choice[si] === wi) return;
                      setChoice(choice.map((c, k) => (k === si ? wi : c)));
                      feel.bead(wi, s.ways.length);
                    }}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="futures__actions">
        <Press kind="hue" data-act="run" disabled={locked} onClick={go}>
          Run
        </Press>
      </div>
    </div>
  );
}

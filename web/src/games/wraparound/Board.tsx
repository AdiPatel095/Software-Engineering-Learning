// Wrap around, the board: the level's Java lines on top, run one at a time. Before a marked line runs the
// player says what it gives: a tick on the ring (or the rod) for a number, true or false for a comparison.
// Then the machine runs it: its value bead travels to the true result, past the seam when the number wraps.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, cx, Press, useSize } from '../../ui/kit.tsx';
import { useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { tickOf, travel, type Answer, type HeapObject, type Setup } from './logic.ts';

css('games/wraparound/wraparound.css');

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

export default function Board({ level }: BoardProps<Setup>) {
  const { control, ticks, lines, start } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const n = ticks.length;

  /** The line about to run; lines.length once every line has run. */
  const [at, setAt] = useState(0);
  /** What the player said for each line that has run. */
  const [said, setSaid] = useState<Answer[]>([]);
  /** The answer being set for the current line: a tick index, or true or false. */
  const [answer, setAnswer] = useState<number | boolean | null>(null);
  /** The machine's value: the tick it is on, and the angle (in tick places, clockwise) it has travelled to. */
  const [value, setValue] = useState<{ tick: number; turn: number } | null>(() => {
    if (start === undefined) return null;
    const tick = tickOf(ticks, start);
    return { tick, turn: tick };
  });
  const [heap, setHeap] = useState<HeapObject[]>([]);
  const [moving, setMoving] = useState(false);

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const [rootRef, rootSize] = useSize<HTMLDivElement>();
  const [stageRef, stageSize] = useSize<HTMLDivElement>();

  const line = lines[at];
  const done = at >= lines.length;
  const locked = run.over || done;
  const ready = !locked && (!line.ask || answer !== null);

  function pick(next: number | boolean) {
    if (locked || !line.ask) {
      feel.thud();
      return;
    }
    if (typeof next === 'number') feel.bead(next, n);
    else feel.bead(next ? 1 : 0, 2);
    setAnswer(next);
  }

  function runLine() {
    if (!ready) return;
    const ln = line;
    let given: Answer = null;
    if (ln.ask) {
      given = ln.ask === 'value' ? ticks[answer as number].value : (answer as boolean);
      if (given === ln.result) feel.clack();
      else {
        run.spend(1);
        feel.thud();
      }
    } else feel.clack();
    if (ln.value !== undefined) {
      const tick = tickOf(ticks, ln.value);
      const from = value;
      if (from && control === 'ring') {
        const d = travel(ticks, from.tick, ln);
        setValue({ tick, turn: from.turn + d });
      } else setValue({ tick, turn: tick });
      if (!still() && from && from.tick !== tick) {
        setMoving(true);
        later(() => setMoving(false), 700);
      }
    }
    if (ln.heap) setHeap((h) => [...h, ...ln.heap!]);
    setSaid((s) => [...s, given]);
    setAnswer(null);
    setAt(at + 1);
    if (at + 1 >= lines.length) later(() => runNow.current.solve(), 700);
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (locked) return;
    const k = e.key;
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && line.ask === 'value') {
      const from = typeof answer === 'number' ? answer : (value?.tick ?? Math.floor(n / 2));
      const step = typeof answer === 'number' ? (k === 'ArrowRight' ? 1 : -1) : 0;
      pick(Math.max(0, Math.min(n - 1, from + step)));
    } else if ((k === 't' || k === 'T') && line.ask === 'truth') pick(true);
    else if ((k === 'f' || k === 'F') && line.ask === 'truth') pick(false);
    else if (k === 'Enter' && e.target === e.currentTarget) runLine();
    else return;
    e.preventDefault();
  }

  const shown = (i: number) => {
    const l = lines[i];
    if (!l.ask || i >= at) return null;
    if (l.ask === 'truth') return String(l.result);
    return ticks[tickOf(ticks, l.result as number)].label;
  };

  const stateOf = (i: number) => {
    const l = lines[i];
    if (i === at) return 'current';
    if (i > at) return 'waiting';
    if (!l.ask) return 'plain-done';
    return said[i] === l.result ? 'right' : 'wrong';
  };

  // The ring's side: as the spec gives it, and never taller than the stage, so it is never cut off.
  const r = rem();
  const side = Math.max(0, Math.min(0.72 * rootSize.width, stageSize.width || Infinity, 20 * r, stageSize.height || Infinity));

  return (
    <div className="wraparound" ref={rootRef} tabIndex={0} onKeyDown={key}>
      <ol className="wraparound__lines" aria-label="The lines">
        {lines.map((l, i) => (
          <li key={i} className="wraparound__line" data-state={stateOf(i)}>
            <span className="t-code wraparound__code">{l.code}</span>
            {shown(i) !== null ? <span className="t-figure wraparound__result">{shown(i)}</span> : l.ask ? <i className="wraparound__ask" aria-hidden /> : <span />}
          </li>
        ))}
      </ol>

      <div className="wraparound__stage" ref={stageRef}>
        {control === 'ring' && side > 0 && <Ring side={side} r={r} ticks={ticks} answer={typeof answer === 'number' ? answer : null} value={value} moving={moving} pick={pick} locked={locked} />}
        {control === 'rod' && <Rod ticks={ticks} answer={typeof answer === 'number' ? answer : null} value={value} pick={pick} locked={locked} />}
        {control === 'truth' && (
          <div className="wraparound__truth">
            <div className="wraparound__heap">
              {heap.map((o, i) => (
                <div key={i} className="wraparound__object">
                  <Bead d={3} state="unknown" label={`An object holding ${o.text}`}>{o.text}</Bead>
                  <span className="t-label">{o.names.join(', ')}</span>
                </div>
              ))}
            </div>
            <div className="wraparound__choices">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" className="wraparound__row" data-chosen={answer === v ? '' : undefined} disabled={locked || line.ask !== 'truth'} aria-pressed={answer === v} aria-label={String(v)} onClick={() => pick(v)}>
                  {String(v)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="wraparound__actions">
        <Press kind="hue" disabled={!ready} onClick={runLine}>Run the line</Press>
      </div>
    </div>
  );
}

type ControlProps = {
  ticks: Setup['ticks'];
  answer: number | null;
  value: { tick: number; turn: number } | null;
  pick: (i: number) => void;
  locked: boolean;
};

function Ring({ side, r, ticks, answer, value, moving, pick, locked }: ControlProps & { side: number; r: number; moving: boolean }) {
  const n = ticks.length;
  const R = side * 0.39;
  const c = side / 2;
  const angle = (k: number) => ((k + 0.5) / n) * 2 * Math.PI;
  // The seam: a 0.75rem break in the circle at the top.
  const gap = (0.375 * r) / R;
  const arc = `M ${c + R * Math.sin(gap)} ${c - R * Math.cos(gap)} A ${R} ${R} 0 1 1 ${c - R * Math.sin(gap)} ${c - R * Math.cos(gap)}`;
  const inner = R - 1.25 * r;
  return (
    <div className="wraparound__ring" style={{ inlineSize: side, blockSize: side }}>
      <svg className="wraparound__circle" width={side} height={side} aria-hidden>
        <path d={arc} />
      </svg>
      {ticks.map((t, k) => {
        const a = angle(k);
        const sin = Math.sin(a);
        const cos = Math.cos(a);
        const out = 1.5 * r + Math.abs(sin) * 1.875 * r;
        return (
          <button
            key={k}
            type="button"
            className="wraparound__tick"
            style={{ left: c + R * sin, top: c - R * cos, '--lx': `${sin * out}px`, '--ly': `${-cos * out}px` } as CSSProperties}
            aria-pressed={answer === k}
            aria-label={t.label}
            disabled={locked}
            onClick={() => pick(k)}
          >
            <i className="wraparound__dot" />
            {answer === k && <Bead d={1.75} state="unknown" held className="wraparound__answer" />}
            <span className="t-label wraparound__label">{t.label}</span>
          </button>
        );
      })}
      {value && (
        <span className={cx('wraparound__arm', moving && 'wraparound__arm--moving')} style={{ rotate: `${(value.turn + 0.5) * (360 / n)}deg`, '--in': `${inner}px` } as CSSProperties}>
          <Bead d={1.25} t={value.tick / (n - 1)} label="The machine's value" className="wraparound__value" />
        </span>
      )}
    </div>
  );
}

function Rod({ ticks, answer, value, pick, locked }: ControlProps) {
  const n = ticks.length;
  const x = (k: number) => `${((k + 0.5) / n) * 100}%`;
  return (
    <div className="wraparound__rod">
      <i className="wraparound__line-rod" aria-hidden />
      {ticks.map((t, k) => (
        <button key={k} type="button" className="wraparound__tick wraparound__tick--rod" style={{ left: x(k) }} aria-pressed={answer === k} aria-label={t.label} disabled={locked} onClick={() => pick(k)}>
          <i className="wraparound__dot" />
          {answer === k && <Bead d={1.75} state="unknown" held className="wraparound__answer" />}
          <span className="t-label wraparound__label wraparound__label--rod">{t.label}</span>
        </button>
      ))}
      {value && (
        <span className="wraparound__slider" style={{ left: x(value.tick) }}>
          <Bead d={1.25} t={value.tick / (n - 1)} label="The machine's value" />
        </span>
      )}
    </div>
  );
}

// Stale flag, the board. Two kinds of level share it.
// The flag: memory on top, the two threads' own copies under it, joined to it by rods; the player is the
// machine and runs a thread, writes a copy back or refreshes it, through six moves.
// The counter: count on top and the two threads' steps under it, borrowed from lostupdate. A tap on a
// thread runs its next step; on `choose` a declaration is put on the counter and played in turns; on `cas`
// the player answers each compare-and-swap.

import { createElement, Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import { apply, canRun, ended, start, tap, type Program, type State } from '../lostupdate/engine.ts';
import { Threads, type Col } from '../lostupdate/Threads.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { counter, DECLARED, finished, flagPlay, flagStart, refusals, rightCall, shortfall, turns, type Fix, type Flag, type FlagHappened, type FlagMove, type Who } from './logic.ts';

css('games/staleflag/staleflag.css');

/** The kinds that refuse a move and flash its row hot (spec §4.2). A turn of the loop never does. */
const REFUSED = new Set<FlagHappened['kind']>(['clean', 'ahead', 'wired', 'ended']);

const WHO = ['A', 'B'] as const;

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  if (setup.mode === 'stale' || setup.mode === 'holds') return <FlagBoard mode={setup.mode} volatile={setup.volatile} target={setup.target} />;
  return <CounterBoard setup={setup as CounterSetup} />;
}

// ---------- the flag ----------

/** The status line and the feel of one move of the machine. */
function said(volatile: boolean, h: FlagHappened, spun: number, target: number): string {
  switch (h.kind) {
    case 'spun':
      if (h.stale) {
        feel.bead(spun, target);
        return 'A read its own copy, false, and went round again.';
      }
      feel.bead(0, target);
      return 'A read false and went round.';
    case 'left':
      feel.clack();
      return 'A read true and left the loop.';
    case 'wrote':
      feel.clack();
      return volatile ? 'B wrote true, straight to memory.' : 'B wrote true in its own copy.';
    case 'flushed':
      feel.clack();
      return 'The copy of B is written back to memory.';
    case 'reloaded':
      feel.clack();
      return `${WHO[h.who]} refreshed its copy from memory: ${h.value}.`;
    case 'clean':
      feel.thud();
      return `${WHO[h.who]} has nothing to write back.`;
    case 'ahead':
      feel.thud();
      return 'The write of B is newer than memory.';
    case 'wired':
      feel.thud();
      return h.act === 'flush' ? 'volatile: there is nothing to hold back.' : 'volatile: there is nothing to refresh.';
    case 'ended':
      feel.thud();
      return `${WHO[h.who]} has finished.`;
  }
}

const ROWS: { act: FlagMove['act']; name: string }[] = [
  { act: 'run', name: 'Run' },
  { act: 'flush', name: 'Flush' },
  { act: 'reload', name: 'Reload' },
];

type Line = { x1: number; y1: number; x2: number; y2: number };

function FlagBoard({ mode, volatile, target }: { mode: 'stale' | 'holds'; volatile: boolean; target: number }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [s, setS] = useState<Flag>(flagStart);
  const [status, setStatus] = useState('');
  const [refused, setRefused] = useState<{ key: string; n: number } | null>(null);
  const refusals = useRef(0);
  const ending = useRef(false);

  // The rods from each copy up to memory, measured from where the beads stand.
  const machine = useRef<HTMLDivElement>(null);
  const mem = useRef<HTMLSpanElement>(null);
  const copies = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  const [lines, setLines] = useState<Line[]>([]);
  useLayoutEffect(() => {
    const measure = () => {
      const box = machine.current?.getBoundingClientRect();
      const top = mem.current?.getBoundingClientRect();
      if (!box || !top) return;
      const mid = (r: DOMRect) => ({ x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top });
      const m = mid(top);
      const next = copies.flatMap((c) => {
        const r = c.current?.getBoundingClientRect();
        if (!r) return [];
        const p = mid(r);
        return [{ x1: p.x, y1: p.y, x2: m.x, y2: m.y }];
      });
      setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (machine.current) ro.observe(machine.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function press(m: FlagMove) {
    if (run.over || ending.current) return;
    const r = flagPlay(volatile, s, m);
    setS(r.state);
    setStatus(said(volatile, r.happened, r.state.spun, target));
    if (REFUSED.has(r.happened.kind)) {
      const key = `${m.act}:${m.who}`;
      const n = ++refusals.current;
      setRefused({ key, n });
      later(() => setRefused((x) => (x?.n === n ? null : x)), 600);
    }
    const next = r.state;
    let cost: number | null = null;
    if (mode === 'stale') {
      if (next.spun >= target) cost = 0;
      else if (next.stopped) cost = shortfall(next, target);
    } else if (next.stopped && next.set) cost = 0;
    if (cost !== null) {
      ending.current = true;
      const c = cost;
      later(() => runNow.current.solve(c), 800);
    }
  }

  const look = (v: boolean | null) => (v === null ? 'seat' : v ? undefined : 'unknown');
  const shown = (v: boolean | null) => (v === null ? '' : String(v));

  return (
    <div className="staleflag" data-mode={mode}>
      <div className="staleflag__head">
        <Readout value={s.spun} label="turns A has spun since the flag was set" />
        <p className="staleflag__said t-label" aria-live="polite">{status}</p>
      </div>

      <div className="staleflag__stage">
        <div className="staleflag__machine" ref={machine}>
          <svg className="staleflag__rods" aria-hidden>
            {lines.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
            ))}
          </svg>
          <div className="staleflag__mem">
            <span className="t-label">{mode === 'holds' ? 'volatile done' : 'memory'}</span>
            <span ref={mem} className="staleflag__anchor">
              <Bead d={3} className="staleflag__value" state={look(s.mem)} label={`memory holds ${s.mem}`}>
                {shown(s.mem)}
              </Bead>
            </span>
          </div>
          {WHO.map((name, who) => {
            const v = s.copy[who];
            return (
              <div key={name} className="staleflag__thread">
                <span className="t-head">{name}</span>
                <span ref={copies[who]} className="staleflag__anchor">
                  <Bead d={2.5} className="staleflag__value" state={look(v)} label={`copy of ${name}: ${v === null ? 'none' : v}`}>
                    {shown(v)}
                  </Bead>
                </span>
                <span className="t-label">{who === 0 ? (s.stopped ? 'left the loop' : 'while (!done)') : 'done = true'}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="staleflag__actions">
        <div className="staleflag__moves">
          {ROWS.flatMap(({ act, name }) =>
            ([0, 1] as Who[]).map((who) => {
              const key = `${act}:${who}`;
              return (
                <button key={key} type="button" className="staleflag__row" data-move={key} data-state={refused?.key === key ? 'refused' : undefined} onClick={() => press({ act, who })}>
                  {`${name} ${WHO[who]}`}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- the counter ----------

type CounterSetup = Exclude<Setup, { mode: 'stale' | 'holds' }>;
const CHOICES: Fix[] = ['volatile', 'synchronized', 'atomic'];

function columns(p: Program, s: State): Col[] {
  return p.threads.map((thread, t) => {
    let held = false;
    const pills = thread.steps.map((st, i) => {
      if (st.op === 'lock') held = true;
      const pill = { id: `s${i}`, label: st.label ?? '', kind: st.op === 'lock' || st.op === 'unlock' ? st.op : undefined, inside: held && st.op !== 'lock' && st.op !== 'unlock' };
      if (st.op === 'unlock') held = false;
      return pill;
    });
    const seen = s.seen[t];
    return {
      name: thread.name,
      note: seen !== null && seen !== undefined ? `read ${seen}` : '',
      pills,
      done: s.pc[t],
      mood: ended(p, s, t) ? 'ended' : canRun(p, s, t) ? 'ready' : 'asleep',
    };
  });
}

function CounterBoard({ setup }: { setup: CounterSetup }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const mode = setup.mode;

  const [fix, setFix] = useState<Fix>(mode === 'break' ? setup.fix : mode === 'cas' ? 'atomic' : 'plain');
  const p = counter(fix);
  const [s, setS] = useState<State>(() => start(counter(fix)));
  const [status, setStatus] = useState('');
  /** A run ended with an update lost. */
  const [lostOne, setLostOne] = useState(false);
  /** Input is held while a run closes, restarts or plays back. */
  const [busy, setBusy] = useState(false);
  /** choose: what each declaration did when it was run. */
  const [results, setResults] = useState<Partial<Record<Fix, 'right' | 'wrong'>>>({});
  /** cas: the thread whose compare-and-swap waits for the player. */
  const [ask, setAsk] = useState<number | null>(null);

  const name = (t: number) => p.threads[t].name;

  function restart() {
    setS(start(p));
    setBusy(false);
  }

  /** break: a thread's next step. */
  function stepBreak(t: number) {
    if (run.over || busy) return;
    const m = tap(p, s, t);
    if (!m) {
      feel.thud();
      setStatus(`${name(t)} has finished`);
      return;
    }
    feel.bead(s.pc[t], p.threads[t].steps.length + 2);
    setStatus('');
    const next = apply(p, s, m);
    setS(next);
    if (!finished(p, next)) return;
    setBusy(true);
    if (next.x === 1) {
      feel.clack();
      setLostOne(true);
      setStatus('an update was lost');
      later(() => runNow.current.solve(), 1000);
    } else {
      feel.thud();
      setStatus('nothing was lost');
      run.spend();
      later(restart, 900);
    }
  }

  /** cas: a thread's next step, or the question its compare-and-swap asks. */
  function stepCas(t: number) {
    if (run.over || busy || ask !== null) return;
    if (rightCall(p, s, t) !== null) {
      const seen = s.seen[t] ?? 0;
      setAsk(t);
      setStatus(`${name(t)} wants to write ${seen + 1}. count is ${s.x}, ${name(t)} read ${seen}.`);
      feel.bead(s.pc[t], p.threads[t].steps.length + 2);
      return;
    }
    const m = tap(p, s, t);
    if (!m) {
      feel.thud();
      setStatus(`${name(t)} has finished`);
      return;
    }
    feel.bead(s.pc[t], p.threads[t].steps.length + 2);
    setStatus('');
    const next = apply(p, s, m);
    setS(next);
    closeCas(next);
  }

  function closeCas(next: State) {
    if (!finished(p, next)) return;
    setBusy(true);
    if (refusals(next) >= 1) later(() => runNow.current.solve(), 1000);
    else {
      setStatus('no write was refused');
      feel.thud();
      run.spend();
      later(restart, 900);
    }
  }

  function call(choice: 'swap' | 'refuse') {
    if (run.over || busy || ask === null) return;
    const t = ask;
    const right = rightCall(p, s, t);
    if (choice !== right) {
      feel.thud();
      run.spend();
      setStatus(`count is ${s.x} and ${name(t)} read ${s.seen[t]}`);
      return;
    }
    const m = tap(p, s, t);
    if (!m) return;
    feel.clack();
    const next = apply(p, s, m);
    setS(next);
    setAsk(null);
    setStatus(choice === 'refuse' ? `${name(t)} was refused and reads again` : '');
    closeCas(next);
  }

  /** choose: put a declaration on the counter and play the threads in turns against it. */
  function choose(f: Fix) {
    if (run.over || busy || results[f]) return;
    const prog = counter(f);
    const line = turns(prog);
    setFix(f);
    setLostOne(false);
    setStatus('');
    setBusy(true);
    const states: State[] = [];
    let cur = start(prog);
    for (const m of line) states.push((cur = apply(prog, cur, m)));
    const end = cur;
    const settle = () => {
      setS(end);
      const now = { ...results };
      if (end.x === 2) {
        setStatus(`${DECLARED[f]}: both updates landed`);
        feel.run(2);
        now[f] = 'right';
      } else {
        setStatus(`${DECLARED[f]}: an update was lost`);
        setLostOne(true);
        feel.thud();
        runNow.current.spend();
        now[f] = 'wrong';
      }
      setResults(now);
      if (now.synchronized === 'right' && now.atomic === 'right') later(() => runNow.current.solve(), 1000);
      else setBusy(false);
    };
    if (still()) {
      settle();
      return;
    }
    setS(start(prog));
    states.forEach((st, i) => later(() => setS(st), 350 * (i + 1)));
    later(settle, 350 * states.length + 50);
  }

  const onRun = mode === 'break' ? stepBreak : mode === 'cas' && ask === null ? stepCas : undefined;
  const cols = columns(p, s);
  const most = Math.max(...p.threads.map((th) => th.steps.length));

  return (
    <div className="staleflag" data-mode={mode}>
      <div className="staleflag__head">
        <Readout value={s.x} label="count" />
        <p className="staleflag__said t-label" aria-live="polite">{status}</p>
      </div>

      <div className="staleflag__stage" style={{ '--most': most } as CSSProperties}>
        <div className="staleflag__count">
          <span className="t-label">{DECLARED[fix]}</span>
          <Bead d={3} t={s.x / 2} state={lostOne ? 'hot' : undefined} label={`count is ${s.x}`}>
            {s.x}
          </Bead>
        </div>
        <div className="staleflag__threads">
          <Threads cols={cols} onRun={run.over ? undefined : onRun} />
        </div>
      </div>

      <div className="staleflag__actions">
        {mode === 'choose' && (
          <div className="staleflag__fixes">
            {CHOICES.map((f) => (
              <button key={f} type="button" className="staleflag__row t-code" data-fix={f} data-result={results[f]} disabled={busy || !!results[f] || run.over} onClick={() => choose(f)}>
                {DECLARED[f]}
              </button>
            ))}
          </div>
        )}
        {mode === 'cas' && (
          <>
            <Press kind="hue" data-call="swap" disabled={ask === null || busy || run.over} onClick={() => call('swap')}>
              Let it through
            </Press>
            <Press kind="quiet" data-call="refuse" disabled={ask === null || busy || run.over} onClick={() => call('refuse')}>
              Refuse it
            </Press>
          </>
        )}
      </div>
    </div>
  );
}

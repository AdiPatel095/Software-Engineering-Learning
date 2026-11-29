// Lost update, the board: the shared counter x at the top, joined to each thread's own copy of it, and under
// each copy that thread's steps. A tap on a thread runs its next step. The figure counts, by trying every
// order of the steps still to run, how many of them lose an update.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { apply, canRun, ended, outcome, start, tap, witness, type Found, type Move, type State } from './engine.ts';
import type { Setup } from './index.ts';
import { BASE, column, lockedSteps, lost, lowest, program, verdict } from './logic.ts';
import { Threads, type Col } from './Threads.tsx';

css('games/lostupdate/lostupdate.css');

/** A value on its way between x (-1) and a thread's copy. */
type Fly = { id: number; from: number; to: number; value: number; refused?: boolean };

const num = (n: number) => n.toLocaleString('en-US');

export default function Board({ level }: BoardProps<Setup>) {
  const { mode, shape, threads, fewest = 0 } = level.setup;
  const run = useRun();
  /** fix: which steps of each thread sit inside the lock. */
  const [inside, setInside] = useState(() => Array.from({ length: threads }, () => BASE[shape].map(() => false)));
  const slots = useMemo(() => Array.from({ length: threads }, (_, t) => column(shape, mode === 'fix' ? inside[t] : undefined)), [shape, threads, mode, inside]);
  const prog = useMemo(() => program(shape, threads, mode === 'fix' ? inside : undefined), [shape, threads, mode, inside]);
  const target = useMemo(() => (mode === 'break' ? lowest(prog) : threads), [mode, prog, threads]);

  /** The run in progress, or null while the lock is being placed. */
  const [s, setS] = useState<State | null>(() => (mode === 'fix' ? null : start(prog)));
  const [phase, setPhase] = useState<'play' | 'between' | 'edit' | 'replay' | 'won'>(mode === 'fix' ? 'edit' : 'play');
  /** fix: what the last search found. The program as given is searched for nothing. */
  const [searched, setSearched] = useState<Found>(() => verdict(prog));
  const [said, setSaid] = useState('');
  const [fly, setFly] = useState<Fly | null>(null);
  const flies = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const paint = useRef<{ on: boolean; x: number; y: number } | null>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const found = useMemo(() => (s ? verdict(prog, s) : searched), [prog, s, searched]);
  const over = s ? outcome(prog, s) === 'done' : false;

  /** Run one step, with the value seen moving between x and the thread's copy. */
  function advance(prev: State, m: Move): State {
    const next = apply(prog, prev, m);
    const st = prog.threads[m.t].steps[prev.pc[m.t]];
    const name = prog.threads[m.t].name;
    const send = (f: Omit<Fly, 'id'>) => setFly({ id: ++flies.current, ...f });
    if (st.op === 'read') send({ from: -1, to: m.t, value: next.x });
    else if (st.op === 'write') send({ from: m.t, to: -1, value: next.x });
    else if (st.op === 'cas') {
      if (next.retries[m.t] > prev.retries[m.t]) {
        send({ from: -1, to: m.t, value: next.x, refused: true });
        setSaid(`x is ${prev.x}, ${name} read ${prev.seen[m.t]}: ${name} goes round again`);
        setTimeout(() => feel.thud(), 120);
      } else send({ from: m.t, to: -1, value: next.x });
    }
    return next;
  }

  function onRun(t: number) {
    if (run.over || phase !== 'play' || !s) return;
    const m = tap(prog, s, t);
    const name = prog.threads[t].name;
    if (!m) {
      feel.thud();
      setSaid(ended(prog, s, t) ? `${name} has finished` : `${name} waits for the lock`);
      return;
    }
    setSaid('');
    feel.bead(s.pc[t], prog.threads[t].steps.length + 2);
    const next = advance(s, m);
    setS(next);
    if (outcome(prog, next) !== 'done') return;
    // The run is over: it counts, and it either did what the level asks or the threads start again.
    run.spend();
    const refused = next.retries.reduce((a, b) => a + b, 0);
    const hit = mode === 'retry' ? refused > 0 : next.x === target;
    if (hit) {
      setPhase('won');
      later(350, () => feel.clack());
      later(1100, () => run.solve());
    } else {
      setPhase('between');
      setSaid(mode === 'retry' ? 'no swap was refused' : next.x === threads ? 'nothing was lost' : `x can end lower than ${next.x}`);
      later(250, () => feel.thud());
    }
  }

  function again() {
    setS(start(prog));
    setPhase('play');
    setSaid('');
    setFly(null);
  }

  /** fix: try every schedule of the program as it stands. One that loses an update is played back. */
  function search() {
    if (run.over || phase !== 'edit') return;
    const v = verdict(prog);
    setSearched(v);
    if (v.bad === 0) {
      const extra = lockedSteps(inside) - fewest;
      if (extra > 0) run.spend(extra);
      setSaid(extra > 0 ? `safe, with ${extra} ${extra === 1 ? 'step' : 'steps'} locked for nothing` : 'no schedule loses an update');
      setPhase('won');
      feel.run(6);
      later(1200, () => run.solve());
      return;
    }
    run.spend(2);
    feel.thud();
    const path = witness(prog, start(prog), lost(prog)) ?? [];
    const gap = still() ? 40 : 430;
    let cur = start(prog);
    setS(cur);
    setPhase('replay');
    setSaid('one schedule that loses an update');
    path.forEach((m, i) =>
      later(gap * (i + 1), () => {
        cur = advance(cur, m);
        setS(cur);
        feel.bead(i, path.length);
      }),
    );
    later(gap * (path.length + 1) + (still() ? 900 : 2200), () => {
      setS(null);
      setFly(null);
      setPhase('edit');
      setSaid('');
    });
  }

  const setStep = (t: number, b: number, on: boolean) => setInside((rows) => (rows[t][b] === on ? rows : rows.map((row, i) => (i === t ? row.map((v, j) => (j === b ? on : v)) : row))));

  /** fix: a tap puts a step inside the lock or takes it out; a drag does the same to every step it crosses. */
  function pillProps(t: number, i: number) {
    const slot = slots[t][i];
    if (phase !== 'edit' || run.over || slot.base === null) return null;
    const b = slot.base;
    const end = () => {
      paint.current = null;
    };
    return {
      'data-base': `${t}:${b}`,
      'aria-pressed': inside[t][b],
      'aria-label': `${prog.threads[t].name}, ${slot.step.label}: ${inside[t][b] ? 'inside the lock' : 'outside the lock'}`,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        paint.current = { on: !inside[t][b], x: e.clientX, y: e.clientY };
        setStep(t, b, paint.current.on);
        feel.bead(b, BASE[shape].length);
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const p = paint.current;
        if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) < 12) return;
        const at = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-base]') as HTMLElement | null)?.dataset.base;
        if (!at) return;
        const [tt, bb] = at.split(':').map(Number);
        if (inside[tt][bb] !== p.on) {
          setStep(tt, bb, p.on);
          feel.bead(bb, BASE[shape].length);
        }
      },
      onPointerUp: end,
      onPointerCancel: end,
    };
  }

  const cols: Col[] = prog.threads.map((thread, t) => {
    const pills = slots[t].map((c) => ({ id: c.id, label: c.step.label ?? '', kind: c.step.op === 'lock' || c.step.op === 'unlock' ? c.step.op : undefined, inside: c.inside, on: !s && c.base !== null && mode === 'fix' && inside[t][c.base] }));
    if (!s) return { name: thread.name, pills, done: 0, mood: 'still' };
    const seen = s.seen[t];
    return {
      name: thread.name,
      note: !canRun(prog, s, t) && !ended(prog, s, t) ? 'waits' : seen !== null ? `read ${seen}` : '',
      pills,
      done: s.pc[t],
      mood: ended(prog, s, t) ? 'ended' : canRun(prog, s, t) ? 'ready' : 'asleep',
    };
  });

  const x = s?.x ?? 0;
  const wrong = over && x < threads;
  const left = found.total;
  const label = !s
    ? `of ${num(left)} schedules lose an update`
    : over
      ? wrong ? `${threads - x === 1 ? 'update' : 'updates'} lost: x ended at ${x}` : `updates lost: x ended at ${x}`
      : s.pc.every((pc) => pc === 0)
        ? `of ${num(left)} schedules lose an update`
        : `of the ${num(left)} ${left === 1 ? 'schedule' : 'schedules'} left ${left === 1 ? 'loses' : 'lose'} an update`;
  const spot = (who: number) => (who < 0 ? { x: '50%', y: '1.5rem' } : { x: `${((who + 0.5) * 100) / threads}%`, y: 'calc(100% - 1.5rem)' });

  const most = Math.max(...slots.map((c) => c.length));

  return (
    <div className="lu" style={{ '--cols': threads, '--most': mode === 'fix' ? 6 : most } as CSSProperties}>
      <Readout value={over ? threads - x : found.bad} label={label} />

      <div className="lu__machine">
        <div className="lu__mem">
          <svg className="lu__bus" aria-hidden>
            {prog.threads.map((_, t) => (
              <line key={t} x1="50%" y1="1.5rem" x2={`${((t + 0.5) * 100) / threads}%`} y2="100%" />
            ))}
          </svg>
          <span className="lu__name">x</span>
          <span className="bead lu__x" data-t="" data-state={wrong ? 'hot' : undefined} style={{ '--t': x / threads } as CSSProperties} aria-label={`x is ${x}`}>{x}</span>
          {cols.map((c, t) => {
            const v = s?.reg[t] ?? null;
            return (
              <span key={t} className="lu__thread" data-side={t + 0.5 > threads / 2 ? 'right' : 'left'} style={{ '--j': t } as CSSProperties}>
                <span className="lu__who">
                  <b>{c.name}</b>
                  <span>{c.note ?? ''}</span>
                </span>
                <span className="bead lu__reg" data-t={v === null ? undefined : ''} data-state={v === null ? 'seat' : undefined} style={{ '--t': (v ?? 0) / threads } as CSSProperties} aria-label={`${c.name} holds ${v ?? 'nothing'}`}>
                  {v ?? ''}
                </span>
              </span>
            );
          })}
          {fly && (
            <i
              key={fly.id}
              className="bead lu__fly"
              data-t=""
              data-state={fly.refused ? 'hot' : undefined}
              style={{ '--t': fly.value / threads, '--x0': spot(fly.from).x, '--y0': spot(fly.from).y, '--x1': spot(fly.to).x, '--y1': spot(fly.to).y } as CSSProperties}
            />
          )}
        </div>
        <Threads cols={cols} heads={false} onRun={phase === 'edit' ? undefined : onRun} pillProps={pillProps} />
      </div>

      <div className="lu__foot">
        <p className="lu__said t-label" aria-live="polite">{said}</p>
        {phase === 'between' && <Press kind="hue" icon="again" onClick={again}>Run again</Press>}
        {(phase === 'edit' || phase === 'replay') && <Press kind="hue" onClick={search} disabled={phase === 'replay'}>Search every schedule</Press>}
      </div>
    </div>
  );
}

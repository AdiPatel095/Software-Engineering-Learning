// Deadly embrace, the board: on top, who holds what and who waits for what (a lock slides along its rod to
// the thread that takes it; a thread that waits for a held lock lights the rod to it in dots; a loop of
// waiting goes hot), and under it each thread's steps. A tap on a thread runs its next step. The figure
// counts, by trying every order of the steps still to run, how many of them end in a deadlock.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import { apply, canRun, ended, outcome, start, tap, witness, type Found, type State } from '../lostupdate/engine.ts';
import { Threads, type Col } from '../lostupdate/Threads.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { deadlocked, loop, order, program, verdict, wants } from './logic.ts';

css('games/embrace/embrace.css');

type Spot = { x: number; y: number };

/** Where the threads and the locks stand in the picture, in hundredths of its box. */
function place(layout: Setup['layout'], threads: number, locks: number): { threads: Spot[]; locks: Spot[] } {
  if (layout === 'ring') {
    // Round a table: lock j lies between thread j - 1 and thread j.
    const at = (k: number): Spot => {
      const a = ((-90 + (k * 360) / threads) * Math.PI) / 180;
      return { x: 50 + 42 * Math.cos(a), y: 50 + 42 * Math.sin(a) };
    };
    return { threads: Array.from({ length: threads }, (_, i) => at(i)), locks: Array.from({ length: locks }, (_, j) => at(j - 0.5)) };
  }
  // Threads in a row, each over its own column; one lock above the row and one below.
  return { threads: Array.from({ length: threads }, (_, i) => ({ x: ((i + 0.5) * 100) / threads, y: 50 })), locks: [{ x: 50, y: 13 }, { x: 50, y: 87 }] };
}

const num = (n: number) => n.toLocaleString('en-US');

export default function Board({ level }: BoardProps<Setup>) {
  const { mode, table, layout, fewest = 0 } = level.setup;
  const run = useRun();
  const n = table.threads.length;
  /** fix: the threads whose two lock steps have been swapped. */
  const [flipped, setFlipped] = useState(() => table.threads.map(() => false));
  const prog = useMemo(() => program(table, flipped), [table, flipped]);
  const spots = useMemo(() => place(layout, n, table.locks.length), [layout, n, table.locks.length]);

  /** The run in progress, or null while the order is being changed. */
  const [s, setS] = useState<State | null>(() => (mode === 'fix' ? null : start(prog)));
  const [phase, setPhase] = useState<'play' | 'between' | 'edit' | 'replay' | 'won'>(mode === 'fix' ? 'edit' : 'play');
  /** fix: what the last search found. The program as given is searched for nothing. */
  const [searched, setSearched] = useState<Found>(() => verdict(prog));
  const [said, setSaid] = useState('');
  /** fix: the lock step under the finger and how far it has been pulled from its place, in px. */
  const [held, setHeld] = useState<{ t: number; id: string; dy: number } | null>(null);
  const drag = useRef<{ t: number; id: string; y: number; step: number; moved: boolean } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const found = useMemo(() => (s ? verdict(prog, s) : searched), [prog, s, searched]);
  const end = s ? outcome(prog, s) : null;
  const ring = useMemo(() => (s && end === 'stuck' ? loop(prog, s) : []), [prog, s, end]);
  const lockName = (l: number) => table.locks[l];

  function onRun(t: number) {
    if (run.over || phase !== 'play' || !s) return;
    const m = tap(prog, s, t);
    const name = prog.threads[t].name;
    if (!m) {
      feel.thud();
      const lock = wants(prog, s, t);
      setSaid(ended(prog, s, t) ? `${name} has finished` : `${name} waits for ${lockName(lock ?? 0)}`);
      return;
    }
    run.spend();
    feel.bead(s.pc[t], 6);
    const next = apply(prog, s, m);
    setS(next);
    setSaid('');
    const how = outcome(prog, next);
    if (how === 'stuck') {
      setPhase('won');
      setSaid('deadlock: nobody can take another step');
      later(380, () => feel.thud());
      later(1500, () => run.solve());
    } else if (how === 'done') {
      setPhase('between');
      setSaid('every thread finished: no deadlock');
    }
  }

  function again() {
    setS(start(prog));
    setPhase('play');
    setSaid('');
  }

  /** fix: try every schedule of the program as it stands. One that deadlocks is played back. */
  function search() {
    if (run.over || phase !== 'edit') return;
    const v = verdict(prog);
    setSearched(v);
    if (v.bad === 0) {
      const extra = flipped.filter(Boolean).length - fewest;
      if (extra > 0) run.spend(extra);
      setSaid(extra > 0 ? `safe, with ${extra} more changed than it needed` : 'no schedule can deadlock');
      setPhase('won');
      feel.run(n);
      later(1200, () => run.solve());
      return;
    }
    run.spend();
    feel.thud();
    const path = witness(prog, start(prog), deadlocked(prog)) ?? [];
    const gap = still() ? 40 : 460;
    let cur = start(prog);
    setS(cur);
    setPhase('replay');
    setSaid('one schedule that deadlocks');
    path.forEach((m, i) =>
      later(gap * (i + 1), () => {
        cur = apply(prog, cur, m);
        setS(cur);
        if (i === path.length - 1) feel.thud();
        else feel.bead(i, path.length);
      }),
    );
    later(gap * (path.length + 1) + (still() ? 900 : 2400), () => {
      setS(null);
      setPhase('edit');
      setSaid('');
    });
  }

  const flip = (t: number) => {
    setFlipped((f) => f.map((v, i) => (i === t ? !v : v)));
    feel.clack();
  };

  /** fix: a lock step is dragged past the other one of its thread, or tapped, to swap the two. */
  function pillProps(t: number, i: number) {
    if (phase !== 'edit' || run.over || i > 1) return null;
    const id = `take${order(table, t, flipped)[i]}`;
    const mine = held?.t === t && held.id === id;
    const drop = (swap: boolean) => {
      const d = drag.current;
      drag.current = null;
      setHeld(null);
      if (swap && d && !d.moved) flip(t);
    };
    return {
      'data-held': mine ? '' : undefined,
      'aria-label': `${prog.threads[t].name}: ${prog.threads[t].steps[i].label}, step ${i + 1}. Swap it with the other lock step.`,
      style: mine ? ({ translate: `-50% ${held.dy}px` } as CSSProperties) : undefined,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { t, id, y: e.clientY, step: e.currentTarget.offsetHeight + 4, moved: false };
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const d = drag.current;
        if (!d || d.t !== t || d.id !== id) return;
        let dy = e.clientY - d.y;
        // Past the middle of the other step, the two trade places. The finger keeps this one.
        if (i === 0 && dy > d.step * 0.55) {
          flip(t);
          d.y += d.step;
          dy -= d.step;
          d.moved = true;
        } else if (i === 1 && dy < -d.step * 0.55) {
          flip(t);
          d.y -= d.step;
          dy += d.step;
          d.moved = true;
        }
        if (Math.abs(dy) > 5) d.moved = true;
        const edge = (i === 0 && dy < 0) || (i === 1 && dy > 0);
        setHeld({ t, id, dy: edge ? dy * 0.2 : dy });
      },
      onPointerUp: () => drop(true),
      onPointerCancel: () => drop(false),
      onKeyDown: (e: KeyboardEvent) => {
        if (!['Enter', ' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        flip(t);
      },
    };
  }

  const cols: Col[] = prog.threads.map((thread, t) => {
    const [a, b] = order(table, t, flipped);
    // While nothing runs, the lock steps of a thread whose order was changed stay lit.
    const pills = thread.steps.map((st, i) => ({ id: i === 0 ? `take${a}` : i === 1 ? `take${b}` : `s${i}`, label: st.label ?? '', on: !s && mode === 'fix' && flipped[t] && i < 2 }));
    if (!s) return { name: thread.name, pills, done: 0, mood: 'still' };
    const lock = wants(prog, s, t);
    return {
      name: thread.name,
      note: ended(prog, s, t) ? 'done' : lock !== null ? `wants ${lockName(lock)}` : '',
      pills,
      done: s.pc[t],
      mood: ended(prog, s, t) ? 'ended' : canRun(prog, s, t) ? 'ready' : 'asleep',
      hot: ring.includes(t),
    };
  });

  // Every rod from a thread to a lock it needs, and what is happening on it.
  const rails = table.threads.flatMap((thread, t) =>
    thread.needs.map((l) => {
      const holds = !!s && s.held[l] === t;
      const waits = !!s && wants(prog, s, t) === l;
      return { t, l, waits, state: ring.includes(t) && (holds || waits) ? 'hot' : holds ? 'held' : waits ? 'wants' : 'idle' };
    }),
  );
  const lockAt = (l: number): Spot => {
    const home = spots.locks[l];
    const who = s ? s.held[l] : -1;
    if (who < 0) return home;
    const to = spots.threads[who];
    // Round the table the places are close together: the fork stops short of the philosopher's name.
    const far = layout === 'ring' ? 0.42 : 0.56;
    return { x: home.x + (to.x - home.x) * far, y: home.y + (to.y - home.y) * far };
  };

  const left = found.total;
  const label = !s || s.pc.every((pc) => pc === 0)
    ? `of ${num(left)} schedules deadlock`
    : end === 'stuck'
      ? 'threads wait in a loop, for ever'
      : end === 'done'
        ? 'deadlocks: every thread finished'
        : `of the ${num(left)} ${left === 1 ? 'schedule' : 'schedules'} left ${left === 1 ? 'deadlocks' : 'deadlock'}`;

  return (
    <div className="em" data-layout={layout} data-over={phase === 'won' ? '' : undefined} style={{ '--cols': n } as CSSProperties}>
      <Readout value={end === 'stuck' ? ring.length : end === 'done' ? 0 : found.bad} label={label} />

      <div className="em__machine">
        <div className="em__pic">
          <svg className="em__rails" aria-hidden>
            {layout === 'row' && spots.threads.map((at, t) => <line key={t} className="em__stem" x1={`${at.x}%`} y1={`${at.y}%`} x2={`${at.x}%`} y2="104%" />)}
            {rails.map((r) => (
              <line key={`${r.t}:${r.l}`} data-state={r.state} data-waits={r.waits ? '' : undefined} x1={`${spots.threads[r.t].x}%`} y1={`${spots.threads[r.t].y}%`} x2={`${spots.locks[r.l].x}%`} y2={`${spots.locks[r.l].y}%`} />
            ))}
          </svg>
          {table.threads.map((thread, t) => (
            <span key={t} className="em__who" data-side={spots.threads[t].x > 50 ? 'right' : 'left'} style={{ '--x': spots.threads[t].x, '--y': spots.threads[t].y } as CSSProperties}>
              <span className="bead em__thread" data-state={ring.includes(t) ? 'hot' : s && ended(prog, s, t) ? 'dim' : 'unknown'}>{thread.name}</span>
              {layout === 'row' && <span className="em__note" data-hot={ring.includes(t) ? '' : undefined}>{cols[t].note ?? ''}</span>}
            </span>
          ))}
          {table.locks.map((name, l) => {
            const at = lockAt(l);
            const who = s ? s.held[l] : -1;
            return (
              <span key={l} className="bead em__lock" data-t="" style={{ '--t': table.locks.length > 2 ? 0.08 + (0.84 * l) / (table.locks.length - 1) : 0.12 + 0.5 * l, '--x': at.x, '--y': at.y } as CSSProperties} aria-label={`Lock ${name}: ${who < 0 ? 'free' : `held by ${table.threads[who].name}`}`}>
                {name}
              </span>
            );
          })}
        </div>
        <Threads cols={cols} heads={layout === 'ring'} onRun={phase === 'edit' ? undefined : onRun} pillProps={pillProps} />
      </div>

      <div className="em__foot">
        <p className="em__said t-label" aria-live="polite">{said}</p>
        {phase === 'between' && <Press kind="hue" icon="again" onClick={again}>Run again</Press>}
        {(phase === 'edit' || phase === 'replay') && <Press kind="hue" onClick={search} disabled={phase === 'replay'}>Search every schedule</Press>}
      </div>
    </div>
  );
}

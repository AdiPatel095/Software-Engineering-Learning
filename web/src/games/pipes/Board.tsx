// Channels, the board: the pipes on top (who stands at each end, what sits in the seats), and under them
// each goroutine's steps. A tap on a goroutine gives it a turn. In the levels where the program is broken,
// taps change the program instead, and a search over every schedule says whether the change holds; a
// schedule that goes wrong is played back.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import { apply, asleep, canRun, ended, nextStep, outcome, start, tap, type Found, type Move, type State, type Step } from '../lostupdate/engine.ts';
import { Threads, type Col } from '../lostupdate/Threads.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { blocked, changed, ending, failing, NOTHING, plan, use, verdict, type Choice } from './logic.ts';

css('games/pipes/pipes.css');

const num = (n: number) => n.toLocaleString('en-US');

/** Does this step send on, or receive from, channel `ch`? */
function stands(st: Step | undefined, ch: number): 'send' | 'recv' | null {
  if (!st) return null;
  if (st.op === 'send' && st.ch === ch) return 'send';
  if ((st.op === 'recv' || st.op === 'range') && st.ch === ch) return 'recv';
  if (st.op === 'select') return st.cases.find((c) => c.ch === ch)?.op ?? null;
  return null;
}

export default function Board({ level }: BoardProps<Setup>) {
  const { kind } = level.setup;
  const fix = kind !== 'handoff';
  const run = useRun();
  const [choice, setChoice] = useState<Choice>(NOTHING);
  const built = useMemo(() => plan(kind, choice), [kind, choice]);
  const prog = built.program;

  /** The run in progress, or null while the program is being changed. */
  const [s, setS] = useState<State | null>(() => (fix ? null : start(prog)));
  const [phase, setPhase] = useState<'play' | 'edit' | 'replay' | 'won'>(fix ? 'edit' : 'play');
  /** What the last search found. The program as given is searched for nothing. */
  const [searched, setSearched] = useState<Found>(() => verdict(prog));
  const [said, setSaid] = useState('');
  /** A value on its way through a pipe. */
  const [fly, setFly] = useState<{ id: number; ch: number } | null>(null);
  const flies = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const end = s ? outcome(prog, s) : null;
  const name = (t: number) => prog.threads[t].name;

  /** Run one step; a handoff sends a bead through its pipe. */
  function advance(prev: State, m: Move): State {
    if (m.with !== undefined) {
      const st = prog.threads[m.t].steps[prev.pc[m.t]];
      const ch = st.op === 'select' ? st.cases[m.pick ?? 0].ch : st.op === 'send' ? st.ch : 0;
      setFly({ id: ++flies.current, ch });
    }
    return apply(prog, prev, m);
  }

  function onRun(t: number) {
    if (run.over || phase !== 'play' || !s) return;
    run.spend();
    const m = tap(prog, s, t);
    if (!m) {
      feel.thud();
      const st = nextStep(prog, s, t);
      const at = st && 'ch' in st ? built.pipes[st.ch].name : null;
      setSaid(!s.live[t] ? `${name(t)} has not been started` : ended(prog, s, t) ? `${name(t)} has finished` : at ? `${name(t)} is asleep: nobody is at the other end of ${at}` : `${name(t)} is asleep`);
      return;
    }
    if (m.with !== undefined) feel.clack();
    else feel.bead(s.pc[t], 6);
    const next = advance(s, m);
    setS(next);
    setSaid('');
    if (outcome(prog, next) === 'done') {
      setPhase('won');
      later(300, () => feel.run(5));
      later(1200, () => run.solve());
    }
  }

  /** Play a schedule from the start, then go back to the program. */
  function show(path: Move[], words: string) {
    const gap = still() ? 40 : 480;
    let cur = start(prog);
    setS(cur);
    setFly(null);
    setPhase('replay');
    setSaid(words);
    path.forEach((m, i) =>
      later(gap * (i + 1), () => {
        cur = advance(cur, m);
        setS(cur);
        if (m.with !== undefined) feel.clack();
        else feel.bead(i, path.length);
      }),
    );
    later(gap * (path.length + 1), () => {
      setSaid(ending(prog, cur));
      feel.thud();
    });
    later(gap * (path.length + 1) + (still() ? 900 : 2600), () => {
      setS(null);
      setFly(null);
      setPhase('edit');
      setSaid('');
    });
  }

  /** Try every schedule of the program as it stands. One that goes wrong is played back. */
  function search() {
    if (run.over || phase !== 'edit') return;
    const v = verdict(prog);
    setSearched(v);
    if (v.bad === 0) {
      setSaid(`all ${num(v.total)} ${v.total === 1 ? 'schedule ends' : 'schedules end'} with everyone finished`);
      setPhase('won');
      feel.run(prog.threads.length + 2);
      later(1200, () => run.solve());
      return;
    }
    run.spend();
    feel.thud();
    show(failing(prog) ?? [], 'a schedule that goes wrong');
  }

  /** The program as given may be watched going wrong for nothing. */
  function watch() {
    if (run.over || phase !== 'edit') return;
    show(failing(prog) ?? [], 'the program as it is');
  }

  const editing = phase === 'edit' && !run.over;
  const cols: Col[] = built.cols.map((col, t) => {
    // While the program runs, only its steps are on the rods; the empty seats belong to the editing.
    const slots = s ? col.filter((sl) => sl.step) : col;
    const pills = slots.map((sl) => ({ id: sl.id, label: sl.label, kind: sl.step ? undefined : ('seat' as const), on: !s && !!sl.on }));
    if (!s) return { name: name(t), pills, done: 0, mood: 'still' };
    const sleeps = asleep(prog, s, t);
    const st = nextStep(prog, s, t);
    return {
      name: name(t),
      note: s.crashed === t ? 'panic' : !s.live[t] ? '' : s.gone[t] ? 'returned' : ended(prog, s, t) ? 'done' : sleeps ? 'asleep' : st?.op === 'range' && s.got[t] > 0 ? `got ${s.got[t]}` : '',
      pills,
      done: s.pc[t],
      // After a panic nothing runs: only the goroutine that crashed is marked.
      mood: !s.live[t] ? 'idle' : ended(prog, s, t) ? 'ended' : s.panic ? (s.crashed === t ? 'asleep' : 'still') : canRun(prog, s, t) ? 'ready' : 'asleep',
      hot: s.crashed === t || (end === 'stuck' && sleeps),
    };
  });

  function pillProps(t: number, i: number) {
    const sl = built.cols[t][i];
    if (!editing || !sl.tool) return null;
    const tool = sl.tool;
    return {
      'aria-pressed': !!sl.on,
      'aria-label': `${name(t)}: ${sl.label}${sl.step ? '' : ', not in the program'}`,
      onClick: () => {
        setChoice((c) => use(c, tool));
        feel.clack();
      },
    };
  }

  const now = s ? blocked(prog, s) : 0;
  const untouched = !changed(choice);

  return (
    <div className="pp" data-over={phase === 'won' ? '' : undefined} style={{ '--cols': prog.threads.length, '--most': Math.max(...built.cols.map((c) => c.length)), '--pipes': built.pipes.length } as CSSProperties}>
      {s ? <Readout value={now} label={now === 1 ? 'goroutine blocked' : 'goroutines blocked'} /> : <Readout value={searched.bad} label={`of ${num(searched.total)} ${searched.total === 1 ? 'schedule goes wrong' : 'schedules go wrong'}`} />}

      <div className="pp__machine">
        <div className="pp__pipes">
          {built.pipes.map((pipe, ch) => {
            // A pipe that is not in the program yet keeps its place, so nothing jumps when it arrives.
            if (pipe.hidden) return <div key={pipe.name} className="pp__pipe" data-hidden="" />;
            const at = (role: 'send' | 'recv') => (s ? prog.threads.flatMap((_, t) => (stands(nextStep(prog, s, t), ch) === role ? [t] : [])) : []);
            const senders = at('send');
            const receivers = at('recv');
            const closed = !!s && s.closed[ch];
            const full = s ? s.buf[ch] : 0;
            const ready = !closed && pipe.seats === 0 && senders.length > 0 && receivers.length > 0;
            const inside = (
              <>
                {Array.from({ length: pipe.seats }, (_, k) => (
                  <i key={k} className="pp__seat" data-full={k >= pipe.seats - full ? '' : undefined} />
                ))}
                {fly?.ch === ch && <i key={fly.id} className="bead pp__fly" />}
              </>
            );
            const shared = { className: 'pp__tube', 'data-wide': pipe.seats > 0 ? '' : undefined, 'data-ready': ready ? '' : undefined, 'data-closed': closed ? '' : undefined, 'data-on': !s && pipe.on ? '' : undefined };
            return (
              <div key={pipe.name} className="pp__pipe">
                <span className="pp__name">{closed ? `${pipe.name}, closed` : pipe.name}</span>
                <span className="pp__end pp__end--in">
                  {senders.map((t) => (
                    <span key={t} className="pp__tag" data-hot={cols[t].hot ? '' : undefined}>
                      {name(t)}
                      <i className="bead" />
                    </span>
                  ))}
                </span>
                {editing && pipe.tool ? (
                  <button
                    type="button"
                    {...shared}
                    aria-pressed={!!pipe.on}
                    aria-label={`The ${pipe.name} pipe: ${pipe.seats ? 'one seat' : 'no seat'}. Tap to change.`}
                    onClick={() => {
                      setChoice((c) => ({ ...c, seat: !c.seat }));
                      feel.clack();
                    }}
                  >
                    {inside}
                  </button>
                ) : (
                  <span {...shared}>{inside}</span>
                )}
                <span className="pp__end pp__end--out">
                  {receivers.map((t) => (
                    <span key={t} className="pp__tag" data-hot={cols[t].hot ? '' : undefined}>
                      <i className="pp__hand" />
                      {name(t)}
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
        <Threads cols={cols} onRun={phase === 'edit' ? undefined : onRun} pillProps={pillProps} />
      </div>

      <div className="pp__foot">
        <p className="pp__said t-label" aria-live="polite">{said}</p>
        {fix && (phase === 'edit' || phase === 'replay') && (
          <div className="pp__keys">
            {untouched && <Press kind="quiet" size="small" icon="play" onClick={watch} disabled={phase === 'replay'}>Watch it run</Press>}
            <Press kind="hue" onClick={search} disabled={phase === 'replay'}>Search every schedule</Press>
          </div>
        )}
      </div>
    </div>
  );
}

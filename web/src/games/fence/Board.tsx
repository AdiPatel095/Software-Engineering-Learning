// Fencing, the board: each worker's steps are a column of beads, the lock service stands between them and
// the store lies underneath. Tap a worker to run its next step; "Let time pass" is the clock. A ring around
// a worker means it believes it holds the lock, and the figure counts the rings. In the placing level the
// check bead is dragged (or tapped) onto the lock service, a worker or the store, and the game then plays
// its own worst schedule against that choice.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Icon, Press, Roll } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { believers, census, play, settled, start, stepsOf, worst, type Check, type Happened, type Move, type Rules, type Who } from './logic.ts';

css('games/fence/fence.css');

const NAME = ['A', 'B'] as const;
type Said = { text: string; hot?: boolean };

function say(h: Happened, numbered: boolean, check: Check): Said {
  const n = 'who' in h ? NAME[h.who] : '';
  switch (h.kind) {
    case 'asked':
      return { text: `${n} asks for the lock` };
    case 'granted':
      return { text: numbered ? `${n} gets lease ${h.lease}` : `${n} gets the lease` };
    case 'blocked':
      return { text: `${n} waits: the lock is held` };
    case 'checked':
      return { text: check === 'service' ? `${n} asks the lock service: lease ${h.lease} is current` : `${n} checks its own lease: ${h.lease}, still good` };
    case 'paused':
      return { text: `${n} pauses` };
    case 'woke':
      return { text: `${n} wakes, sure it holds the lock` };
    case 'wrote':
      return { text: numbered ? `${n} writes with lease ${h.lease}: taken` : `${n} writes to the store` };
    case 'late':
      return { text: numbered ? `${n} writes with lease ${h.lease}: it lands over lease ${h.seen}` : `${n} writes over ${NAME[1 - h.who]}`, hot: true };
    case 'refused':
      return { text: `${n} writes with lease ${h.lease}: refused, the store has seen ${h.seen}` };
    case 'released':
      return { text: h.held ? `${n} releases the lock` : `${n} lets go of a lock it no longer held` };
    case 'idle':
      return { text: 'Time passes' };
    case 'renewed':
      return { text: `Time passes: ${n} is awake and renews its lease` };
    case 'drained':
      return { text: `Time passes: ${h.left} left on the lease of ${n}` };
    case 'expired':
      return { text: `The lease of ${n} runs out: the lock is free` };
    case 'done':
      return { text: `${n} has finished` };
  }
}

export default function Board({ level }: BoardProps<Setup>) {
  const { mode, ttl } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const numbered = mode !== 'break';

  const [check, setCheck] = useState<Check>(mode === 'holds' ? 'store' : 'none');
  const [s, setS] = useState(start);
  const [said, setSaid] = useState<Said | null>(null);
  /** Places the check was tried and the old write still landed. */
  const [tried, setTried] = useState<Check[]>([]);
  const [playing, setPlaying] = useState(false);
  const [counted, setCounted] = useState(0);
  const [searched, setSearched] = useState(false);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);

  const live = useRef(s);
  const ended = useRef(false);
  const grip = useRef<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const all = useMemo(() => (mode === 'holds' ? census({ ttl, check: 'store' }) : null), [mode, ttl]);

  function act(rules: Rules, move: Move) {
    const r = play(rules, live.current, move);
    live.current = r.state;
    setS(r.state);
    setSaid(say(r.happened, numbered, rules.check));
    return r;
  }

  function reset() {
    live.current = start();
    setS(live.current);
    setSaid(null);
  }

  function showSearch() {
    if (searched || !all) return;
    setSearched(true);
    later(() => setCounted(all.schedules), 60);
  }

  /** A tap on a worker or on the clock, in the levels where the player is the scheduler. */
  function tap(move: Move) {
    if (run.over || ended.current || mode === 'place') return;
    const rules: Rules = { ttl, check };
    const r = act(rules, move);
    const kind = r.happened.kind;
    if (kind === 'blocked' || kind === 'done') {
      feel.thud();
      return;
    }
    if (mode === 'break') run.spend();
    if (!r.changed || kind === 'refused') feel.thud();
    else if (kind === 'wrote' || kind === 'late' || kind === 'granted' || kind === 'expired') feel.clack();
    else feel.bead(move === 'tick' ? undefined : r.state.workers[move].pc - 1, stepsOf(rules).length);
    if (mode === 'holds') {
      if (settled(rules, r.state)) showSearch();
      return;
    }
    if (r.state.corrupt) {
      ended.current = true;
      later(() => runNow.current.solve(), 1000);
    } else if (settled(rules, r.state)) {
      ended.current = true;
      later(() => runNow.current.fail('Both writes landed in turn. Nothing was written over.'), 1000);
    }
  }

  function holds() {
    if (run.over || ended.current) return;
    ended.current = true;
    const shown = searched;
    showSearch();
    feel.clack();
    later(() => runNow.current.solve(0), shown ? 500 : 1700);
  }

  /** Put the check somewhere, then play the worst schedule against it. */
  function place(at: Check) {
    if (run.over || playing || mode !== 'place' || tried.includes(at)) return;
    const rules: Rules = { ttl, check: at };
    const script = worst(rules);
    setCheck(at);
    setPlaying(true);
    reset();
    feel.clack();
    script.forEach((move, i) =>
      later(() => {
        const r = act(rules, move);
        const kind = r.happened.kind;
        if (kind === 'late' || kind === 'refused') feel.thud();
        else if (kind === 'wrote' || kind === 'granted' || kind === 'expired') feel.clack();
        else feel.bead();
      }, 800 + i * 620),
    );
    later(() => {
      if (!live.current.corrupt) {
        runNow.current.solve();
        return;
      }
      runNow.current.spend();
      setTried((t) => [...t, at]);
      later(() => {
        setCheck('none');
        reset();
        setPlaying(false);
      }, 1900);
    }, 800 + script.length * 620 + 300);
  }

  function down(e: PointerEvent<HTMLElement>) {
    if (run.over || playing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { x: e.clientX, y: e.clientY };
    setDrag({ dx: 0, dy: 0 });
    feel.bead();
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (grip.current) setDrag({ dx: e.clientX - grip.current.x, dy: e.clientY - grip.current.y });
  }
  function up(e: PointerEvent<HTMLElement>) {
    const g = grip.current;
    grip.current = null;
    setDrag(null);
    if (!g || !root.current || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 12) return;
    // The seat the bead was let go nearest to, if it is near any.
    let best: { at: Check; d: number } | null = null;
    for (const el of root.current.querySelectorAll<HTMLElement>('[data-place]')) {
      const b = el.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
      if (!best || d < best.d) best = { at: el.dataset.place as Check, d };
    }
    if (best && best.d < 64) place(best.at);
    else feel.thud();
  }

  const names = stepsOf({ ttl, check });
  const count = believers(s);

  const seat = (at: Check, where: string) => (
    <button
      type="button"
      className="bead fn__seat"
      data-place={at}
      data-state={check === at ? undefined : 'seat'}
      data-on={check === at ? '' : undefined}
      data-tried={tried.includes(at) ? '' : undefined}
      disabled={playing || tried.includes(at)}
      onClick={() => place(at)}
      aria-label={`Check the number at ${where}`}
    >
      <Icon name="check" size={1} />
    </button>
  );

  const column = (who: Who) => {
    const w = s.workers[who];
    const refused = s.writes.some((x) => x.who === who && !x.landed);
    return (
      <div className="fn__worker" data-believes={w.believes ? '' : undefined} data-paused={w.paused ? '' : undefined}>
        <div className="fn__head">
          <span className="bead fn__face" data-who={who}>{NAME[who]}</span>
          {mode === 'place' && seat('worker', `worker ${NAME[who]}`)}
        </div>
        <ol className="fn__steps">
          {names.map((name, i) => {
            const done = i < w.pc;
            const bounced = done && name === 'write' && refused;
            return (
              <li key={name} className="fn__step" data-done={done ? '' : undefined} data-next={i === w.pc ? '' : undefined} style={{ '--i': i, '--wait': done ? 0 : 1 } as CSSProperties}>
                <i className="bead" data-who={done && !bounced ? who : undefined} data-state={bounced ? 'hot' : undefined}>
                  {numbered && done && name === 'lease' ? w.lease : ''}
                </i>
                <span className="fn__name">{name}</span>
              </li>
            );
          })}
        </ol>
        {mode !== 'place' && <button type="button" className="fn__tap" onClick={() => tap(who)} aria-label={`Worker ${NAME[who]}: run ${names[w.pc] ?? 'nothing, it has finished'}`} />}
      </div>
    );
  };

  return (
    <div className="fn" ref={root} data-mode={mode} style={{ '--steps': mode === 'place' ? 7 : 6 } as CSSProperties}>
      <Readout value={count} label={count === 1 ? 'worker that believes it holds the lock' : 'workers that believe they hold the lock'} />

      <div className="fn__stage">
        {column(0)}
        <div className="fn__mid">
          <span className="t-label">lock service</span>
          <div className="fn__lockrow">
            <span className="bead fn__lock" data-who={s.holder ?? undefined} data-state={s.holder === null ? 'seat' : undefined}>
              {s.holder === null ? '' : numbered ? s.granted : NAME[s.holder]}
            </span>
            {mode === 'place' && seat('service', 'the lock service')}
          </div>
          <span className="fn__ticks" role="img" aria-label={s.holder === null ? 'The lock is free' : `${s.ttl} left on the lease`}>
            {Array.from({ length: ttl }, (_, i) => (
              <i key={i} data-on={s.holder !== null && i < s.ttl ? '' : undefined} />
            ))}
          </span>
          {mode === 'place' ? (
            <div className="fn__tray">
              {check === 'none' ? (
                <span className="bead fn__check" data-drag={drag ? '' : undefined} style={drag ? { translate: `${drag.dx}px ${drag.dy}px` } : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="The check: drag it to the lock service, a worker or the store">
                  <Icon name="check" size={1.1} />
                </span>
              ) : (
                <span className="bead fn__check" data-state="seat" />
              )}
              <span className="t-label">check</span>
            </div>
          ) : (
            <Press kind="quiet" onClick={() => tap('tick')}>Let time pass</Press>
          )}
          {mode === 'holds' && <Press kind="hue" onClick={holds}>It holds</Press>}
        </div>
        {column(1)}
      </div>

      <div className="fn__words">
        <p className="fn__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>
        {searched && all && (
          <p className="fn__found">
            0 of <Roll value={counted} format={(v) => v.toLocaleString('en-US')} /> schedules corrupt the store
          </p>
        )}
      </div>

      <div className="fn__store">
        <span className="t-label">store</span>
        <div className="fn__shelf">
          {s.writes.map((x, i) => (
            <span key={i} className="bead fn__write" data-who={x.who} data-late={x.late ? '' : undefined} data-refused={x.landed ? undefined : ''}>
              {numbered ? x.lease : NAME[x.who]}
            </span>
          ))}
        </div>
        {check === 'store' && (
          <span className="fn__seen">
            <span className="t-figure">{s.seen}</span>
            <span className="t-label">last seen</span>
          </span>
        )}
        {mode === 'place' && seat('store', 'the store')}
        {mode === 'holds' && (
          <span className="bead fn__seat" data-on="" role="img" aria-label="The store checks the number">
            <Icon name="check" size={1} />
          </span>
        )}
      </div>
    </div>
  );
}

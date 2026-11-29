// Quorum, the board. A rod of replicas, and two kinds of level.
//   A read: tap the replicas to ask (each shows its turn), then send the read. They answer in that order,
//   stale for as long as the adversary can keep them so. Asking too few is a stale read, and the run is lost:
//   the adversary shows where the write was.
//   A design: two dials, W (replicas a write waits for) and R (replicas a read asks). "Try these settings"
//   plays the worst case on the rod: the write lands, the read asks the replicas that missed it, and one
//   replica goes down. A setting that holds can be kept; it is scored by the calls the workload makes.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { answers, calls, cheapest, couldBeStale, holders, missed, trial, verdict, type Design, type Verdict } from './logic.ts';

css('games/quorum/quorum.css');

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  return setup.kind === 'read' ? <ReadBoard n={setup.n} w={setup.w} /> : <DesignBoard design={setup.design} start={setup.start} />;
}

// ---------- a read ----------

function ReadBoard({ n, w }: { n: number; w: number }) {
  const run = useRun();
  /** The replicas to ask, in the order they were tapped. */
  const [asked, setAsked] = useState<number[]>([]);
  /** What they answer, once the read is sent, and how many of the answers are in. */
  const [said, setSaid] = useState<boolean[] | null>(null);
  const [heard, setHeard] = useState(0);
  /** The read was stale: the adversary shows where the write was. */
  const [lost, setLost] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, what: () => void) => timers.current.push(window.setTimeout(what, ms));

  function toggle(i: number) {
    if (said || run.over) return;
    setAsked(asked.includes(i) ? asked.filter((x) => x !== i) : [...asked, i]);
    feel.bead(i, n);
  }

  function send() {
    if (said || !asked.length || run.over) return;
    const a = answers(n, w, asked);
    const gap = still() ? 0 : 430;
    setSaid(a);
    run.spend(asked.length);
    a.forEach((fresh, at) =>
      later(gap * (at + 1), () => {
        setHeard(at + 1);
        if (fresh) feel.clack();
        else feel.thud();
      }),
    );
    const end = gap * a.length;
    if (a.some(Boolean)) later(end + 800, () => run.solve());
    else {
      later(end + 500, () => setLost(true));
      later(end + 1700, () => run.fail('A stale read: the write was on replicas you did not ask.'));
    }
  }

  const hidden = lost ? holders(n, w, asked) : [];
  const stale = couldBeStale(n, w, asked.length);
  return (
    <div className="qm" style={{ '--n': n } as CSSProperties}>
      <Readout value={stale} label={asked.length === 0 ? 'of those you ask could be stale at once' : `of the ${asked.length} you ask could be stale at once`} />

      <div className="qm__set">
        <p className="t-label">
          The latest write reached {w} of these {n}
        </p>
        <div className="qm__rod">
          {Array.from({ length: n }, (_, i) => {
            const turn = asked.indexOf(i);
            const answer = said && turn >= 0 && turn < heard ? said[turn] : null;
            const state = answer === true ? 'new' : answer === false ? 'old' : hidden.includes(i) ? 'missed' : turn >= 0 ? 'asked' : 'unknown';
            return (
              <button key={i} type="button" className="bead qm__replica" data-is={state} onClick={() => toggle(i)} aria-label={`Replica ${i + 1}: ${state === 'unknown' ? 'not asked' : state === 'asked' ? `asked, turn ${turn + 1}` : state === 'missed' ? 'held the write, not asked' : state === 'new' ? 'holds the latest write' : 'stale'}`}>
                {state === 'new' || state === 'missed' ? 'new' : state === 'old' ? 'old' : state === 'asked' ? turn + 1 : ''}
              </button>
            );
          })}
        </div>
      </div>

      {!run.over && (
        <div className="qm__keys">
          <Press kind="hue" onClick={send} disabled={!asked.length || !!said}>
            {asked.length === 0 ? 'Tap the replicas to ask' : asked.length === 1 ? 'Send the read to 1 replica' : `Send the read to ${asked.length} replicas`}
          </Press>
        </div>
      )}
    </div>
  );
}

// ---------- a dial: beads on a rod, the ones slid to the left are the value ----------

function Dial({ name, value, top, locked, onChange }: { name: string; value: number; top: number; locked: boolean; onChange: (v: number) => void }) {
  const from = useRef<{ i: number; x: number } | null>(null);

  function set(v: number) {
    const next = Math.max(1, Math.min(top, v));
    if (locked || next === value) return;
    onChange(next);
    feel.bead(next - 1, top);
  }

  function up(e: PointerEvent<HTMLButtonElement>, i: number) {
    const d = from.current;
    from.current = null;
    if (!d || d.i !== i) return;
    const dx = e.clientX - d.x;
    const counted = i < value;
    // A tap sends the bead to the other side, with every bead between; a slide does so only in its direction.
    if (Math.abs(dx) < 8) set(counted ? i : i + 1);
    else if (dx < 0 && !counted) set(i + 1);
    else if (dx > 0 && counted) set(i);
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') set(value + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') set(value - 1);
    else return;
    e.preventDefault();
  }

  return (
    <div className="qm__dial" role="slider" tabIndex={0} aria-label={name} aria-valuemin={1} aria-valuemax={top} aria-valuenow={value} onKeyDown={key}>
      <span className="t-label">{name}</span>
      <div className="qm__beads" style={{ '--top': top } as CSSProperties}>
        {Array.from({ length: top }, (_, i) => (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            className="qm__knob"
            data-in={i < value ? '' : undefined}
            style={{ '--i': i } as CSSProperties}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              from.current = { i, x: e.clientX };
            }}
            onPointerUp={(e) => up(e, i)}
            onPointerCancel={() => (from.current = null)}
            aria-hidden
          >
            <i className="bead" />
          </button>
        ))}
      </div>
      <b className="t-figure qm__value">{value}</b>
    </div>
  );
}

// ---------- a design ----------

const SAYS: Record<Verdict, (n: number) => string> = {
  ok: () => 'No read is stale, and one replica can be down',
  stale: () => 'A stale read: it asked only replicas the write never reached',
  'write blocked': (n) => `One replica down: the next write waits for all ${n} and never finishes`,
  'read blocked': (n) => `One replica down: the next read asks all ${n} and never finishes`,
};

function DesignBoard({ design, start }: { design: Design; start: [number, number] }) {
  const run = useRun();
  const n = design.n;
  const [r, setR] = useState(start[0]);
  const [w, setW] = useState(start[1]);
  /** The setting that was last tried, and how far its trial has played: the write, the read, a replica down. */
  const [tried, setTried] = useState<{ r: number; w: number } | null>(null);
  const [step, setStep] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const fresh = tried !== null && tried.r === r && tried.w === w;
  const v = verdict(n, r, w);
  // A stale read is the end of a trial; otherwise a replica goes down as its third step.
  const last = v === 'stale' ? 2 : 3;
  const at = fresh ? step : 0;
  const playing = fresh && step < last;
  const t = trial(n, r, w);
  const total = calls(design, r, w);

  function change(next: [number, number]) {
    if (run.over || playing) return;
    setR(next[0]);
    setW(next[1]);
  }

  function tryIt() {
    if (run.over || playing) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setTried({ r, w });
    if (still()) {
      setStep(last);
      return;
    }
    setStep(0);
    for (let s = 1; s <= last; s++) {
      timers.current.push(
        window.setTimeout(() => {
          setStep(s);
          if (s < last) feel.bead(s, 3);
          else if (v === 'ok') feel.run(n);
          else feel.thud();
        }, 520 * s),
      );
    }
  }

  function keep() {
    if (!fresh || playing || v !== 'ok' || run.over) return;
    run.solve(total - cheapest(design).calls);
  }

  const done = fresh && !playing;
  const stale = missed(n, w);
  return (
    <div className="qm qm--design" style={{ '--n': n } as CSSProperties}>
      <Readout value={stale} label={stale === 1 ? 'replica that could still be stale' : 'replicas that could all still be stale'} />

      <div className="qm__dials">
        <Dial name="W: replicas a write waits for" value={w} top={n} locked={run.over || playing} onChange={(next) => change([r, next])} />
        <Dial name="R: replicas a read asks" value={r} top={n} locked={run.over || playing} onChange={(next) => change([next, w])} />
      </div>

      <div className="qm__set">
        <div className="qm__rod">
          {Array.from({ length: n }, (_, i) => {
            const wrote = at >= 1 && t.wrote.includes(i);
            const read = at >= 2 && t.asked.includes(i);
            const down = at >= 3 && i === 0;
            return (
              <span key={i} className="bead qm__replica" data-is={down ? 'down' : wrote ? 'new' : read ? 'old' : 'unknown'} data-read={read && !down ? '' : undefined}>
                {down ? '' : wrote ? 'new' : read ? 'old' : ''}
              </span>
            );
          })}
        </div>
        <p className="qm__says" data-bad={done && v !== 'ok' ? '' : undefined}>
          {done ? SAYS[v](n) : at >= 2 ? 'The read asks the replicas most likely to be stale' : at >= 1 ? 'The write lands' : ''}
        </p>
      </div>

      <p className="qm__sum">
        <b className="t-figure">{design.reads}</b> {design.reads === 1 ? 'read' : 'reads'} x <b className="t-figure">{r}</b> + <b className="t-figure">{design.writes}</b> {design.writes === 1 ? 'write' : 'writes'} x <b className="t-figure">{w}</b> = <b className="t-figure qm__total">{total}</b> calls
      </p>

      {!run.over && (
        <div className="qm__keys">
          {done && v === 'ok' ? (
            <Press kind="hue" onClick={keep}>
              Keep these settings
            </Press>
          ) : (
            <Press kind="hue" onClick={tryIt} disabled={playing || done}>
              Try these settings
            </Press>
          )}
        </div>
      )}
    </div>
  );
}

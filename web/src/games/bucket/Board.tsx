// Bucket, the board. Two kinds of level share it.
//   A day: two dials (capacity, drip) set by sliding beads along a rod, and under them the day of each client,
//   a column of requests per turn. "Run the day" plays it; the dots take the color of what happened to them
//   and under each turn stands what the bucket held. "Keep these settings" scores the run on the board.
//   An attack: a time line of two minutes in slots. Tap a slot to place a request there, send them, and the
//   limiter shows which it let through and which minute was the worst for it.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { admit, ceiling, clock, runDay, tokensAt, worstMinute, type Attack, type Day, type Outcome, type Settings, type Turn } from './logic.ts';

css('games/bucket/bucket.css');

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  return setup.kind === 'day' ? <DayBoard day={setup.day} start={setup.start} /> : <AttackBoard attack={setup.attack} />;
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

  function down(e: PointerEvent<HTMLButtonElement>, i: number) {
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { i, x: e.clientX };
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
    <div className="bk__dial" role="slider" tabIndex={0} aria-label={name} aria-valuemin={1} aria-valuemax={top} aria-valuenow={value} onKeyDown={key}>
      <span className="t-label">{name}</span>
      <div className="bk__beads" style={{ '--n': top } as CSSProperties}>
        {Array.from({ length: top }, (_, i) => (
          <button key={i} type="button" tabIndex={-1} className="bk__knob" data-in={i < value ? '' : undefined} style={{ '--i': i } as CSSProperties} onPointerDown={(e) => down(e, i)} onPointerUp={(e) => up(e, i)} onPointerCancel={() => (from.current = null)} aria-hidden>
            <i className="bead" />
          </button>
        ))}
      </div>
      <b className="t-figure bk__value">{value}</b>
    </div>
  );
}

// ---------- a client's day: a column of requests per turn ----------

function Strip({ name, note, hot, demand, turns, shown, allowed }: { name: string; note: string; hot: boolean; demand: number[]; turns: Turn[] | null; shown: number; allowed?: number }) {
  // The abuser's requests let through in the turns before the one being drawn.
  let before = 0;
  return (
    <div className="bk__strip">
      <p className="bk__head">
        <span className="t-label">{name}</span>
        <span className="t-label" data-hot={hot ? '' : undefined}>{note}</span>
      </p>
      <div className="bk__turns" style={{ '--turns': demand.length } as CSSProperties}>
        {demand.map((asked, t) => {
          const turn = turns && t < shown ? turns[t] : null;
          const base = before;
          if (turn) before += turn.passed;
          return (
            <span key={t} className="bk__turn">
              <span className="bk__dots">
                {Array.from({ length: asked }, (_, k) => (
                  <i key={k} data-state={!turn ? undefined : k >= turn.passed ? (allowed === undefined ? 'no' : 'stop') : allowed !== undefined && base + k >= allowed ? 'over' : 'pass'} />
                ))}
              </span>
              <span className="bk__had t-figure">{turn ? turn.had : ''}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function DayBoard({ day, start }: { day: Day; start: Settings }) {
  const run = useRun();
  const [set, setSet] = useState(start);
  /** The run on the board: the settings it was made with and what came of it. */
  const [ran, setRan] = useState<{ with: Settings; out: Outcome } | null>(null);
  /** How many turns of that run have been played. */
  const [step, setStep] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);

  const turns = day.honest.length;
  const fresh = ran !== null && ran.with.capacity === set.capacity && ran.with.drip === set.drip;
  const shown = fresh ? step : 0;
  const playing = fresh && step < turns;
  const out = fresh && step >= turns ? ran.out : null;

  function change(next: Settings) {
    if (run.over || playing) return;
    setSet(next);
  }

  function play() {
    if (run.over || playing) return;
    const result = runDay(day, set);
    setRan({ with: set, out: result });
    clearInterval(timer.current);
    if (still()) {
      setStep(turns);
      return;
    }
    setStep(0);
    let at = 0;
    timer.current = window.setInterval(() => {
      const turn = result.honest[at];
      if (turn.passed < turn.asked) feel.thud();
      else feel.bead(at, turns);
      at += 1;
      setStep(at);
      if (at >= turns) clearInterval(timer.current);
    }, 230);
  }

  function keep() {
    if (!out || run.over) return;
    run.solve(out.cost);
  }

  const asked = day.honest.reduce((a, b) => a + b, 0);
  const tokens = fresh ? tokensAt(ran.out.honest, step, ran.with) : set.capacity;
  return (
    <div className="bk">
      <Readout value={tokens} label={tokens === 1 ? "token in the honest client's bucket" : "tokens in the honest client's bucket"} />

      <div className="bk__dials">
        <Dial name="capacity: tokens the bucket holds" value={set.capacity} top={day.dials.capacity} locked={run.over || playing} onChange={(capacity) => change({ ...set, capacity })} />
        <Dial name="drip: tokens added after each turn" value={set.drip} top={day.dials.drip} locked={run.over || playing} onChange={(drip) => change({ ...set, drip })} />
      </div>

      <div className="bk__day">
        <Strip name="honest client" note={out ? `${out.refused} refused` : `${asked} requests`} hot={!!out && out.refused > 0} demand={day.honest} turns={fresh ? ran.out.honest : null} shown={shown} />
        <Strip name="abuser" note={out ? `${out.through} let through, ${day.allowed} allowed` : `${day.allowed} allowed`} hot={!!out && out.over > 0} demand={day.flood} turns={fresh ? ran.out.flood : null} shown={shown} allowed={day.allowed} />
        <p className="t-label bk__legend">Under each turn: the tokens that client's bucket held</p>
      </div>

      {!run.over && (
        <div className="bk__keys">
          {out ? (
            <>
              <span className="bk__say" data-hot={out.cost > 0 ? '' : undefined}>
                {out.cost === 0 ? 'No misses' : out.cost === 1 ? '1 miss' : `${out.cost} misses`}
              </span>
              <Press kind={out.cost === 0 ? 'hue' : 'quiet'} onClick={keep}>
                Keep these settings
              </Press>
            </>
          ) : (
            <Press kind="hue" onClick={play} disabled={playing}>
              Run the day
            </Press>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- an attack: requests placed on a time line ----------

function AttackBoard({ attack }: { attack: Attack }) {
  const run = useRun();
  /** The slot of every request placed, in the order they were placed. */
  const [order, setOrder] = useState<number[]>([]);
  /** What the limiter did with the requests as they stand, once they are sent. */
  const [sent, setSent] = useState<{ passed: number[]; worst: { count: number; from: number } } | null>(null);

  const placed = Array.from({ length: attack.slots }, (_, slot) => order.filter((s) => s === slot).length);
  const left = attack.requests - order.length;
  const marks = Array.from({ length: attack.slots / attack.minute + 1 }, (_, m) => m * attack.minute);

  function add(slot: number) {
    if (run.over) return;
    if (left <= 0) {
      feel.thud();
      return;
    }
    setOrder([...order, slot]);
    setSent(null);
    feel.bead(slot, attack.slots);
  }

  function back(all: boolean) {
    if (run.over || !order.length) return;
    setOrder(all ? [] : order.slice(0, -1));
    setSent(null);
    feel.bead();
  }

  function send() {
    if (run.over || left > 0) return;
    const passed = admit(attack, placed);
    const worst = worstMinute(attack, passed);
    setSent({ passed, worst });
    if (worst.count >= ceiling(attack)) feel.run(attack.slots);
    else feel.clack();
  }

  function keep() {
    if (!sent || run.over) return;
    run.solve(ceiling(attack) - sent.worst.count);
  }

  return (
    <div className="bk bk--attack" style={{ '--slots': attack.slots } as CSSProperties}>
      <Readout value={sent ? sent.worst.count : 0} label="let through in the worst minute" />

      <p className="t-label bk__rule">{attack.limiter === 'fixed' ? `Fixed window: ${attack.limit} a minute, counted again from each whole minute` : `Sliding window: ${attack.limit} in the 60 seconds up to each request`}</p>

      <div className="bk__time">
        <div className="bk__line">
          {attack.limiter === 'fixed' && marks.map((m) => <span key={m} className="bk__wall" style={{ '--at': m } as CSSProperties} />)}
          {placed.map((n, slot) => (
            <button key={slot} type="button" className="bk__slot" onClick={() => add(slot)} aria-label={`${clock(attack, slot)} to ${clock(attack, slot + 1)}: ${n} placed${sent ? `, ${sent.passed[slot]} let through` : ''}`}>
              {Array.from({ length: n }, (_, k) => (
                <i key={k} data-state={sent ? (k < sent.passed[slot] ? 'pass' : 'no') : undefined} style={{ '--k': k, '--of': n } as CSSProperties} />
              ))}
            </button>
          ))}
        </div>
        <p className="bk__clock t-label" aria-hidden>
          {Array.from({ length: attack.slots / 2 + 1 }, (_, i) => (
            <span key={i} style={{ '--at': i * 2 } as CSSProperties}>
              {clock(attack, i * 2)}
            </span>
          ))}
        </p>
        <p className="bk__worst t-label" data-on={sent ? '' : undefined} style={{ '--from': sent?.worst.from ?? 0, '--len': attack.minute } as CSSProperties}>
          <i />
          <span>{sent ? `worst minute, from ${clock(attack, sent.worst.from)}` : ''}</span>
        </p>
      </div>

      {!run.over && (
        <div className="bk__keys">
          <Press kind="bare" onClick={() => back(true)} disabled={!order.length}>
            Clear
          </Press>
          <Press kind="bare" onClick={() => back(false)} disabled={!order.length}>
            Take back
          </Press>
          {sent ? (
            <Press kind={sent.worst.count >= ceiling(attack) ? 'hue' : 'quiet'} onClick={keep}>
              Keep this attack
            </Press>
          ) : (
            <Press kind="hue" onClick={send} disabled={left > 0}>
              {left > 0 ? `${left} to place` : 'Send them'}
            </Press>
          )}
        </div>
      )}
    </div>
  );
}

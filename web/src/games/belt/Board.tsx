// Belt, the board: the load that is coming (jobs per turn), the floor (producers, the belt, the workers),
// what the shift has cost so far, and two rods to set before it runs: how long the belt is and how many
// workers stand at its end. The figure is the longest any job has waited on the belt.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { cx, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { cost, length, open, play, step, workTurns, type Job, type Settings, type Shift } from './logic.ts';

css('games/belt/belt.css');

/** The rods stay where the player left them when a level is played again. */
const kept = new Map<string, Settings>();

/** A rod of beads that sets a number: tap a waiting bead and it comes over with every bead before it. */
function Dial({ name, value, max, min = 0, said, disabled, onChange }: { name: string; value: number; max: number; min?: number; said: string; disabled?: boolean; onChange: (v: number) => void }) {
  return (
    <div className="bt__dial" data-off={disabled ? '' : undefined}>
      <p className="bt__dialname">
        <span className="t-label">{name}</span>
        <b>{said}</b>
      </p>
      <div className="bt__dialrod" style={{ '--n': max } as CSSProperties} role="group" aria-label={`${name}: ${said}`}>
        {Array.from({ length: max }, (_, i) => (
          <button
            key={i}
            type="button"
            className="bead bt__dialbead"
            data-in={i < value ? '' : undefined}
            style={{ '--i': i } as CSSProperties}
            disabled={disabled}
            aria-label={`${name}: set to ${i < value ? Math.max(min, i) : i + 1}`}
            onClick={() => {
              const next = Math.max(min, i < value ? i : i + 1);
              if (next !== value) feel.bead(next, max + 1);
              else feel.thud();
              onChange(next);
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  const { load, start } = level.setup;
  const run = useRun();
  const [set, setSet] = useState<Settings>(() => kept.get(level.id) ?? start);
  const [shift, setShift] = useState<Shift | null>(null);
  const [phase, setPhase] = useState<'set' | 'run' | 'won'>('set');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const turns = length(load);
  const endless = set.belt === Infinity;
  const seats = endless ? 0 : set.belt;
  const sofar = shift ? cost(load, set, shift) : { workers: set.workers, blocked: 0, dropped: 0, late: 0, total: set.workers };

  function change(next: Settings) {
    if (phase !== 'set' || run.over) return;
    setSet(next);
    kept.set(level.id, next);
  }

  /** Run the shift, a turn at a time; every point it costs is spent as it happens. */
  function go() {
    if (phase !== 'set' || run.over) return;
    setPhase('run');
    // A shift that drags on (too few workers) is played faster, so no run takes much over eight seconds.
    const gap = still() ? 24 : Math.max(110, Math.min(340, 6500 / play(load, set).turn));
    let cur = open(load, set);
    let paid = set.workers;
    run.spend(set.workers);
    setShift(cur);
    const tick = () => {
      const before = cur;
      cur = step(load, set, cur);
      setShift(cur);
      const now = cost(load, set, cur).total;
      if (now > paid) run.spend(now - paid);
      else if (cur.finished > before.finished) feel.bead(cur.finished, cur.jobs.length + 4);
      paid = now;
      if (cur.dropped > before.dropped || cur.blocked > before.blocked) feel.thud();
      if (!cur.over) later(gap, tick);
      else {
        setPhase('won');
        later(still() ? 200 : 900, () => run.solve());
      }
    };
    later(gap, tick);
  }

  // Where things stand on the floor, in hundredths of its box.
  const producers = load.producers.length;
  const yIn = (p: number) => 50 + (p - (producers - 1) / 2) * 40;
  const yOut = (w: number) => 50 + (w - (set.workers - 1) / 2) * Math.min(17, 78 / Math.max(1, set.workers - 1));
  const onBelt = shift?.belt.length ?? 0;
  const pitch = Math.min(6.4, 32 / Math.max(1, (endless ? onBelt : seats) - 1));
  const seatX = (k: number) => 66 - k * pitch;

  function where(job: Job): { x: number; y: number; state: 'hand' | 'belt' | 'work' | 'done' | 'dropped' } {
    const s = shift!;
    if (job.dropped) return { x: 24, y: 112, state: 'dropped' };
    if (job.taken !== null) {
      const working = s.busy[job.worker!] === job.id && !(s.over && job.ends! <= s.turn);
      return working ? { x: 84, y: yOut(job.worker!), state: 'work' } : { x: 97, y: yOut(job.worker!), state: 'done' };
    }
    const k = s.belt.indexOf(job.id);
    if (k >= 0) return { x: seatX(k), y: 50, state: 'belt' };
    const held = s.hands[job.producer].indexOf(job.id);
    return { x: 17 + Math.min(held, 4) * 3.2, y: yIn(job.producer), state: 'hand' };
  }
  /** How long a job has waited on the belt, as a place on the color ramp. */
  const age = (job: Job) => {
    if (job.placed === null) return 0;
    const waited = (job.taken ?? shift!.turn) - job.placed;
    return Math.min(1, waited / (2 * load.target + 2));
  };

  return (
    <div className="bt" data-phase={phase}>
      <Readout value={shift?.longest ?? 0} label={`longest wait on the belt, in turns (may be ${load.target})`} />

      <div className="bt__script" style={{ '--turns': turns } as CSSProperties} role="img" aria-label="Jobs arriving at each turn">
        <span className="bt__scriptname t-label">jobs arriving, turn by turn</span>
        <div className="bt__ticks">
          {Array.from({ length: turns }, (_, t) => (
            <span key={t} className="bt__tick" data-now={shift && !shift.over && shift.turn - 1 === t ? '' : undefined} data-past={shift && shift.turn - 1 > t ? '' : undefined}>
              {load.producers.flatMap((script, p) => Array.from({ length: script[t] ?? 0 }, (_, k) => <i key={`${p}:${k}`} />))}
            </span>
          ))}
        </div>
      </div>

      <div className="bt__floor" data-endless={endless ? '' : undefined}>
        <svg className="bt__rails" aria-hidden>
          {load.producers.map((_, p) => (
            <line key={`p${p}`} x1="9%" y1={`${yIn(p)}%`} x2="32%" y2="50%" />
          ))}
          <line x1="32%" y1="50%" x2="68%" y2="50%" />
          {Array.from({ length: set.workers }, (_, w) => (
            <line key={`w${w}`} x1="68%" y1="50%" x2="84%" y2={`${yOut(w)}%`} />
          ))}
        </svg>
        {load.producers.map((_, p) => {
          const holding = shift?.hands[p].length ?? 0;
          return (
            <span key={p} className="bead bt__producer" data-state={holding ? 'hot' : 'unknown'} style={{ '--x': 9, '--y': yIn(p) } as CSSProperties} aria-label={`Producer ${p + 1}${holding ? `, blocked with ${holding}` : ''}`}>
              {holding > 5 ? holding : ''}
            </span>
          );
        })}
        {Array.from({ length: seats }, (_, k) => (
          <i key={k} className="bt__seat" style={{ '--x': seatX(k), '--y': 50 } as CSSProperties} />
        ))}
        {Array.from({ length: set.workers }, (_, w) => (
          <span key={w} className={cx('bt__worker', workTurns(load, w) > load.work && 'bt__worker--slow')} style={{ '--x': 84, '--y': yOut(w) } as CSSProperties} aria-label={`Worker ${w + 1}: ${workTurns(load, w)} turns a job`}>
            {workTurns(load, w)}
          </span>
        ))}
        {shift?.jobs.map((job) => {
          const at = where(job);
          // The turns of work it still needs, the one being played included.
          const left = at.state === 'work' ? job.ends! - shift.turn + 1 : 0;
          return (
            <i key={job.id} className="bead bt__job" data-t="" data-state={at.state === 'dropped' ? 'hot' : undefined} data-at={at.state} style={{ '--x': at.x, '--y': at.y, '--t': age(job) } as CSSProperties}>
              {left > 0 ? left : ''}
            </i>
          );
        })}
        <span className="bt__zone" style={{ '--x': 9 } as CSSProperties}>{producers === 1 ? 'producer' : 'producers'}</span>
        <span className="bt__zone" style={{ '--x': 50 } as CSSProperties}>{endless ? `belt, ${onBelt} on it` : 'belt'}</span>
        <span className="bt__zone" style={{ '--x': 84 } as CSSProperties}>workers</span>
      </div>

      <dl className="bt__bill">
        <div><dt>{sofar.workers === 1 ? 'worker' : 'workers'}</dt><dd className="t-figure">{sofar.workers}</dd></div>
        <div data-hot={sofar.blocked ? '' : undefined}><dt>turns blocked</dt><dd className="t-figure">{sofar.blocked}</dd></div>
        <div data-hot={sofar.dropped ? '' : undefined}><dt>dropped, 3 each</dt><dd className="t-figure">{sofar.dropped}</dd></div>
        <div data-hot={sofar.late ? '' : undefined}><dt>turns too long</dt><dd className="t-figure">{sofar.late}</dd></div>
      </dl>

      <div className="bt__dials">
        <Dial name="belt" value={endless ? load.maxBelt : set.belt} max={load.maxBelt} said={endless ? 'no end' : set.belt === 1 ? '1 seat' : `${set.belt} seats`} disabled={phase !== 'set' || endless} onChange={(belt) => change({ ...set, belt })} />
        <Dial name="workers" value={set.workers} max={load.maxWorkers} min={1} said={`${set.workers} hired`} disabled={phase !== 'set'} onChange={(workers) => change({ ...set, workers })} />
      </div>

      {/* The keys keep their room while the shift runs, so nothing on the floor jumps. */}
      {phase !== 'won' && (
        <div className="bt__keys" data-off={phase !== 'set' ? '' : undefined}>
          {load.endless && (
            <Press kind="quiet" size="small" aria-pressed={endless} onClick={() => change({ ...set, belt: endless ? load.maxBelt : Infinity })}>
              {endless ? 'Give the belt an end' : 'Belt with no end'}
            </Press>
          )}
          <Press kind="hue" icon="play" onClick={go}>Run the shift</Press>
        </div>
      )}
    </div>
  );
}

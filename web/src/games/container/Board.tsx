// The right container, the board. First the job is laid out (what is already held, then the calls, each
// bead one call) and a collection is picked for it. Then every call is run by a tap and the collection is
// drawn doing the work one elementary step at a time: each step is a bead on the count. The figure is what
// the last call cost.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { apply, call, fresh, GROUP, NAME, said, say, tally, view, type Frame, type Job, type Kind, type Op, type State, type View } from './logic.ts';

css('games/container/container.css');

/** Calls of one kind in a row, shown as one line of beads. */
function groups(script: Op[]): Op[][] {
  const out: Op[][] = [];
  for (const op of script) {
    if (out.length && out[out.length - 1][0].op === op.op) out[out.length - 1].push(op);
    else out.push([op]);
  }
  return out;
}

/** Where a value sits on the sunset ramp, among every value the job touches. */
function ramp(job: Job) {
  const all = [...job.init, ...job.script.flatMap((op) => ('v' in op ? [op.v] : []))];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  return (v: number) => (hi === lo ? 0.5 : (v - lo) / (hi - lo));
}

export default function Board({ level }: BoardProps<Setup>) {
  const { jobs } = level.setup;
  const run = useRun();
  const [at, setAt] = useState(0);
  /** The collection picked for this job, as it stands. Nothing is picked while the job is being read. */
  const [state, setState] = useState<State | null>(null);
  const [done, setDone] = useState(0);
  /** The step being shown while a call runs. */
  const [frame, setFrame] = useState<Frame | null>(null);
  const [last, setLast] = useState<{ steps: number; counted: string; result: string } | null>(null);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, what: () => void) => timers.current.push(window.setTimeout(what, ms));

  const job = jobs[at];
  const t = useMemo(() => ramp(job), [job]);
  const op = job.script[done];
  const finished = done === job.script.length;

  function pick(kind: Kind) {
    if (run.over) return;
    feel.clack();
    setState(fresh(kind, job));
    setDone(0);
    setLast(null);
  }

  function runCall() {
    if (!state || !op || busy.current || run.over) return;
    busy.current = true;
    const r = apply(state, op);
    const gap = still() ? 0 : Math.max(110, Math.min(260, 1500 / Math.max(1, r.frames.length)));
    r.frames.forEach((f, i) =>
      later(gap * i, () => {
        setFrame(f);
        setLast({ steps: r.frames.slice(0, i + 1).reduce((sum, x) => sum + x.cost, 0), counted: tally(r.frames.slice(0, i + 1)), result: '' });
        if (f.cost) run.spend(f.cost);
        else feel.clack();
      }),
    );
    later(gap * r.frames.length + (still() ? 0 : 140), () => {
      busy.current = false;
      setFrame(null);
      setState(r.state);
      setDone(done + 1);
      setLast({ steps: r.cost, counted: tally(r.frames), result: said(op, r.out) });
      if (done + 1 === job.script.length && at === jobs.length - 1) later(900, () => run.solve());
    });
  }

  function nextJob() {
    feel.clack();
    setAt(at + 1);
    setState(null);
    setDone(0);
    setLast(null);
  }

  if (!state) {
    return (
      <div className="ct ct--pick">
        <div className="ct__script">
          {jobs.length > 1 && (
            <p className="t-head">
              Job {at + 1} of {jobs.length}
            </p>
          )}
          {job.init.length > 0 && (
            <div className="ct__line">
              <span className="t-label">already held</span>
              <span className="ct__vals">
                {job.init.map((v) => (
                  <i key={v} className="bead" data-t="" style={{ '--t': t(v) } as CSSProperties}>{v}</i>
                ))}
              </span>
            </div>
          )}
          {job.holds !== undefined && (
            <div className="ct__line">
              <span className="t-label">room for</span>
              <span className="ct__vals">
                {Array.from({ length: job.holds }, (_, i) => (
                  <i key={i} className="bead" data-state="seat" />
                ))}
              </span>
            </div>
          )}
          {groups(job.script).map((calls, i) => (
            <div key={i} className="ct__line">
              <span className="t-label">{GROUP[calls[0].op]}</span>
              <span className="ct__vals">
                {calls.map((c, k) =>
                  'v' in c ? (
                    <i key={k} className="bead" data-t="" style={{ '--t': t(c.v) } as CSSProperties}>{c.v}</i>
                  ) : c.op === 'getAt' ? (
                    <i key={k} className="bead" data-state="seat">{c.i}</i>
                  ) : (
                    <i key={k} className="bead" data-state="dim" />
                  ),
                )}
              </span>
            </div>
          ))}
        </div>
        <div className="ct__offers">
          <p className="t-label">Hold them in</p>
          {job.offers.map((kind) => (
            <Press key={kind} kind="quiet" onClick={() => pick(kind)}>{NAME[kind]}</Press>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="ct">
      <p className="ct__name t-head">{NAME[state.kind]}</p>
      <div className="ct__said">
        <Readout value={last?.steps ?? 0} label={last?.counted || 'steps for the last call'} />
        <p className="ct__result t-label">{last?.result ?? ''}</p>
      </div>
      <Picture view={frame?.view ?? view(state)} lit={frame?.lit ?? []} seat={frame?.seat ?? -1} t={t} />
      <div className="ct__keys">
        <p className="t-label">{op ? `call ${done + 1} of ${job.script.length}` : `all ${job.script.length} calls run`}</p>
        {op ? (
          <Press kind="hue" className="ct__run" onClick={runCall} disabled={run.over}>
            <span>{say(op)}</span>
            <code>{call(state, op)}</code>
          </Press>
        ) : finished && at < jobs.length - 1 ? (
          <Press kind="hue" className="ct__run" onClick={nextJob}>Next job</Press>
        ) : (
          <span className="ct__run" />
        )}
      </div>
    </div>
  );
}

/** A collection, drawn from its view. Beads keep their identity between views, so a change is a slide. */
function Picture({ view: v, lit, seat, t }: { view: View; lit: string[]; seat: number; t: (v: number) => number }) {
  const [stage, size] = useSize<HTMLDivElement>();
  const u = size.width ? Math.min(size.width / v.w, size.height / v.h, Math.max(60, size.height * 0.2)) : 0;
  const beads = [...v.beads].sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <div className="ct__stage" ref={stage}>
      {u > 0 && (
        <div className="ct__view" style={{ '--u': `${u}px`, inlineSize: v.w * u, blockSize: v.h * u } as CSSProperties}>
          <svg className="ct__links" viewBox={`0 0 ${v.w} ${v.h}`} preserveAspectRatio="none" aria-hidden>
            {v.links.map((l, i) => (
              <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
            ))}
          </svg>
          {v.seats.map((s, i) => (
            <i key={i} className="bead ct__seat" data-state="seat" data-lit={i === seat ? '' : undefined} style={{ left: s.x * u, top: s.y * u }}>
              {s.tag !== undefined && <span className="ct__tag">{s.tag}</span>}
            </i>
          ))}
          {v.marks.map((m) => (
            <span key={m.text} className="ct__mark t-label" style={{ left: m.x * u, top: m.y * u }}>{m.text}</span>
          ))}
          {beads.map((b) => (
            <span key={b.id} className="bead ct__bead" data-t="" data-lit={lit.includes(b.id) ? '' : undefined} style={{ '--t': t(b.v), translate: `${b.x * u}px ${b.y * u}px` } as CSSProperties}>
              {b.v}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

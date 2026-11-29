// Lanes, the board: the request at hand waits at the door; under it one rod per server. Tap a lane to send
// the request there, and every server then does its turn of work. In the free levels a lane carries the
// requests queued in it (a bead is as large as the work left in it) and says how much work that is. In the
// sticky levels a lane carries the colors whose session lives on it, and the door shows the rule that says
// where a color belongs: a remainder, or a ring.

import { createElement, Fragment, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { colorAt, done, send, start, turn, work, type Job, type State } from './logic.ts';

css('games/lanes/lanes.css');

/** A bead's width in units: five, and one more for each unit of work left in it. */
const wide = (left: number) => 5 + left;

/** A place on the ring, from degrees clockwise from the top. */
const onRing = (degrees: number): CSSProperties => {
  const a = (degrees * Math.PI) / 180;
  return { insetInlineStart: `${50 + 50 * Math.sin(a)}%`, insetBlockStart: `${50 - 50 * Math.cos(a)}%` };
};

export default function Board({ level }: BoardProps<Setup>) {
  const plan = level.setup;
  const sticky = plan.sticky;
  const run = useRun();
  const [s, setS] = useState(() => start(plan));
  /** Requests that were finished in the turn just played, drawn leaving their lane. */
  const [left, setLeft] = useState<{ lane: number; job: Job; x: number }[]>([]);
  /** The lane that just turned a request away, and how often that has happened (so the shake plays again). */
  const [no, setNo] = useState({ lane: -1, times: 0 });
  /** The color that was just served, and how often (so the bead answers every time). */
  const [hit, setHit] = useState({ color: -1, times: 0 });
  const busy = useRef(false);

  const total = plan.sizes.length;
  /** Beads are colored by the work left in them, on one scale for every level. */
  const most = Math.max(...plan.sizes, 5);
  const colors = sticky ? [...new Set(sticky.colors)].sort((a, b) => a - b) : [];
  const tone = (color: number) => (colors.length > 1 ? colors.indexOf(color) / (colors.length - 1) : 0);
  const names = plan.rates.map((_, i) => (sticky ? String(i) : 'ABCDEF'[i]));
  const up = s.lanes.filter((lane) => lane.up).length;
  const asked = !s.sent && !done(s);
  const color = colorAt(s);

  /** Where each queued request sits on its rod, in units from the server's end. */
  const places = (queue: Job[]) => {
    let x = 0;
    return queue.map((job) => {
      const at = x;
      x += wide(job.left) + 1;
      return at;
    });
  };

  function tap(lane: number) {
    if (run.over || busy.current) return;
    const r = send(s, lane);
    if (!r) return;
    if (!r.ok) {
      setS(r.state);
      setNo((n) => ({ lane, times: n.times + 1 }));
      run.spend(1);
      feel.thud();
      return;
    }
    busy.current = true;
    setS(r.state);
    if (r.wait > 0) run.spend(r.wait);
    if (r.moved) feel.thud();
    else if (color !== null) feel.bead(colors.indexOf(color), colors.length);
    else feel.bead(plan.sizes[s.at] - 1, most);
    if (color !== null) setHit((h) => ({ color, times: h.times + 1 }));
    setTimeout(() => {
      const next = turn(r.state);
      setLeft(r.state.lanes.flatMap((was, i) => was.queue.flatMap((job, q) => (next.lanes[i].queue.some((j) => j.id === job.id) ? [] : [{ lane: i, job, x: places(was.queue)[q] }]))));
      setS(next);
      busy.current = false;
      if (next.lanes.some((l, i) => !l.up && r.state.lanes[i].up)) feel.thud();
      if (done(next)) setTimeout(() => run.solve(), 700);
    }, 430);
  }

  function key(e: KeyboardEvent) {
    const at = names.findIndex((n) => n.toLowerCase() === e.key.toLowerCase());
    if (at < 0) return;
    tap(at);
    e.preventDefault();
  }

  return (
    <div className="ln" data-kind={sticky?.rule ?? 'free'} tabIndex={0} onKeyDown={key}>
      {sticky ? (
        <Readout value={s.moved.length} label={s.moved.length === 1 ? 'color that had to move' : 'colors that had to move'} />
      ) : (
        <Readout value={s.longest} label="longest wait so far" />
      )}

      <div className="ln__door">
        <p className="t-label">{done(s) ? `${total} requests sent` : `Request ${s.at + 1} of ${total}`}</p>
        {sticky?.rule === 'ring' ? (
          <div className="ln__ring">
            {sticky.ring!.lanes.map((degrees, i) => (
              <span key={i} className="bead ln__mark" data-state={s.lanes[i].up ? 'dim' : 'seat'} data-down={s.lanes[i].up ? undefined : ''} style={onRing(degrees)}>
                {names[i]}
              </span>
            ))}
            {colors.map((c) => (
              <span key={c} className="bead ln__key" data-t="" data-now={asked && c === color ? '' : undefined} style={{ ...onRing(sticky.ring!.colors[c]), '--t': tone(c) } as CSSProperties}>
                {asked && c === color ? c : ''}
              </span>
            ))}
          </div>
        ) : done(s) ? null : (
          <div className="ln__ask">
            {asked && (
              <span key={s.at} className="bead ln__job ln__job--asked" data-t="" style={(color !== null ? { '--w': 3, '--t': tone(color) } : { '--w': plan.sizes[s.at], '--t': (plan.sizes[s.at] - 1) / (most - 1) }) as CSSProperties}>
                {color ?? plan.sizes[s.at]}
              </span>
            )}
          </div>
        )}
        {sticky?.rule === 'mod' && (
          <p className="ln__rule">
            lane: number mod <b className="t-figure">{up}</b>
          </p>
        )}
      </div>

      <div className="ln__lanes">
        {!sticky && (
          <p className="ln__heads t-label" aria-hidden>
            <span>server</span>
            <span>work left</span>
          </p>
        )}
        {s.lanes.map((lane, i) => {
          const xs = places(lane.queue);
          return (
            <button
              key={i}
              type="button"
              className="ln__lane"
              data-down={lane.up ? undefined : ''}
              data-no={no.lane === i ? no.times % 2 : undefined}
              onClick={() => tap(i)}
              aria-label={sticky ? `Lane ${names[i]}, ${lane.up ? 'up' : 'down'}, holds ${lane.holds.join(', ') || 'nothing'}` : `Server ${names[i]}, ${lane.rate} a turn, ${work(lane)} work left`}
            >
              <span className="ln__name">
                <b className="t-head">{names[i]}</b>
                <span className="t-label">{sticky ? (lane.up ? 'up' : 'down') : `${lane.rate} a turn`}</span>
              </span>
              {sticky ? (
                <span className="ln__rod ln__rod--holds">
                  {lane.holds.map((c) => (
                    <span key={c} className="bead ln__held" data-t="" data-lost={lane.up ? undefined : ''} data-moved={s.moved.includes(c) ? '' : undefined} data-hit={hit.color === c ? hit.times % 2 : undefined} style={{ '--t': tone(c) } as CSSProperties}>
                      {c}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="ln__rod">
                  {left
                    .filter((g) => g.lane === i)
                    .map((g) => (
                      <span key={`done${g.job.id}`} className="bead ln__job ln__job--done" data-t="" style={{ '--w': g.job.left, '--x': g.x, '--t': (g.job.left - 1) / (most - 1) } as CSSProperties} />
                    ))}
                  {lane.queue.map((job, q) => (
                    <span key={job.id} className="bead ln__job" data-t="" style={{ '--w': job.left, '--x': xs[q], '--t': (job.left - 1) / (most - 1) } as CSSProperties}>
                      {job.left}
                      {job.wait > 0 && <i className="ln__late">{job.wait}</i>}
                    </span>
                  ))}
                </span>
              )}
              {!sticky && <span className="ln__work t-figure">{work(lane)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

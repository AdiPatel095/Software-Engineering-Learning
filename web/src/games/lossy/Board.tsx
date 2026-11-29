// Lossy line, the board: the far end's rod on top, your tray at the bottom, the line between them. Tap a
// bead in the tray to put a copy on the line; it rides for two turns and goes out of sight at the far end.
// In a stream all that comes back is the number the far end says, and a bead leaves your tray when that
// number passes it. In a call nothing comes back: the far rod shows what was played and what was skipped.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { BEADS, canSend, canWait, cost, done, kept, played, playhead, seat, send, speaking, start, wait, type Setup, type State } from './logic.ts';

css('games/lossy/lossy.css');

const beads = Array.from({ length: BEADS }, (_, i) => i + 1);
const ramp = (bead: number) => (bead - 1) / (BEADS - 1);
const list = (items: number[]) => items.join(' and ');
const LABEL = { fresh: 'not sent yet', away: 'on the line', out: 'sent, tap to send again', gone: 'acknowledged', later: 'not spoken yet' } as const;

/** What the far end says after a turn. */
function said(s: State): string {
  if (!speaking(s)) return '';
  if (s.mode === 'stream') return s.ack === 0 ? 'I have nothing yet' : s.ack === BEADS ? 'I have all eight' : `I have everything up to ${s.ack}`;
  if (s.late.length) return `${list(s.late)} came too late`;
  if (s.came.length) return `Heard ${list(s.came)}`;
  return 'Nothing came';
}

export default function Board({ level }: BoardProps<Setup>) {
  const run = useRun();
  const [s, setS] = useState(() => start(level.setup));
  /** The number the far end said the turn before, so that beads landing together land one after another. */
  const [from, setFrom] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const call = s.mode === 'call';
  const over = done(s);

  function act(bead: number | null) {
    if (run.over || over) return;
    if (bead === null ? !canWait(s) : !canSend(s, bead)) {
      if (bead !== null) feel.thud();
      return;
    }
    const next = bead === null ? wait(s) : send(s, bead);
    if (bead !== null) {
      run.spend();
      feel.bead(bead - 1, BEADS);
    } else feel.bead();
    setFrom(s.ack);
    setS(next);
    // What the far end makes of the bead that just left the line.
    later(340, () => {
      if (next.again.length || next.late.length) feel.thud();
      else if (call && next.came.length) feel.bead(next.came[0] - 1, BEADS);
      else if (!call && next.ack - s.ack > 1) feel.run(next.ack - s.ack);
      else if (!call && next.ack > s.ack) feel.clack();
    });
    if (done(next)) later(1100, () => run.solve(cost(next)));
  }

  function key(e: KeyboardEvent) {
    const bead = Number(e.key);
    if (bead >= 1 && bead <= BEADS) act(bead);
    else if (e.key === 'Enter' || e.key === ' ') act(null);
    else return;
    e.preventDefault();
  }

  const flights = [
    ...s.line.map((f, at) => (f ? { ...f, at } : null)),
    s.left && { ...s.left, at: s.line.length },
  ].filter((f) => f !== null);

  return (
    <div className="lo" data-mode={s.mode} tabIndex={0} onKeyDown={key} style={{ '--n': BEADS } as CSSProperties}>
      <Readout value={call ? played(s) : s.ack} label={call ? 'played in time' : 'delivered in order'} />

      <div className="lo__field">
        <p className="lo__said" aria-live="polite">
          <span className="t-label">far end</span>
          <span className="lo__words">{said(s)}</span>
          {!call && s.repeats > 0 && (
            <span className="lo__again" role="img" aria-label={`said ${s.repeats} more ${s.repeats === 1 ? 'time' : 'times'}`}>
              {Array.from({ length: Math.min(s.repeats, 5) }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          )}
        </p>

        <div className="lo__rod">
          {beads.map((b) => {
            const at = seat(s, b);
            return (
              <span key={b} className="lo__cell">
                {at === 'in' ? (
                  <span className="bead lo__in" data-t="" style={{ '--t': ramp(b), '--j': call ? 0 : Math.max(0, b - from - 1) } as CSSProperties}>
                    {b}
                  </span>
                ) : at === 'open' ? (
                  <span className="bead" data-state="seat">
                    {b}
                  </span>
                ) : (
                  <i className="lo__gap" />
                )}
              </span>
            );
          })}
          {call && (
            <span className="lo__now t-label" data-on={playhead(s) > 0 && !over ? '' : undefined} style={{ '--q': Math.max(1, playhead(s)) } as CSSProperties}>
              now
            </span>
          )}
        </div>

        <div className="lo__line">
          {!call && s.again.length > 0 && (
            <p key={s.turn} className="lo__waste">
              I already had {list(s.again)}
            </p>
          )}
          {s.line.map((_, at) => (
            <i key={at} className="lo__stop" style={{ '--at': at } as CSSProperties} />
          ))}
          {flights.map((f) => (
            <span
              key={f.id}
              className="bead lo__flight"
              data-t=""
              data-left={f.at === s.line.length ? '' : undefined}
              style={{ '--t': ramp(f.bead), '--at': f.at, '--from': f.bead - (BEADS + 1) / 2 } as CSSProperties}
            >
              {f.bead}
            </span>
          ))}
        </div>

        <div className="lo__rod">
          {beads.map((b) => {
            const k = kept(s, b);
            return (
              <button key={b} type="button" className="lo__cell" disabled={k === 'gone' || k === 'later'} onClick={() => act(b)} aria-label={`Bead ${b}: ${LABEL[k]}`}>
                {k === 'fresh' ? (
                  <span className="bead lo__fresh" data-t="" style={{ '--t': ramp(b) } as CSSProperties}>
                    {b}
                  </span>
                ) : k === 'out' ? (
                  <span className="bead" data-state="unknown">
                    {b}
                  </span>
                ) : k === 'away' ? (
                  <span className="bead" data-state="seat">
                    {b}
                  </span>
                ) : (
                  <i className="lo__gap" />
                )}
              </button>
            );
          })}
        </div>

        <p className="lo__foot">
          <span className="t-label">you</span>
          <Press kind="quiet" size="small" className="lo__wait" data-off={canWait(s) ? undefined : ''} disabled={!canWait(s)} onClick={() => act(null)}>
            Wait a turn
          </Press>
        </p>
      </div>
    </div>
  );
}

// Shelf, the board: the request at hand is the large bead at the head of the line, with the requests still to
// come behind it (face down, except on the level that sees ahead). Under the line is the shelf: k seats on a
// rod, and under each bead how long ago it was last asked for and how often. One press serves a bead that is
// on the shelf or fetches into a free seat; a full shelf waits for a tap on the bead to throw out.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { letter, need, pays, serve, start, wanted } from './logic.ts';

css('games/shelf/shelf.css');

const RULES = [
  ['recent', 'least recently used'],
  ['often', 'least often used'],
  ['oracle', 'oracle'],
] as const;

export default function Board({ level }: BoardProps<Setup>) {
  const { k, requests, sees } = level.setup;
  const run = useRun();
  const [s, setS] = useState(() => start(requests, k));
  /** The bead that was just thrown out, drawn leaving its seat. */
  const [out, setOut] = useState<{ seat: number; item: number; at: number } | null>(null);
  /** How far the head of the line is from the seat a fetched bead lands in, so it is seen to travel. */
  const [from, setFrom] = useState({ seat: -1, dx: 0, dy: 0 });
  const head = useRef<HTMLSpanElement | null>(null);
  const holes = useRef<(HTMLSpanElement | null)[]>([]);

  const kinds = useMemo(() => new Set(requests).size, [requests]);
  const paid = useMemo(() => RULES.map(([rule, name]) => ({ name, cost: pays(requests, k, rule) })), [requests, k]);
  const tone = (item: number) => item / Math.max(1, kinds - 1);

  const what = need(s);
  const item = wanted(s);

  function act(seat?: number) {
    if (run.over || item === null) return;
    const next = serve(s, seat);
    if (!next) {
      feel.thud();
      return;
    }
    if (what === 'serve') feel.clack();
    else {
      const into = what === 'fetch' ? s.seats.indexOf(null) : seat!;
      const a = head.current?.getBoundingClientRect();
      const b = holes.current[into]?.getBoundingClientRect();
      setFrom(a && b ? { seat: into, dx: a.left + a.width / 2 - (b.left + b.width / 2), dy: a.top + a.height / 2 - (b.top + b.height / 2) } : { seat: -1, dx: 0, dy: 0 });
      const gone = s.seats[into];
      setOut(gone ? { seat: into, item: gone.item, at: s.at } : null);
      run.spend();
      feel.bead(item, kinds);
    }
    setS(next);
    if (need(next) === 'done') setTimeout(() => run.solve(), 800);
  }

  function tap(seat: number) {
    if (run.over || item === null) return;
    const bead = s.seats[seat];
    if (what === 'evict') act(seat);
    else if (what === 'serve' ? bead?.item === item : !bead) act();
    else feel.thud();
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Enter' && (what === 'serve' || what === 'fetch')) act();
    else if (/^[1-9]$/.test(e.key) && Number(e.key) <= k) tap(Number(e.key) - 1);
    else return;
    e.preventDefault();
  }

  return (
    <div className="sh" style={{ '--k': k, '--sees': sees } as CSSProperties} tabIndex={0} onKeyDown={key}>
      <Readout value={s.fetches} label={what === 'done' ? 'your fetches' : s.fetches === 1 ? 'fetch' : 'fetches'} />

      {what === 'done' ? (
        <div className="sh__paid">
          <p className="t-label">The same requests, by rule</p>
          <div className="sh__rules">
            {paid.map((p) => (
              <p key={p.name} className="sh__rule">
                <span className="t-figure">{p.cost}</span>
                <span className="t-label">{p.name}</span>
              </p>
            ))}
          </div>
        </div>
      ) : (
        <div className="sh__queue">
          <p className="t-label">
            Request {s.at + 1} of {requests.length}
          </p>
          <div className="sh__line">
            {requests.map((it, j) => {
              const ahead = j - s.at;
              if (ahead < 0 || ahead > sees + 40) return null;
              const known = ahead <= sees;
              return (
                <span
                  key={j}
                  ref={ahead === 0 ? head : undefined}
                  className="bead sh__ask"
                  data-pos={ahead === 0 ? 'now' : known ? 'seen' : 'far'}
                  data-t={known ? '' : undefined}
                  data-state={known ? undefined : 'unknown'}
                  style={{ '--j': ahead, '--t': tone(it) } as CSSProperties}
                >
                  {known ? letter(it) : ''}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <div className="sh__shelf">
        {s.seats.map((bead, i) => (
          <div key={i} className="sh__seat">
            <span className="sh__place">
              <span
                className="bead sh__hole"
                data-state="seat"
                ref={(el) => {
                  holes.current[i] = el;
                }}
              />
              {out?.seat === i && (
                <span key={`out${out.at}`} className="bead sh__out" data-t="" style={{ '--t': tone(out.item) } as CSSProperties}>
                  {letter(out.item)}
                </span>
              )}
              {bead ? (
                <button
                  key={`in${bead.arrived}`}
                  type="button"
                  className="bead sh__bead"
                  data-t=""
                  data-wanted={what === 'serve' && bead.item === item ? '' : undefined}
                  data-hit={bead.count > 1 ? bead.count % 2 : undefined}
                  style={{ '--t': tone(bead.item), '--fx': `${from.seat === i ? from.dx : 0}px`, '--fy': `${from.seat === i ? from.dy : -24}px` } as CSSProperties}
                  onClick={() => tap(i)}
                  aria-label={`Bead ${letter(bead.item)}, last asked for ${s.at - bead.last} ago, ${bead.count} ${bead.count === 1 ? 'time' : 'times'}`}
                >
                  {letter(bead.item)}
                </button>
              ) : (
                <button type="button" className="sh__free" onClick={() => tap(i)} aria-label={`Seat ${i + 1}, free`} />
              )}
            </span>
            <span className="sh__stat">
              {bead && (
                <>
                  <b className="t-figure">{s.at - bead.last}</b>
                  <span className="t-label">ago</span>
                </>
              )}
            </span>
            <span className="sh__stat">
              {bead && (
                <>
                  <b className="t-figure">{bead.count}</b>
                  <span className="t-label">{bead.count === 1 ? 'time' : 'times'}</span>
                </>
              )}
            </span>
          </div>
        ))}
      </div>

      {item !== null && (
        <div className="sh__act">
          {what === 'serve' && (
            <Press kind="hue" onClick={() => act()}>
              Serve {letter(item)} from the shelf
            </Press>
          )}
          {what === 'fetch' && (
            <Press kind="hue" onClick={() => act()}>
              Fetch {letter(item)}
            </Press>
          )}
          {what === 'evict' && <p className="sh__say">The shelf is full. Tap the bead to throw out for {letter(item)}.</p>}
        </div>
      )}
    </div>
  );
}

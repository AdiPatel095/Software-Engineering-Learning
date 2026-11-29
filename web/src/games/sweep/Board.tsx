// Reachable, the board: the roots stand on a rod at the top, the objects of the heap below, and every
// reference is a needle that points from its holder (the thick end) at its target (the tip). A tap marks an
// object; the references out of a marked object light up, as those out of the roots do from the start.
// "Sweep" frees whatever is not marked. The figure counts the objects marked.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { areaOf, crossing, incoming, inPlay, remembered, SIZE, sweep, WIDE, type Swept } from './logic.ts';

css('games/sweep/sweep.css');

type Spot = { x: number; y: number };

const ROOT_Y = 7;
const ROOT_SIZE = 8;
const REM_SIZE = 7;

/** A reference: a sliver that starts under the edge of its holder and comes to a point just short of its target. */
function needle(a: Spot, b: Spot, ra: number, rb: number): string {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const sx = a.x + ux * (ra - 0.6);
  const sy = a.y + uy * (ra - 0.6);
  const ex = b.x - ux * (rb + 0.9);
  const ey = b.y - uy * (rb + 0.9);
  const h = 1.2;
  return `${sx - uy * h},${sy + ux * h} ${sx + uy * h},${sy - ux * h} ${ex},${ey}`;
}

export default function Board({ level }: BoardProps<Setup>) {
  const { heap, counts } = level.setup;
  const run = useRun();
  const [marked, setMarked] = useState<Set<string>>(() => new Set());
  const [swept, setSwept] = useState<Swept | null>(null);
  const [said, setSaid] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));

  const at = useMemo(() => new Map(heap.objects.map((o) => [o.id, o as Spot])), [heap]);
  const rem = useMemo(() => remembered(heap).map(([from, to]) => ({ from, to, y: crossing(heap, from, to) })), [heap]);
  const playable = heap.objects.filter((o) => inPlay(heap, o.id)).length;

  function mark(id: string) {
    if (run.over || swept) return;
    if (!inPlay(heap, id)) {
      feel.thud();
      setSaid('the old area is not collected this time');
      return;
    }
    if (marked.has(id)) {
      feel.thud();
      setSaid('a mark stays: that object is already marked');
      return;
    }
    feel.bead(marked.size, playable);
    run.spend();
    setMarked(new Set([...marked, id]));
    setSaid('');
  }

  function doSweep() {
    if (run.over || swept) return;
    const r = sweep(heap, marked);
    setSwept(r);
    feel.clack();
    if (r.crashed.length) {
      setSaid(r.crashed.length === 1 ? 'an object the program still uses was swept' : `${r.crashed.length} objects the program still uses were swept`);
      later(500, () => feel.thud());
      later(1300, () => run.fail('The program still uses an object that was swept.'));
      return;
    }
    if (r.kept.length) {
      run.spend(r.kept.length);
      setSaid(r.kept.length === 1 ? '1 piece of garbage was kept' : `${r.kept.length} pieces of garbage were kept`);
      later(400, () => feel.thud());
    } else {
      setSaid(`${r.freed.length} freed, nothing in use was lost`);
      later(300, () => feel.run(marked.size));
    }
    later(1300, () => run.solve());
  }

  const state = (id: string) => {
    if (!inPlay(heap, id)) return 'old';
    if (swept?.crashed.includes(id) || swept?.kept.includes(id)) return 'hot';
    if (swept?.freed.includes(id)) return 'freed';
    return marked.has(id) ? 'marked' : 'plain';
  };
  /** A reference is followed when its holder is known to be alive and both ends are being collected. */
  const linkState = ([from, to]: [string, string]) => {
    if (!inPlay(heap, from) || !inPlay(heap, to)) return 'quiet';
    if (swept?.freed.includes(from) && !swept.crashed.includes(from)) return 'freed';
    return marked.has(from) ? 'lit' : 'plain';
  };

  return (
    <div className="sw" data-swept={swept ? '' : undefined}>
      <Readout value={marked.size} label={marked.size === 1 ? 'object marked' : 'objects marked'} />

      <div className="sw__stage">
        <div className="sw__heap" style={{ '--size': SIZE } as CSSProperties}>
          <svg className="sw__links" viewBox={`0 0 ${WIDE} 100`} aria-hidden>
            <line className="sw__bar" x1="2" x2={WIDE - 2} y1={ROOT_Y} y2={ROOT_Y} />
            {heap.rod !== undefined && <line className="sw__bar" x1={heap.rod} x2={heap.rod} y1={ROOT_Y} y2="97" />}
            {heap.roots.flatMap((r) =>
              r.to.map((to) => <polygon key={`${r.id}:${to}`} data-state={inPlay(heap, to) ? 'lit' : 'quiet'} points={needle({ x: r.x, y: ROOT_Y }, at.get(to)!, ROOT_SIZE / 2, SIZE / 2)} />),
            )}
            {heap.links
              .filter(([from, to]) => !rem.some((m) => m.from === from && m.to === to))
              .map((l) => (
                <polygon key={l.join(':')} data-state={linkState(l)} points={needle(at.get(l[0])!, at.get(l[1])!, SIZE / 2, SIZE / 2)} />
              ))}
            {rem.map((m) => (
              <g key={`${m.from}:${m.to}`}>
                <line className="sw__tail" x1={at.get(m.from)!.x} y1={at.get(m.from)!.y} x2={heap.rod} y2={m.y} />
                <polygon data-state="lit" points={needle({ x: heap.rod!, y: m.y }, at.get(m.to)!, REM_SIZE / 2, SIZE / 2)} />
              </g>
            ))}
          </svg>

          {heap.roots.map((r) => (
            <span key={r.id} className="sw__root" data-quiet={r.to.every((to) => !inPlay(heap, to)) ? '' : undefined} style={{ '--x': r.x, '--y': ROOT_Y } as CSSProperties}>
              <i className="bead" />
              <b>{r.name}</b>
            </span>
          ))}
          {rem.map((m) => (
            <i key={`${m.from}:${m.to}`} className="bead sw__rem" style={{ '--x': heap.rod, '--y': m.y } as CSSProperties} />
          ))}
          {heap.objects.map((o) => {
            const st = state(o.id);
            const shared = { className: 'bead sw__obj', 'data-at': st, 'data-state': st === 'hot' ? 'hot' : st === 'old' ? 'dim' : st === 'marked' ? undefined : 'unknown', style: { '--x': o.x, '--y': o.y } as CSSProperties } as const;
            const n = incoming(heap, o.id);
            return inPlay(heap, o.id) ? (
              <button key={o.id} type="button" {...shared} onClick={() => mark(o.id)} aria-pressed={marked.has(o.id)} aria-label={`Object ${o.id}${counts ? `, ${n} ${n === 1 ? 'reference points' : 'references point'} at it` : ''}${marked.has(o.id) ? ', marked' : ''}`}>
                {counts ? n : ''}
              </button>
            ) : (
              <span key={o.id} {...shared} aria-label={`Object ${o.id}, in the ${areaOf(heap, o.id)} area`} onPointerDown={() => mark(o.id)} />
            );
          })}

          {heap.rod !== undefined && (
            <>
              <span className="sw__zone" style={{ '--x': heap.rod / 2 } as CSSProperties}>young</span>
              <span className="sw__zone" style={{ '--x': heap.rod } as CSSProperties}>remembered</span>
              <span className="sw__zone" style={{ '--x': (heap.rod + WIDE) / 2 + 3 } as CSSProperties}>old</span>
            </>
          )}
        </div>
      </div>

      <div className="sw__foot">
        <p className="sw__said t-label" aria-live="polite">{said}</p>
        {!swept && <Press kind="hue" onClick={doSweep}>Sweep</Press>}
      </div>
    </div>
  );
}

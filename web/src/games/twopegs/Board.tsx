// Two pegs, the board: the line of what comes next on a rod across the top, the two pegs in the middle, and
// a rod of seats along the bottom for the beads that have left. Every bead is one element that travels
// between them. In a queue the press takes the next bead or serves a request, and a tap on a peg moves its
// top bead across; with brackets a tap on a peg puts the opener there or closes the bracket on its top.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { apply, CLOSERS, done, mostWaiting, OPENERS, parse, start, type Move, type Peg } from './logic.ts';

css('games/twopegs/twopegs.css');

/** How many things in the line are drawn before the rest become a count. */
const SHOWN = 10;

export default function Board({ level }: BoardProps<Setup>) {
  const { mode, script } = level.setup;
  const run = useRun();
  const line = useMemo(() => parse(script, mode), [script, mode]);
  const beads = useMemo(() => line.filter((i) => i.type === 'in'), [line]);
  const n = beads.length;
  const [s, setS] = useState(() => start(line, mode));
  const [spent, setSpent] = useState(0);
  /** The bead a peg just refused to give, and the peg. */
  const [refused, setRefused] = useState<{ bead: number | null; peg: Peg } | null>(null);
  const live = useRef(s);
  const cost = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  const queue = mode === 'queue';
  const t = (item: { bead: number; kind: number }) => (queue ? (n > 1 ? item.bead / (n - 1) : 0) : item.kind / 2);
  const face = (item: { type: string; bead: number; kind: number }) => (queue ? item.bead + 1 : item.type === 'in' ? OPENERS[item.kind] : CLOSERS[item.kind]);
  const sing = (bead: number) => (queue ? feel.bead(bead, n) : feel.bead(beads[bead].kind, 3));

  function act(m: Move) {
    const now = live.current;
    if (run.over || done(now)) return;
    const r = apply(now, m);
    if (r.cost) {
      cost.current += r.cost;
      setSpent(cost.current);
      run.spend(r.cost);
    }
    if (!r.ok) {
      feel.thud();
      const peg = m.type === 'take' ? m.peg : m.from;
      setRefused({ bead: now[peg].at(-1) ?? null, peg });
      later(420, () => setRefused(null));
      return;
    }
    live.current = r.state;
    setS(r.state);
    if (m.type === 'serve') feel.clack();
    else sing(m.type === 'take' ? now.line[now.at].bead : now[m.from].at(-1)!);
    if (done(r.state)) {
      later(320, () => feel.run(Math.min(n, 12)));
      later(1000, () => run.solve());
    }
  }

  /** What the line asks for next: take the bead, or serve the request. */
  function next() {
    const head = live.current.line[live.current.at];
    if (head) act(head.type === 'in' ? { type: 'take', peg: 'a' } : { type: 'serve', from: 'b' });
  }

  function tap(peg: Peg) {
    if (queue) return act({ type: 'cross', from: peg });
    const head = live.current.line[live.current.at];
    if (head) act(head.type === 'in' ? { type: 'take', peg } : { type: 'serve', from: peg });
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') tap(queue ? 'a' : 'b');
    else if (e.key === 'ArrowLeft') tap(queue ? 'b' : 'a');
    else return;
    e.preventDefault();
  }

  const left = line.length - s.at;
  const shown = left > SHOWN ? SHOWN - 1 : left;
  const head = line[s.at];
  const onPegs = s.a.length + s.b.length;

  /** Where a thing in the line is drawn: its place from the head, or past the end of what is shown. */
  const inLine = (index: number) => ({ 'data-at': 'line', 'data-head': index === s.at ? '' : undefined, 'data-far': index - s.at >= shown ? '' : undefined, j: Math.min(index - s.at, shown) });

  const pegLabel = (peg: Peg) => {
    const on = s[peg];
    const name = queue ? (peg === 'a' ? 'In peg' : 'Out peg') : peg === 'a' ? 'Left peg' : 'Right peg';
    return on.length ? `${name}: ${on.length} on it, ${face(beads[on.at(-1)!])} on top` : `${name}: empty`;
  };

  return (
    <div className="tp" data-mode={mode} data-idle={queue && !s.out.length ? '' : undefined} tabIndex={0} onKeyDown={key} style={{ '--cap': Math.max(3, mostWaiting(line)), '--n': n } as CSSProperties}>
      {queue ? (
        <Readout value={s.out.length ? Math.round((10 * spent) / s.out.length) : 0} label="moves per bead served" format={(v) => (s.out.length ? (v / 10).toFixed(1) : '–')} />
      ) : (
        <Readout value={onPegs} label={onPegs === 1 ? 'bracket still open' : 'brackets still open'} />
      )}

      <div className="tp__stage">
        <span className="tp__rod tp__rod--line" />
        <span className="tp__rod tp__rod--out" />
        {beads.map((_, k) => (
          <i key={k} className="tp__seat" style={{ '--k': k } as CSSProperties} />
        ))}

        {(['a', 'b'] as const).map((peg) => (
          <button key={peg} type="button" className="tp__peg" data-peg={peg} data-no={refused?.peg === peg ? '' : undefined} onClick={() => tap(peg)} aria-label={pegLabel(peg)}>
            {queue && <span className="t-label">{peg === 'a' ? 'in' : 'out'}</span>}
          </button>
        ))}

        {line.map((item, index) => {
          if (item.type === 'in') {
            const a = s.a.indexOf(item.bead);
            const b = s.b.indexOf(item.bead);
            const out = s.out.indexOf(item.bead);
            const at = index >= s.at ? inLine(index) : { 'data-at': a >= 0 ? 'a' : b >= 0 ? 'b' : 'out', j: 0 };
            const { j, ...where } = at;
            return (
              <span key={index} className="bead tp__bead" data-t="" {...where} data-no={refused?.bead === item.bead ? '' : undefined} style={{ '--t': t(item), '--j': j, '--h': Math.max(a, b, 0), '--k': Math.max(out, 0) } as CSSProperties}>
                {!queue && out >= 0 ? OPENERS[item.kind] + CLOSERS[item.kind] : face(item)}
              </span>
            );
          }
          if (index < s.at) return null;
          const { j, ...where } = inLine(index);
          return (
            <span key={index} className="bead tp__bead tp__want" data-t="" {...where} style={{ '--t': t(item), '--j': j } as CSSProperties}>
              {face(item)}
            </span>
          );
        })}
        {left > shown && <span className="tp__more t-label">+{left - shown}</span>}
      </div>

      {queue && (
        <div className="tp__keys">
          <Press kind="hue" onClick={next} disabled={!head} data-done={head ? undefined : ''}>
            {!head ? 'All served' : head.type === 'in' ? `Take bead ${head.bead + 1}` : `Serve bead ${head.bead + 1}`}
          </Press>
        </div>
      )}
    </div>
  );
}

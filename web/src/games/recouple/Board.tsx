// Recouple, the board: the beads stand in fixed seats and only their couplings change. A coupling is drawn
// from its bead to the bead it leads to: a short link to a neighbor, an arc to a bead further off, a stub
// with a bar when it leads to nothing. It turns to the track's color once it is the coupling wanted.
// To turn a train around, tap a hand and then a bead to rest it there; tap a bead under a hand and then
// another held bead (or "nothing") to re-point it. While something is picked, what it cannot go to is dimmed.
// On the last level the beads are bare and two runners are ticked along them instead.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { apply, HANDS, lost, midStep, race, reach, solved, start, steps, stillOld, tick, wanted, wantedOrder, type Act, type Link, type Setup } from './logic.ts';

css('games/recouple/recouple.css');

type Turn = Extract<Setup, { mode: 'reverse' }>;
type Ring = Extract<Setup, { mode: 'loop' }>;

/** Every length on the stage: the seats, the room over them for arcs, and the rows under them for markers. */
function useTrack(n: number, rows: number, wantedStrip: boolean, tray: boolean) {
  const [stage, size] = useSize<HTMLDivElement>();
  const g = useMemo(() => {
    const { width: W, height: H } = size;
    if (!W || !H) return null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const slot = Math.min(4.75 * rem, W / (n + 0.5));
    const d = Math.min(slot * 0.74, 3.5 * rem);
    const wantedH = wantedStrip ? 2.5 * rem : 0;
    const trayH = tray ? 3.75 * rem : 0;
    const arcH = Math.min(3.5 * rem, slot * 1.15);
    const pitch = Math.max(1.75 * rem, Math.min(2.75 * rem, (H - wantedH - trayH - arcH - d - rem) / rows));
    const top = Math.max(0, (H - (wantedH + arcH + d + 0.5 * rem + rows * pitch + trayH)) / 2);
    const trackY = top + wantedH + arcH + d / 2;
    const left = (W - slot * n) / 2 + slot * 0.2;
    return {
      W,
      H,
      rem,
      slot,
      d,
      arcH,
      trackY,
      x: (seat: number) => left + (seat + 0.5) * slot,
      wantedY: top + wantedH / 2,
      markerY: (row: number) => trackY + d / 2 + 0.5 * rem + (row + 0.5) * pitch,
      trayY: trackY + d / 2 + 0.5 * rem + rows * pitch + trayH / 2,
    };
  }, [size, n, rows, wantedStrip, tray]);
  return [stage, g] as const;
}

type Track = NonNullable<ReturnType<typeof useTrack>[1]>;

/** A filled head at the end of a coupling: its tip, and the angle it points along. */
function head(x: number, y: number, angle: number, size: number) {
  const back = [x - size * Math.cos(angle), y - size * Math.sin(angle)];
  const side = [(-size / 2) * Math.sin(angle), (size / 2) * Math.cos(angle)];
  return `M${x} ${y}L${back[0] + side[0]} ${back[1] + side[1]}L${back[0] - side[0]} ${back[1] - side[1]}Z`;
}

/** The couplings: one drawing for each bead, keyed by where it leads so that a new one is drawn afresh. */
function Couplings({ g, next, look }: { g: Track; next: (Link | 'unknown')[]; look: (bead: number) => string | undefined }) {
  const r = g.d / 2;
  const size = Math.max(5, g.d * 0.17);
  return (
    <svg className="rc__links" width={g.W} height={g.H} aria-hidden>
      {/* The head of the train: a post the first bead is tied to. */}
      <path className="rc__post" d={`M${g.x(0) - r - 2} ${g.trackY}H${g.x(0) - g.slot * 0.62}M${g.x(0) - g.slot * 0.62} ${g.trackY - r * 0.7}V${g.trackY + r * 0.7}`} />
      {next.map((to, i) => {
        const x = g.x(i);
        const top = g.trackY - r - 2;
        let line: string;
        let tip: string | null = null;
        if (to === null || to === 'unknown') {
          const end = top - g.arcH * 0.4;
          line = to === null ? `M${x} ${top}V${end}M${x - size} ${end}H${x + size}` : `M${x} ${top}V${end + size * 0.7}`;
          if (to === 'unknown') tip = `M${x + size * 0.7} ${end}A${size * 0.7} ${size * 0.7} 0 1 0 ${x - size * 0.7} ${end}A${size * 0.7} ${size * 0.7} 0 1 0 ${x + size * 0.7} ${end}`;
        } else if (Math.abs(to - i) === 1) {
          // A neighbor: forward links ride a little above the middle, backward ones a little below.
          const way = to > i ? 1 : -1;
          const y = g.trackY - way * g.d * 0.13;
          const end = g.x(to) - way * (r + 2);
          line = `M${x + way * (r + 1)} ${y}H${end - way * size * 0.7}`;
          tip = head(end, y, way > 0 ? 0 : Math.PI, size);
        } else {
          // Further off: an arc over the beads between, leaving and landing a little to the inside.
          const way = to > i ? 1 : -1;
          const from = x + way * r * 0.4;
          const end = g.x(to) - way * r * 0.4;
          const lift = Math.min(g.arcH * 0.94, g.arcH * 0.45 + Math.abs(to - i) * g.slot * 0.12);
          const cx = (from + end) / 2;
          const cy = top - 2 * lift;
          const angle = Math.atan2(top - cy, end - cx);
          line = `M${from} ${top}Q${cx} ${cy} ${end - size * 0.7 * Math.cos(angle)} ${top - size * 0.7 * Math.sin(angle)}`;
          tip = head(end, top, angle, size);
        }
        return (
          <g key={`${i}:${to}`} className="rc__link" data-look={look(i)}>
            <path d={line} />
            {tip && <path className={to === 'unknown' ? undefined : 'rc__tip'} d={tip} />}
          </g>
        );
      })}
    </svg>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'loop' ? <Loop setup={level.setup} /> : <Reverse setup={level.setup} />;
}

// ---------- turning a train around ----------

type Picked = { hand: number } | { bead: number } | null;

function Reverse({ setup }: { setup: Turn }) {
  const { n } = setup;
  const run = useRun();
  const want = useMemo(() => wanted(setup), [setup]);
  const order = useMemo(() => wantedOrder(setup), [setup]);
  const [s, setS] = useState(() => start(n));
  const [picked, setPicked] = useState<Picked>(null);
  const live = useRef(s);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, g] = useTrack(n, HANDS, true, true);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  const over = run.over || lost(s) || solved(s, want);
  const within = useMemo(() => reach(s), [s]);
  const old = stillOld(s, want);

  function act(a: Act) {
    const r = apply(live.current, a);
    if (!r.ok) return feel.thud();
    live.current = r.state;
    setS(r.state);
    setPicked(null);
    if (r.cost) run.spend(r.cost);
    if (lost(r.state)) {
      feel.thud();
      later(1100, () => run.fail('The rest of the train drifted away'));
    } else if (solved(r.state, want)) {
      later(300, () => feel.run(n));
      later(1000, () => run.solve());
    } else if (a.type === 'move') feel.bead(a.to, n);
    else feel.clack();
  }

  function tapHand(hand: number) {
    if (over) return;
    setPicked(picked && 'hand' in picked && picked.hand === hand ? null : { hand });
    feel.bead();
  }

  function tapBead(bead: number) {
    if (over) return;
    if (picked && 'hand' in picked) {
      if (live.current.hands[picked.hand] === bead) return setPicked(null);
      return act({ type: 'move', hand: picked.hand, to: bead });
    }
    if (picked) {
      if (picked.bead === bead) return setPicked(null);
      return act({ type: 'point', from: picked.bead, to: bead });
    }
    // Nothing picked: a bead under a hand offers its coupling.
    if (!live.current.hands.includes(bead)) return feel.thud();
    setPicked({ bead });
    feel.bead(bead, n);
  }

  function tapNothing() {
    if (over) return;
    if (picked && 'bead' in picked) act({ type: 'point', from: picked.bead, to: null });
    else feel.thud();
  }

  const hand = picked && 'hand' in picked ? picked.hand : null;
  const source = picked && 'bead' in picked ? picked.bead : null;
  /** Whether a bead is somewhere the picked thing can go. */
  const open = (bead: number) => (hand !== null ? within.has(bead) : source !== null ? bead === source || s.hands.includes(bead) : true);

  return (
    <div className="rc">
      <Readout value={old} label={old === 1 ? 'bead still facing the old way' : 'beads still facing the old way'} />

      <div className="rc__stage" ref={stage}>
        {g && (
          <>
            <div className="rc__wanted" style={{ top: g.wantedY, '--d': `${Math.min(1.5 * g.rem, g.W / (n + 4))}px` } as CSSProperties}>
              <span className="t-label">wanted</span>
              <span className="rc__row">
                {order.map((bead) => (
                  <i key={bead} className="bead" data-t="" style={{ '--t': bead / (n - 1) } as CSSProperties}>{bead + 1}</i>
                ))}
              </span>
            </div>

            <Couplings g={g} next={s.next} look={(i) => (s.adrift.includes(i) ? 'gone' : source === i ? 'held' : s.next[i] === want[i] ? 'done' : undefined)} />

            {s.next.map((to, bead) => (
              <button
                key={bead}
                type="button"
                className="bead rc__bead"
                data-t=""
                data-bead={bead}
                data-held={source === bead ? '' : undefined}
                data-off={open(bead) ? undefined : ''}
                data-adrift={s.adrift.includes(bead) ? '' : undefined}
                style={{ left: g.x(bead), top: g.trackY, '--d': `${g.d}px`, '--t': bead / (n - 1) } as CSSProperties}
                onClick={() => tapBead(bead)}
                aria-label={`Bead ${bead + 1}, coupled to ${to === null ? 'nothing' : `bead ${to + 1}`}${s.hands.includes(bead) ? ', under a hand' : ''}`}
              >
                {bead + 1}
              </button>
            ))}

            {s.hands.map((at, h) => {
              const tray = g.W / 2 + (h - 1.75) * 2.875 * g.rem;
              const row = at === null ? 0 : s.hands.slice(0, h).filter((other) => other === at).length;
              return (
                <span key={h}>
                  <i className="rc__rest" style={{ left: tray, top: g.trayY }} />
                  <button
                    type="button"
                    className="rc__hand"
                    data-hand={h}
                    data-held={hand === h ? '' : undefined}
                    data-adrift={at !== null && s.adrift.includes(at) ? '' : undefined}
                    style={{ left: at === null ? tray : g.x(at), top: at === null ? g.trayY : g.markerY(row) }}
                    onClick={() => tapHand(h)}
                    aria-label={`Hand ${'abc'[h]}, ${at === null ? 'resting' : `on bead ${at + 1}`}`}
                  >
                    {'abc'[h]}
                  </button>
                </span>
              );
            })}

            <button type="button" className="rc__nothing" data-on={source !== null ? '' : undefined} style={{ left: g.W / 2 + 2.25 * g.rem, top: g.trayY }} onClick={tapNothing}>
              <i />
              nothing
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- two runners on a train that may loop ----------

function Loop({ setup }: { setup: Ring }) {
  const { n, back } = setup;
  const run = useRun();
  const [r, setR] = useState(race);
  /** Where the runners are drawn: the fast one is shown taking its two steps one after the other. */
  const [at, setAt] = useState<{ slow: number; fast: Link }>({ slow: 0, fast: 0 });
  const [refused, setRefused] = useState<'loops' | 'ends' | null>(null);
  const live = useRef(r);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, g] = useTrack(n + (back === null ? 1 : 0), 2, false, false);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => void timers.current.push(setTimeout(f, ms));

  function step() {
    if (run.over || busy.current) return;
    const now = live.current;
    if (now.fast === null) return feel.thud();
    const next = tick(setup, now);
    live.current = next;
    busy.current = true;
    run.spend();
    setAt({ slow: next.slow, fast: midStep(setup, now) });
    later(240, () => {
      setR(next);
      setAt({ slow: next.slow, fast: next.fast });
      if (next.met) feel.clack();
      else if (next.fast === null) feel.thud();
      else feel.bead();
      busy.current = false;
    });
  }

  function call(what: 'loops' | 'ends') {
    if (run.over || busy.current) return;
    const now = live.current;
    if (what === 'loops' ? now.met : now.fast === null) {
      busy.current = true;
      feel.run(5);
      later(700, () => run.solve());
      return;
    }
    run.spend();
    feel.thud();
    setRefused(what);
    later(420, () => setRefused(null));
  }

  const behind = r.fast === null ? null : steps(setup, r.fast, r.slow);
  const ahead = r.fast === null ? null : steps(setup, r.slow, r.fast);
  const [figure, words] =
    r.fast === null ? [0, 'beads left ahead of the fast runner'] : r.met ? [0, 'beads between the runners'] : r.shown && behind !== null ? [behind, behind === 1 ? 'bead the fast runner is behind' : 'beads the fast runner is behind'] : [ahead ?? 0, ahead === 1 ? 'bead the fast runner is ahead' : 'beads the fast runner is ahead'];
  /** The last coupling is not drawn until a runner has taken it. */
  const next = Array.from({ length: n }, (_, i): Link | 'unknown' => (i < n - 1 ? i + 1 : r.shown ? back : r.fast === null ? null : 'unknown'));
  const marker = (who: 'slow' | 'fast') => {
    const bead = at[who];
    if (!g) return undefined;
    return { left: bead === null ? g.x(n - 1) + g.slot * 0.95 : g.x(bead), top: g.markerY(who === 'fast' && bead !== null && bead === at.slow ? 1 : 0) };
  };

  return (
    <div className="rc rc--loop">
      <Readout value={figure} label={words} />

      <div className="rc__stage" ref={stage}>
        {g && (
          <>
            <Couplings g={g} next={next} look={(i) => (i === n - 1 && r.shown ? 'done' : undefined)} />
            {next.map((_, bead) => (
              <span key={bead} className="bead rc__bead" data-state="unknown" style={{ left: g.x(bead), top: g.trackY, '--d': `${g.d}px` } as CSSProperties} />
            ))}
            <span className="rc__hand" data-runner="slow" style={marker('slow')}>1</span>
            <span className="rc__hand" data-runner="fast" data-off={at.fast === null ? '' : undefined} style={marker('fast')}>2</span>
          </>
        )}
      </div>

      <div className="rc__keys">
        <Press kind="hue" onClick={step}>Next turn</Press>
        <Press kind="quiet" onClick={() => call('loops')} data-no={refused === 'loops' ? '' : undefined}>It loops</Press>
        <Press kind="quiet" onClick={() => call('ends')} data-no={refused === 'ends' ? '' : undefined}>It ends</Press>
      </div>
    </div>
  );
}

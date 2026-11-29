// Bridges, the board: islands round a ring, each with an arrow to the island it reports to. A captain wears a
// ring and the size of its group. A bridge asks which of two captains stays captain: tap one. A question
// puts a marker on each of its two islands: tap a marked island to step it to the one it reports to, until
// both stand on captains. Islands are colored by how many steps they are from their captain.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { answer, begin, captain, choices, crew, depth, finished, keep, longest, path, settled, step } from './logic.ts';

css('games/bridges/bridges.css');

const LETTERS = 'ABCDEFGHIJKLMNOP';
type Point = { x: number; y: number };

export default function Board({ level }: BoardProps<Setup>) {
  const { n, start, script, flatten, deep } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const [play, setPlay] = useState(() => begin(start, script, flatten === 'on'));
  const now = useRef(play);
  /** The answer to the question just walked, shown for a moment before the script moves on. */
  const [said, setSaid] = useState<{ a: number; b: number; joined: boolean } | null>(null);
  /** The island that last refused a tap; `times` makes a second refusal play again. */
  const [refused, setRefused] = useState({ island: -1, times: 0 });
  const [stage, size] = useSize<HTMLDivElement>();

  const set = (next: typeof play) => {
    now.current = next;
    setPlay(next);
  };

  // A question whose walks both stand on captains answers itself, then the script moves on; the end of the script ends the run.
  useEffect(() => {
    if (finished(play, script)) {
      const t = setTimeout(() => runNow.current.solve(), 700);
      return () => clearTimeout(t);
    }
    const live = script[play.at];
    const closed = answer(play, script);
    if (!closed || live.kind !== 'ask') return;
    setSaid({ a: live.a, b: live.b, joined: closed.joined });
    if (closed.joined) feel.clack();
    const t = setTimeout(() => {
      setSaid(null);
      set(closed.play);
    }, 1150);
    return () => clearTimeout(t);
  }, [play, script]);

  // The ring, in pixels from the size of the stage.
  const side = Math.max(0, Math.min(size.width, size.height));
  const d = side * (n <= 5 ? 0.16 : n <= 8 ? 0.14 : n <= 12 ? 0.118 : 0.104);
  const radius = side / 2 - d / 2 - side * 0.08;
  const middle = { x: size.width / 2, y: size.height / 2 };
  const at = useMemo(
    () =>
      Array.from({ length: n }, (_, i): Point => {
        const turn = (-90 + (i * 360) / n) * (Math.PI / 180);
        return { x: middle.x + radius * Math.cos(turn), y: middle.y + radius * Math.sin(turn) };
      }),
    [n, middle.x, middle.y, radius],
  );

  /** The arrow from an island to the one it reports to: straight between neighbors, bowed inward past anything between. */
  function arrow(from: number, to: number) {
    const [c, p] = [at[from], at[to]];
    const mid = { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 };
    const out = Math.hypot(mid.x - middle.x, mid.y - middle.y);
    const apart = Math.min((from - to + n) % n, (to - from + n) % n);
    const inside = Math.min(out, radius - d * 0.85);
    const pull = apart <= 1 || out < 1 ? mid : { x: middle.x + ((mid.x - middle.x) * inside) / out, y: middle.y + ((mid.y - middle.y) * inside) / out };
    const q = { x: 2 * pull.x - mid.x, y: 2 * pull.y - mid.y };
    const unit = (a: Point, b: Point) => {
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    };
    const leave = unit(c, q);
    const land = unit(q, p);
    const s = { x: c.x + leave.x * (d / 2 + 3), y: c.y + leave.y * (d / 2 + 3) };
    const e = { x: p.x - land.x * (d / 2 + 4), y: p.y - land.y * (d / 2 + 4) };
    // The head sits past the middle of the arrow, not at its end: a captain with many reporting to it stays readable.
    const t = 0.58;
    const on = { x: (1 - t) ** 2 * s.x + 2 * (1 - t) * t * q.x + t ** 2 * e.x, y: (1 - t) ** 2 * s.y + 2 * (1 - t) * t * q.y + t ** 2 * e.y };
    const way = unit({ x: 0, y: 0 }, { x: (1 - t) * (q.x - s.x) + t * (e.x - q.x), y: (1 - t) * (q.y - s.y) + t * (e.y - q.y) });
    const head = d * 0.19;
    const tip = { x: on.x + way.x * head * 0.55, y: on.y + way.y * head * 0.55 };
    const base = { x: on.x - way.x * head * 0.45, y: on.y - way.y * head * 0.45 };
    return {
      line: `M${s.x} ${s.y} Q${q.x} ${q.y} ${e.x} ${e.y}`,
      head: `${tip.x},${tip.y} ${base.x - way.y * head * 0.62},${base.y + way.x * head * 0.62} ${base.x + way.y * head * 0.62},${base.y - way.x * head * 0.62}`,
    };
  }

  const live = script[play.at];
  const offered = said ? [] : choices(play, script);
  const walked = play.walk ? [...play.passed[0], ...play.passed[1]] : [];
  /** During a bridge, the way from each of its two islands up to its captain: it shows whose captain is whose. */
  const lit = live?.kind === 'bridge' ? [...path(play.forest, live.a), ...path(play.forest, live.b)] : walked;

  function tap(island: number) {
    if (run.over || said || finished(now.current, script)) return;
    const next = keep(now.current, script, island) ?? step(now.current, island);
    if (!next) {
      feel.thud();
      setRefused((was) => ({ island, times: was.times + 1 }));
      return;
    }
    if (next.steps > now.current.steps) {
      run.spend();
      // A walk sings higher the nearer it comes to its captain.
      feel.bead(Math.max(0, deep + 1 - depth(now.current.forest, island)), deep + 1);
    } else feel.clack();
    set(next);
  }

  const asked = said ?? (live?.kind === 'ask' ? { a: live.a, b: live.b, joined: null } : null);
  const status = finished(play, script)
    ? ''
    : asked
      ? asked.joined === null
        ? `Are ${LETTERS[asked.a]} and ${LETTERS[asked.b]} joined?`
        : `${LETTERS[asked.a]} and ${LETTERS[asked.b]} are ${asked.joined ? 'joined' : 'not joined'}`
      : live
        ? `A bridge joins ${LETTERS[live.a]} and ${LETTERS[live.b]}`
        : '';

  return (
    <div className="bg">
      <Readout value={longest(play.forest)} label="longest walk to a captain" />

      <p className="bg__status" data-said={said ? '' : undefined} aria-live="polite">
        <span className="t-head">{status}</span>
        <span className="t-label">{finished(play, script) ? '' : `${play.at + 1} of ${script.length}`}</span>
      </p>

      <div className="bg__stage" ref={stage}>
        {side > 0 && (
          <>
            <svg className="bg__lines" width={size.width} height={size.height} aria-hidden>
              {live?.kind === 'bridge' && !said && <line className="bg__bridge" x1={at[live.a].x} y1={at[live.a].y} x2={at[live.b].x} y2={at[live.b].y} />}
              {play.forest.map((to, from) => {
                if (to === from) return null;
                const a = arrow(from, to);
                return (
                  <g key={`${from}-${to}`} className="bg__arrow" data-lit={lit.includes(from) && lit.includes(to) ? '' : undefined}>
                    <path d={a.line} />
                    <polygon points={a.head} />
                  </g>
                );
              })}
            </svg>

            {play.forest.map((to, island) => {
              const leads = to === island;
              const group = leads ? crew(play.forest, island) : 0;
              const out = { x: (at[island].x - middle.x) / (radius || 1), y: (at[island].y - middle.y) / (radius || 1) };
              return leads && group > 1 ? (
                <span key={island} className="bg__crew t-figure" style={{ left: at[island].x + out.x * (d / 2 + side * 0.052), top: at[island].y + out.y * (d / 2 + side * 0.052), fontSize: side * 0.05 }}>
                  {group}
                </span>
              ) : null;
            })}

            {play.forest.map((to, island) => {
              const leads = to === island;
              const steps = depth(play.forest, island);
              const marked = !said && play.walk?.includes(island);
              const says = `${LETTERS[island]}, ${leads ? `captain of ${crew(play.forest, island)}` : `reports to ${LETTERS[to]}, ${steps} from ${LETTERS[captain(play.forest, island)]}`}`;
              return (
                <button
                  key={island}
                  type="button"
                  className="bead bg__island"
                  data-island={island}
                  data-t=""
                  data-captain={leads ? '' : undefined}
                  data-choice={offered.includes(island) ? '' : undefined}
                  data-walk={marked ? (leads ? 'home' : 'on') : undefined}
                  data-refused={refused.island === island ? refused.times % 2 : undefined}
                  style={{ left: at[island].x, top: at[island].y, '--d': `${d}px`, '--t': Math.min(1, steps / deep) } as CSSProperties}
                  onClick={() => tap(island)}
                  aria-label={says}
                >
                  {LETTERS[island]}
                </button>
              );
            })}
          </>
        )}
      </div>

      {flatten !== 'no' && (
        <div className="bg__keys">
          {play.flat ? (
            <p className="t-label">Every walk is flattened when it ends</p>
          ) : (
            <Press kind="quiet" className="bg__flatten" onClick={() => set({ ...now.current, flat: true })}>
              Flatten every walk
            </Press>
          )}
        </div>
      )}
    </div>
  );
}

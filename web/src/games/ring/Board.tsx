// Ring, the board. Three kinds of level.
//   table: rods of keys dealt by "key number mod servers", and one press that adds a server.
//   add:   the ring. Keys are small beads in the color of the server they belong to; servers are large beads.
//          The new server is dragged round the ring (or a spot is tapped) and the keys that would change
//          hands change color as it goes; a press puts it there.
//   even:  a server is taken down, then each survivor's markers are placed on the ring by tapping a gap.
// In the middle of the ring stand the figure (keys that had to move) and how far apart the loads are.

import { createElement, Fragment, useMemo, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { dealt, evened, join, loads, mayPlace, owners, seats, spread, survivors, taken, type Even, type Point, type Ring } from './logic.ts';

css('games/ring/ring.css');

const NAMES = 'ABCDEFGH';
/** A server's color: its place on the ramp, the same in every level. */
const tone = (server: number) => server / 5;

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  if (setup.kind === 'table') return <TableBoard keys={setup.keys} from={setup.from} to={setup.to} />;
  if (setup.kind === 'add') return <AddBoard ring={setup.ring} start={setup.start} />;
  return <EvenBoard even={setup.even} />;
}

// ---------- the old way: rods of keys ----------

function TableBoard({ keys, from, to }: { keys: number; from: number; to: number }) {
  const run = useRun();
  const [added, setAdded] = useState(false);
  const before = useMemo(() => dealt(keys, from), [keys, from]);
  const now = added ? dealt(keys, to) : before;
  const moved = now.filter((rod, i) => rod !== before[i]).length;

  function add() {
    if (added || run.over) return;
    setAdded(true);
    run.spend(dealt(keys, to).filter((rod, i) => rod !== before[i]).length);
    feel.run(keys);
    setTimeout(() => run.solve(), 1700);
  }

  return (
    <div className="rng rng--table">
      <Readout value={moved} label={moved === 1 ? 'key that had to move' : 'keys that had to move'} />
      <div className="rng__table">
        <p className="t-label">server: key number mod {added ? to : from}</p>
        <div className="rng__rods" style={{ '--rows': to } as CSSProperties}>
          {Array.from({ length: to }, (_, rod) => (
            <span key={rod} className="rng__rod" data-off={rod >= (added ? to : from) ? '' : undefined} style={{ '--r': rod } as CSSProperties}>
              <b className="t-head">{rod}</b>
            </span>
          ))}
          {now.map((rod, i) => (
            <span
              key={i}
              className="bead rng__k"
              data-t=""
              data-moved={rod !== before[i] ? '' : undefined}
              style={{ '--r': rod, '--col': now.slice(0, i).filter((r) => r === rod).length, '--n': i, '--t': tone(rod) } as CSSProperties}
            >
              {i + 1}
            </span>
          ))}
        </div>
      </div>
      {!run.over && (
        <div className="rng__keys">
          <Press kind="hue" onClick={add} disabled={added}>
            Add a server
          </Press>
        </div>
      )}
    </div>
  );
}

// ---------- the ring ----------

type Mark = { gap: number; server: number; kind: 'seat' | 'new' | 'marker' | 'dead'; held?: number };

/** A point on the ring `turn` of the way round, clockwise from the top; `out` is how far from the middle. */
const onRing = (turn: number, out = 1): CSSProperties => ({ insetInlineStart: `${50 + 50 * out * Math.sin(turn * 2 * Math.PI)}%`, insetBlockStart: `${50 - 50 * out * Math.cos(turn * 2 * Math.PI)}%` });

/** The gap under a touch, or null when the touch is in the middle of the ring or far outside it. */
function gapUnder(zone: HTMLElement, x: number, y: number, slots: number): number | null {
  const box = (zone.firstElementChild as HTMLElement).getBoundingClientRect();
  const dx = x - (box.left + box.width / 2);
  const dy = y - (box.top + box.height / 2);
  const out = Math.hypot(dx, dy) / (box.width / 2);
  if (out < 0.62 || out > 1.4) return null;
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  return Math.floor(turn * slots) % slots;
}

function RingView({ ring, own, before, marks, children, onDrag, onTap }: { ring: Ring; own: number[]; before: number[]; marks: Mark[]; children: ReactNode; onDrag?: (gap: number | null) => void; onTap?: (gap: number | null) => void }) {
  const drag = (e: PointerEvent<HTMLDivElement>) => onDrag?.(gapUnder(e.currentTarget, e.clientX, e.clientY, ring.slots));
  return (
    <div
      className="rng__zone"
      onPointerDown={(e) => {
        if (!onDrag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag(e);
      }}
      onPointerMove={(e) => (e.buttons > 0 || e.pointerType === 'touch') && e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)}
      onClick={(e: MouseEvent<HTMLDivElement>) => onTap?.(gapUnder(e.currentTarget, e.clientX, e.clientY, ring.slots))}
    >
      <div className="rng__ring">
        {ring.keys.map((place, i) => (
          <i key={i} className="bead rng__key" data-t="" data-moved={own[i] !== before[i] ? '' : undefined} style={{ ...onRing(place / ring.slots), '--t': tone(own[i]) } as CSSProperties} />
        ))}
        {marks.map((m) =>
          m.kind === 'marker' ? (
            <i key={`m${m.gap}`} className="bead rng__marker" data-t="" style={{ ...onRing((m.gap + 0.5) / ring.slots), '--t': tone(m.server) } as CSSProperties} />
          ) : (
            <span key={`s${m.server}`} className="bead rng__seat" data-t={m.kind === 'dead' ? undefined : ''} data-kind={m.kind} style={{ ...onRing((m.gap + 0.5) / ring.slots), '--t': tone(m.server) } as CSSProperties}>
              {NAMES[m.server]}
            </span>
          ),
        )}
        {marks.map((m) =>
          m.held === undefined ? null : (
            <b key={`h${m.server}`} className="t-figure rng__held" style={onRing((m.gap + 0.5) / ring.slots, 0.74)}>
              {m.held}
            </b>
          ),
        )}
        <div className="rng__mid">{children}</div>
      </div>
    </div>
  );
}

const Middle = ({ moved, apart }: { moved: number; apart: number }) => (
  <>
    <Readout value={moved} label={moved === 1 ? 'key that had to move' : 'keys that had to move'} />
    <p className="rng__apart">
      <b className="t-figure">{apart}</b>
      <span className="t-label">busiest minus idlest</span>
    </p>
  </>
);

// ---------- a server joins ----------

function AddBoard({ ring, start }: { ring: Ring; start: number }) {
  const run = useRun();
  const [at, setAt] = useState(start);
  const [kept, setKept] = useState(false);
  const before = useMemo(() => owners(ring.slots, ring.keys, seats(ring)), [ring]);
  const fresh = ring.servers.length;
  const j = join(ring, at)!;

  function move(gap: number | null) {
    if (gap === null || kept || run.over) return;
    // A gap that holds a server sends the new one to the gap beside it.
    const to = [gap, gap + 1, gap - 1 + ring.slots].map((g) => g % ring.slots).find((g) => !taken(ring, g));
    if (to === undefined || to === at) return;
    setAt(to);
    feel.bead(join(ring, to)!.moved.length, 8);
  }

  function step(by: number) {
    let to = at;
    do to = (to + by + ring.slots) % ring.slots;
    while (taken(ring, to));
    move(to);
  }

  function keep() {
    if (kept || run.over) return;
    setKept(true);
    run.spend(j.cost);
    feel.clack();
    setTimeout(() => run.solve(), 800);
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
    else if (e.key === 'Enter') keep();
    else return;
    e.preventDefault();
  }

  const marks: Mark[] = [...ring.servers.map((gap, server): Mark => ({ gap, server, kind: 'seat', held: j.held[server] })), { gap: at, server: fresh, kind: 'new', held: j.held[fresh] }];
  return (
    <div className="rng" tabIndex={0} onKeyDown={key} data-over={run.over ? '' : undefined}>
      <RingView ring={ring} own={j.own} before={before} marks={marks} onDrag={move}>
        <Middle moved={j.moved.length} apart={j.spread} />
      </RingView>
      {!run.over && (
        <div className="rng__keys">
          <Press kind="hue" onClick={keep} disabled={kept}>
            Add {NAMES[fresh]} here
          </Press>
        </div>
      )}
    </div>
  );
}

// ---------- a server dies, and markers even the load ----------

function EvenBoard({ even }: { even: Even }) {
  const run = useRun();
  const { ring } = even;
  const alive = survivors(even);
  const [down, setDown] = useState(false);
  const [placed, setPlaced] = useState<Point[]>([]);
  /** The server whose marker the next tap places. */
  const [hand, setHand] = useState(alive[0]);
  const [kept, setKept] = useState(false);

  const before = useMemo(() => owners(ring.slots, ring.keys, seats(ring)), [ring]);
  const now = down ? evened(even, placed) : null;
  const all = ring.servers.map((_, s) => s);
  const held = now ? now.held : loads(before, all);
  const left = (server: number, among = placed) => even.markers - among.filter((p) => p.server === server).length;
  const toPlace = alive.reduce((sum, s) => sum + left(s), 0);

  function tap(gap: number | null) {
    if (gap === null || !down || kept || run.over) return;
    const there = placed.find((p) => p.gap === gap);
    if (there) {
      // A marker that is tapped comes back to its server.
      setPlaced(placed.filter((p) => p !== there));
      setHand(there.server);
      feel.bead();
      return;
    }
    const marker = { gap, server: hand };
    if (!mayPlace(even, placed, marker)) {
      feel.thud();
      return;
    }
    const next = [...placed, marker];
    setPlaced(next);
    feel.bead(alive.indexOf(hand), alive.length);
    if (left(hand, next) === 0) setHand(alive.find((s) => left(s, next) > 0) ?? hand);
  }

  function keep() {
    if (!now || toPlace > 0 || kept || run.over) return;
    setKept(true);
    if (now.spread > 0) run.spend(now.spread);
    else feel.run(ring.keys.length);
    setTimeout(() => run.solve(), 800);
  }

  const marks: Mark[] = [
    ...ring.servers.map((gap, server): Mark => (down && server === even.dies ? { gap, server, kind: 'dead' } : { gap, server, kind: 'seat', held: held[down ? alive.indexOf(server) : server] })),
    ...placed.map((p): Mark => ({ ...p, kind: 'marker' })),
  ];
  return (
    <div className="rng rng--even" data-over={run.over ? '' : undefined}>
      <RingView ring={ring} own={now ? now.own : before} before={before} marks={marks} onTap={tap}>
        <Middle moved={now ? now.moved.length : 0} apart={spread(held)} />
      </RingView>
      {!run.over && (
        <div className="rng__tray" data-off={down ? undefined : ''} aria-hidden={!down}>
          {alive.map((server) => (
            <button key={server} type="button" className="rng__hand" data-held={hand === server && left(server) > 0 ? '' : undefined} onClick={() => left(server) > 0 && setHand(server)} aria-label={`Server ${NAMES[server]}: ${left(server)} markers to place`}>
              <span className="bead" data-t="" style={{ '--t': tone(server) } as CSSProperties}>
                {NAMES[server]}
              </span>
              {Array.from({ length: even.markers }, (_, k) => (
                <i key={k} className="bead" data-t={k < left(server) ? '' : undefined} data-state={k < left(server) ? undefined : 'seat'} style={{ '--t': tone(server) } as CSSProperties} />
              ))}
            </button>
          ))}
        </div>
      )}
      {!run.over && (
        <div className="rng__keys">
          {down ? (
            <Press kind="hue" onClick={keep} disabled={toPlace > 0 || kept}>
              {toPlace > 0 ? `${toPlace} ${toPlace === 1 ? 'marker' : 'markers'} to place` : 'Keep these markers'}
            </Press>
          ) : (
            <Press
              kind="hue"
              onClick={() => {
                setDown(true);
                feel.thud();
              }}
            >
              Take {NAMES[even.dies]} down
            </Press>
          )}
        </div>
      )}
    </div>
  );
}

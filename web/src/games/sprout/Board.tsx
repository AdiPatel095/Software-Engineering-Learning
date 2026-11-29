// Sprout, the boards. Planting: the beads wait on a rod in sorted order, each under its own column; tap one
// and it walks down the tree from the top, a step for every bead it is compared with, and lands in its
// column at the depth it reached. Looking up: go left or right from the top to the bead asked for. In order:
// the numbers are hidden, and the beads are tapped from smallest to largest.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { depth, empty, found, go, grow, next, plant, read, reading, search, size, type Tree } from './logic.ts';

css('games/sprout/sprout.css');

type Spot = { x: number; y: number };

const remNow = () => (typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

/** The branches: a line from every planted bead up to the bead it hangs from, cut short at both beads. */
function Branches({ tree, spot, d, width, height }: { tree: Tree; spot: (value: number) => Spot; d: number; width: number; height: number }) {
  return (
    <svg className="sp__branches" width={width} height={height} aria-hidden>
      {Object.values(tree.nodes).map((node) => {
        if (node.parent === null) return null;
        const [a, b] = [spot(node.parent), spot(node.value)];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
        const cut = Math.min(d / 2 + 2, length / 2);
        return <line key={node.value} x1={a.x + ux * cut} y1={a.y + uy * cut} x2={b.x - ux * cut} y2={b.y - uy * cut} />;
      })}
    </svg>
  );
}

export default function Board({ level }: BoardProps<Setup>) {
  const s = level.setup;
  if (s.mode === 'plant') return <Planting n={s.n} />;
  if (s.mode === 'find') return <Finding planted={s.planted} wanted={s.wanted} />;
  return <Ordering planted={s.planted} at={s.at} />;
}

// ---------- planting ----------

function Planting({ n }: { n: number }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const [tree, setTree] = useState(empty);
  const now = useRef(tree);
  /** The bead on its way down, and the bead it is being compared with at this moment. */
  const [walk, setWalk] = useState<{ value: number; meets: number | null; lands: number } | null>(null);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, box] = useSize<HTMLDivElement>();

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // The tree above, the rod of waiting beads below. A bead keeps its column from the rod to the tree.
  const rem = remNow();
  const rows = n > 8 ? 2 : 1;
  const inset = 0.5 * rem;
  const column = Math.max(0, box.width - 2 * inset) / n;
  const waiting = Math.min(rows === 1 ? column - 6 : 2 * column - 6, 3.25 * rem);
  const rodZone = rows * (waiting + 0.5 * rem);
  const field = Math.max(0, box.height - rodZone - 0.75 * rem);
  // As many levels as a bushy tree needs, and more when the tree grows deeper than that.
  const levels = Math.max(Math.ceil(Math.log2(n + 1)), depth(tree) + 1, walk ? walk.lands + 1 : 0);
  const row = Math.min(field / levels, 5.5 * rem);
  const top = (field - row * levels) / 2;
  const reach = Math.hypot(column, row);
  const d = Math.max(0, Math.min(2 * column - 6, reach - Math.max(4, Math.min(12, reach * 0.2)), 3.5 * rem));
  const columnOf = (value: number) => inset + (value - 0.5) * column;
  const inTree = (value: number): Spot => ({ x: columnOf(value), y: top + (tree.nodes[value].depth + 0.5) * row });
  const onRod = (value: number): Spot => ({ x: columnOf(value), y: field + 0.75 * rem + ((rows === 2 && value % 2 === 0 ? 1 : 0) + 0.5) * (waiting + 0.5 * rem) });

  function tap(value: number) {
    if (run.over || busy.current || now.current.nodes[value]) return;
    const grown = plant(now.current, value);
    busy.current = true;
    feel.bead(value - 1, n);
    // Long walks go faster, so that a bead never takes much over a second to land.
    const beat = Math.max(110, Math.min(340, 1500 / Math.max(1, grown.compared.length)));
    const lands = grown.compared.length;
    setWalk({ value, meets: null, lands });
    grown.compared.forEach((meets, i) => {
      timers.current.push(
        setTimeout(() => {
          setWalk({ value, meets, lands });
          runNow.current.spend();
        }, 120 + i * beat),
      );
    });
    timers.current.push(
      setTimeout(() => {
        now.current = grown.tree;
        setTree(grown.tree);
        setWalk(null);
        busy.current = false;
        feel.clack();
        if (size(grown.tree) === n) timers.current.push(setTimeout(() => runNow.current.solve(), 900));
      }, 120 + grown.compared.length * beat),
    );
  }

  return (
    <div className="sp">
      <Readout value={depth(tree)} label="depth of the tree" />
      <div className="sp__stage" ref={stage}>
        {box.width > 0 && (
          <>
            <Branches tree={tree} spot={inTree} d={d} width={box.width} height={box.height} />
            {Array.from({ length: rows }, (_, r) => {
              // A rod with nothing left on it goes too.
              const bare = Array.from({ length: n }, (_, i) => i + 1).every((value) => (rows === 2 && value % 2 === 0 ? 1 : 0) !== r || !!tree.nodes[value] || walk?.value === value);
              return <i key={r} className="sp__rod" data-bare={bare ? '' : undefined} style={{ top: field + 0.75 * rem + (r + 0.5) * (waiting + 0.5 * rem) }} />;
            })}
            {Array.from({ length: n }, (_, i) => i + 1).map((value) => {
              const planted = !!tree.nodes[value];
              const walking = walk?.value === value;
              const meets = walking && walk.meets !== null ? inTree(walk.meets) : null;
              // On its way down a bead stands just above the bead it is being compared with.
              const at = planted ? inTree(value) : meets ? { x: meets.x, y: meets.y - d * 0.78 } : walking ? { x: columnOf(value), y: onRod(value).y - waiting * 0.6 } : onRod(value);
              return (
                <button
                  key={value}
                  type="button"
                  className="bead sp__bead"
                  data-bead={value}
                  data-t=""
                  data-walking={walking ? '' : undefined}
                  data-met={walk?.meets === value ? '' : undefined}
                  style={{ left: at.x, top: at.y, '--d': `${planted || meets ? d : waiting}px`, '--t': n > 1 ? (value - 1) / (n - 1) : 0 } as CSSProperties}
                  onClick={() => tap(value)}
                  disabled={planted}
                  aria-label={planted ? `Bead ${value}, planted ${tree.nodes[value].depth} deep` : `Plant bead ${value}`}
                >
                  {value}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- looking up ----------

function Finding({ planted, wanted }: { planted: number[]; wanted: number[] }) {
  const n = planted.length;
  const tree = useRef(grow(planted)).current;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const [s, setS] = useState(() => search(tree));
  const now = useRef(s);
  /** The way that was last refused; `times` makes a second refusal play again. */
  const [refused, setRefused] = useState<{ way: 'left' | 'right'; times: number } | null>(null);
  const [stage, box] = useSize<HTMLDivElement>();
  const done = s.at >= wanted.length;
  const here = found(wanted, s);

  // Standing on the bead that was wanted: a moment to see it, then the next lookup starts from the top.
  useEffect(() => {
    if (done) {
      const t = setTimeout(() => runNow.current.solve(), 500);
      return () => clearTimeout(t);
    }
    if (!here) return;
    feel.clack();
    const t = setTimeout(() => {
      now.current = next(tree, now.current);
      setS(now.current);
    }, 850);
    return () => clearTimeout(t);
  }, [done, here, s.at, tree]);

  function turn(way: 'left' | 'right') {
    if (run.over || done || found(wanted, now.current)) return;
    const r = go(tree, wanted, now.current, way);
    now.current = r.search;
    setS(r.search);
    run.spend();
    if (r.moved) feel.bead(r.search.on - 1, n);
    else {
      feel.thud();
      setRefused((was) => ({ way, times: (was?.times ?? 0) + 1 }));
    }
  }

  function keys(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') turn('left');
    else if (e.key === 'ArrowRight') turn('right');
    else return;
    e.preventDefault();
  }

  const rem = remNow();
  const levels = depth(tree) + 1;
  const inset = 0.5 * rem;
  const column = Math.max(0, box.width - 2 * inset) / n;
  const row = Math.min(box.height / levels, 5.5 * rem);
  const top = (box.height - row * levels) / 2;
  const reach = Math.hypot(column, row);
  const d = Math.max(0, Math.min(2 * column - 6, reach - Math.max(4, Math.min(12, reach * 0.2)), 3.5 * rem));
  const spot = (value: number): Spot => ({ x: inset + (value - 0.5) * column, y: top + (tree.nodes[value].depth + 0.5) * row });
  const target = wanted[Math.min(s.at, wanted.length - 1)];

  return (
    <div className="sp sp--keys" tabIndex={0} onKeyDown={keys}>
      <Readout value={depth(tree)} label="depth of the tree" />
      <p className="sp__status" data-found={here || done ? '' : undefined} aria-live="polite">
        <span className="t-head">{here || done ? 'Found' : 'Find'}</span>
        <span className="bead sp__wanted" data-t="" style={{ '--t': (target - 1) / (n - 1) } as CSSProperties}>{target}</span>
        <span className="t-label">{Math.min(s.at + 1, wanted.length)} of {wanted.length}</span>
      </p>
      <div className="sp__stage" ref={stage}>
        {box.width > 0 && (
          <>
            <Branches tree={tree} spot={spot} d={d} width={box.width} height={box.height} />
            {planted.map((value) => {
              const at = spot(value);
              return (
                <span key={value} className="bead sp__bead" data-bead={value} data-t="" data-on={!done && s.on === value ? (here ? 'found' : 'walk') : undefined} style={{ left: at.x, top: at.y, '--d': `${d}px`, '--t': (value - 1) / (n - 1) } as CSSProperties}>
                  {value}
                </span>
              );
            })}
          </>
        )}
      </div>
      <div className="sp__keys">
        <Press kind="quiet" className="sp__left" onClick={() => turn('left')} data-refused={refused?.way === 'left' ? refused.times % 2 : undefined}>Go left</Press>
        <Press kind="quiet" className="sp__right" onClick={() => turn('right')} data-refused={refused?.way === 'right' ? refused.times % 2 : undefined}>Go right</Press>
      </div>
    </div>
  );
}

// ---------- in order ----------

function Ordering({ planted, at }: { planted: number[]; at: Record<number, [number, number]> }) {
  const n = planted.length;
  const tree = useRef(grow(planted)).current;
  const run = useRun();
  const [r, setR] = useState(reading);
  const now = useRef(r);
  /** The bead that last refused a tap; `times` makes a second refusal play again. */
  const [refused, setRefused] = useState({ value: 0, times: 0 });
  const [stage, box] = useSize<HTMLDivElement>();

  function tap(value: number) {
    if (run.over || now.current.read.length === n) return;
    const result = read(tree, now.current, value);
    if (result.reading === now.current) return;
    now.current = result.reading;
    setR(result.reading);
    run.spend();
    if (!result.right) {
      feel.thud();
      setRefused((was) => ({ value, times: was.times + 1 }));
      return;
    }
    feel.bead(result.reading.read.length - 1, n);
    if (result.reading.read.length === n) {
      setTimeout(() => feel.run(n), 300);
      setTimeout(() => run.solve(), 1000);
    }
  }

  const rem = remNow();
  const columns = Math.max(...Object.values(at).map(([x]) => x)) + 1;
  const levels = Math.max(...Object.values(at).map(([, y]) => y)) + 1;
  const column = Math.min(box.width / columns, 6 * rem);
  const row = Math.min(box.height / levels, 5.5 * rem);
  const left = (box.width - column * columns) / 2;
  const top = (box.height - row * levels) / 2;
  const d = Math.max(0, Math.min(Math.hypot(column, row) - 6, 2 * column - 6, 2 * row - 6, 3.5 * rem));
  const spot = (value: number): Spot => ({ x: left + (at[value][0] + 0.5) * column, y: top + (at[value][1] + 0.5) * row });

  return (
    <div className="sp">
      <Readout value={r.read.length} label={r.read.length === 1 ? 'bead read in order' : 'beads read in order'} />
      <div className="sp__stage" ref={stage}>
        {box.width > 0 && (
          <>
            <Branches tree={tree} spot={spot} d={d} width={box.width} height={box.height} />
            {planted.map((value) => {
              const where = spot(value);
              const shown = r.read.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  className="bead sp__bead"
                  data-bead={value}
                  data-t={shown ? '' : undefined}
                  data-state={shown ? undefined : 'unknown'}
                  data-refused={refused.value === value ? refused.times % 2 : undefined}
                  style={{ left: where.x, top: where.y, '--d': `${d}px`, '--t': (value - 1) / (n - 1) } as CSSProperties}
                  onClick={() => tap(value)}
                  disabled={shown}
                  aria-label={shown ? `Bead ${value}, read` : `A bead ${at[value][1]} deep, number hidden`}
                >
                  {shown ? value : ''}
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

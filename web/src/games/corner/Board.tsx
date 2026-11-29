// Corner to corner, the board. On a grid the cells sit where rods cross: a route is walked by sliding a bead
// along the rods (a step a move), or the cells are filled with the routes that reach them. On the table for
// two words a cell is tapped, then the neighbor it takes from. The figure is the largest count so far.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { atCorner, blank, fill, grid, lcsBlank, lcsDone, lcsReady, lcsTable, most, moveTo, nextReady, open, ready, routeLength, routes, sourceAt, take, walker, type Cell } from './logic.ts';

css('games/corner/corner.css');

type GridSetup = Extract<Setup, { kind: 'grid' }>;
type WordsSetup = Extract<Setup, { kind: 'words' }>;

const fit = (value: number) => (value > 99 ? 0.32 : value > 9 ? 0.4 : 0.46);
const same = (a: Cell | null, r: number, c: number) => a !== null && a[0] === r && a[1] === c;

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.kind === 'grid' ? <Routes setup={level.setup} /> : <Words setup={level.setup} />;
}

function Routes({ setup }: { setup: GridSetup }) {
  const g = useMemo(() => grid(setup.lines), [setup.lines]);
  const total = useMemo(() => routes(g), [g]);
  const run = useRun();
  const [mode, setMode] = useState<'walk' | 'fill'>(setup.start);
  const [known, setKnown] = useState(() => blank(g));
  /** The walk in progress: the moves made from the top left. */
  const [path, setPath] = useState('');
  const [walked, setWalked] = useState<string[]>([]);
  const [twice, setTwice] = useState(false);
  /** Cells a refused fill was waiting on: they flash. */
  const [missing, setMissing] = useState<string[]>([]);
  const busy = useRef(false);

  const counted = Math.max(walked.length, most(known));
  const [wr, wc] = walker(path);
  const trail = useMemo(() => {
    const out = new Set<string>();
    for (let i = 0; i < path.length; i++) out.add(`${walker(path.slice(0, i)).join()}${path[i]}`);
    return out;
  }, [path]);

  function step(move: 'R' | 'D') {
    const next = path + move;
    setPath(next);
    setTwice(false);
    run.spend();
    feel.bead(next.length, routeLength(g) + 1);
    if (!atCorner(g, next)) return;
    // The route is counted when it reaches the corner, once.
    busy.current = true;
    const fresh = !walked.includes(next);
    const all = fresh ? [...walked, next] : walked;
    setTimeout(() => {
      setWalked(all);
      setTwice(!fresh);
      if (fresh) feel.clack();
      else feel.thud();
    }, 280);
    if (all.length === total) setTimeout(() => run.solve(), 1000);
    else
      setTimeout(() => {
        setPath('');
        busy.current = false;
      }, 900);
  }

  function tap(r: number, c: number) {
    if (run.over || busy.current) return;
    if (mode === 'walk') {
      if (r === 0 && c === 0 && path) {
        // Back to the start: the steps taken are spent.
        setPath('');
        feel.bead();
        return;
      }
      const move = moveTo(g, path, r, c);
      if (move) step(move);
      else feel.thud();
      return;
    }
    if (known[r][c] !== null) return;
    if (!ready(g, known, r, c)) {
      feel.thud();
      setMissing([[r - 1, c], [r, c - 1]].filter(([y, x]) => open(g, y, x) && known[y][x] === null).map((cell) => cell.join()));
      setTimeout(() => setMissing([]), 520);
      return;
    }
    const next = fill(g, known, r, c);
    setKnown(next);
    run.spend();
    feel.bead(Math.round(8 * (Math.log(next[r][c]! + 1) / Math.log(total + 1))), 9);
    if (r === g.rows - 1 && c === g.cols - 1) setTimeout(() => run.solve(), 800);
  }

  function key(e: KeyboardEvent) {
    if (run.over || busy.current || mode !== 'walk') return;
    const move = e.key === 'ArrowRight' ? 'R' : e.key === 'ArrowDown' ? 'D' : null;
    if (!move) return;
    e.preventDefault();
    const [r, c] = walker(path + move);
    if (open(g, r, c)) step(move);
    else feel.thud();
  }

  return (
    <div className="cn" style={{ '--rows': g.rows, '--cols': g.cols } as CSSProperties} tabIndex={0} onKeyDown={key}>
      <Readout value={counted} label={counted === 1 ? 'route counted so far' : 'routes counted so far'} />

      <div className="cn__grid" data-mode={mode}>
        {g.blocked.flatMap((row, r) =>
          row.map((blocked, c) => {
            const place = { gridRow: r + 1, gridColumn: c + 1 };
            if (blocked) return <span key={`${r},${c}`} className="cn__block" style={place} />;
            const value = known[r][c];
            const state = value !== null ? 'known' : (mode === 'fill' ? ready(g, known, r, c) : moveTo(g, path, r, c) !== null) ? 'ready' : 'seat';
            return (
              <div key={`${r},${c}`} className="cn__cell" data-right={open(g, r, c + 1) ? (trail.has(`${r},${c}R`) ? 'trail' : '') : undefined} data-down={open(g, r + 1, c) ? (trail.has(`${r},${c}D`) ? 'trail' : '') : undefined} style={place}>
                <button
                  type="button"
                  className="bead cn__spot"
                  data-at={`${r},${c}`}
                  data-t=""
                  data-s={state}
                  data-corner={r === g.rows - 1 && c === g.cols - 1 ? '' : undefined}
                  data-missing={missing.includes(`${r},${c}`) ? '' : undefined}
                  style={{ '--t': value === null || total < 2 ? 0 : Math.log(value) / Math.log(total), '--fs': fit(value ?? 0) } as CSSProperties}
                  onClick={() => tap(r, c)}
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${value ?? 'empty'}`}
                >
                  {value}
                </button>
              </div>
            );
          }),
        )}
        {mode === 'walk' && <span className="bead cn__walker" style={{ '--r': wr, '--c': wc } as CSSProperties} aria-hidden />}
      </div>

      <p className="cn__status t-label">{mode === 'fill' ? ' ' : twice ? 'that route was already counted' : `${walked.length} ${walked.length === 1 ? 'route' : 'routes'} walked`}</p>

      <Pick
        label="How to count"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'walk', label: 'Walk a route' },
          { id: 'fill', label: 'Fill a cell' },
        ]}
      />
    </div>
  );
}

function Words({ setup }: { setup: WordsSetup }) {
  const w = setup;
  const best = useMemo(() => lcsTable(w)[w.down.length][w.across.length], [w]);
  const run = useRun();
  const [known, setKnown] = useState(() => lcsBlank(w));
  const [held, setHeld] = useState<Cell | null>(null);
  const [wrong, setWrong] = useState<Cell | null>(null);

  function tap(r: number, c: number) {
    if (run.over) return;
    if (known[r][c] === null) {
      if (!lcsReady(known, r, c)) {
        feel.thud();
        return;
      }
      setHeld(same(held, r, c) ? null : [r, c]);
      feel.bead();
      return;
    }
    if (!held) return;
    const from = sourceAt(held[0], held[1], r, c);
    if (!from) {
      feel.thud();
      return;
    }
    const result = take(w, known, held[0], held[1], from);
    run.spend();
    if (!result.right) {
      feel.thud();
      setWrong([r, c]);
      setTimeout(() => setWrong(null), 520);
      return;
    }
    setKnown(result.known);
    feel.bead(result.known[held[0]][held[1]]!, best + 1);
    if (lcsDone(result.known)) {
      setHeld(null);
      setTimeout(() => run.solve(), 800);
    } else setHeld(nextReady(result.known, held[0], held[1]));
  }

  const rows = w.down.length + 1;
  const cols = w.across.length + 1;
  /** How a letter of a word stands to the held cell: its own letter, part of its beginning, or neither. */
  const lit = (index: number, at: number | undefined) => (at === undefined ? undefined : index === at ? 'on' : index < at ? 'in' : undefined);

  return (
    <div className="cn cn--words" style={{ '--rows': rows + 1, '--cols': cols + 1 } as CSSProperties}>
      <Readout value={most(known)} label="longest common subsequence so far" />

      <div className="cn__table">
        {[...w.across].map((letter, j) => (
          <span key={`a${j}`} className="cn__letter t-head" data-lit={lit(j + 1, held?.[1])} style={{ gridRow: 1, gridColumn: j + 3 }}>
            {letter}
          </span>
        ))}
        {[...w.down].map((letter, i) => (
          <span key={`d${i}`} className="cn__letter t-head" data-lit={lit(i + 1, held?.[0])} style={{ gridRow: i + 3, gridColumn: 1 }}>
            {letter}
          </span>
        ))}
        {known.flatMap((row, r) =>
          row.map((value, c) => {
            const edge = r === 0 || c === 0;
            const near = held !== null && sourceAt(held[0], held[1], r, c) !== null;
            return (
              <button
                key={`${r},${c}`}
                type="button"
                className="bead cn__spot"
                data-at={`${r},${c}`}
                data-t=""
                data-s={value !== null ? 'known' : lcsReady(known, r, c) ? 'ready' : 'seat'}
                data-state={edge ? 'dim' : undefined}
                data-held={same(held, r, c) ? '' : undefined}
                data-near={near ? '' : undefined}
                data-missing={same(wrong, r, c) ? '' : undefined}
                style={{ gridRow: r + 2, gridColumn: c + 2, '--t': value === null || best < 1 ? 0 : value / best, '--fs': fit(value ?? 0) } as CSSProperties}
                onClick={() => tap(r, c)}
                aria-label={`${edge ? 'Empty beginning' : `${w.down.slice(0, r)} and ${w.across.slice(0, c)}`}: ${value ?? 'empty'}`}
              >
                {value}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

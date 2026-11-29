// Left to right, the board: the table drawn in index order. Each rod is a column of the index, the leading
// column on top, and the sixteen rows stand left to right as the index sorts them. A seek is seen halving
// (rings), then reading along (lit rows); a scan lights every row. In the later levels the three column
// beads are dragged into an order first, and the rows slide into the order that index would keep.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { bestPlan, COLS, deal, ranking, scan, seek, sorted, WASTED, words, type Col, type Look, type Order, type Plan, type Query } from './logic.ts';

css('games/leftmost/leftmost.css');

type Mark = 'probe' | 'read' | 'hit' | 'wrong';
type Done = { rows: number; plan: 'seek' | 'scan'; wasted?: boolean };
type Said = { text: string; hot?: boolean };

function describe(q: Query, plan: Plan, wasted: boolean, n: number): Said {
  if (wasted) return { text: `The index is not in ${q.where[0]?.col ?? q.orderBy} order, so those rows are scattered: ${WASTED} looks wasted, then all ${n} read`, hot: true };
  const wanted = `${plan.found.length} wanted`;
  if (plan.kind === 'scan') return { text: `Scan: all ${n} rows read, ${wanted}` };
  const probes = plan.looks.filter((l) => l.kind === 'probe').length;
  const along = plan.looks.length - probes;
  return { text: probes ? `Seek: ${probes} looks to find the start, ${along} read along, ${wanted}` : `Seek: the index starts where the answer does, ${along} read, ${wanted}` };
}

export default function Board({ level }: BoardProps<Setup>) {
  const { mode, seed, queries } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const rows = useMemo(() => deal(seed), [seed]);
  const n = rows.length;

  const [order, setOrder] = useState<Order>(['a', 'b', 'c']);
  const [built, setBuilt] = useState(mode === 'answer');
  const [qi, setQi] = useState(0);
  const [done, setDone] = useState<Done[]>([]);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [read, setRead] = useState(0);
  const [said, setSaid] = useState<Said | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Col | null>(null);
  const [held, setHeld] = useState<{ col: Col; dx: number } | null>(null);

  const orderNow = useRef(order);
  orderNow.current = order;
  const drag = useRef<{ col: Col; x: number; moved: boolean } | null>(null);
  const [seats, seatSize] = useSize<HTMLDivElement>();
  const step = seatSize.width / 3;
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const index = useMemo(() => sorted(rows, order), [rows, order]);
  const rank = useMemo(() => {
    const out: number[] = [];
    index.forEach((row, at) => {
      out[row] = at;
    });
    return out;
  }, [index]);

  /** Play a plan's looks from `from` ms on: rings for the halving, lit rows for the reading. Returns when it ends. */
  function show(looks: Look[], from: number, wasted = false): number {
    let t = from;
    later(() => setMarks({}), t);
    t += 200;
    if (wasted) {
      // The halving a seek would do, on an index that is not sorted by what the query asks for.
      for (const at of [n >> 1, n >> 2, (n >> 2) + (n >> 3)]) {
        later(() => {
          setMarks((m) => ({ ...m, [at]: 'wrong' }));
          setRead((r) => r + 1);
          feel.thud();
        }, t);
        t += 320;
      }
      later(() => setMarks({}), t + 150);
      t += 450;
    }
    for (const look of looks) {
      later(() => {
        setMarks((m) => ({ ...m, [look.at]: look.kind === 'probe' ? 'probe' : look.hit ? 'hit' : 'read' }));
        setRead((r) => r + 1);
        feel.bead(look.at, n);
      }, t);
      t += look.kind === 'probe' ? 320 : 95;
    }
    return t;
  }

  /** With the index fixed: answer the query in hand by seeking or by scanning. */
  function choose(choice: 'seek' | 'scan') {
    if (run.over || busy || mode !== 'answer' || qi >= queries.length) return;
    const q = queries[qi];
    const sought = choice === 'seek' ? seek(rows, order, q) : null;
    const wasted = choice === 'seek' && !sought;
    const plan = sought ?? scan(rows, order, q);
    const cost = plan.cost + (wasted ? WASTED : 0);
    setBusy(true);
    setSaid(null);
    const end = show(plan.looks, 0, wasted);
    later(() => {
      runNow.current.spend(cost);
      setDone((d) => [...d, { rows: cost, plan: plan.kind, wasted }]);
      setSaid(describe(q, plan, wasted, n));
      if (qi + 1 >= queries.length) later(() => runNow.current.solve(), 1500);
      else
        later(() => {
          setQi(qi + 1);
          setMarks({});
          setBusy(false);
        }, 1700);
    }, end + 150);
  }

  /** With the order chosen: run every query the cheapest way this index allows. */
  function build() {
    if (run.over || built) return;
    setBuilt(true);
    setBusy(true);
    setPicked(null);
    feel.clack();
    let t = 600;
    let sum = 0;
    queries.forEach((q, i) => {
      const plan = bestPlan(rows, order, q);
      later(() => {
        setQi(i);
        setSaid(null);
      }, t);
      t = show(plan.looks, t);
      later(() => {
        setDone((d) => [...d, { rows: plan.cost, plan: plan.kind }]);
        setSaid(describe(q, plan, false, n));
      }, t + 150);
      t += 1700;
      sum += plan.cost;
    });
    const best = ranking(rows, queries)[0].rows;
    later(() => {
      setMarks({});
      if (sum > best) {
        runNow.current.spend(sum - best);
        setSaid({ text: `${sum} rows read. The best order of the three columns reads ${best}`, hot: true });
      } else setSaid({ text: `${sum} rows read: no order of the three columns reads fewer` });
      later(() => runNow.current.solve(), 1400);
    }, t);
  }

  // ---------- putting the three columns in order: drag one past its neighbor, or tap two to trade ----------
  function trade(i: number, j: number) {
    const next = [...orderNow.current] as Order;
    [next[i], next[j]] = [next[j], next[i]];
    orderNow.current = next;
    setOrder(next);
    feel.bead(j, 3);
  }
  function down(e: PointerEvent<HTMLButtonElement>, col: Col) {
    if (run.over || built) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { col, x: e.clientX, moved: false };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || !step) return;
    let dx = e.clientX - d.x;
    const at = orderNow.current.indexOf(d.col);
    if (dx > step * 0.55 && at < 2) {
      trade(at, at + 1);
      d.x += step;
      dx -= step;
      d.moved = true;
    } else if (dx < -step * 0.55 && at > 0) {
      trade(at, at - 1);
      d.x -= step;
      dx += step;
      d.moved = true;
    }
    if (Math.abs(dx) > 4) d.moved = true;
    setHeld({ col: d.col, dx });
  }
  function up(col: Col) {
    const d = drag.current;
    drag.current = null;
    setHeld(null);
    if (!d || d.moved || run.over || built) return;
    if (picked === null) {
      setPicked(col);
      feel.bead();
      return;
    }
    const from = orderNow.current.indexOf(picked);
    const to = orderNow.current.indexOf(col);
    setPicked(null);
    if (from !== to) trade(from, to);
  }

  const showing = Object.keys(marks).length > 0;

  return (
    <div className="lm" data-mode={mode}>
      <Readout value={read} label={read === 1 ? 'row read' : 'rows read'} />

      <div className="lm__grid" data-showing={showing ? '' : undefined} style={{ '--n': n } as CSSProperties} role="img" aria-label={`The ${n} rows in the order of an index on ${order.join(', ')}`}>
        {COLS.map((col) => (
          <span key={col} className="lm__col" style={{ '--lane': order.indexOf(col) } as CSSProperties}>{col}</span>
        ))}
        {Object.entries(marks).map(([at, as]) => (
          <i key={at} className="lm__mark" data-as={as} style={{ '--at': Number(at) } as CSSProperties} />
        ))}
        {rows.map((row, r) =>
          COLS.map((col) => (
            <i key={`${r}${col}`} className="bead lm__v" data-t="" data-seen={marks[rank[r]] && marks[rank[r]] !== 'probe' ? '' : undefined} style={{ '--t': (row[col] - 1) / 3, '--at': rank[r], '--lane': order.indexOf(col) } as CSSProperties}>
              {row[col]}
            </i>
          )),
        )}
      </div>

      <p className="lm__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>

      <ol className="lm__queries">
        {queries.map((q, i) => (
          <li key={i} data-now={built && i === qi && !done[i] ? '' : undefined} data-done={done[i] ? '' : undefined}>
            <span className="lm__q">{words(q)}</span>
            <span className="lm__cost" data-hot={done[i]?.wasted ? '' : undefined}>{done[i] ? `${done[i].plan}, ${done[i].rows}` : ''}</span>
          </li>
        ))}
      </ol>

      {mode === 'answer' ? (
        <div className="lm__keys">
          <Press kind="hue" onClick={() => choose('seek')} disabled={busy}>Seek</Press>
          <Press kind="quiet" onClick={() => choose('scan')} disabled={busy}>Scan</Press>
        </div>
      ) : (
        <div className="lm__keys">
          <div className="lm__order" data-locked={built ? '' : undefined}>
            <span className="t-label">index on</span>
            <div className="lm__seats" ref={seats}>
              {COLS.map((col) => (
                <button
                  key={col}
                  type="button"
                  className="bead lm__key"
                  data-held={picked === col || held?.col === col ? '' : undefined}
                  data-drag={held?.col === col ? '' : undefined}
                  style={{ '--at': order.indexOf(col), '--dx': held?.col === col ? `${held.dx}px` : '0px' } as CSSProperties}
                  onPointerDown={(e) => down(e, col)}
                  onPointerMove={move}
                  onPointerUp={() => up(col)}
                  onPointerCancel={() => up(col)}
                  aria-label={`Column ${col}, place ${order.indexOf(col) + 1} of 3 in the index`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>
          <Press kind="hue" onClick={build} disabled={built}>Build it</Press>
        </div>
      )}
    </div>
  );
}

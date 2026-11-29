// Pages, the board. A key is a bead; a page is a short rod of beads, dim while it is on disk and unread.
//   by hand:  the B-tree above, the LSM tree below, and one operation at a time done on both. Tap a page
//             or a run to read it; the press does what writes.
//   choose:   two workloads, each given to a structure with a pick, then run.
//   compact:  the LSM tree alone; the operations run one a press, and it can be compacted between them.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press, Roll } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import {
  MEM, PAGE, canCompact, compactNow, down, flushNow, fromMemory, handCost, handOf, mixOf, onLsm, onTree, readRun, runNext, splitHere, store, writeHere, type Hand, type Kind, type Lsm, type Op, type Setup, type Tree,
} from './logic.ts';

css('games/pages/pages.css');

type Of<M extends Setup['mode']> = Extract<Setup, { mode: M }>;

/** Timers that die with the board, so a run that was restarted is never finished by the one before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
}

const TOP = 60;
const say = (op: Op) => `${op.kind === 'find' ? 'find' : 'write'} ${op.key}`;

/** A key: its bead, or a dim one while the page it is on has not been read. */
function Key({ value, open = true, held }: { value: number; open?: boolean; held?: boolean }) {
  return open ? (
    <span className="bead pg__key" data-t="" data-held={held ? '' : undefined} style={{ '--t': value / TOP } as CSSProperties}>
      {value}
    </span>
  ) : (
    <span className="bead pg__key" data-state="dim" />
  );
}

/** The workload: a ring for a lookup, a full bead for a write. */
function Ops({ ops, at }: { ops: Op[]; at: number }) {
  return (
    <ol className="pg__ops" aria-label="The workload">
      {ops.map((op, i) => (
        <li key={i} className="bead pg__op" data-state={op.kind === 'find' ? 'seat' : undefined} data-t={op.kind === 'put' ? '' : undefined} data-done={i < at ? '' : undefined} data-now={i === at ? '' : undefined} style={{ '--t': op.key / TOP } as CSSProperties}>
          {op.key}
        </li>
      ))}
    </ol>
  );
}

function LsmView({ lsm, open, want, next, onMemory, onRun }: { lsm: Lsm; open: number[] | 'all'; want?: number; next?: number; onMemory?: () => void; onRun?: (run: number) => void }) {
  const memory = (
    <>
      <span className="t-label pg__tag">memory</span>
      <span className="pg__keys">
        {Array.from({ length: MEM }, (_, i) => (i < lsm.mem.length ? <Key key={i} value={lsm.mem[i]} held={lsm.mem[i] === want} /> : <span key={i} className="bead pg__key" data-state="seat" />))}
      </span>
    </>
  );
  return (
    <div className="pg__lsm">
      {onMemory ? (
        <button type="button" className="pg__run pg__run--mem" onClick={onMemory} aria-label="The memory table">
          {memory}
        </button>
      ) : (
        <div className="pg__run pg__run--mem">{memory}</div>
      )}
      {lsm.runs.map((run, r) => {
        const shown = open === 'all' || open.includes(r);
        const pages = Array.from({ length: Math.ceil(run.length / PAGE) }, (_, p) => run.slice(p * PAGE, p * PAGE + PAGE));
        const body = (
          <>
            <span className="t-label pg__tag">{lsm.runs.length > 1 && r === 0 ? 'newest' : lsm.runs.length > 1 && r === lsm.runs.length - 1 ? 'oldest' : 'run'}</span>
            <span className="pg__keys">
              {pages.map((keys, p) => (
                <span key={p} className="pg__leaf">
                  {keys.map((k) => (
                    <Key key={k} value={k} open={shown} held={shown && k === want} />
                  ))}
                </span>
              ))}
            </span>
          </>
        );
        // A run is known by what it holds, so that it keeps its place on the board when a newer one lands above it.
        return onRun ? (
          <button key={run.join()} type="button" className="pg__run" data-next={r === next ? '' : undefined} onClick={() => onRun(r)} aria-label={`Run ${r + 1} of ${lsm.runs.length}, newest first`}>
            {body}
          </button>
        ) : (
          <div key={run.join()} className="pg__run">
            {body}
          </div>
        );
      })}
    </div>
  );
}

function TreeView({ tree, at, open, want, onPage }: { tree: Tree; at: number; open: number[]; want?: number; onPage?: (page: number) => void }) {
  const root = tree.pages[tree.root];
  return (
    <div className="pg__tree" style={{ '--kids': root.kids.length } as CSSProperties}>
      <div className="pg__root" data-here={at === tree.root ? '' : undefined}>
        <span className="pg__leaf">
          {root.keys.map((k) => (
            <Key key={k} value={k} />
          ))}
        </span>
      </div>
      <svg className="pg__fan" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
        {root.kids.map((_, i) => (
          <line key={i} x1={50 + (i - (root.kids.length - 1) / 2) * 7} y1="0" x2={((i + 0.5) * 100) / root.kids.length} y2="10" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="pg__kids">
        {root.kids.map((id) => {
          const page = tree.pages[id];
          const shown = open.includes(id);
          return (
            <button key={id} type="button" className="pg__page" data-here={at === id ? '' : undefined} data-over={page.keys.length > 3 ? '' : undefined} disabled={!onPage} onClick={() => onPage?.(id)} aria-label={`A page of ${page.keys.length} keys`}>
              <span className="pg__leaf">
                {page.keys.map((k) => (
                  <Key key={k} value={k} open={shown} held={shown && k === want} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Title = ({ name, spent, on }: { name: string; spent: number; on: boolean }) => (
  <p className="pg__title" data-on={on ? '' : undefined}>
    <span className="t-head">{name}</span>
    <Roll value={spent} className="t-figure" />
    <span className="t-label">{spent === 1 ? 'page' : 'pages'}</span>
  </p>
);

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  return setup.mode === 'hand' ? <ByHand setup={setup} /> : setup.mode === 'choose' ? <Choose setup={setup} /> : <Compact setup={setup} />;
}

// ---------- every operation by hand, on both ----------

function ByHand({ setup }: { setup: Of<'hand'> }) {
  const game = useRun();
  const later = useLater();
  const [h, setH] = useState(() => handOf(setup.tree, setup.lsm, setup.ops));
  /** What stays open on the board: the pages and runs read for the last operation done on each side. */
  const [open, setOpen] = useState({ tree: [] as number[], lsm: [] as number[], want: { tree: -1, lsm: -1 } });

  function move(next: Hand, read?: number) {
    if (game.over || next === h) return;
    const side: Kind = h.side;
    const { key } = h.ops[h.i];
    const paid = handCost(next) - handCost(h);
    if (paid) game.spend(paid);
    if (!next.ok) feel.thud();
    else if (next.i !== h.i || next.side !== h.side) feel.clack();
    else feel.bead(key, TOP);
    // The first read of an operation closes what the one before left open on that side.
    const kept = open.want[side] === h.i ? open[side] : [];
    const grown = next.tree.pages.map((_, i) => i).filter((i) => i >= h.tree.pages.length);
    const flushed = next.lsm.runs.length !== h.lsm.runs.length;
    setOpen({
      ...open,
      [side]: flushed ? [] : read === undefined ? [...kept, ...grown] : [...kept.filter((x) => x !== read), read, ...grown],
      want: { ...open.want, [side]: h.i },
    });
    setH(next);
    if (next.next === 'done') later(1100, () => game.solve());
  }

  const op = h.ops[Math.min(h.i, h.ops.length - 1)];
  const done = h.next === 'done';
  const want = (side: Kind) => (open.want[side] >= 0 ? h.ops[open.want[side]]?.key : undefined);
  const press =
    h.next === 'write'
      ? { text: `Write ${op.key} into this page`, act: () => move(writeHere(h)) }
      : h.next === 'split'
        ? { text: 'Split the full page', act: () => move(splitHere(h)) }
        : h.next === 'put'
          ? { text: `Put ${op.key} in the memory table`, act: () => move(store(h)) }
          : h.next === 'flush'
            ? { text: 'Flush the memory table', act: () => move(flushNow(h)) }
            : null;

  return (
    <div className="pg">
      <div className="pg__head">
        <Readout value={handCost(h)} label="page reads and writes" />
        <Ops ops={h.ops} at={h.i} />
      </div>

      <section className="pg__part" data-on={!done && h.side === 'tree' ? '' : undefined}>
        <Title name="B-tree" spent={h.spent.tree} on={!done && h.side === 'tree'} />
        <TreeView tree={h.tree} at={h.side === 'tree' && !done ? h.at : -1} open={open.tree} want={want('tree')} onPage={h.side === 'tree' && h.next === 'walk' ? (page) => move(down(h, page), page) : undefined} />
      </section>

      <section className="pg__part" data-on={!done && h.side === 'lsm' ? '' : undefined}>
        <Title name="LSM tree" spent={h.spent.lsm} on={!done && h.side === 'lsm'} />
        <LsmView
          lsm={h.lsm}
          open={open.lsm}
          want={want('lsm')}
          next={h.side === 'lsm' && h.next === 'look' && !h.lsm.mem.includes(op.key) ? h.seen.length : undefined}
          onMemory={h.side === 'lsm' && h.next === 'look' ? () => move(fromMemory(h)) : undefined}
          onRun={h.side === 'lsm' && h.next === 'look' ? (r) => move(readRun(h, r), r) : undefined}
        />
      </section>

      <div className="pg__foot">
        <p className="pg__said" data-wrong={h.ok ? undefined : ''} aria-live="polite">
          {h.said || (done ? '' : say(op))}
        </p>
        <Press kind="hue" className="pg__press" data-off={press ? undefined : ''} disabled={!press} onClick={press?.act}>
          {press?.text ?? 'Write'}
        </Press>
      </div>
    </div>
  );
}

// ---------- which structure for which workload ----------

function Choose({ setup }: { setup: Of<'choose'> }) {
  const game = useRun();
  const later = useLater();
  const [picks, setPicks] = useState<Kind[]>(() => setup.loads.map(() => 'tree'));
  /** Once they run: how far each workload has got, and what it has spent. */
  const [ran, setRan] = useState<{ at: number; spent: number }[] | null>(null);

  function start() {
    if (game.over || ran) return;
    // Every workload starts from its own copy of the same keys.
    const state = setup.loads.map(() => ({ tree: setup.tree, lsm: setup.lsm, spent: 0 }));
    setRan(setup.loads.map(() => ({ at: 0, spent: 0 })));
    const steps = Math.max(...setup.loads.map((l) => l.ops.length));
    for (let i = 0; i < steps; i++) {
      later(320 * (i + 1), () => {
        let paid = 0;
        setup.loads.forEach((load, w) => {
          if (i >= load.ops.length) return;
          const s = state[w];
          const cost = picks[w] === 'tree' ? onTree(s.tree, load.ops[i]) : onLsm(s.lsm, load.ops[i]);
          if ('tree' in cost) s.tree = cost.tree;
          else s.lsm = cost.lsm;
          s.spent += cost.cost;
          paid += cost.cost;
        });
        if (paid) game.spend(paid);
        else feel.bead();
        setRan(state.map((s, w) => ({ at: Math.min(i + 1, setup.loads[w].ops.length), spent: s.spent })));
      });
    }
    later(320 * (steps + 1) + 700, () => game.solve());
  }

  return (
    <div className="pg pg--choose">
      <Readout value={ran ? ran.reduce((sum, r) => sum + r.spent, 0) : 0} label="page reads and writes" />
      {setup.loads.map((load, w) => (
        <section key={w} className="pg__load">
          <p className="pg__title" data-on="">
            <span className="t-head">{load.name}</span>
            <Roll value={ran?.[w].spent ?? 0} className="t-figure" />
            <span className="t-label">pages</span>
          </p>
          <Ops ops={load.ops} at={ran ? ran[w].at : -1} />
          <div className="pg__pick" data-fixed={ran ? '' : undefined}>
            <Pick
              label={`The structure for ${load.name}`}
              options={[
                { id: 'tree', label: 'B-tree' },
                { id: 'lsm', label: 'LSM tree' },
              ]}
              value={picks[w]}
              onChange={(kind) => {
                if (ran || game.over) return;
                feel.bead();
                setPicks(picks.map((p, i) => (i === w ? kind : p)));
              }}
            />
          </div>
        </section>
      ))}
      <Press kind="hue" disabled={!!ran} onClick={start}>
        Run both workloads
      </Press>
    </div>
  );
}

// ---------- the LSM tree alone: when to compact ----------

function Compact({ setup }: { setup: Of<'compact'> }) {
  const game = useRun();
  const later = useLater();
  const [m, setM] = useState(() => mixOf(setup.lsm, setup.ops));
  const done = m.i >= m.ops.length;

  function move(next: typeof m) {
    if (game.over || next === m) return;
    const paid = next.spent - m.spent;
    if (paid) game.spend(paid);
    else feel.bead();
    if (next.lsm.runs.length < m.lsm.runs.length) later(200, () => feel.run(4));
    setM(next);
    if (next.i >= next.ops.length) later(1100, () => game.solve());
  }

  let last: ReactNode = m.said;
  if (!last && !done) last = `next: ${say(m.ops[m.i])}`;
  return (
    <div className="pg pg--compact">
      <div className="pg__head">
        <Readout value={m.spent} label="page reads and writes" />
        <Ops ops={m.ops} at={m.i} />
      </div>
      <section className="pg__part" data-on="">
        <LsmView lsm={m.lsm} open="all" />
      </section>
      <div className="pg__foot">
        <p className="pg__said" aria-live="polite">
          {last}
        </p>
        <div className="pg__keys2">
          <Press kind="quiet" disabled={done || !canCompact(m.lsm)} onClick={() => move(compactNow(m))}>
            Compact
          </Press>
          <Press kind="hue" disabled={done} onClick={() => move(runNext(m))}>
            {done ? 'Done' : m.ops[m.i].kind === 'find' ? `Find ${m.ops[m.i].key}` : `Write ${m.ops[m.i].key}`}
          </Press>
        </div>
      </div>
    </div>
  );
}

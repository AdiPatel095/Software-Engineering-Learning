// Pile up, the board: the piles stand in a row, and every merge is drawn as a new bead above the two piles it
// joined, so the board ends as the tree of merges. A pile's size and color carry its count. Tap a standing
// pile, then another, to merge them: with one picked, the figure over each other pile is what that merge
// would move. Piles that have been merged stay, dimmed, under the pile they are now part of.
// The runner already counts the beads moved against the par, so the figure on the board is the other half of
// it: how many of them the best order would not have moved. It stays at 0 for as long as par can be reached.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { useSize } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { done, layout, leastStill, merge, start } from './logic.ts';

css('games/piles/piles.css');

export default function Board({ level }: BoardProps<Setup>) {
  const sizes = level.setup.piles;
  const n = sizes.length;
  const total = useMemo(() => sizes.reduce((a, b) => a + b, 0), [sizes]);
  const run = useRun();
  const [s, setS] = useState(() => start(sizes));
  const [picked, setPicked] = useState<number | null>(null);
  const live = useRef(s);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [stage, size] = useSize<HTMLDivElement>();

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const places = useMemo(() => layout(s), [s]);
  const tallest = Math.max(...places.map((p) => p.height));
  /** A pile's share of all the beads, on a scale that keeps a pile of 1 visible beside a pile of 70. */
  const weight = (count: number) => Math.sqrt(count / total);

  // Every length on the stage, from its width and height. The tree is kept in the middle and its rows close up
  // only when it grows too tall to fit.
  const g = useMemo(() => {
    const { width: W, height: H } = size;
    if (!W || !H) return null;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const slot = Math.min(5.5 * rem, W / n);
    const d = Math.min(slot - 0.25 * rem, 4.25 * rem);
    const label = 1.5 * rem;
    const rowH = Math.min(4.5 * rem, (H - label - d) / Math.max(1, tallest));
    const ground = label + (H - label - tallest * rowH - d) / 2 + tallest * rowH + d / 2;
    return { d, x: (at: number) => W / 2 + (at - (n - 1) / 2) * slot, y: (height: number) => ground - height * rowH };
  }, [size, n, tallest]);

  const wasted = leastStill(s) - level.par;

  function tap(id: number) {
    const now = live.current;
    if (run.over || done(now)) return;
    if (!now.roots.includes(id)) return feel.thud();
    const rank = Math.round(weight(now.piles[id].size) * 9);
    if (picked === null || picked === id) {
      setPicked(picked === id ? null : id);
      feel.bead(rank, 10);
      return;
    }
    const next = merge(now, picked, id);
    live.current = next;
    setS(next);
    setPicked(null);
    run.spend(next.moved - now.moved);
    feel.clack();
    if (done(next)) {
      timers.current.push(setTimeout(() => feel.run(n), 380));
      timers.current.push(setTimeout(() => run.solve(), 1100));
    }
  }

  return (
    <div className="pl" data-over={wasted > 0 ? '' : undefined}>
      <Readout value={wasted} label={wasted === 1 ? 'bead moved for nothing' : 'beads moved for nothing'} />

      <div className="pl__stage" ref={stage}>
        {g &&
          s.piles.map((pile) =>
            pile.kids?.map((kid) => {
              const from = { x: g.x(places[kid].x), y: g.y(places[kid].height) };
              const to = { x: g.x(places[pile.id].x), y: g.y(places[pile.id].height) };
              return <i key={kid} className="pl__rod" style={{ left: from.x, top: from.y, inlineSize: Math.hypot(to.x - from.x, to.y - from.y), rotate: `${Math.atan2(to.y - from.y, to.x - from.x)}rad` }} />;
            }),
          )}

        {g &&
          s.piles.map((pile) => {
            const at = places[pile.id];
            const w = weight(pile.size);
            const d = g.d * (0.52 + 0.48 * w);
            const other = picked !== null && at.standing && picked !== pile.id;
            return (
              <button
                key={pile.id}
                type="button"
                className="bead pl__pile"
                data-t=""
                data-id={pile.id}
                data-held={picked === pile.id ? '' : undefined}
                data-in={at.standing ? undefined : ''}
                disabled={!at.standing}
                style={{ left: g.x(at.x), top: g.y(at.height), '--d': `${d}px`, '--t': w } as CSSProperties}
                onClick={() => tap(pile.id)}
                aria-label={at.standing ? `Pile of ${pile.size}${other ? `: merging moves ${pile.size + s.piles[picked].size}` : ''}` : `Pile of ${pile.size}, merged`}
              >
                {pile.size}
                {other && <span className="pl__adds t-figure">+{pile.size + s.piles[picked].size}</span>}
              </button>
            );
          })}
      </div>
    </div>
  );
}

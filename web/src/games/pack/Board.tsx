// Pack, the board. By hand: the items are long beads on shelf rods, each as long as it is heavy, and the
// bag is a rod exactly as long as it can hold; a tap slides a bead in or out. As a table: a cell is tapped,
// then the cells it is built from; the row's item and the column's capacity light while a cell is held.

import { createElement, Fragment, useMemo, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { best, bestBag, blank, choose, full, load, most, nextReady, NOTHING, ready, sources, toggle, worth, type Cell, type Got, type Item } from './logic.ts';

css('games/pack/pack.css');

const same = (a: Cell | null, r: number, c: number) => a !== null && a[0] === r && a[1] === c;
/** An item's place on the sunset ramp: by its value among the items. */
const ramp = (items: Item[]) => {
  const sorted = [...new Set(items.map((i) => i.value))].sort((a, b) => a - b);
  return (item: Item) => (sorted.length < 2 ? 0 : sorted.indexOf(item.value) / (sorted.length - 1));
};

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.kind === 'hand' ? <ByHand setup={level.setup} /> : <Table setup={level.setup} />;
}

function ByHand({ setup }: { setup: Setup }) {
  const { items, capacity } = setup;
  const run = useRun();
  const [bag, setBag] = useState<number[]>([]);
  const [refused, setRefused] = useState<number | null>(null);
  const [shown, setShown] = useState<number[] | null>(null);
  const t = useMemo(() => ramp(items), [items]);

  // Where each item waits on the shelf: rods as long as the bag, filled in order.
  const homes = useMemo(() => {
    const out: { row: number; x: number }[] = [];
    let row = 0;
    let x = 0;
    for (const item of items) {
      if (x + item.weight > capacity) {
        row++;
        x = 0;
      }
      out.push({ row, x });
      x += item.weight;
    }
    return out;
  }, [items, capacity]);
  const shelves = homes[homes.length - 1].row + 1;
  const used = load(items, bag);

  function tap(i: number) {
    if (run.over) return;
    const next = toggle(items, capacity, bag, i);
    if (!next.fits) {
      feel.thud();
      setRefused(i);
      setTimeout(() => setRefused(null), 420);
      return;
    }
    setBag(next.bag);
    if (next.bag.length > bag.length) feel.clack();
    else feel.bead();
  }

  function done() {
    if (run.over) return;
    const short = best(items, capacity) - worth(items, bag);
    // Short of the best: the items of the best bag stay lit and the rest go dim.
    if (short > 0) setShown(bestBag(items, capacity));
    run.solve(short);
  }

  return (
    <div className="pk pk--hand" style={{ '--cap': capacity, '--shelves': shelves } as CSSProperties}>
      <Readout value={worth(items, bag)} label="value in the bag" />

      <div className="pk__stage">
        {Array.from({ length: shelves }, (_, r) => (
          <i key={r} className="pk__rod" style={{ '--row': r } as CSSProperties} />
        ))}
        <p className="pk__load t-label" data-over={refused !== null ? '' : undefined}>
          <span>bag</span>
          <span>
            {used} of {capacity} kg
          </span>
        </p>
        <i className="pk__rod pk__rod--bag">
          {Array.from({ length: capacity + 1 }, (_, c) => (
            <i key={c} style={{ '--x': c } as CSSProperties} />
          ))}
        </i>
        {items.map((item, i) => {
          const at = bag.indexOf(i);
          const x = at < 0 ? homes[i].x : load(items, bag.slice(0, at));
          return (
            <button
              key={i}
              type="button"
              className="bead pk__pill"
              data-t=""
              data-in={at >= 0 ? '' : undefined}
              data-no={refused === i ? '' : undefined}
              data-state={shown && !shown.includes(i) ? 'dim' : undefined}
              style={{ '--t': t(item), '--x': x, '--row': at < 0 ? homes[i].row : shelves, '--w': item.weight } as CSSProperties}
              onClick={() => tap(i)}
              aria-label={`Value ${item.value}, ${item.weight} kg, ${at >= 0 ? 'in the bag' : 'on the shelf'}`}
            >
              {Array.from({ length: item.weight - 1 }, (_, j) => (
                <i key={j} className="pk__notch" style={{ '--j': j + 1 } as CSSProperties} />
              ))}
              <span>{item.value}</span>
            </button>
          );
        })}
      </div>

      <Press kind="hue" onClick={done} disabled={run.over}>
        This is the best I can do
      </Press>
    </div>
  );
}

function Table({ setup }: { setup: Setup }) {
  const { items, capacity } = setup;
  const run = useRun();
  const top = useMemo(() => best(items, capacity), [items, capacity]);
  const t = useMemo(() => ramp(items), [items]);
  const [known, setKnown] = useState(() => blank(items, capacity));
  const [held, setHeld] = useState<Cell | null>(null);
  const [got, setGot] = useState<Got>(NOTHING);
  const [wrong, setWrong] = useState<Cell | null>(null);

  const from = held ? sources(items, held[0], held[1]) : null;
  const item = held ? items[held[0] - 1] : null;

  function tap(r: number, c: number) {
    if (run.over) return;
    if (known[r][c] === null) {
      if (!ready(items, known, r, c)) {
        feel.thud();
        return;
      }
      setHeld(same(held, r, c) ? null : [r, c]);
      setGot(NOTHING);
      feel.bead();
      return;
    }
    if (!held) return;
    const chosen = choose(items, known, held[0], held[1], got, r, c);
    if (chosen.result === 'again') return;
    if (chosen.result === 'wrong') {
      run.spend();
      feel.thud();
      setWrong([r, c]);
      setTimeout(() => setWrong(null), 520);
      return;
    }
    setGot(chosen.got);
    if (chosen.result === 'more') {
      feel.bead();
      return;
    }
    run.spend();
    setKnown(chosen.known);
    feel.bead(Math.round((8 * chosen.known[held[0]][held[1]]!) / Math.max(1, top)), 9);
    if (full(chosen.known)) {
      setHeld(null);
      setTimeout(() => run.solve(), 800);
    } else setHeld(nextReady(items, chosen.known, held[0], held[1]));
  }

  // What the held cell has been given so far: the value if the item is skipped, and if it is taken.
  const skipValue = held && got.skip ? known[from!.skip[0]][from!.skip[1]] : null;
  const takeValue = held && got.take && from!.take ? known[from!.take[0]][from!.take[1]] : null;

  return (
    <div className="pk pk--table" style={{ '--cols': capacity + 2, '--rows': items.length + 1 } as CSSProperties}>
      <Readout value={most(known)} label="best value so far" />

      <div className="pk__table">
        <span className="pk__unit t-label" style={{ gridRow: 1, gridColumn: 1 }}>
          kg
        </span>
        {Array.from({ length: capacity + 1 }, (_, c) => (
          <span key={`c${c}`} className="pk__cap t-label" data-on={held?.[1] === c ? '' : undefined} style={{ gridRow: 1, gridColumn: c + 2 }}>
            {c}
          </span>
        ))}
        <span className="pk__none t-label" style={{ gridRow: 2, gridColumn: 1 }}>
          none
        </span>
        {items.map((it, k) => (
          <span key={`i${k}`} className="pk__item" data-on={held?.[0] === k + 1 ? '' : undefined} style={{ gridRow: k + 3, gridColumn: 1 }}>
            <span className="bead" data-t="" style={{ '--t': t(it) } as CSSProperties}>
              {it.value}
            </span>
            <span className="t-label">{it.weight} kg</span>
          </span>
        ))}
        {known.flatMap((row, r) =>
          row.map((value, c) => {
            const edge = r === 0 || c === 0;
            const isGot = from !== null && ((got.skip && same(from.skip, r, c)) || (got.take && same(from.take, r, c)));
            return (
              <button
                key={`${r},${c}`}
                type="button"
                className="bead pk__cell"
                data-at={`${r},${c}`}
                data-t=""
                data-s={value !== null ? 'known' : ready(items, known, r, c) ? 'ready' : 'seat'}
                data-state={edge ? 'dim' : undefined}
                data-held={same(held, r, c) ? '' : undefined}
                data-got={isGot ? '' : undefined}
                data-wrong={same(wrong, r, c) ? '' : undefined}
                style={{ gridRow: r + 2, gridColumn: c + 2, '--t': value === null ? 0 : value / Math.max(1, top) } as CSSProperties}
                onClick={() => tap(r, c)}
                aria-label={`${r === 0 ? 'No items' : `First ${r} items`}, ${c} kg: ${value ?? 'empty'}`}
              >
                {value}
              </button>
            );
          }),
        )}
      </div>

      <p className="pk__status t-label">
        {held && item ? (
          <>
            <span>skip {skipValue ?? '?'}</span>
            {from!.take ? (
              <span>
                take {takeValue ?? '?'} + {item.value}
                {takeValue !== null ? ` = ${takeValue + item.value}` : ''}
              </span>
            ) : (
              <span>{item.weight} kg does not fit</span>
            )}
          </>
        ) : (
          ' '
        )}
      </p>
    </div>
  );
}

// The obvious one, the board. A day: the meetings are long beads on rods, from when they start to when they
// end; a tap keeps one, and every meeting that clashes with a kept one goes dim. Coins: a tap adds a coin to
// the pile, a tap on the pile takes it back. The player says when the answer is the best.

import { createElement, Fragment, useMemo, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { add, clashes, fewestCoins, fits, follow, most, rows, sum, toggle } from './logic.ts';

css('games/obvious/obvious.css');

type DaySetup = Extract<Setup, { kind: 'day' }>;
type CoinSetup = Extract<Setup, { kind: 'coins' }>;

/** The day runs from 9:00 in half hours. */
const SLOTS = 16;
const clock = (slot: number) => `${9 + Math.floor(slot / 2)}:${slot % 2 ? '30' : '00'}`;

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.kind === 'day' ? <Day setup={level.setup} /> : <Coins setup={level.setup} />;
}

function Day({ setup }: { setup: DaySetup }) {
  const { meetings } = setup;
  const run = useRun();
  const lanes = useMemo(() => rows(meetings), [meetings]);
  const depth = Math.max(...lanes) + 1;
  const [kept, setKept] = useState<number[]>([]);
  /** A refused tap: the meeting, and the kept ones it clashes with. */
  const [refused, setRefused] = useState<{ bar: number; by: number[] } | null>(null);
  /** Once the player has called it: the day that "ends earliest" keeps. */
  const [shown, setShown] = useState<number[] | null>(null);

  function tap(i: number) {
    if (run.over) return;
    const next = toggle(meetings, kept, i);
    if (!next.ok) {
      feel.thud();
      setRefused({ bar: i, by: clashes(meetings, i).filter((j) => kept.includes(j)) });
      setTimeout(() => setRefused(null), 520);
      return;
    }
    setKept(next.kept);
    if (next.kept.length > kept.length) feel.bead(next.kept.length, meetings.length);
    else feel.bead();
  }

  function done() {
    if (run.over) return;
    const short = most(meetings) - kept.length;
    // Short of the most: the day that "ends earliest" keeps is shown, by its grooves.
    if (short > 0) setShown(follow(meetings, 'end'));
    run.solve(short);
  }

  return (
    <div className="ob" style={{ '--lanes': depth } as CSSProperties}>
      <Readout value={kept.length} label={kept.length === 1 ? 'meeting kept' : 'meetings kept'} />

      <div className="ob__day">
        {Array.from({ length: depth }, (_, lane) => (
          <i key={lane} className="ob__rod" style={{ '--lane': lane } as CSSProperties} />
        ))}
        {meetings.map((m, i) => {
          const on = kept.includes(i);
          return (
            <button
              key={i}
              type="button"
              className="bead ob__bar"
              data-bar={i}
              data-s={on ? 'kept' : !run.over && fits(meetings, kept, i) ? 'free' : 'out'}
              data-no={refused?.bar === i ? '' : undefined}
              data-by={refused?.by.includes(i) ? '' : undefined}
              data-best={shown?.includes(i) ? '' : undefined}
              style={{ '--from': m.start, '--len': m.end - m.start, '--lane': lanes[i] } as CSSProperties}
              onClick={() => tap(i)}
              aria-label={`${clock(m.start)} to ${clock(m.end)}, ${on ? 'kept' : 'not kept'}`}
            />
          );
        })}
        <div className="ob__hours t-label" aria-hidden>
          {Array.from({ length: SLOTS / 2 + 1 }, (_, h) => (
            <span key={h} style={{ '--from': h * 2 } as CSSProperties}>
              {9 + h}
            </span>
          ))}
        </div>
      </div>

      <Press kind="hue" onClick={done} disabled={run.over}>
        This is the most
      </Press>
    </div>
  );
}

function Coins({ setup }: { setup: CoinSetup }) {
  const { coins, amount } = setup;
  const run = useRun();
  /** The coins put down, in order. Each keeps an id so that the pile closes up when one is taken back. */
  const [pile, setPile] = useState<{ id: number; coin: number }[]>([]);
  const [over, setOver] = useState(false);
  const values = pile.map((p) => p.coin);
  const total = sum(values);
  const size = (coin: number) => 0.62 + (0.38 * (coins.length - 1 - coins.indexOf(coin))) / Math.max(1, coins.length - 1);
  const t = (coin: number) => (coins.length - 1 - coins.indexOf(coin)) / Math.max(1, coins.length - 1);

  function put(coin: number) {
    if (run.over) return;
    if (add(values, coin, amount) === values) {
      feel.thud();
      setOver(true);
      setTimeout(() => setOver(false), 420);
      return;
    }
    setPile([...pile, { id: (pile.at(-1)?.id ?? 0) + 1, coin }]);
    feel.bead(coins.length - 1 - coins.indexOf(coin), coins.length);
  }

  function back(id: number) {
    if (run.over) return;
    setPile(pile.filter((p) => p.id !== id));
    feel.bead();
  }

  function done() {
    if (run.over || total !== amount) return;
    run.solve(pile.length - fewestCoins(coins, amount));
  }

  return (
    <div className="ob ob--coins">
      <Readout value={pile.length} label={pile.length === 1 ? 'coin used' : 'coins used'} />

      <div className="ob__till">
        <div className="ob__pile" style={{ '--n': Math.max(1, pile.length) } as CSSProperties}>
          {pile.map(({ id, coin }, i) => (
            <button key={id} type="button" className="bead ob__coin" data-t="" style={{ '--t': t(coin), '--size': size(coin), '--i': i } as CSSProperties} onClick={() => back(id)} aria-label={`Take back a ${coin}`}>
              {coin}
            </button>
          ))}
        </div>
        <p className="ob__total" data-over={over ? '' : undefined} data-hit={total === amount ? '' : undefined}>
          <span className="t-figure">{total}</span>
          <span className="t-label">of {amount}</span>
        </p>
        <div className="ob__purse">
          {coins.map((coin) => (
            <button key={coin} type="button" className="bead ob__coin" data-t="" data-state={total + coin > amount ? 'dim' : undefined} style={{ '--t': t(coin), '--size': size(coin) } as CSSProperties} onClick={() => put(coin)} aria-label={`Add a ${coin}`}>
              {coin}
            </button>
          ))}
        </div>
      </div>

      <Press kind="hue" onClick={done} disabled={run.over || total !== amount}>
        This is the fewest
      </Press>
    </div>
  );
}

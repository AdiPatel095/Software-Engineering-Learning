// Nines, the board: the request path is a rod and every part is a bead on it. Under each part is an empty
// seat for a second copy: tap the part to fill it or empty it. The figure is the availability of the whole
// path, and under it what that comes to in downtime a year. It can be shipped only once it meets the target.

import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { availability, cheapest, downtime, percent, priceOf, reaches, SCALE, spent, stage } from './logic.ts';

css('games/nines/nines.css');

/** A place on the sunset ramp for a part: the weakest pale, four nines deep. */
const shade = (down: number) => Math.max(0, Math.min(1, 1 - Math.log10(down / 10) / 2));

export default function Board({ level }: BoardProps<Setup>) {
  const path = level.setup;
  const run = useRun();
  const [doubled, setDoubled] = useState(() => path.parts.map(() => false));
  const shipped = useRef(false);
  const least = useMemo(() => cheapest(path).cost, [path]);

  const a = availability(path, doubled);
  const met = reaches(path, doubled);
  const beads = spent(path, doubled);
  const target = 1 - path.target / SCALE;

  function toggle(i: number) {
    if (run.over || shipped.current) return;
    const next = doubled.map((on, k) => (k === i ? !on : on));
    setDoubled(next);
    if (next[i]) feel.clack();
    else feel.bead();
  }

  function ship() {
    if (run.over || shipped.current) return;
    if (!met) {
      feel.thud();
      return;
    }
    shipped.current = true;
    feel.run(path.parts.length);
    setTimeout(() => run.solve(beads - least), 700);
  }

  return (
    <div className="nn" style={{ '--n': path.parts.length } as CSSProperties}>
      <div className="nn__top">
        <Readout value={Math.floor(a * 10_000 + 1e-7)} format={(v) => `${(v / 100).toFixed(2)}%`} label={`available: ${downtime(a)} down a year`} />
        <p className="nn__target" data-met={met ? '' : undefined}>
          <span className="t-label">target</span> <b className="t-figure">{percent(target)}</b> <span className="t-label">{downtime(target)} down a year at most</span>
        </p>
      </div>

      <div className="nn__path">
        {path.parts.map((part, i) => {
          const on = doubled[i];
          return (
            <button key={part.name} type="button" className="nn__part" data-on={on ? '' : undefined} onClick={() => toggle(i)} aria-label={`${part.name}, ${percent(1 - part.down / SCALE)}: ${on ? 'take the second copy away' : `run a second copy for ${priceOf(path, i)} beads`}`}>
              <span className="nn__name t-label">{part.name}</span>
              <span className="nn__beads">
                {path.failover && on && <i className="bead nn__switch" />}
                <i className="bead" data-t="" style={{ '--t': shade(part.down) } as CSSProperties} />
                <i className="bead nn__copy" data-t={on ? '' : undefined} data-state={on ? undefined : 'seat'} style={{ '--t': shade(part.down) } as CSSProperties} />
              </span>
              <span className="nn__up t-figure">{percent(stage(path, i, on), 4)}</span>
              <span className="nn__price" aria-hidden>
                {Array.from({ length: priceOf(path, i) }, (_, k) => (
                  <i key={k} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="nn__foot">
        <p className="nn__spent">
          <b className="t-figure">{beads}</b> <span className="t-label">{beads === 1 ? 'bead spent' : 'beads spent'}</span>
        </p>
        <Press kind="hue" onClick={ship} disabled={!met}>Ship it</Press>
      </div>
    </div>
  );
}

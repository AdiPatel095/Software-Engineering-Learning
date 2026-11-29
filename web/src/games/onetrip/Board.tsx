// One trip, the board.
//   fetch: the page to show, as a rod for each order: the order, a seat for its customer and seats for its
//          line items. Empty seats are what is still missing. The first trip gets the orders, alone or with
//          more joined on; after it, tap seats to pick what a trip should bring and send it.
//   pool:  the connections as three seats, the line waiting for them, the requests that are away on their
//          outside call. A pick says what a request does with its connection during that call; the press
//          runs a turn.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { TRIP, drained, getCustomers, getItems, getOrders, open, openPool, shown, tick, waiting, type Fetch, type Job, type Pooled, type Setup } from './logic.ts';

css('games/onetrip/onetrip.css');

/** Timers that die with the board, so a run that was restarted is never finished by the one before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'fetch' ? <Fetcher setup={level.setup} /> : <PoolBoard setup={level.setup} />;
}

// ---------- fetch ----------

type Kind = 'customers' | 'items';

function Fetcher({ setup }: { setup: Fetch }) {
  const game = useRun();
  const later = useLater();
  const [page, setPage] = useState(() => open(setup));
  /** What the first trip joins on. */
  const [join, setJoin] = useState({ customers: false, items: false });
  /** The seats picked for the next trip: all of one kind. */
  const [picked, setPicked] = useState<{ kind: Kind; orders: number[] } | null>(null);
  const orders = Array.from({ length: setup.orders }, (_, k) => k);
  const missing = (kind: Kind) => orders.filter((k) => !page[kind][k]);

  function go(next: typeof page) {
    if (game.over || next === page) return;
    game.spend(next.ticks - page.ticks);
    if (next.rows > 1) feel.run(Math.min(8, next.rows));
    else feel.clack();
    setPage(next);
    setPicked(null);
    if (shown(next)) later(1000, () => game.solve());
  }

  function pick(kind: Kind, k: number) {
    if (game.over || !page.orders || page[kind][k]) return;
    const had = picked?.kind === kind ? picked.orders : [];
    const now = had.includes(k) ? had.filter((x) => x !== k) : [...had, k];
    feel.bead(k, setup.orders);
    setPicked(now.length ? { kind, orders: now } : null);
  }

  function all(kind: Kind) {
    if (game.over) return;
    feel.bead();
    setPicked({ kind, orders: missing(kind) });
  }

  const n = picked?.orders.length ?? 0;
  const first = join.customers && join.items ? 'Get orders with both' : join.customers ? 'Get orders with customers' : join.items ? 'Get orders with line items' : 'Get the orders';
  const send = !picked
    ? 'Tap what is missing'
    : picked.kind === 'customers'
      ? n === 1
        ? 'Get this customer'
        : `Get ${n} customers in one trip`
      : n === 1
        ? "Get this order's line items"
        : `Get line items for ${n} orders`;

  return (
    <div className="ot" data-many={setup.orders > 8 ? '' : undefined} data-items={setup.items ? '' : undefined}>
      <Readout value={page.trips} label={page.trips === 1 ? 'trip to the database' : 'trips to the database'} />

      <div className="ot__page">
        {orders.map((k) => (
          <div key={k} className="ot__order">
            <span className="bead ot__bead" data-state={page.orders ? undefined : 'seat'} data-t={page.orders ? '' : undefined} style={{ '--t': k / Math.max(1, setup.orders - 1) } as CSSProperties}>
              {k + 1}
            </span>
            <button type="button" className="ot__seat" disabled={!page.orders || page.customers[k]} onClick={() => pick('customers', k)} aria-label={`The customer of order ${k + 1}${page.customers[k] ? '' : ', missing'}`}>
              <span className="bead ot__bead" data-state={page.customers[k] ? undefined : 'seat'} data-held={picked?.kind === 'customers' && picked.orders.includes(k) ? '' : undefined} />
            </button>
            {setup.items && (
              <button type="button" className="ot__seat ot__seat--items" disabled={!page.orders || page.items[k]} data-held={picked?.kind === 'items' && picked.orders.includes(k) ? '' : undefined} onClick={() => pick('items', k)} aria-label={`The line items of order ${k + 1}${page.items[k] ? '' : ', missing'}`}>
                {Array.from({ length: setup.items[k] }, (_, i) => (
                  <span key={i} className="bead ot__item" data-state={page.items[k] ? 'unknown' : 'seat'} />
                ))}
              </button>
            )}
          </div>
        ))}
      </div>

      <p className="ot__said" aria-live="polite">
        {page.trips ? `${TRIP} for the trip, ${page.rows} for ${page.rows === 1 ? 'its row' : `its ${page.rows} rows`}` : `${TRIP} ticks a trip, 1 a row`}
      </p>

      {page.orders ? (
        <div className="ot__keys">
          <div className="ot__chips">
            {missing('customers').length > 0 && (
              <Press kind="quiet" size="small" onClick={() => all('customers')}>
                All customers
              </Press>
            )}
            {missing('items').length > 0 && (
              <Press kind="quiet" size="small" onClick={() => all('items')}>
                All line items
              </Press>
            )}
          </div>
          <Press kind="hue" disabled={!picked} onClick={() => picked && go(picked.kind === 'customers' ? getCustomers(page, picked.orders) : getItems(page, picked.orders))}>
            {send}
          </Press>
        </div>
      ) : (
        <div className="ot__keys">
          <div className="ot__chips">
            <Press kind="quiet" size="small" className="ot__chip" aria-pressed={join.customers} onClick={() => setJoin({ ...join, customers: !join.customers })}>
              with customers
            </Press>
            {setup.items && (
              <Press kind="quiet" size="small" className="ot__chip" aria-pressed={join.items} onClick={() => setJoin({ ...join, items: !join.items })}>
                with line items
              </Press>
            )}
          </div>
          <Press kind="hue" onClick={() => go(getOrders(page, join.customers, join.items))}>
            {first}
          </Press>
        </div>
      )}
    </div>
  );
}

// ---------- pool ----------

type Answer = 'kept' | 'given';

function PoolBoard({ setup }: { setup: Pooled }) {
  const game = useRun();
  const later = useLater();
  const [pool, setPool] = useState(() => openPool(setup));
  const [answer, setAnswer] = useState<Answer>('kept');

  function turn() {
    if (game.over || drained(pool)) return;
    const next = tick(pool, answer === 'kept');
    const paid = next.ticks - pool.ticks;
    if (paid) {
      game.spend(paid);
      feel.thud();
    } else feel.clack();
    setPool(next);
    if (drained(next)) later(1000, () => game.solve());
  }

  const bead = (j: Job, state?: 'dim' | 'unknown') => (
    <span key={j.id} className="bead ot__job" data-t={state ? undefined : ''} data-state={state} data-slow={j.slow ? '' : undefined} style={{ '--t': j.slow ? 1 : 0.12 } as CSSProperties}>
      {j.id + 1}
    </span>
  );
  const seats = Array.from({ length: pool.size }, (_, c) => pool.jobs.find((j) => j.holds && j.conn === c));
  const line = pool.jobs.filter((j) => j.where === 'waiting').sort((a, b) => a.since - b.since || a.id - b.id);
  const away = pool.jobs.filter((j) => j.where === 'outside');
  const coming = pool.jobs.filter((j) => j.where === 'coming');
  const done = pool.jobs.filter((j) => j.where === 'done');

  return (
    <div className="ot ot--pool">
      <Readout value={waiting(pool)} label={waiting(pool) === 1 ? 'request waiting for a connection' : 'requests waiting for a connection'} />

      <div className="ot__lanes">
        <p className="t-label">to come</p>
        <div className="ot__lane">
          {coming.map((j, i) => (
            <span key={j.id} className="bead ot__job ot__soon" data-t="" data-gap={i > 0 && coming[i - 1].at !== j.at ? '' : undefined} style={{ '--t': j.slow ? 1 : 0.12 } as CSSProperties}>
              {j.id + 1}
            </span>
          ))}
        </div>
        <p className="t-label">waiting</p>
        <div className="ot__lane">{line.map((j) => bead(j))}</div>
        <p className="t-label">connections</p>
        <div className="ot__lane ot__lane--pool">
          {seats.map((j, c) => (
            <span key={c} className="ot__conn">
              <span className="bead ot__job" data-state="seat" />
              {/* A connection kept by a request that is away on its call does nothing: the seat is taken, and empty. */}
              {j && (j.where === 'outside' ? <span className="bead ot__job ot__kept">{j.id + 1}</span> : bead(j))}
            </span>
          ))}
        </div>
        <p className="t-label">outside call</p>
        <div className="ot__lane">{away.map((j) => bead(j, 'unknown'))}</div>
        <p className="t-label">done</p>
        <div className="ot__lane">{done.map((j) => bead(j, 'dim'))}</div>
      </div>

      <div className="ot__keys">
        <div className="ot__pick">
          <Pick
            label="What a request does with its connection during the outside call"
            options={[
              { id: 'kept', label: 'keep the connection' },
              { id: 'given', label: 'give it back first' },
            ]}
            value={answer}
            onChange={(a) => {
              if (game.over) return;
              feel.bead();
              setAnswer(a);
            }}
          />
        </div>
        <Press kind="hue" disabled={drained(pool)} onClick={turn}>
          Run turn {pool.turn + 1}
        </Press>
      </div>
    </div>
  );
}

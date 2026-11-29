// Type a URL, the board. A walk is played on a frame of four rods: your machine and the name system up the
// left and along the top, the road to the site along the bottom, the site up the right. The bead is the
// request and rides the rods to the place you tap. Six images are played on connections drawn as rods: tap
// a connection to put the next image on it, then let a round trip pass.

import { Glide } from '../../ui/motion.ts';
import { css } from '../../ui/css.ts';
import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';

import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { IMAGES, arrived, been, canGo, canOpen, canPut, fetched, go, open, put, startFetch, startWalk, stopped, tap, type Place, type Setup } from './logic.ts';

css('games/hops/hops.css');

/** Timers that die with the board, so a run that was restarted is never finished by the one before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (ms: number, f: () => void) => {
    timers.current.push(setTimeout(f, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.kind === 'walk' ? <Walker visit={level.setup.visit} /> : <Fetcher streams={level.setup.streams} />;
}

// ---------- the walk ----------

type Spot = Place | 'browser';
/** The rods as one line, from the far end of the name system round to the far end of the site. */
const LINE: Spot[] = ['ns', 'tld', 'root', 'resolver', 'cache', 'browser', 'tcp', 'tls', 'lb', 'web', 'app', 'db'];
const HOME = LINE.indexOf('browser');
const SPOTS: Record<Spot, { c: number; r: number; label: string }> = {
  root: { c: 0, r: 0, label: 'root' },
  tld: { c: 1, r: 0, label: '.com' },
  ns: { c: 2, r: 0, label: 'name server' },
  db: { c: 3, r: 0, label: 'database' },
  resolver: { c: 0, r: 1, label: 'resolver' },
  app: { c: 3, r: 1, label: 'app' },
  cache: { c: 0, r: 2, label: 'browser cache' },
  web: { c: 3, r: 2, label: 'web server' },
  browser: { c: 0, r: 3, label: 'browser' },
  tcp: { c: 1, r: 3, label: 'TCP handshake' },
  tls: { c: 2, r: 3, label: 'TLS handshake' },
  lb: { c: 3, r: 3, label: 'load balancer' },
};
const at = (spot: Spot) => ({ '--c': SPOTS[spot].c, '--r': SPOTS[spot].r }) as CSSProperties;

function Walker({ visit }: { visit: 'first' | 'again' | 'badname' }) {
  const run = useRun();
  const later = useLater();
  const [s, setS] = useState(() => startWalk(visit));
  /** Where the bead is on the line of rods. */
  const [pos, setPos] = useState(HOME);
  const [busy, setBusy] = useState(false);
  /** Said once the page is back. */
  const [end, setEnd] = useState('');
  const [refused, setRefused] = useState<Place | null>(null);

  /** Ride the rods to a spot, one seat at a time. */
  function ride(from: number, to: number, then: () => void) {
    if (from === to || still()) {
      setPos(to);
      then();
      return;
    }
    const next = from + Math.sign(to - from);
    setPos(next);
    feel.bead(next, LINE.length);
    later(105, () => ride(next, to, then));
  }

  function choose(place: Place) {
    if (run.over || busy || arrived(s)) return;
    const next = tap(s, place);
    run.spend();
    setS(next);
    if (!next.ok) {
      feel.thud();
      setRefused(place);
      later(520, () => setRefused(null));
      return;
    }
    setBusy(true);
    ride(pos, LINE.indexOf(place), () => {
      feel.clack();
      if (stopped(next)) later(1000, () => run.solve());
      else if (arrived(next)) {
        // The answer goes back the way the request came.
        later(520, () =>
          ride(LINE.indexOf(place), HOME, () => {
            setEnd('200 OK, the page is back');
            later(900, () => run.solve());
          }),
        );
      } else if (place === 'ns') later(480, () => ride(LINE.indexOf(place), HOME, () => setBusy(false)));
      else setBusy(false);
    });
  }

  const dead = stopped(s);
  return (
    <div className="hp">
      <div className="hp__map">
        <i className="hp__rod hp__rod--left" />
        <i className="hp__rod hp__rod--top" />
        <i className="hp__rod hp__rod--bottom" />
        <i className="hp__rod hp__rod--right" />

        <div className="hp__mid">
          <Readout value={s.trips} label={s.trips === 1 ? 'round trip so far' : 'round trips so far'} />
          <p className="hp__said" data-wrong={s.ok && !dead ? undefined : ''} aria-live="polite">
            {end || s.said}
          </p>
        </div>

        <span className="hp__spot" style={at('browser')}>
          <span className="bead" data-state="seat" />
          <span className="t-label">browser</span>
        </span>
        {(Object.keys(SPOTS) as Spot[]).map(
          (spot) =>
            spot !== 'browser' && (
              <button key={spot} type="button" className="hp__spot" data-place={spot} data-refused={refused === spot ? '' : undefined} style={at(spot)} onClick={() => choose(spot)}>
                <span className="bead" data-state={been(s, spot) ? 'dim' : 'seat'} />
                <span className="t-label">{SPOTS[spot].label}</span>
              </button>
            ),
        )}

        <span className="bead hp__you" data-state={dead ? 'hot' : undefined} style={at(LINE[pos])} />
      </div>
    </div>
  );
}

// ---------- six images ----------

const SHAKING = ['open', 'TLS handshake', 'TCP handshake'];
const spring = { stiffness: 460, damping: 32 };

function Fetcher({ streams }: { streams: number }) {
  const run = useRun();
  const later = useLater();
  const [s, setS] = useState(() => startFetch(streams));
  const [note, setNote] = useState('');
  const images = Array.from({ length: IMAGES }, (_, i) => i + 1);

  /** An image is one bead wherever it is: waiting in its seat, riding a connection, back in its seat. */
  const bead = (image: number, back: boolean) => (
    <Glide
      as="span"
      key={image}
      id={`hp-image-${image}`}
      spring={spring}
      className="bead hp__image"
      data-t={back ? '' : undefined}
      data-state={back ? undefined : 'unknown'}
      style={{ '--t': (image - 1) / (IMAGES - 1) } as CSSProperties}
    >
      {image}
    </Glide>
  );

  function load(c: number) {
    if (run.over || fetched(s)) return;
    if (!canPut(s, c)) {
      const k = s.conns[c];
      setNote(!s.waiting.length ? 'every image is on its way' : k.shaking ? 'still shaking hands' : streams === 1 ? 'one request at a time here' : 'this connection is full');
      feel.thud();
      return;
    }
    feel.bead(s.waiting[0] - 1, IMAGES);
    setNote('');
    setS(put(s, c));
  }

  function wait() {
    if (run.over || !canGo(s)) return;
    const next = go(s);
    run.spend();
    setNote('');
    setS(next);
    const came = next.back.length - s.back.length;
    if (came > 1) feel.run(came);
    else feel.clack();
    if (fetched(next)) later(1000, () => run.solve());
  }

  return (
    <div className="hp hp--fetch">
      <Readout value={s.back.length} label={s.back.length === 1 ? 'image back' : 'images back'} />

      <div className="hp__page">
        {images.map((image) => (
          <span key={image} className="hp__seat">
            <span className="bead" data-state="seat" />
            {s.back.includes(image) ? bead(image, true) : s.waiting.includes(image) ? bead(image, false) : null}
          </span>
        ))}
      </div>

      <div className="hp__conns">
        {s.conns.map((k, c) => (
          <div key={c} className="hp__conn" data-shaking={k.shaking ? '' : undefined}>
            <button type="button" className="hp__lane" onClick={() => load(c)} aria-label={`Connection ${c + 1}, ${SHAKING[k.shaking]}: put the next image on it`} />
            <span className="t-label hp__state">{SHAKING[k.shaking]}</span>
            {k.load.map((image) => bead(image, false))}
          </div>
        ))}
      </div>

      <p className="hp__said hp__said--low" data-wrong="" aria-live="polite">
        {note}
      </p>

      <div className="hp__keys">
        <Press kind="quiet" onClick={() => !run.over && setS(open(s))} disabled={!canOpen(s)}>
          Open a connection
        </Press>
        <Press kind="hue" onClick={wait} disabled={!canGo(s)}>
          Wait one round trip
        </Press>
      </div>
    </div>
  );
}

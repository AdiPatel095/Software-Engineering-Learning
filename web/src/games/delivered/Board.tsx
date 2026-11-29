// Delivered, the board. A walk level is six places on a grid of two rows, the sender joined to the chat
// server by a rod; tap the place the message goes next. A choice level shows the phone (or the group) and
// two presses.

import { createElement, Fragment, useEffect, useRef, useState } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Bead, Tally } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { CHOICES, choiceFigure, LINE, NAME, note, PLACES, ROUTES, shown, startWalk, tapPlace, walked, type ChoiceId, type ChoiceLevel, type Place, type WalkLevel } from './logic.ts';

css('games/delivered/delivered.css');

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  return setup.kind === 'walk' ? <WalkBoard level={setup.level} /> : <ChoiceBoard level={setup.level} />;
}

function WalkBoard({ level }: { level: WalkLevel }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const route = ROUTES[level];
  const [s, setS] = useState(() => startWalk(level));
  const [status, setStatus] = useState('');
  const [refused, setRefused] = useState<{ place: Place; n: number } | null>(null);
  const taps = useRef(0);

  const over = run.over || walked(route, s);

  function tap(p: Place) {
    if (over) return;
    const r = tapPlace(route, s, p);
    setS(r.state);
    setStatus(LINE[p]);
    if (!r.right) {
      run.spend();
      feel.thud();
      const n = ++taps.current;
      setRefused({ place: p, n });
      later(600, () => setRefused((x) => (x?.n === n ? null : x)));
      return;
    }
    feel.bead(r.state.done - 1, route.length);
    if (walked(route, r.state)) later(1000, () => runNow.current.solve());
  }

  const value = shown(level, route, s);
  return (
    <div className="delivered">
      <div className="delivered__head">
        <Readout value={value} label="shown on the phone" />
        <p className="delivered__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="delivered__stage">
        <div className="delivered__map">
          <span className="delivered__sender">
            <span className="t-label">{level === 'back' ? 'phone, up to 41' : 'sender'}</span>
            <Bead d={1.75} state={s.at === 'sender' ? undefined : 'seat'} held={s.at === 'sender'} label={level === 'back' ? 'the phone, up to 41' : 'the sender'} />
            <i className="delivered__link" />
          </span>
          {PLACES.map((p) => {
            const visited = s.visited.includes(p);
            const hot = refused?.place === p;
            const line2 = note(level, route, s, p);
            return (
              <button
                key={p}
                type="button"
                className="delivered__spot"
                data-place={p}
                data-refused={hot ? '' : undefined}
                style={{ gridRow: 2 + Math.floor(PLACES.indexOf(p) / 3), gridColumn: 1 + (PLACES.indexOf(p) % 3) }}
                aria-label={`${NAME[p]}${s.at === p ? ', holds the message' : ''}${line2 ? `, ${line2}` : ''}`}
                disabled={run.over}
                onClick={() => tap(p)}
              >
                <Bead d={3} state={hot ? 'hot' : visited ? undefined : 'seat'} held={s.at === p} />
                <span className="t-label delivered__name">{NAME[p]}</span>
                <span className="t-label delivered__note">{line2}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="delivered__actions" />
    </div>
  );
}

function ChoiceBoard({ level }: { level: ChoiceLevel }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [pressed, setPressed] = useState<ChoiceId | null>(null);
  const [marked, setMarked] = useState<Partial<Record<ChoiceId, 'right' | 'wrong'>>>({});
  const [status, setStatus] = useState('');
  const ended = useRef(false);

  function press(id: ChoiceId) {
    if (run.over || ended.current || marked[id]) return;
    const c = CHOICES[level].find((x) => x.id === id)!;
    setPressed(id);
    setStatus(c.status);
    setMarked((m) => ({ ...m, [id]: c.right ? 'right' : 'wrong' }));
    if (!c.right) {
      run.spend(c.cost);
      feel.thud();
      return;
    }
    ended.current = true;
    feel.clack();
    later(1000, () => runNow.current.solve());
  }

  const value = choiceFigure(level, pressed);
  return (
    <div className="delivered">
      <div className="delivered__head">
        <Readout value={value} label={level === 'lostack' ? 'shown on the phone' : 'writes'} />
        <p className="delivered__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="delivered__stage">
        {level === 'lostack' ? (
          <span className="delivered__phone">
            <Bead d={3} state={value > 1 ? 'hot' : undefined} label={`the phone: 42 shown ${value === 1 ? 'once' : `${value} times`}`}>{value}</Bead>
            <span className="t-label">phone</span>
          </span>
        ) : (
          <span className="delivered__group">
            <Tally total={20} count={pressed === 'copy' ? 20 : 0} label="200 members" />
            <span className="t-label">200 members</span>
          </span>
        )}
      </div>

      <div className="delivered__actions delivered__actions--stack">
        {CHOICES[level].map((c) => (
          <button
            key={c.id}
            type="button"
            className="delivered__row"
            data-choice={c.id}
            data-result={marked[c.id]}
            disabled={run.over || ended.current || !!marked[c.id]}
            onClick={() => press(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

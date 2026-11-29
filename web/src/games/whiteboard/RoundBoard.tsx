// The board both round games use: the beads still to place, the steps of the round with their beads and the
// notes each can earn, an offer when the level has one, and two presses. Plus and minus move a bead of five
// minutes between the pool and a step; "Run the round" plays the plan step by step and fills each step's
// dots; "Keep this plan" ends the run, scored by how many notes it fell short of the best plan.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { useRun } from '../kit/run.tsx';
import { best, dots, line, score, type RoundLevel, type Scored } from './round.ts';

css('games/whiteboard/round.css');

type Ran = { scored: Scored; dots: { earned: number; lost: number }[] };

export function RoundBoard({ level }: { level: RoundLevel }) {
  const run = useRun();
  const n = level.phases.length;
  const top = useMemo(() => best(level).total, [level]);

  const [units, setUnits] = useState<number[]>(() => level.phases.map(() => 0));
  const [offer, setOffer] = useState(false);
  const [ran, setRan] = useState<Ran | null>(null);
  /** How many steps of the last run have been played out. */
  const [shown, setShown] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const placed = units.reduce((a, b) => a + b, 0);
  const pool = level.units - placed;
  const playing = ran !== null && shown < n;
  const finished = ran !== null && shown >= n;

  /** Finishes a run that is still playing out. True when it did, so the press that asked is used up. */
  function finish(): boolean {
    if (!playing) return false;
    clear();
    setShown(n);
    setSelected(null);
    return true;
  }

  function change(next: number[], nextOffer = offer) {
    setUnits(next);
    setOffer(nextOffer);
    setRan(null);
    setShown(0);
  }

  function give(i: number) {
    if (run.over || finish()) return;
    if (pool <= 0) {
      feel.thud();
      return;
    }
    change(units.map((u, k) => (k === i ? u + 1 : u)));
    feel.bead(i, n);
  }

  function take(i: number) {
    if (run.over || finish()) return;
    if (units[i] <= 0) {
      feel.thud();
      return;
    }
    change(units.map((u, k) => (k === i ? u - 1 : u)));
    feel.bead(i, n);
  }

  function toggleOffer() {
    if (run.over || finish() || !level.offer) return;
    change(units, !offer);
    feel.clack();
  }

  function pick(i: number) {
    if (run.over || finish()) return;
    setSelected((s) => (s === i ? null : i));
  }

  function play() {
    if (run.over || finish() || pool > 0) return;
    clear();
    const plan = { units, offer: !!(level.offer && offer) };
    const scored = score(level, plan);
    const drawn = dots(level, plan, scored);
    setRan({ scored, dots: drawn });
    const sound = (i: number) => {
      if (drawn[i].lost > 0) feel.thud();
      else if (scored.phases[i].earned > 0) feel.clack();
    };
    if (still()) {
      setShown(n);
      setSelected(null);
      return;
    }
    setShown(0);
    for (let i = 0; i < n; i++) {
      timers.current.push(
        window.setTimeout(() => {
          setSelected(i);
          setShown(i + 1);
          sound(i);
        }, i * 700),
      );
    }
    timers.current.push(window.setTimeout(() => setSelected(null), n * 700));
  }

  function keep() {
    if (run.over || !finished || !ran) return;
    run.solve(top - ran.scored.total);
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (run.over) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (finish()) return e.preventDefault();
      const by = e.key === 'ArrowUp' ? -1 : 1;
      setSelected((s) => (s === null ? (by > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, s + by))));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (selected === null) {
        finish();
        return e.preventDefault();
      }
      if (e.key === 'ArrowLeft') take(selected);
      else give(selected);
    } else if (e.key === 'r' || e.key === 'R') play();
    else if (e.key === 'Enter' && e.target === e.currentTarget) keep();
    else return;
    e.preventDefault();
  }

  let status = '';
  if (ran && selected !== null && selected < shown) status = line(level, ran.scored, selected, ran.dots[selected].earned);
  else if (finished && selected === null && ran?.scored.offer && level.offer) status = level.offer.says;

  return (
    <div className="round" tabIndex={0} onKeyDown={key}>
      <div className="round__head">
        <div className="round__pool">
          <span className="t-label">to place</span>
          <span className="round__rod round__poolrod" aria-label={`${pool} of five minutes to place`} role="img">
            {Array.from({ length: pool }, (_, i) => (
              <Bead key={i} d={1.25} state="unknown" />
            ))}
          </span>
          <span className="round__total">
            {finished && ran && (
              <>
                <span className="t-figure">{ran.scored.total}</span>
                <span className="t-label">notes</span>
              </>
            )}
          </span>
        </div>
        <p className="round__status" aria-live="polite">{status}</p>
      </div>

      <div className="round__stage">
        <ol className="round__steps">
          {level.phases.map((p, i) => {
            const d = ran && i < shown ? ran.dots[i] : null;
            return (
              <li key={p.id} className="round__step" data-selected={selected === i ? '' : undefined}>
                <button type="button" className="round__key" onClick={() => take(i)} aria-label={`Take five minutes off ${p.name}`}>
                  −
                </button>
                <button type="button" className="round__name" onClick={() => pick(i)} aria-label={`${p.name}, ${units[i] * 5} minutes`}>
                  <span className="round__line">
                    <span className="round__title">{p.name}</span>
                    <span className="round__dots" aria-hidden>
                      {p.notes.map((_, k) => (
                        <i key={k} className="round__dot" data-on={d && k < d.earned ? '' : undefined} data-lost={d && k >= d.earned && k < d.earned + d.lost ? '' : undefined} />
                      ))}
                    </span>
                  </span>
                  <span className="round__rod round__placed" aria-hidden>
                    {Array.from({ length: units[i] }, (_, k) => (
                      <Bead key={k} d={1} />
                    ))}
                  </span>
                </button>
                <button type="button" className="round__key" onClick={() => give(i)} aria-label={`Give five minutes to ${p.name}`}>
                  +
                </button>
              </li>
            );
          })}
        </ol>
        {level.offer && (
          <button type="button" className="round__row" data-on={offer ? '' : undefined} aria-pressed={offer} onClick={toggleOffer}>
            {level.offer.label}
          </button>
        )}
      </div>

      <div className="round__actions">
        <Press kind="quiet" disabled={pool > 0} onClick={play}>Run the round</Press>
        <Press kind="hue" disabled={!finished} onClick={keep}>Keep this plan</Press>
      </div>
    </div>
  );
}

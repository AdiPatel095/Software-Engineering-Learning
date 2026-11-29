// Wrapped, the board. Levels 1 and 2: three layers stacked (handler, service, store); the store and the
// service each choose how to pass the error up, and one press sends it: the error bead rises a layer at a
// time, gaining a ring for each layer that added words, turning bone where %v cut the original away, leaving
// where a layer returned nil. Levels 3 to 5: one choice, with the wrong ways costing what they lose.

import { createElement, Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel, still } from '../../ui/feel.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { answer, ASKED, count, EQUALS, FIX_CHECK, JOINED, logged, PASS_LABEL, PASS_WAYS, passCost, reach, returnPair, seen, type Ask, type Choice, type PassWay } from './logic.ts';

css('games/wrapped/wrapped.css');

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  if (setup.mode === 'pass') return <PassBoard ask={setup.ask} />;
  return <ChoiceBoard mode={setup.mode} />;
}

/** A ring per layer that added words: drawn as rings around the bead. */
const ringed = (n: number): CSSProperties =>
  n === 0 ? {} : { boxShadow: Array.from({ length: n }, (_, i) => `0 0 0 ${3 + 5 * i}px var(--well), 0 0 0 ${5 + 5 * i}px var(--ink-2)`).join(', ') };

// ---------- passing up ----------

const LAYERS = ['handler', 'service', 'store'] as const;

function PassBoard({ ask }: { ask: Ask }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [ways, setWays] = useState<{ store: PassWay; service: PassWay }>({ store: 'asis', service: 'asis' });
  const [sent, setSent] = useState(false);
  /** Where the error is: 0 store, 1 service, 2 handler. */
  const [at, setAt] = useState(0);
  const [rings, setRings] = useState(0);
  const [cut, setCut] = useState(false);
  const [gone, setGone] = useState(false);
  const [shown, setShown] = useState(false);

  const cause = ask === 'is' ? 'ErrNotFound' : '*NotFoundError';
  const result = seen(ways.store, ways.service);

  // The bead stands in the slot of the layer it has reached, measured, so it can travel between them.
  const stack = useRef<HTMLDivElement>(null);
  const slots = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const box = stack.current?.getBoundingClientRect();
      const slot = slots[at].current?.getBoundingClientRect();
      if (!box || !slot) return;
      const next = { x: slot.left + slot.width / 2 - box.left, y: slot.top + slot.height / 2 - box.top };
      setSpot((old) => (old && old.x === next.x && old.y === next.y ? old : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stack.current) ro.observe(stack.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  function choose(layer: 'store' | 'service', w: PassWay) {
    if (run.over || sent || ways[layer] === w) return;
    setWays({ ...ways, [layer]: w });
    feel.bead(PASS_WAYS.indexOf(w), PASS_WAYS.length);
  }

  function send() {
    if (run.over || sent) return;
    setSent(true);
    const { store, service } = ways;
    const cost = passCost(store, service);
    const top = reach(store, service);
    const quick = still();
    const step = quick ? 0 : 350;
    const pass = (w: PassWay, to: number) => {
      if (w === 'drop') {
        setGone(true);
        return;
      }
      if (w === 'wrap' || w === 'remake') setRings((r) => r + 1);
      if (w === 'remake') setCut(true);
      setAt(to);
      feel.bead(to, 3);
    };
    const land = () => {
      setShown(true);
      if (cost === 0) feel.clack();
      else feel.thud();
      later(() => runNow.current.solve(cost), 800);
    };
    if (quick) {
      pass(store, 1);
      if (top >= 1) pass(service, 2);
      land();
      return;
    }
    later(() => pass(store, 1), step);
    if (top >= 1) later(() => pass(service, 2), 2 * step);
    later(land, (top >= 1 ? 3 : 2) * step);
  }

  const msg = logged(ways.store, ways.service);
  const locked = sent || run.over;

  return (
    <div className="wrapped" data-sent={sent ? '' : undefined}>
      <div className="wrapped__head">
        <Readout value={shown ? count(result) : 3} label="of 3 things the top can see" />
        <p className="wrapped__status t-label" aria-live="polite" />
      </div>

      <div className="wrapped__stage">
        <div className="wrapped__stack" ref={stack}>
          {LAYERS.map((name, i) => {
            const layer = 2 - i;
            const setting = name === 'handler' ? null : name;
            return (
              <div key={name} className="wrapped__layer" data-layer={name}>
                <div className="wrapped__name">
                  <span className="t-head">{name}</span>
                  <i className="wrapped__rod" aria-hidden />
                </div>
                <div className="wrapped__body">
                  <div className="wrapped__slot" ref={slots[layer]} />
                  {setting ? (
                    <div className="wrapped__ways" role="group" aria-label={`${name} returns`}>
                      {PASS_WAYS.map((w) => (
                        <button
                          key={w}
                          type="button"
                          className="wrapped__way t-code"
                          data-set={setting}
                          data-way={w}
                          aria-pressed={ways[setting] === w}
                          disabled={locked}
                          onClick={() => choose(setting, w)}
                        >
                          {PASS_LABEL[w]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="wrapped__lines" aria-live="polite">
                      {shown && (
                        <>
                          <p className="t-code">
                            {ASKED[ask]}  <span data-answer={answer(ways.store, ways.service) ? 'true' : 'false'}>{String(answer(ways.store, ways.service))}</span>
                          </p>
                          <p className="t-code wrapped__msg">{msg ?? '<nil>'}</p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {spot && (
            <div className="wrapped__error" data-gone={gone ? '' : undefined} style={{ '--x': `${spot.x}px`, '--y': `${spot.y}px` } as CSSProperties}>
              <Bead d={2.5} state={cut ? 'unknown' : 'hot'} style={ringed(rings)} label={`the error: ${cause}${cut ? ', the original cut away' : ''}`} />
              <span className="t-code wrapped__cause">{cause}</span>
            </div>
          )}
        </div>
      </div>

      <div className="wrapped__actions">
        <Press kind="hue" data-act="send" disabled={locked} onClick={send}>
          Send it up
        </Press>
      </div>
    </div>
  );
}

// ---------- one choice ----------

function ChoiceBoard({ mode }: { mode: 'joined' | 'typednil' | 'equals' }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [lost, setLost] = useState(0);
  const [status, setStatus] = useState('');
  const [marks, setMarks] = useState<Record<number, 'right' | 'wrong'>>({});
  const [done, setDone] = useState(false);
  /** typednil: what the type box holds, and whether the pair has been returned. */
  const [typed, setTyped] = useState(false);
  const [step, setStep] = useState(mode === 'typednil' ? 1 : 2);

  const ways: Choice[] = mode === 'joined' ? JOINED : mode === 'equals' ? EQUALS : FIX_CHECK;
  const locked = done || run.over;

  function pick(i: number) {
    if (locked || marks[i]) return;
    const w = ways[i];
    if (w.status) setStatus(w.status);
    if (w.cost === 0) {
      feel.clack();
      setMarks({ ...marks, [i]: 'right' });
      setDone(true);
      later(() => runNow.current.solve(), 1000);
      return;
    }
    feel.thud();
    run.spend(w.cost);
    setLost((n) => n + w.cost);
    setMarks({ ...marks, [i]: 'wrong' });
  }

  function returnIt() {
    if (locked || step !== 1) return;
    const r = returnPair(typed);
    setStatus(r.status);
    if (r.cost > 0) {
      feel.thud();
      run.spend(r.cost);
      setLost((n) => n + r.cost);
      setTyped(true);
    } else feel.clack();
    setStep(2);
  }

  return (
    <div className="wrapped" data-mode={mode}>
      <div className="wrapped__head">
        <Readout value={lost} label="things lost" />
        <p className="wrapped__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="wrapped__stage">
        {mode === 'joined' && (
          <div className="wrapped__errors">
            <ErrorBead label="errA not found" />
            <ErrorBead label="errB timeout" />
          </div>
        )}
        {mode === 'equals' && (
          <div className="wrapped__errors">
            <ErrorBead label="store 42: not found" rings={1} />
          </div>
        )}
        {mode === 'typednil' && (
          <div className="wrapped__pair">
            <div className="wrapped__box">
              <span className="t-label">type</span>
              <button
                type="button"
                className="wrapped__seat"
                data-box="type"
                aria-label={`type: ${typed ? '*MyErr' : 'empty'}`}
                disabled={locked || step !== 1}
                onClick={() => {
                  if (locked || step !== 1) return;
                  setTyped(!typed);
                  feel.bead(typed ? 0 : 1, 2);
                }}
              >
                {typed && (
                  <Bead d={4} className="wrapped__typed">
                    <span className="t-code">*MyErr</span>
                  </Bead>
                )}
              </button>
            </div>
            <div className="wrapped__box">
              <span className="t-label">value</span>
              <span className="wrapped__seat" aria-label="value: empty" />
            </div>
          </div>
        )}
      </div>

      <div className="wrapped__actions">
        {step === 1 ? (
          <Press kind="hue" data-act="return" disabled={locked} onClick={returnIt}>
            Return it
          </Press>
        ) : (
          <div className="wrapped__choices">
            {ways.map((w, i) => (
              <button key={w.label} type="button" className="wrapped__way t-code" data-way={i + 1} data-result={marks[i]} disabled={locked || !!marks[i]} onClick={() => pick(i)}>
                {w.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ErrorBead({ label, rings = 0 }: { label: string; rings?: number }) {
  return (
    <div className="wrapped__err">
      <Bead d={2.5} state="hot" style={ringed(rings)} label={label} />
      <span className="t-code">{label}</span>
    </div>
  );
}

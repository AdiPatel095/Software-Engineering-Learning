// Shorten, the board. Three kinds of level share it.
// Handing out codes: the database and the counter are the shared state, the rod under them is the run of
// numbers the counter has handed out (a small bead for one number, a long bead for a block of 100), the
// three servers stand below with what is left of the block each holds, and the links arrive along the last
// rod. Every link is served by pressing one of three ways.
// How long a code: one bead on a rod of lengths, and the code grows as it slides.
// Which redirect: three browsers, a server, ten clicks.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Press, Tally } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import { cost, counterDown, done, fewest, fullIn, inWords, left, reaches, serve, space, start, type Answer, type Happened, type Script, type Setup, type Way } from './logic.ts';

css('games/shorten/shorten.css');

const NAME = ['A', 'B', 'C'] as const;
const num = (n: number) => n.toLocaleString('en-US');
type Said = { text: string; hot?: boolean };

/** Timers that die with the board. */
function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

function say(h: Happened): Said {
  const n = NAME[h.server];
  switch (h.kind) {
    case 'random':
      return { text: `${n} draws ${h.collided}: taken. Draws ${h.code}: free. 2 trips to the database` };
    case 'counter':
      return { text: `${n} asks the counter: ${num(h.number)} is ${h.code}. 1 trip` };
    case 'took':
      return { text: `${n} takes ${num(h.from)} to ${num(h.to)} and hands out ${h.code}. 1 trip` };
    case 'held':
      return { text: `${n} hands out ${num(h.number)}: ${h.code}. No trip` };
    case 'lost':
      return { text: 'The counter does not answer. This link gets no code', hot: true };
  }
}

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  if (setup.mode === 'issue') return <Issue script={setup.script} />;
  if (setup.mode === 'length') return <Length perMonth={setup.perMonth} months={setup.months} max={setup.max} />;
  return <Redirect clicks={setup.clicks} />;
}

// ---------- handing out codes ----------

function Issue({ script }: { script: Script }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [s, setS] = useState(start);
  const [said, setSaid] = useState<Said | null>(null);
  /** What changed before the link now in hand: a restart, the counter going down or coming back. */
  const [news, setNews] = useState<Said | null>(null);
  /** A trip landing on a piece of shared state. */
  const [pulse, setPulse] = useState<{ at: 'db' | 'counter'; n: number; hot: boolean } | null>(null);
  const pulses = useRef(0);
  const ended = useRef(false);

  const over = done(script, s);
  const server = over ? null : script.requests[s.at];
  const down = !over && counterDown(script, s.at);
  const holds = server !== null && left(s, server) !== null;

  function land(at: 'db' | 'counter', hot: boolean) {
    setPulse({ at, n: ++pulses.current, hot });
  }

  function choose(way: Way) {
    if (run.over || ended.current || over) return;
    const r = serve(script, s, way);
    const spent = cost(r.state) - cost(s);
    setS(r.state);
    setSaid(say(r.happened));
    if (spent) run.spend(spent);

    const kind = r.happened.kind;
    if (kind === 'random') {
      land('db', true);
      feel.thud();
      later(() => {
        land('db', false);
        feel.clack();
      }, 380);
    } else if (kind === 'lost') {
      land('counter', true);
      feel.thud();
    } else if (kind === 'held') feel.bead(s.at, script.requests.length);
    else {
      land('counter', false);
      feel.clack();
    }

    const finished = done(script, r.state);
    const wasDown = counterDown(script, s.at);
    const nowDown = !finished && counterDown(script, r.state.at);
    const hit = r.restarted[0];
    if (hit) setNews({ text: hit.gone ? `${NAME[hit.server]} restarts. The ${hit.gone} numbers left in its block are gone for good` : `${NAME[hit.server]} restarts. It held no block`, hot: true });
    else if (!wasDown && nowDown) setNews({ text: 'The counter service has stopped answering', hot: true });
    else if (wasDown && !nowDown && !finished) setNews({ text: 'The counter service is back' });
    else setNews(null);

    if (finished) {
      ended.current = true;
      later(() => runNow.current.solve(), 1000);
    }
  }

  return (
    <div className="shn" data-mode="issue">
      <Readout value={s.trips} label={s.trips === 1 ? 'trip to shared state' : 'trips to shared state'} />

      <div className="shn__shared">
        <div className="shn__place">
          <span className="bead shn__thing" data-as="db">
            {pulse?.at === 'db' && <i key={pulse.n} className="shn__pulse" data-hot={pulse.hot ? '' : undefined} />}
          </span>
          <span className="t-label">database</span>
        </div>
        <div className="shn__handed">
          <span className="t-label">{down ? 'the counter is down' : `counter, next ${num(s.counter + 1)}`}</span>
          <div className="shn__line" role="img" aria-label={`${s.given.length} runs of numbers handed out`}>
            <span className="bead shn__thing" data-as="counter" data-state={down ? 'dim' : undefined}>
              {pulse?.at === 'counter' && <i key={pulse.n} className="shn__pulse" data-hot={pulse.hot ? '' : undefined} />}
            </span>
            {s.given.map((g, i) =>
              g.from === g.to ? (
                <i key={i} className="bead shn__one" data-who={g.owner} />
              ) : (
                <span key={i} className="shn__block" data-who={g.owner} data-gone={g.gone ? '' : undefined}>
                  {NAME[g.owner]}
                </span>
              ),
            )}
          </div>
        </div>
      </div>

      <div className="shn__servers">
        {NAME.map((name, i) => {
          const have = left(s, i);
          return (
            <div key={name} className="shn__server" data-now={server === i ? '' : undefined}>
              <span className="bead shn__face" data-who={i} data-held={server === i ? '' : undefined}>
                {name}
              </span>
              <span className="shn__left">
                {have === null ? (
                  <span className="t-label">no block</span>
                ) : (
                  <>
                    <span className="t-figure">{have}</span>
                    <span className="t-label">left</span>
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="shn__arrive">
        <span className="t-label">links</span>
        <ol className="shn__queue" style={{ '--n': script.requests.length } as CSSProperties}>
          {script.requests.map((who, i) => {
            const was = s.issued[i];
            const restart = script.restarts?.find((r) => r.before === i);
            return (
              <li key={i} data-down={counterDown(script, i) ? '' : undefined} data-first-down={script.down?.[0] === i ? '' : undefined}>
                {restart && <span className="shn__mark t-label">{NAME[restart.server]} restarts</span>}
                {script.down?.[0] === i && <span className="shn__mark shn__mark--under t-label">counter down</span>}
                <i className="bead shn__link" data-who={who} data-now={i === s.at ? '' : undefined} data-done={was ? '' : undefined} data-lost={was && !was.code ? '' : undefined} />
              </li>
            );
          })}
        </ol>
      </div>

      <div className="shn__words">
        <p className="shn__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>
        <p className="shn__news" data-hot={news?.hot ? '' : undefined}>{news?.text ?? ''}</p>
      </div>

      <div className="shn__ways">
        <Press kind="quiet" onClick={() => choose('random')} disabled={over}>Random code</Press>
        <Press kind="quiet" onClick={() => choose('counter')} disabled={over}>Ask counter</Press>
        <Press kind="hue" onClick={() => choose('block')} disabled={over}>{holds ? 'Use its block' : 'Take a block'}</Press>
      </div>
    </div>
  );
}

// ---------- how long a code ----------

const SAMPLE = '15FTGhQz';

function Length({ perMonth, months, max }: { perMonth: number; months: number; max: number }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [n, setN] = useState(1);
  const [said, setSaid] = useState<Said | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const ended = useRef(false);
  const want = fewest(perMonth, months);

  function move(to: number) {
    const k = Math.max(1, Math.min(max, to));
    if (run.over || ended.current || k === n) return;
    setN(k);
    feel.bead(k - 1, max);
  }
  function pickAt(x: number) {
    const b = track.current?.getBoundingClientRect();
    if (b?.width) move(Math.floor(((x - b.left) / b.width) * max) + 1);
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    pickAt(e.clientX);
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') move(n - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') move(n + 1);
    else if (e.key === 'Enter') commit();
  }

  function commit() {
    if (run.over || ended.current) return;
    if (n === want) {
      ended.current = true;
      setSaid({ text: `${inWords(perMonth * months)} links fit, and ${n - 1} characters would not have held them` });
      feel.clack();
      later(() => runNow.current.solve(), 1000);
      return;
    }
    feel.thud();
    const month = fullIn(n, perMonth, months);
    setSaid(
      month
        ? { text: `${inWords(space(n))} codes run out in month ${month} of ${months}`, hot: true }
        : { text: `They fit, and so would fewer: ${n - 1} characters hold ${inWords(space(n - 1))}`, hot: true },
    );
    // A length already tried is not paid for twice.
    if (tried.includes(n)) return;
    run.spend();
    setTried([...tried, n]);
  }

  return (
    <div className="shn" data-mode="length" style={{ '--max': max, '--at': n - 1 } as CSSProperties}>
      <Readout value={space(n)} label={`codes of ${n} ${n === 1 ? 'character' : 'characters'}, 62^${n}`} format={inWords} />

      <div className="shn__code" role="img" aria-label={`A code of ${n} characters`}>
        {SAMPLE.slice(0, max).split('').map((ch, i) => (
          <i key={i} className="bead shn__char" data-in={i < n ? '' : undefined}>
            {ch}
          </i>
        ))}
      </div>

      <div className="shn__slide" ref={track} role="slider" tabIndex={0} aria-label="Characters in a code" aria-valuemin={1} aria-valuemax={max} aria-valuenow={n} onPointerDown={down} onPointerMove={(e) => dragging.current && pickAt(e.clientX)} onPointerUp={() => (dragging.current = false)} onPointerCancel={() => (dragging.current = false)} onKeyDown={key}>
        <span className="bead shn__knob" />
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className="shn__stop" data-on={i + 1 === n ? '' : undefined} data-tried={tried.includes(i + 1) ? '' : undefined}>
            {i + 1}
          </span>
        ))}
      </div>

      <p className="shn__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>

      <Press kind="hue" onClick={commit}>{`Use ${n} ${n === 1 ? 'character' : 'characters'}`}</Press>
    </div>
  );
}

// ---------- which redirect ----------

const ANSWERS: { answer: Answer; label: string }[] = [
  { answer: 301, label: '301 moved permanently' },
  { answer: 302, label: '302 found' },
];

function Redirect({ clicks }: { clicks: number[] }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();

  const [answer, setAnswer] = useState<Answer | null>(null);
  /** Clicks played so far under the answer chosen. */
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [tried, setTried] = useState<Answer[]>([]);
  const [said, setSaid] = useState<Said | null>(null);

  const result = answer ? reaches(clicks, answer) : [];
  const reached = result.slice(0, shown).filter(Boolean).length;
  const keeps = (browser: number) => answer === 301 && clicks.slice(0, shown).includes(browser);
  const now = playing && shown > 0 ? clicks[shown - 1] : null;

  function go(a: Answer) {
    if (run.over || playing || tried.includes(a)) return;
    const r = reaches(clicks, a);
    setAnswer(a);
    setShown(0);
    setPlaying(true);
    setSaid({ text: `The server answers every click with a ${a}` });
    feel.clack();
    let got = 0;
    clicks.forEach((_, i) =>
      later(() => {
        setShown(i + 1);
        if (r[i]) feel.bead(got++, clicks.length);
        else feel.thud();
      }, 700 + i * 430),
    );
    later(() => {
      const total = r.filter(Boolean).length;
      if (total === clicks.length) {
        setSaid({ text: `${total} of ${clicks.length} counted: every click came back through the server` });
        later(() => runNow.current.solve(), 900);
        return;
      }
      runNow.current.spend(clicks.length - total);
      setSaid({ text: `${total} of ${clicks.length} counted. Each browser asked once, kept the answer and never came back`, hot: true });
      setTried((t) => [...t, a]);
      setPlaying(false);
    }, 700 + clicks.length * 430 + 250);
  }

  return (
    <div className="shn" data-mode="redirect">
      <Readout value={reached} label={reached === 1 ? 'click that reached the server' : 'clicks that reached the server'} />

      <div className="shn__web">
        <div className="shn__browsers">
          {NAME.map((name, i) => (
            <div key={name} className="shn__server" data-now={now === i ? '' : undefined}>
              <span className="bead shn__face" data-who={i} data-held={now === i ? '' : undefined}>
                {name}
              </span>
              <span className="shn__left">
                <span className="t-label" data-hot={keeps(i) ? '' : undefined}>{keeps(i) ? 'keeps the 301' : 'browser'}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="shn__counted">
          <span className="t-label">server</span>
          <Tally total={clicks.length} count={reached} d={1.25} label={`${reached} of ${clicks.length} clicks counted`} />
        </div>
      </div>

      <div className="shn__arrive">
        <span className="t-label">clicks</span>
        <ol className="shn__queue" style={{ '--n': clicks.length } as CSSProperties}>
          {clicks.map((who, i) => (
            <li key={i}>
              <i className="bead shn__link" data-who={who} data-now={playing && i === shown - 1 ? '' : undefined} data-done={i < shown ? '' : undefined} data-lost={i < shown && !result[i] ? '' : undefined} />
            </li>
          ))}
        </ol>
      </div>

      <div className="shn__words">
        <p className="shn__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>
      </div>

      <div className="shn__ways">
        {ANSWERS.map(({ answer: a, label }) => (
          <Press key={a} kind={a === answer ? 'hue' : 'quiet'} onClick={() => go(a)} disabled={playing || tried.includes(a)}>
            {label}
          </Press>
        ))}
      </div>
    </div>
  );
}

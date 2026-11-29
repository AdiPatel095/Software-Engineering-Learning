// Retry storm, the board. The rule is set by sliding beads; "Run it" plays the turns. Every turn is a rod:
// the rings are what the service can take that turn, the beads are the requests sent at it. Beads past the
// rings were turned away. Read down the rods and the shape of the load is the lesson: a wide rod is a flood.
// The last level is one payment whose first reply is lost, and a key to put somewhere.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { pay, simulate, type Key, type Outcome, type PayStep, type Rule, type Service, type Wait } from './logic.ts';

css('games/storm/storm.css');

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'pay' ? <Pay /> : <Storm service={level.setup.service} note={level.setup.note} />;
}

function useTimers() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

// ---------- the storm ----------

type Row = { up: boolean; beads: { id: number; as: 'wait' | 'ok' | 'over' | 'down' | 'gone' }[]; held: number };

function Storm({ service: sv, note }: { service: Service; note: string }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useTimers();
  const [rule, setRule] = useState<Rule>({ wait: 'none', jitter: false, cap: sv.caps[1], breaker: false });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [shown, setShown] = useState(0);

  function go() {
    if (run.over || outcome) return;
    const o = simulate(sv, rule);
    setOutcome(o);
    const each = Math.max(170, Math.min(520, 7000 / o.turns.length));
    o.turns.forEach((turn, i) =>
      later(() => {
        setShown(i + 1);
        if (turn.cost) runNow.current.spend(turn.cost);
        else if (turn.served.length) feel.bead(i, o.turns.length);
        if (turn.over || turn.gaveUp.length) feel.thud();
      }, 450 + i * each),
    );
    later(() => runNow.current.solve(), 450 + o.turns.length * each + 800);
  }

  // Before the run the rods show what is coming with no retries at all: who arrives on which turn.
  let n = 0;
  const rows: Row[] = outcome
    ? outcome.turns.slice(0, shown).map((turn) => ({
        up: turn.up,
        held: turn.held.length,
        beads: turn.sent.map((id) => ({ id, as: turn.served.includes(id) ? 'ok' : turn.gaveUp.includes(id) ? 'gone' : turn.up ? 'over' : 'down' })),
      }))
    : sv.arrivals.map((count, t) => ({ up: t < sv.down[0] || t >= sv.down[1], held: 0, beads: Array.from({ length: count }, () => ({ id: n++, as: 'wait' as const })) }));
  const weight = (active: boolean) => (active ? 1 : 0.35);
  const scale = outcome ? outcome.turns.reduce((sum, t) => sum + weight(t.sent.length + t.held.length > 0), 0) : Math.max(sv.arrivals.length, sv.down[1]);
  const last = outcome && shown ? outcome.turns[shown - 1] : null;
  const sofar = outcome ? outcome.turns.slice(0, shown) : [];
  const gone = sofar.reduce((sum, t) => sum + t.gaveUp.length, 0);
  const over = sofar.filter((t) => t.over).length;
  const attempts = last?.attempts ?? 0;
  const first = sofar.reduce((sum, t) => sum + t.sent.length, 0) - sofar.reduce((sum, t) => sum + t.cost - 5 * t.gaveUp.length - (t.over ? 3 : 0), 0);

  return (
    <div className="st">
      <Readout value={attempts} label={attempts === 1 ? 'attempt so far' : 'attempts so far'} />

      <div className="st__rule" data-locked={outcome ? '' : undefined}>
        <div className="st__ctl">
          <span className="t-label">wait before a retry</span>
          <Pick<Wait> label="Wait before a retry" value={rule.wait} onChange={(wait) => setRule({ ...rule, wait })} options={[{ id: 'none', label: 'none' }, { id: 'fixed', label: `${sv.fixed} turns` }, { id: 'doubling', label: 'doubling' }]} />
        </div>
        <div className="st__ctl">
          <span className="t-label">spread</span>
          <Pick label="Spread" value={rule.jitter ? 'jitter' : 'none'} onChange={(id) => setRule({ ...rule, jitter: id === 'jitter' })} options={[{ id: 'none', label: 'none' }, { id: 'jitter', label: 'jitter' }]} />
        </div>
        <div className="st__ctl">
          <span className="t-label">tries before giving up</span>
          <Pick label="Tries before giving up" value={String(rule.cap)} onChange={(id) => setRule({ ...rule, cap: Number(id) })} options={sv.caps.map((c) => ({ id: String(c), label: String(c) }))} />
        </div>
        {sv.breaker && (
          <div className="st__ctl">
            <span className="t-label">stop when most calls fail</span>
            <Pick label="Stop trying when most calls fail" value={rule.breaker ? 'on' : 'off'} onChange={(id) => setRule({ ...rule, breaker: id === 'on' })} options={[{ id: 'off', label: 'off' }, { id: 'on', label: 'on' }]} />
          </div>
        )}
      </div>

      <div className="st__bar">
        {outcome ? (
          <p className="st__sums">
            <span><b className="t-figure">{attempts - first}</b> <span className="t-label">{attempts - first === 1 ? 'retry' : 'retries'}</span></span>
            <span><b className="t-figure">{gone}</b> <span className="t-label">gave up</span></span>
            <span><b className="t-figure">{over}</b> <span className="t-label">{over === 1 ? 'turn overloaded' : 'turns overloaded'}</span></span>
          </p>
        ) : (
          <Press kind="hue" icon="play" onClick={go}>Run it</Press>
        )}
      </div>

      <p className="st__note t-label">{note}</p>

      <div className="st__field">
        <ol className="st__turns" style={{ '--rows': scale } as CSSProperties}>
          {rows.map((row, t) => (
            <li key={t} className="st__turn" data-down={row.up ? undefined : ''} data-empty={row.beads.length + row.held === 0 ? '' : undefined}>
              <span className="st__t">{t}</span>
              <span className="st__rod">
                {row.up && row.beads.length + row.held > 0 && Array.from({ length: sv.capacity }, (_, i) => <i key={`seat${i}`} className="st__seat" style={{ '--i': i } as CSSProperties} />)}
                {row.beads.map((b, i) => (
                  <i key={b.id} className="st__req" data-as={b.as} style={{ '--i': i } as CSSProperties} />
                ))}
                {row.held > 0 && <span className="st__held t-label">{row.held} held back</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="st__key t-label" aria-hidden>
        <span><i className="st__req" data-as="ok" />done</span>
        <span><i className="st__req" data-as="over" />turned away</span>
        <span><i className="st__req" data-as="down" />service down</span>
        <span><i className="st__req" data-as="gone" />gave up</span>
      </p>
    </div>
  );
}

// ---------- pay once ----------

type Said = { text: string; hot?: boolean };

function sayPay(step: PayStep, where: Key): Said {
  switch (step.kind) {
    case 'send':
      if (step.attempt === 1) return { text: step.key ? `The client sends the payment with key ${step.key}` : 'The client sends the payment' };
      return { text: step.key ? `No reply came: the client sends it again with the same key ${step.key}` : 'No reply came: the client sends it again' };
    case 'charge':
      if (step.total > 1) return { text: where === 'handler' ? `The handler names it ${step.key}, never seen before: it charges again` : 'Nothing says this is the same payment: the server charges again', hot: true };
      return { text: where === 'handler' ? `The handler names it ${step.key}, never seen before: it charges the card` : step.key ? `Key ${step.key} is new: the server charges the card and keeps the receipt` : 'The server charges the card' };
    case 'replay':
      return { text: `Key ${step.key} was seen before: no charge, the first receipt is sent again` };
    case 'lost':
      return { text: 'The reply is lost on the way back' };
    case 'reply':
      return { text: 'The reply arrives' };
  }
}

function Pay() {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useTimers();
  const [key, setKey] = useState<Key>('none');
  const [tried, setTried] = useState<Key[]>([]);
  const [playing, setPlaying] = useState(false);
  const [charges, setCharges] = useState(0);
  const [said, setSaid] = useState<Said | null>(null);
  /** The bead in flight between client and server, remounted for every step so that it flies again. */
  const [msg, setMsg] = useState<{ id: number; kind: 'send' | 'lost' | 'reply'; text: string } | null>(null);
  const [named, setNamed] = useState('');
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const grip = useRef<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  function put(at: Key) {
    if (run.over || playing || tried.includes(at)) return;
    setKey(at);
    feel.clack();
  }

  function send() {
    if (run.over || playing) return;
    const result = pay(key);
    setPlaying(true);
    setCharges(0);
    result.steps.forEach((step, i) =>
      later(() => {
        setSaid(sayPay(step, key));
        if (step.kind === 'send') {
          setMsg({ id: i, kind: 'send', text: step.key ?? '' });
          setNamed('');
          feel.bead();
        } else if (step.kind === 'charge') {
          setCharges(step.total);
          setNamed(key === 'handler' ? (step.key ?? '') : '');
          setMsg(null);
          if (step.total > 1) feel.thud();
          else feel.clack();
        } else if (step.kind === 'replay') {
          setMsg(null);
          feel.clack();
        } else {
          setMsg({ id: i, kind: step.kind, text: '' });
          if (step.kind === 'lost') feel.thud();
          else feel.bead();
        }
      }, 300 + i * 1150),
    );
    later(() => {
      if (!result.double) {
        runNow.current.solve();
        return;
      }
      runNow.current.spend(result.double);
      setSaid({ text: 'One payment, two charges', hot: true });
      setTried((t) => (t.includes(key) ? t : [...t, key]));
      later(() => {
        setKey('none');
        setCharges(0);
        setMsg(null);
        setNamed('');
        setSaid(null);
        setPlaying(false);
      }, 2000);
    }, 300 + result.steps.length * 1150 + 200);
  }

  function down(e: PointerEvent<HTMLElement>) {
    if (run.over || playing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { x: e.clientX, y: e.clientY };
    setDrag({ dx: 0, dy: 0 });
    feel.bead();
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (grip.current) setDrag({ dx: e.clientX - grip.current.x, dy: e.clientY - grip.current.y });
  }
  function up(e: PointerEvent<HTMLElement>) {
    const g = grip.current;
    grip.current = null;
    setDrag(null);
    if (!g || !root.current || Math.hypot(e.clientX - g.x, e.clientY - g.y) < 12) return;
    let best: { at: Key; d: number } | null = null;
    for (const el of root.current.querySelectorAll<HTMLElement>('[data-place]')) {
      const b = el.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
      if (!best || d < best.d) best = { at: el.dataset.place as Key, d };
    }
    if (best && best.d < 64) put(best.at);
    else feel.thud();
  }

  const seat = (at: Key, words: string, where: string) => (
    <span className="stm__place">
      <button type="button" className="bead stm__seat" data-place={at} data-state={key === at ? undefined : 'seat'} data-on={key === at ? '' : undefined} data-tried={tried.includes(at) ? '' : undefined} disabled={playing || tried.includes(at)} onClick={() => put(at)} aria-label={`Put the key ${where}`}>
        {key === at ? 'key' : ''}
      </button>
      <span className="t-label">{words}</span>
    </span>
  );

  return (
    <div className="stm" ref={root}>
      <Readout value={charges} label={charges === 1 ? 'charge to the card' : 'charges to the card'} />

      <div className="stm__wire">
        <div className="stm__end">
          <span className="t-label">client</span>
          <span className="bead stm__node" data-state="unknown" />
          {seat('request', 'on the request', 'on the request, made by the client')}
        </div>
        <div className="stm__line">
          <span className="stm__lane"><span className="t-label">request</span></span>
          <span className="stm__lane"><span className="t-label">reply</span></span>
          {msg && <span key={msg.id} className="bead stm__msg" data-kind={msg.kind}>{msg.text}</span>}
        </div>
        <div className="stm__end">
          <span className="t-label">server</span>
          <span className="bead stm__node">{named}</span>
          {seat('handler', 'in the handler', 'in the handler, made by the server')}
        </div>
      </div>

      <p className="stm__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>

      <div className="stm__card">
        <span className="t-label">card</span>
        <div className="stm__shelf">
          {Array.from({ length: charges }, (_, i) => (
            <span key={i} className="bead stm__charge" data-twice={i > 0 ? '' : undefined}>$40</span>
          ))}
        </div>
      </div>

      <div className="stm__foot">
        <div className="stm__tray">
          {key === 'none' ? (
            <span className="bead stm__key" data-drag={drag ? '' : undefined} style={drag ? { translate: `${drag.dx}px ${drag.dy}px` } : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="The idempotency key: drag it onto the request or into the handler">
              key
            </span>
          ) : (
            <button type="button" className="bead stm__key" data-state="seat" disabled={playing} onClick={() => put('none')} aria-label="Take the key back" />
          )}
          <span className="t-label">idempotency key</span>
        </div>
        <Press kind="hue" onClick={send} disabled={playing}>{key === 'none' ? 'Send without a key' : 'Send the payment'}</Press>
      </div>
    </div>
  );
}

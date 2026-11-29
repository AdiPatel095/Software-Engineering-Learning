// Two logs, the board: each device's log is a rod of event beads, and under them the one log the player
// builds. Take a bead and put it on the log (drag it, or tap it and then the bead it goes before, or the
// open seat at the end); a copy goes in the bin. Replay folds the log with SEL's reducer and shows the
// result beside what each device computes.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import type { Envelope } from '../../core/engine.ts';
import { feel, still } from '../../ui/feel.ts';
import { Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { agreeing, deviceNow, face, fold, judge, sameFold, stamp, truth, type Fold } from './logic.ts';

css('games/twologs/twologs.css');

type Home = 'phone' | 'laptop' | 'rod';
type Piece = { key: string; env: Envelope; home: Home; order: number };
type Place = { phone: string[]; laptop: string[]; rod: string[]; bin: string[] };
type Target = { to: 'rod'; index: number } | { to: 'bin' } | null;
type Drag = { key: string; x: number; y: number; target: Target };

const HOMES: Home[] = ['phone', 'laptop', 'rod'];

export default function Board({ level }: BoardProps<Setup>) {
  const setup = level.setup;
  const run = useRun();
  const pieces = useMemo(() => {
    const map = new Map<string, Piece>();
    for (const home of HOMES) setup[home].forEach((env, order) => map.set(`${home}:${env.id}`, { key: `${home}:${env.id}`, env, home, order }));
    return map;
  }, [setup]);
  const [place, setPlace] = useState<Place>(() => ({
    phone: setup.phone.map((x) => `phone:${x.id}`),
    laptop: setup.laptop.map((x) => `laptop:${x.id}`),
    rod: setup.rod.map((x) => `rod:${x.id}`),
    bin: [],
  }));
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** After a replay: what the log folded to, and which beads were at fault. */
  const [replayed, setReplayed] = useState<{ fold: Fold; bad: string[] } | null>(null);
  const [said, setSaid] = useState<{ text: string; hot?: boolean }>({ text: setup.opening });
  const [solved, setSolved] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const grip = useRef<{ key: string; x: number; y: number; moved: boolean } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const envOf = (key: string) => pieces.get(key)!.env;
  const rodEnvs = place.rod.map(envOf);
  const whole = truth(setup);
  const total = pieces.size;
  const ready = place.phone.length === 0 && place.laptop.length === 0;

  const without = (p: Place, key: string): Place => ({ phone: p.phone.filter((k) => k !== key), laptop: p.laptop.filter((k) => k !== key), rod: p.rod.filter((k) => k !== key), bin: p.bin.filter((k) => k !== key) });

  function change(next: Place) {
    setPlace(next);
    setHeld(null);
    setReplayed(null);
  }

  function toRod(key: string, index: number) {
    const p = without(place, key);
    const at = Math.max(0, Math.min(p.rod.length, index));
    change({ ...p, rod: [...p.rod.slice(0, at), key, ...p.rod.slice(at)] });
    feel.bead(at, total);
    setSaid({ text: `${envOf(key).id} is on the log.` });
  }

  function toBin(key: string) {
    change({ ...without(place, key), bin: [...place.bin.filter((k) => k !== key), key] });
    feel.clack();
    setSaid({ text: `${envOf(key).id} is dropped.` });
  }

  function toHome(key: string) {
    const piece = pieces.get(key)!;
    const p = without(place, key);
    const list = [...p[piece.home], key].sort((a, b) => pieces.get(a)!.order - pieces.get(b)!.order);
    change({ ...p, [piece.home]: list });
    feel.bead();
    setSaid({ text: `${piece.env.id} is back where it was.` });
  }

  function tapBead(key: string) {
    if (run.over || solved) return;
    if (held === key) {
      setHeld(null);
      return;
    }
    if (held && place.rod.includes(key)) {
      // Put the held bead before this one.
      toRod(held, without(place, held).rod.indexOf(key));
      return;
    }
    if (!held && place.bin.includes(key)) {
      toHome(key);
      return;
    }
    setHeld(key);
    feel.bead();
  }

  function doReplay() {
    if (run.over || solved || !ready) return;
    const v = judge(setup, rodEnvs);
    const result = fold(rodEnvs);
    setHeld(null);
    if (v.cost === 0) {
      setReplayed({ fold: result, bad: [] });
      setSolved(true);
      setSaid({ text: 'Replayed from the start. Both devices fold this log to the same state.' });
      feel.run(place.rod.length);
      timers.current.push(setTimeout(() => run.solve(), still() ? 40 : 1100));
      return;
    }
    run.spend(v.cost);
    feel.thud();
    const bad = place.rod.filter((_, i) => v.bad[i]);
    // A dropped bead that nothing else carries is lost: show which.
    const kept = new Set(rodEnvs.map((x) => x.id));
    const lost = place.bin.filter((k) => !kept.has(envOf(k).id));
    const seenLost = new Set<string>();
    const lostOnce = lost.filter((k) => !seenLost.has(envOf(k).id) && seenLost.add(envOf(k).id));
    setReplayed({ fold: result, bad: [...bad, ...lostOnce] });
    const parts = [
      v.out ? `${v.out} ${v.out === 1 ? 'bead is' : 'beads are'} out of order` : '',
      v.copies ? `${v.copies} ${v.copies === 1 ? 'copy is' : 'copies are'} on the log twice` : '',
      v.lost ? `${v.lost} dropped ${v.lost === 1 ? 'event is' : 'events are'} on no log at all` : '',
    ].filter(Boolean);
    setSaid({ text: `${parts.join(', ')}. This is not the state the devices reach.`, hot: true });
  }

  // ---------- dragging ----------

  function targetAt(x: number, y: number, key: string): Target {
    const bin = root.current?.querySelector<HTMLElement>('[data-bin]')?.getBoundingClientRect();
    if (bin && x >= bin.left - 12 && x <= bin.right + 12 && y >= bin.top - 16 && y <= bin.bottom + 16) return { to: 'bin' };
    const rod = root.current?.querySelector<HTMLElement>('[data-row="rod"]');
    const box = rod?.getBoundingClientRect();
    if (!rod || !box || y < box.top - 28 || y > box.bottom + 28) return null;
    // Where the bead would land, from where the seats are (not from where the beads are drawn: the gap that
    // opens under the finger must not move the answer).
    const others = [...rod.querySelectorAll<HTMLElement>('[data-key]')].filter((el) => el.dataset.key !== key);
    const line = rod.querySelector<HTMLElement>('.tl__rod')!.getBoundingClientRect();
    const w = root.current!.querySelector<HTMLElement>('.tl__col')?.getBoundingClientRect().width ?? 48;
    const pad = parseFloat(getComputedStyle(rod.querySelector('.tl__rod')!).paddingInlineStart) || 0;
    const index = Math.max(0, Math.min(others.length, Math.round((x - line.left - pad) / w)));
    return { to: 'rod', index };
  }

  function down(e: PointerEvent<HTMLButtonElement>, key: string) {
    if (run.over || solved) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grip.current = { key, x: e.clientX, y: e.clientY, moved: false };
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    if (!g) return;
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8) return;
    g.moved = true;
    const box = root.current!.getBoundingClientRect();
    setDrag({ key: g.key, x: e.clientX - box.left, y: e.clientY - box.top, target: targetAt(e.clientX, e.clientY, g.key) });
  }

  function up(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current;
    grip.current = null;
    setDrag(null);
    if (!g) return;
    if (!g.moved) {
      tapBead(g.key);
      return;
    }
    const target = targetAt(e.clientX, e.clientY, g.key);
    if (target?.to === 'bin') toBin(g.key);
    else if (target?.to === 'rod') toRod(g.key, target.index);
  }

  // ---------- drawing ----------

  const agree = agreeing(setup, rodEnvs, solved);
  const states: { name: string; fold: Fold | null }[] = [
    { name: 'phone', fold: deviceNow(setup, 'phone', rodEnvs, solved) },
    { name: setup.late ? (solved ? 'laptop, replayed' : 'laptop, applied on top') : 'laptop', fold: deviceNow(setup, 'laptop', rodEnvs, solved) },
    { name: 'one log', fold: replayed?.fold ?? null },
  ];
  const dragging = drag ? pieces.get(drag.key)! : null;
  const gapAt = drag?.target?.to === 'rod' ? drag.target.index : -1;
  const rodShown = place.rod.filter((k) => k !== drag?.key);

  const col = (key: string, small = false) => {
    const p = pieces.get(key)!;
    return (
      <button
        key={key}
        type="button"
        className="tlg__col"
        data-key={key}
        data-small={small ? '' : undefined}
        data-away={drag?.key === key ? '' : undefined}
        onPointerDown={(e) => down(e, key)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        aria-label={`${p.env.id}, ${stamp(p.env.at)}, ${face(p.env.e)}`}
      >
        <span
          className="bead tlg__bead"
          data-t=""
          data-held={held === key ? '' : undefined}
          data-state={replayed?.bad.includes(key) ? 'hot' : undefined}
          data-word={face(p.env.e).length > 3 ? '' : undefined}
          style={{ '--t': p.env.device === 'phone' ? 0.1 : 0.62 } as CSSProperties}
        >
          {face(p.env.e)}
        </span>
        <span className="tlg__time">{stamp(p.env.at)}</span>
        <span className="tlg__id">{p.env.id}</span>
      </button>
    );
  };

  return (
    <div className="tlg" ref={root} style={{ '--n': Math.max(7, total + 1) } as CSSProperties} data-solved={solved ? '' : undefined}>
      <Readout value={agree} label={agree === 1 ? 'device that agrees' : 'devices that agree'} />

      <div className="tlg__states">
        {states.map((st) => (
          <div key={st.name} className="tlg__state" data-agree={st.fold && sameFold(st.fold, whole) ? '' : undefined}>
            <span className="t-label">{st.name}</span>
            <span className="tlg__points">
              <b className="t-figure">{st.fold ? st.fold.points : '?'}</b> points
            </span>
            <span className="tlg__streak">
              <b className="t-figure">{st.fold ? st.fold.streak : '?'}</b> day streak
            </span>
          </div>
        ))}
      </div>

      <div className="tlg__rows">
        {(['phone', 'laptop'] as const).map((d) =>
          setup[d].length === 0 || (solved && place[d].length === 0) ? null : (
            <div key={d} className="tlg__row" data-row={d}>
              <p className="t-label">{d}</p>
              <div className="rod tlg__rod">{place[d].map((k) => col(k))}</div>
            </div>
          ),
        )}

        <div className="tlg__row" data-row="rod">
          <p className="t-label">one log</p>
          <div className="rod tlg__rod">
            {rodShown.map((k, i) => (
              <span key={k} className="tlg__slot" data-gap={gapAt === i ? '' : undefined}>
                {col(k)}
              </span>
            ))}
            {!solved && (
              <button
                type="button"
                className="tlg__col tlg__end"
                data-end=""
                data-gap={gapAt === rodShown.length ? '' : undefined}
                onClick={() => held && toRod(held, place.rod.length)}
                aria-label="The end of the log"
              >
                <span className="bead tlg__bead" data-state="seat" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="tlg__said" data-hot={said.hot ? '' : undefined} aria-live="polite">
        {said.text}
      </p>

      <div className="tlg__keys">
        <Press kind="hue" onClick={doReplay} disabled={!ready || solved} data-key="replay">
          Replay
        </Press>
        <div className="tlg__bin" data-bin="" data-over={drag?.target?.to === 'bin' ? '' : undefined}>
          <span className="t-label">dropped</span>
          <span className="tlg__binned">
            {place.bin.map((k) => col(k, true))}
            <button type="button" className="tlg__seat" data-drop="" onClick={() => held && toBin(held)} aria-label="Drop the bead in hand">
              <span className="bead tlg__bead" data-state="seat" />
            </button>
          </span>
        </div>
      </div>

      {drag && dragging && (
        <span className="bead tlg__bead tlg__ghost" data-t="" style={{ '--t': dragging.env.device === 'phone' ? 0.1 : 0.62, insetInlineStart: drag.x, insetBlockStart: drag.y } as CSSProperties} aria-hidden>
          {face(dragging.env.e)}
        </span>
      )}
    </div>
  );
}

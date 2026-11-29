// Pigeonholes, the board. Finding the twins: a tray of face-down beads over a rack of holes. Tap two beads
// to compare them, or tap one and then the rack to drop it in. The figure counts the pairs that could still
// be the twins, so a comparison is seen to rule out one and a drop a whole fan of them.
// The chained rack: the beads hang in their holes, the player chooses how many holes the rack has and then
// looks every bead up; each lookup walks its chain from the top and every bead it passes is counted.

import { createElement, Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { rng, shuffled } from '../kit/rng.ts';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { ChainSetup, FindSetup, Setup } from './index.ts';
import { canPair, chains, compare, drop, holeOf, possible, start } from './logic.ts';

css('games/pigeonholes/pigeonholes.css');

const LETTERS = 'ABCDEFGHIJKL';

/** Timers that die with the board, so a restart never hears from the run before it. */
function useLater() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
}

export default function Board({ level }: BoardProps<Setup>) {
  return level.setup.mode === 'find' ? <Twins setup={level.setup} /> : <Chains setup={level.setup} />;
}

type Said = { text: string; tone: 'plain' | 'waste' | 'found' };

function Twins({ setup }: { setup: FindSetup }) {
  const { n, seed } = setup;
  const run = useRun();
  const live = useRef(run);
  live.current = run;
  const later = useLater();
  const [s, setS] = useState(() => start(n, shuffled(Array.from({ length: n - 1 }, (_, i) => i), rng(seed))));
  const [picked, setPicked] = useState<number | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  /** The two beads last compared; the beat alternates so the knock plays again on the same bead. */
  const [knock, setKnock] = useState<{ beads: number[]; beat: 'a' | 'b' }>({ beads: [], beat: 'a' });

  const cols = n <= 6 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / cols);
  const left = possible(s);
  const pairs = (k: number) => (k === 1 ? '1 pair' : `${k} pairs`);

  function tap(i: number) {
    if (run.over || s.found) return;
    if (picked === null) {
      setPicked(i);
      feel.bead();
      return;
    }
    if (picked === i) {
      setPicked(null);
      return;
    }
    const a = picked;
    const r = compare(s, a, i);
    run.spend();
    setPicked(null);
    setS(r.state);
    setKnock((k) => ({ beads: [a, i], beat: k.beat === 'a' ? 'b' : 'a' }));
    if (r.same) {
      setSaid({ text: `${LETTERS[a]} and ${LETTERS[i]} are the same`, tone: 'found' });
      feel.clack();
      later(() => live.current.solve(), 1000);
    } else if (r.learned) {
      setSaid({ text: `${LETTERS[a]} and ${LETTERS[i]} are different: 1 pair ruled out`, tone: 'plain' });
      feel.clack();
    } else {
      setSaid({ text: `${LETTERS[a]} and ${LETTERS[i]} are different: you knew that already`, tone: 'waste' });
      feel.thud();
    }
  }

  function toRack() {
    if (run.over || s.found) return;
    if (picked === null) {
      feel.thud();
      return;
    }
    const b = picked;
    const empty = s.rack.length === 0;
    const r = drop(s, b);
    run.spend();
    setPicked(null);
    setS(r.state);
    if (r.twin !== null) {
      setSaid({ text: `${LETTERS[b]} fell on its twin, ${LETTERS[r.twin]}`, tone: 'found' });
      later(() => feel.clack(), 300);
      later(() => live.current.solve(), 1200);
    } else if (r.ruledOut > 0) {
      setSaid({ text: `${LETTERS[b]} found its hole empty: ${pairs(r.ruledOut)} ruled out`, tone: 'plain' });
      later(() => feel.clack(), 300);
    } else if (empty) {
      setSaid({ text: `${LETTERS[b]} is first in the rack: nothing ruled out`, tone: 'plain' });
      later(() => feel.clack(), 300);
    } else {
      setSaid({ text: `${LETTERS[b]} found its hole empty: you knew that already`, tone: 'waste' });
      later(() => feel.thud(), 300);
    }
  }

  /** How a bead is shown: a twin once found, dim once it cannot pair (with the picked bead, or with any). */
  function look(i: number): 'unknown' | 'dim' | undefined {
    if (s.found) return s.found.includes(i) ? undefined : 'dim';
    if (picked !== null && picked !== i) return canPair(s, picked, i) ? 'unknown' : 'dim';
    for (let j = 0; j < n; j++) if (canPair(s, i, j)) return 'unknown';
    return 'dim';
  }

  const label = s.found
    ? `pair left: ${LETTERS[s.found[0]]} and ${LETTERS[s.found[1]]} are the twins`
    : left === 1
      ? 'pair that could still be the twins'
      : 'pairs that could still be the twins';

  return (
    <div className="ph">
      <Readout value={left} label={label} />
      <p className="ph__said t-label" data-tone={said?.tone} aria-live="polite">{said?.text ?? ''}</p>
      <div className="ph__field ph__field--find" data-armed={picked !== null ? '' : undefined} style={{ '--cols': cols, '--rows': rows, '--holes': n - 1 } as CSSProperties}>
        {Array.from({ length: n }, (_, i) => (
          <i key={i} className="ph__seat" style={{ '--col': i % cols, '--row': Math.floor(i / cols) } as CSSProperties} />
        ))}
        <i className="ph__rod" />
        {Array.from({ length: n - 1 }, (_, h) => (
          <i key={h} className="ph__hole" style={{ '--hole': h } as CSSProperties} />
        ))}
        <span className="ph__name t-label">the rack</span>
        <button type="button" className="ph__rack" onClick={toRack} aria-label={picked === null ? 'The rack' : `Drop bead ${LETTERS[picked]} in the rack`} />
        {Array.from({ length: n }, (_, i) => {
          const inRack = s.hole[i] >= 0;
          // The later twin hangs under the one that was in the hole first.
          const under = inRack && s.found !== null && s.found.includes(i) && s.rack.indexOf(i) === s.rack.length - 1 && s.hole[s.found[0]] === s.hole[s.found[1]];
          return (
            <button
              key={i}
              type="button"
              className="bead ph__bead"
              data-i={i}
              data-in={inRack ? 'rack' : 'tray'}
              data-state={look(i)}
              data-twin={s.found?.includes(i) ? '' : undefined}
              data-held={picked === i ? '' : undefined}
              data-knock={knock.beads.includes(i) ? knock.beat : undefined}
              style={{ '--col': i % cols, '--row': Math.floor(i / cols), '--hole': Math.max(0, s.hole[i]), '--depth': under ? 1 : 0 } as CSSProperties}
              onClick={() => tap(i)}
              tabIndex={inRack ? -1 : 0}
              aria-label={`Bead ${LETTERS[i]}${inRack ? ', in the rack' : ''}`}
            >
              {LETTERS[i]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STEP = 170;

function Chains({ setup }: { setup: ChainSetup }) {
  const { beads, sizes, first, lookups } = setup;
  const run = useRun();
  const live = useRef(run);
  live.current = run;
  const later = useLater();
  const [holes, setHoles] = useState(first);
  const [done, setDone] = useState(0);
  /** Where the lookup in progress is: the hole it went to and how far down the chain it has got. */
  const [probe, setProbe] = useState<{ hole: number; depth: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => chains(beads, holes), [beads, holes]);
  const widest = Math.max(...sizes);
  const ranks = useMemo(() => [...beads].sort((a, b) => a - b), [beads]);
  const next = done < lookups.length ? lookups[done] : null;
  const locked = done > 0 || busy;
  const long = Math.max(...rows.map((c) => c.length));

  function choose(m: number) {
    if (run.over || m === holes) return;
    if (locked) {
      feel.thud();
      return;
    }
    setHoles(m);
    feel.bead(sizes.indexOf(m), sizes.length);
  }

  function lookUp() {
    if (run.over || busy || next === null) return;
    const hole = holeOf(next, holes);
    const depth = rows[hole].indexOf(next);
    const last = done + 1 === lookups.length;
    setBusy(true);
    for (let k = 0; k <= depth; k++) {
      later(() => {
        setProbe({ hole, depth: k });
        live.current.spend();
        if (k === depth) feel.clack();
      }, k * STEP);
    }
    later(() => {
      setProbe(null);
      setDone((d) => d + 1);
      setBusy(false);
      if (last) later(() => live.current.solve(), 700);
    }, depth * STEP + 340);
  }

  function key(e: KeyboardEvent) {
    const at = sizes.indexOf(holes);
    if (e.key === 'Enter') lookUp();
    else if (e.key === 'ArrowLeft' && at > 0) choose(sizes[at - 1]);
    else if (e.key === 'ArrowRight' && at < sizes.length - 1) choose(sizes[at + 1]);
    else return;
    e.preventDefault();
  }

  const status = next === null ? 'every bead found' : `${next} mod ${holes} = ${holeOf(next, holes)}`;

  return (
    <div className="ph ph--chains" tabIndex={0} onKeyDown={key}>
      <Readout value={long} label={long === 1 ? 'bead in the longest chain' : 'beads in the longest chain'} />
      <div className="ph__field ph__field--chains" style={{ '--holes': holes, '--widest': widest, '--deep': long } as CSSProperties}>
        <i className="ph__rod" />
        {rows.map((_, h) => (
          <span key={h} className="ph__num t-label" data-on={(probe ? probe.hole : next !== null ? holeOf(next, holes) : -1) === h ? '' : undefined} style={{ '--hole': h } as CSSProperties}>
            {h}
          </span>
        ))}
        {rows.map((_, h) => (
          <i key={h} className="ph__hole" style={{ '--hole': h } as CSSProperties} />
        ))}
        {rows.map((chain, h) => (chain.length > 1 ? <i key={h} className="ph__chain" style={{ '--hole': h, '--len': chain.length } as CSSProperties} /> : null))}
        {beads.map((v) => {
          const h = holeOf(v, holes);
          const depth = rows[h].indexOf(v);
          const found = lookups.indexOf(v) < done;
          return (
            <span
              key={v}
              className="bead ph__bead"
              data-in="rack"
              data-t=""
              data-v={v}
              data-state={found ? 'dim' : undefined}
              data-held={v === next && !probe ? '' : undefined}
              data-probe={probe && probe.hole === h && probe.depth === depth ? '' : undefined}
              style={{ '--t': ranks.indexOf(v) / Math.max(1, beads.length - 1), '--hole': h, '--depth': depth } as CSSProperties}
            >
              {v}
            </span>
          );
        })}
      </div>
      <div className="ph__keys">
        <p className="ph__said t-label" aria-live="polite">{status}</p>
        <div className="ph__sizes" data-locked={locked ? '' : undefined}>
          <Pick options={sizes.map((m) => ({ id: String(m), label: `${m} holes` }))} value={String(holes)} onChange={(id) => choose(Number(id))} label="Holes in the rack" />
        </div>
        <Press kind="hue" className="ph__go" onClick={lookUp} disabled={busy || next === null} data-done={next === null ? '' : undefined}>
          {next === null ? 'All found' : `Look up ${next}`}
        </Press>
      </div>
    </div>
  );
}

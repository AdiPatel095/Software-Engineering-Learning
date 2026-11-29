// Chunks, the board: the file on this device as a rod of 8 blocks over the server's rod. Tap a block to upload
// it. Before the hash lists are compared every block looks the same and the server's are unknown; after it,
// a block the server lacks is ringed. Level 3 chooses how the file is cut; level 5 is the two-edit choice.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Bead, Press, cx } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { ALL, BLOCKS, CHOICES, canCut, compare, done, readout, refusedLine, setCut, start, upload, type Choice, type Cut, type Sync } from './logic.ts';

css('games/chunks/chunks.css');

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
  return setup.kind === 'both' ? <Both /> : <SyncBoard sync={setup} />;
}

const tOf = (b: number) => (b - 1) / (BLOCKS - 1);

function SyncBoard({ sync }: { sync: Sync }) {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [s, setS] = useState(() => start(sync));
  const [status, setStatus] = useState('');
  const [refused, setRefused] = useState(false);
  const ended = useRef(false);

  const live = !run.over && !ended.current;

  function tapBlock(b: number) {
    if (!live) return;
    const r = upload(s, b);
    run.spend();
    setS(r.state);
    setStatus('');
    // Before comparing every upload sounds the same: the sound must not tell a needed block from a wasted one.
    if (!s.compared) feel.clack();
    else if (r.wasted) feel.thud();
    else feel.bead(b - 1, BLOCKS);
  }

  function onCompare() {
    if (!live) return;
    const next = compare(s);
    if (!next) return;
    run.spend();
    setS(next);
    setStatus('');
    feel.clack();
  }

  function onDone() {
    if (!live) return;
    const r = done(s);
    if (r.solved) {
      ended.current = true;
      feel.run(BLOCKS);
      setStatus('');
      later(600, () => runNow.current.solve());
      return;
    }
    run.spend();
    setS(r.state);
    feel.thud();
    setStatus(refusedLine(r.missing));
    setRefused(true);
    later(600, () => setRefused(false));
  }

  function onCut(cut: Cut) {
    if (!live || !canCut(sync, s) || cut === s.cut) return;
    setS(setCut(sync, s, cut));
    feel.clack();
  }

  const shown = readout(s);
  return (
    <div className="chunks">
      <div className="chunks__head">
        <Readout value={shown.value} label={shown.label} />
        <p className="chunks__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="chunks__stage">
        {sync.cuts && (
          <div className="chunks__cuts">
            {(['fixed', 'content'] as Cut[]).map((cut) => (
              <button
                key={cut}
                type="button"
                className="chunks__row"
                data-cut={cut}
                data-on={s.cut === cut ? '' : undefined}
                aria-pressed={s.cut === cut}
                disabled={!canCut(sync, s) || run.over}
                onClick={() => onCut(cut)}
              >
                {cut === 'fixed' ? 'Fixed size' : 'By content'}
              </button>
            ))}
          </div>
        )}
        <div className="chunks__rods">
          <div className="chunks__line">
            <span className="t-label chunks__name">this device</span>
            <div className="chunks__rod">
              {ALL.map((b) => (
                <button
                  key={b}
                  type="button"
                  className="bead chunks__block"
                  data-block={b}
                  data-t=""
                  style={{ '--t': tOf(b) } as CSSProperties}
                  data-state={s.compared && s.has[b - 1] ? 'dim' : undefined}
                  data-held={s.compared && !s.has[b - 1] ? '' : undefined}
                  aria-label={`block ${b}`}
                  onClick={() => tapBlock(b)}
                  disabled={run.over}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
          <div className="chunks__line">
            <span className="t-label chunks__name">server</span>
            <div className="chunks__rod">
              {ALL.map((b) => {
                const has = s.has[b - 1];
                const up = s.uploaded[b - 1];
                const known = s.compared || up;
                return (
                  <Bead
                    key={`${b}:${up ? 'up' : 'was'}`}
                    className={cx('chunks__copy', up && 'chunks__copy--up')}
                    t={known && has ? tOf(b) : undefined}
                    state={!known ? 'unknown' : has ? undefined : 'seat'}
                    label={`server block ${b}: ${!known ? 'not known' : has ? 'held' : 'missing'}`}
                  >
                    {known && has ? b : ''}
                  </Bead>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="chunks__actions">
        <Press kind="quiet" data-act="compare" disabled={s.compared || run.over} onClick={onCompare}>
          Compare hashes
        </Press>
        <Press kind="hue" data-act="done" data-refused={refused ? '' : undefined} disabled={run.over} onClick={onDone}>
          Done
        </Press>
      </div>
    </div>
  );
}

function Both() {
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const later = useLater();
  const [status, setStatus] = useState('');
  const [marked, setMarked] = useState<Partial<Record<Choice, 'right' | 'wrong'>>>({});
  const ended = useRef(false);

  function press(id: Choice) {
    if (run.over || ended.current || marked[id]) return;
    const c = CHOICES.find((x) => x.id === id)!;
    setMarked((m) => ({ ...m, [id]: c.right ? 'right' : 'wrong' }));
    if (!c.right) {
      run.spend(c.cost);
      feel.thud();
      setStatus(c.status);
      return;
    }
    ended.current = true;
    feel.clack();
    setStatus(c.status);
    later(1000, () => runNow.current.solve());
  }

  return (
    <div className="chunks" data-kind="both">
      <div className="chunks__head">
        <p className="chunks__status t-label" aria-live="polite">{status}</p>
      </div>

      <div className="chunks__stage">
        <div className="chunks__versions">
          <span className="chunks__device chunks__device--server">
            <Bead d={3} t={0.3} label="the server: version 8, from the laptop" />
            <span className="t-head">server</span>
            <span className="t-label">version 8, from the laptop</span>
          </span>
          <span className="chunks__device">
            <Bead d={3} t={0.3} label="the laptop: edited version 7" />
            <span className="t-head">laptop</span>
            <span className="t-label">edited version 7</span>
          </span>
          <span className="chunks__device">
            <Bead d={3} t={0.8} label="the phone: edited version 7" />
            <span className="t-head">phone</span>
            <span className="t-label">edited version 7</span>
          </span>
        </div>
      </div>

      <div className="chunks__actions chunks__actions--stack">
        {CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chunks__row"
            data-choice={c.id}
            data-result={marked[c.id]}
            disabled={run.over || !!marked[c.id] || ended.current}
            onClick={() => press(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

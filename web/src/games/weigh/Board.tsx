// Weigh in, the board: a scale, the beads, and under each bead the ranks it can still take. Tap two beads
// to weigh them. With one bead picked, the number under every other bead is how many orders the worst
// answer would leave: the smaller it is, the more that weighing teaches.

import { Glide } from '../../ui/motion.ts';
import { css } from '../../ui/css.ts';
import { createElement, Fragment, useMemo, useRef, useState, type CSSProperties } from '../../ui/view.ts';

import { feel } from '../../ui/feel.ts';
import { Bead } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { ladder, order, possible, split, start, weigh } from './logic.ts';

css('games/weigh/weigh.css');

const LETTERS = 'ABCDEFGH';

export default function Board({ level }: BoardProps<Setup>) {
  const { n } = level.setup;
  const run = useRun();
  const [state, setState] = useState(() => start(n));
  const [picked, setPicked] = useState<number | null>(null);
  /** The weighing on the scale right now: the two beads and which went up. */
  const [onScale, setOnScale] = useState<{ left: number; right: number; lighter: number; learned: boolean } | null>(null);
  const busy = useRef(false);

  const left = possible(state);
  const solved = order(state);
  const ladders = useMemo(() => Array.from({ length: n }, (_, i) => ladder(state, i)), [state, n]);
  const rank = (i: number) => (ladders[i].filter(Boolean).length === 1 ? ladders[i].indexOf(true) : null);
  const shown = solved ?? Array.from({ length: n }, (_, i) => i);

  function tap(i: number) {
    if (run.over || busy.current || solved) return;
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
    const result = weigh(state, a, i);
    busy.current = true;
    setPicked(null);
    setOnScale({ left: a, right: i, lighter: result.lighter, learned: result.learned });
    run.spend();
    setTimeout(() => (result.learned ? feel.clack() : feel.thud()), 260);
    setTimeout(() => {
      setState(result.state);
      setOnScale(null);
      busy.current = false;
      const done = order(result.state);
      if (done) {
        feel.run(n);
        setTimeout(() => run.solve(), 900);
      }
    }, 1150);
  }

  const tilt = onScale ? (onScale.lighter === onScale.left ? 'right' : 'left') : undefined;

  return (
    <div className="weigh" style={{ '--n': n } as CSSProperties}>
      <Readout value={left} label={left === 1 ? 'order left: found' : onScale && !onScale.learned ? 'orders still possible: you knew that already' : 'orders still possible'} />

      <div className="scale" data-tilt={tilt}>
        <div className="scale__beam">
          <span className="scale__pan">{onScale && <Bead state="unknown">{LETTERS[onScale.left]}</Bead>}</span>
          <span className="scale__pan">{onScale && <Bead state="unknown">{LETTERS[onScale.right]}</Bead>}</span>
        </div>
        <span className="scale__post" />
      </div>

      <div className="weigh__tray">
        {shown.map((i) => {
          const r = rank(i);
          const parts = picked !== null && picked !== i ? split(state, picked, i) : null;
          const away = onScale && (onScale.left === i || onScale.right === i);
          return (
            <Glide key={i} spring={{ stiffness: 420, damping: 30 }} className="weigh__col" data-away={away ? '' : undefined}>
              <Bead t={r !== null ? r / (n - 1) : undefined} state={r === null ? 'unknown' : undefined} held={picked === i} onClick={() => tap(i)} label={`Bead ${LETTERS[i]}`}>
                {r !== null && solved ? r + 1 : LETTERS[i]}
              </Bead>
              <span className="weigh__leaves t-figure" data-known={parts && (parts[0] === 0 || parts[1] === 0) ? '' : undefined}>
                {parts ? (parts[0] === 0 || parts[1] === 0 ? 'known' : Math.max(...parts).toLocaleString('en-US')) : ''}
              </span>
              <span className="weigh__ladder" aria-hidden>
                {ladders[i].map((on, k) => (
                  <i key={k} data-on={on ? '' : undefined} style={{ '--k': k } as CSSProperties} />
                ))}
              </span>
            </Glide>
          );
        })}
      </div>
      <p className="weigh__key t-label" aria-hidden>
        <span>heaviest</span>
        <span>lightest</span>
      </p>
    </div>
  );
}

// Majority, the board: the cluster is a rod of beads. Sliding the rule regroups them at once into the cut
// that gives the network the most leaders, so the figure above is always the worst the network can do to
// the rule as it stands. Locking the rule in lets nodes fail one at a time until no leader can be elected.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';
import { css } from '../../ui/css.ts';

import { feel } from '../../ui/feel.ts';
import { Pick, Press } from '../../ui/kit.tsx';
import { Readout, useRun } from '../kit/run.tsx';
import type { BoardProps } from '../types.ts';
import type { Setup } from './index.ts';
import { bestSurvival, leadersInWorstCut, majority, safe, survives, worstCut } from './logic.ts';

css('games/majority/majority.css');

/** How much of a bead's width a cut opens between two groups. */
const GAP = 0.6;

type Said = { text: string; hot?: boolean };
type Role = 'leader' | 'in' | 'out' | 'dead';

export default function Board({ level }: BoardProps<Setup>) {
  const { n } = level.setup;
  const run = useRun();
  const runNow = useRef(run);
  runNow.current = run;
  const [q, setQ] = useState(1);
  const [phase, setPhase] = useState<'set' | 'fail' | 'done'>('set');
  /** Nodes that have failed, from the far end of the rod. */
  const [dead, setDead] = useState(0);
  const [said, setSaid] = useState<Said | null>(null);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const leaders = leadersInWorstCut(n, q);
  const split = leaders > 1;
  const failing = phase !== 'set' && !split;
  const lasts = survives(n, q);

  function slide(next: number) {
    if (run.over || phase !== 'set' || next === q) return;
    setQ(next);
    setSaid(null);
    feel.bead(next - 1, n);
  }

  function lock() {
    if (run.over || phase !== 'set') return;
    if (split) {
      setPhase('done');
      run.spend(3);
      feel.thud();
      setSaid({ text: `${leaders} groups of ${q}, each with its own leader: split brain`, hot: true });
      later(() => runNow.current.solve(), 1600);
      return;
    }
    setPhase('fail');
    feel.clack();
    setSaid({ text: `No cut leaves two groups of ${q}. Now nodes fail` });
    for (let k = 1; k <= lasts + 1; k++)
      later(() => {
        setDead(k);
        const left = n - k;
        if (left >= q) {
          setSaid({ text: `${k} down, ${left} left: a leader still stands` });
          feel.bead(left, n);
        } else {
          setSaid({ text: `${k} down, ${left} left: fewer than ${q}, no leader can be elected`, hot: true });
          feel.thud();
        }
      }, 1100 + (k - 1) * 1000);
    later(() => {
      const short = bestSurvival(n) - lasts;
      setPhase('done');
      if (short > 0) {
        runNow.current.spend(short);
        setSaid({ text: `Survived ${lasts}. ${majority(n)} of ${n} would have survived ${bestSurvival(n)}`, hot: true });
      } else setSaid({ text: `Survived ${lasts}. No rule that keeps a single leader survives more` });
      later(() => runNow.current.solve(), 1400);
    }, 1100 + (lasts + 1) * 1000 + 400);
  }

  // Where every node sits: in the worst cut while the rule is being set, all together once nodes are failing.
  const groups = failing ? [n] : worstCut(n, q);
  const nodes: { x: number; role: Role }[] = [];
  groups.forEach((size, g) => {
    for (let k = 0; k < size; k++) {
      const i = nodes.length;
      const gone = failing && i >= n - dead;
      const quorum = failing ? n - dead >= q : size >= q;
      nodes.push({ x: i + GAP * g, role: gone ? 'dead' : !quorum ? 'out' : k === 0 ? 'leader' : 'in' });
    }
  });
  const width = n + GAP * (groups.length - 1);
  const survived = Math.min(dead, lasts);

  return (
    <div className="mj" data-split={split ? '' : undefined} style={{ '--cells': n + GAP * (n - 1) } as CSSProperties}>
      <Readout value={leaders} label={leaders === 1 ? 'leader at once in the worst cut' : 'leaders at once in the worst cut'} />

      <div className="mj__rod" style={{ '--mid': width / 2 } as CSSProperties} role="img" aria-label={`${n} nodes, cut into groups of ${groups.join(', ')}`}>
        {nodes.map((node, i) => (
          <span key={i} className="mj__node" data-role={node.role} style={{ '--x': node.x } as CSSProperties}>
            <span className="mj__tag t-label">{node.role === 'leader' ? 'leader' : ''}</span>
            <i className="bead" data-state={node.role === 'dead' ? 'seat' : node.role === 'out' ? 'dim' : undefined} />
          </span>
        ))}
      </div>

      <div className="mj__words">
        <p className="mj__said" data-hot={said?.hot ? '' : undefined}>{said?.text ?? ''}</p>
        <p className="mj__sum" data-on={failing ? '' : undefined}>
          <b className="t-figure">{survived}</b> <span className="t-label">{survived === 1 ? 'failure survived' : 'failures survived'}</span>
        </p>
      </div>

      <div className="mj__rule" data-locked={phase !== 'set' ? '' : undefined}>
        <span className="t-label">nodes a group needs to elect a leader</span>
        <Pick label="Nodes a group needs to elect a leader" value={String(q)} onChange={(id) => slide(Number(id))} options={Array.from({ length: n }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }))} />
      </div>

      <Press kind="hue" onClick={lock} disabled={phase !== 'set'}>
        Lock in {q} of {n}
      </Press>
    </div>
  );
}

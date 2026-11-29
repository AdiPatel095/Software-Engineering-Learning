// Rebuild the code: what the code must do, then the code with lines taken out, put back in order from a pool.
// The first empty place is the one being filled; a line that does not belong there is refused and counts as a
// wrong try. No hint and no notes: the point is to write it unaided. For an idea that can have new problems
// (`writes`), the session first asks the server for one and falls back to the built-in code without a word.
// Spec: docs/specs/rebuild-problems.md §5.3 and §6.

import { createElement, Fragment, useEffect, useRef, useState, type CSSProperties } from '../../ui/view.ts';

import { taskOf, writes, type Task } from '../../core/forms.ts';
import { fits, puzzleFrom, rebuildPuzzle, rebuildScore, seedOf, type RebuildPuzzle } from '../../core/sessions.ts';
import { newProblem } from '../../data/problems.ts';
import { useLearner } from '../../data/store.ts';
import { feel, still } from '../../ui/feel.ts';
import { plural } from '../../ui/format.ts';
import { Bead, Press } from '../../ui/kit.tsx';
import type { ScreenProps } from './Learn.tsx';
import { Shell, type BeadState } from './Shell.tsx';

const REFUSED_MS = 600;
const SETTLE_MS = 600;

type Dealt = { task: Task | null; puzzle: RebuildPuzzle };

export function Rebuild(props: ScreenProps) {
  const { concept, unit, way, result, onLeave, onAgain } = props;
  // The built-in: the idea's own code and its statement. `available` has already said the idea has code to rebuild.
  const builtin = (): Dealt => ({ task: taskOf(concept), puzzle: rebuildPuzzle(useLearner.getState().state, concept)! });
  const [dealt, setDealt] = useState<Dealt | null>(() => (writes(concept, unit.track) ? null : builtin()));
  const asking = useRef(dealt === null);

  useEffect(() => {
    if (!asking.current) return;
    let mounted = true;
    newProblem(concept.id, () => mounted && asking.current).then((problem) => {
      if (!mounted || !asking.current) return;
      asking.current = false;
      if (!problem) return setDealt(builtin());
      const n = useLearner.getState().state.ideas?.[concept.id]?.n ?? 0;
      setDealt({ task: problem, puzzle: puzzleFrom(problem.code, seedOf(problem.title, n)) });
    });
    return () => {
      mounted = false;
    };
    // Asked once, when the session starts.
  }, []);

  if (!dealt)
    return (
      <Shell concept={concept} unit={unit} way={way} beads={[]} result={result} onLeave={onLeave} onAgain={onAgain}>
        <p className="learn__wait t-label" role="status">
          <Bead d={0.875} state="unknown" />
          Writing a new problem
        </p>
        <div className="checks__keys">
          <Press
            kind="quiet"
            data-act="builtin"
            onClick={() => {
              // An answer that arrives later is dropped; the server keeps that problem for the next session.
              asking.current = false;
              setDealt(builtin());
            }}
          >
            Use the built-in problem
          </Press>
        </div>
      </Shell>
    );
  return <Board {...props} task={dealt.task} puzzle={dealt.puzzle} />;
}

function Board({ concept, unit, way, result, finish, onLeave, onAgain, task, puzzle }: ScreenProps & Dealt) {
  /** Place → the pool line put there. */
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [misses, setMisses] = useState(0);
  const [refused, setRefused] = useState<number | null>(null);
  const refuseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nextRef = useRef<HTMLLIElement | null>(null);

  const count = Object.keys(placed).length;
  const full = count >= puzzle.slots;
  // Places are numbered down the code, so the first empty one is the lowest unfilled.
  const next = full ? -1 : Array.from({ length: puzzle.slots }, (_, i) => i).find((i) => placed[i] === undefined)!;

  useEffect(() => () => clearTimeout(refuseTimer.current), []);

  useEffect(() => {
    nextRef.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  }, [next]);

  useEffect(() => {
    if (!full) return;
    const t = setTimeout(() => finish(rebuildScore(puzzle.slots, misses)), SETTLE_MS);
    return () => clearTimeout(t);
    // The result follows once, when the last place is filled.
  }, [full]);

  function press(id: number) {
    if (full) return;
    if (fits(puzzle, next, id)) {
      setPlaced({ ...placed, [next]: id });
      feel.clack();
      return;
    }
    setMisses(misses + 1);
    setRefused(id);
    feel.thud();
    clearTimeout(refuseTimer.current);
    refuseTimer.current = setTimeout(() => setRefused(null), REFUSED_MS);
  }

  const used = new Set(Object.values(placed));
  const beads: BeadState[] = Array.from({ length: puzzle.slots }, (_, i) => (placed[i] !== undefined ? 'right' : i === next ? 'here' : undefined));

  return (
    <Shell concept={concept} unit={unit} way={way} beads={beads} result={result} onLeave={onLeave} onAgain={onAgain}>
      {task && (
        <>
          <p className="t-label learn__title">{task.title}</p>
          <p className="checks__prompt selectable">{task.problem}</p>
          <dl className="learn__task">
            {task.given !== undefined && (
              <div>
                <dt className="t-label">Given</dt>
                <dd className="t-code selectable">{task.given}</dd>
              </div>
            )}
            <div>
              <dt className="t-label">Result</dt>
              <dd className="t-code selectable">{task.result}</dd>
            </div>
          </dl>
        </>
      )}
      <p className="t-label" aria-live="polite">
        Put the lines back in order. {count} of {puzzle.slots} placed{misses > 0 && `, ${plural(misses, 'wrong try', 'wrong tries')}`}
      </p>
      <ol className="learn__code t-code">
        {puzzle.lines.map((line, k) => {
          const style = { '--indent': line.indent } as CSSProperties;
          if (line.slot === null)
            return (
              <li key={k} className="learn__codeline" data-state="fixed" style={style}>
                {line.text}
              </li>
            );
          if (placed[line.slot] !== undefined)
            return (
              <li key={k} className="learn__codeline" data-state="placed" style={style}>
                {line.text}
              </li>
            );
          const here = line.slot === next;
          return <li key={k} ref={here ? nextRef : undefined} className="learn__codeline" data-state={here ? 'next' : 'open'} style={style} aria-label={`Line ${k + 1}, ${here ? 'next' : 'empty'}`} />;
        })}
      </ol>
      <ul className="learn__pool">
        {puzzle.pool
          .filter((l) => !used.has(l.id))
          .map((l) => (
            <li key={l.id}>
              <button type="button" className="learn__row t-code" data-line={l.id} data-act="line" data-state={refused === l.id ? 'no' : undefined} onClick={() => press(l.id)}>
                {l.text}
              </button>
            </li>
          ))}
      </ul>
    </Shell>
  );
}

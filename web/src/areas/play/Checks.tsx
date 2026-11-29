// Questions, one at a time: an idea's own checks, a unit challenge, or the ones due to come back. Every
// option says why it is right or wrong once you have answered: the feedback is the lesson. The rod at the
// top holds a bead per question; it slides across as each is answered.

import { createElement, Fragment, useRef, useState, type CSSProperties } from '../../ui/view.ts';

import { BOSS_PASS, starsFor, type Area, type Concept, type Question, type Unit } from '../../core/engine.ts';
import { setStudyArea, useLearner } from '../../data/store.ts';
import { feel } from '../../ui/feel.ts';
import { percent, plural } from '../../ui/format.ts';
import { Bead, Code, cx, Icon, Marks, Press } from '../../ui/kit.tsx';

type Props = {
  title: string;
  area: Area;
  mode: 'lesson' | 'review' | 'boss';
  questions: Question[];
  concept?: Concept;
  unit?: Unit;
  onDone: () => void;
};

const LETTERS = 'ABCDEFGH';

export function Checks({ title, area, mode, questions, concept, unit, onDone }: Props) {
  setStudyArea(area);
  const dispatch = useLearner((s) => s.dispatch);
  // The list is fixed when the run starts: answering changes what would be picked next time.
  const [list] = useState(questions);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const combo = useRef(0);
  const [done, setDone] = useState(false);

  if (!list.length) {
    return (
      <div className="checks" data-track={area}>
        <header className="checks__head">
          <button type="button" className="key" onClick={onDone} aria-label="Back">
            <Icon name="back" />
          </button>
          <h1 className="t-head">{title}</h1>
        </header>
        <div className="checks__body">
          <p className="t-title">Nothing is due right now.</p>
          <p className="t-quiet">Questions come back here when it is time to see them again.</p>
          <Press onClick={onDone}>Back</Press>
        </div>
      </div>
    );
  }

  const q = list[Math.min(index, list.length - 1)];
  const right = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  const accuracy = results.length ? results.filter(Boolean).length / results.length : 0;

  function answer(choice: number[]) {
    const correct = choice.length === right.length && choice.every((i) => right.includes(i));
    combo.current = correct ? combo.current + 1 : 0;
    dispatch({ type: 'answer', questionId: q.id, correct, firstTry: true, lens: null, mode, combo: combo.current });
    setPicked(choice);
    setAnswered(true);
    setResults((r) => [...r, correct]);
    if (correct) feel.bead(results.length, list.length);
    else feel.thud();
  }

  function next() {
    if (index + 1 < list.length) {
      setIndex(index + 1);
      setPicked([]);
      setAnswered(false);
      return;
    }
    const final = results.filter(Boolean).length / results.length;
    if (mode === 'lesson' && concept) dispatch({ type: 'conceptDone', conceptId: concept.id, title: concept.title, accuracy: final });
    if (mode === 'boss' && unit) dispatch({ type: 'bossDone', unitId: unit.id, title: unit.title, accuracy: final });
    setDone(true);
    feel.win();
  }

  return (
    <div className="checks" data-track={area}>
      <header className="checks__head">
        <button type="button" className="key" onClick={onDone} aria-label="Leave">
          <Icon name="back" />
        </button>
        <h1 className="t-head">{title}</h1>
      </header>
      <div className="checks__rod" style={{ '--n': list.length } as CSSProperties}>
        {list.map((_, i) => (
          <i key={i} className="checks__bead" data-state={results[i] === undefined ? (i === index ? 'here' : undefined) : results[i] ? 'right' : 'wrong'} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>

      {done ? (
        <div className="checks__body">
          <Marks n={starsFor(accuracy)} />
          <p className="t-display">
            {results.filter(Boolean).length} of {results.length}
          </p>
          <p className="t-quiet">
            {mode === 'boss'
              ? accuracy >= BOSS_PASS
                ? `${unit?.title} is mastered.`
                : `The pass mark is ${percent(BOSS_PASS)}. Play the unit's games again and come back.`
              : mode === 'review'
                ? 'Each one you got right comes back after a longer gap.'
                : 'These come back on their own, at longer gaps each time you get them right.'}
          </p>
          <Press kind="hue" onClick={onDone}>Done</Press>
        </div>
      ) : (
        <div className="checks__body">
          <p className="checks__prompt selectable">{q.prompt}</p>
          {q.context && <Code>{q.context}</Code>}
          {q.kind === 'multi' && !answered && <p className="t-label">Pick every one that applies.</p>}
          <ul className="options">
            {q.options.map((o, i) => {
              const chosen = picked.includes(i);
              const state = answered ? (o.correct ? 'right' : chosen ? 'wrong' : 'off') : chosen ? 'chosen' : undefined;
              return (
                <li key={i}>
                  <button
                    type="button"
                    className={cx('option', state && `option--${state}`)}
                    disabled={answered}
                    onClick={() => (q.kind === 'multi' ? setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])) : answer([i]))}
                  >
                    <Bead d={2} state={state === 'right' ? undefined : state === 'wrong' ? 'hot' : state === 'chosen' ? 'unknown' : 'seat'}>
                      {state === 'right' ? <Icon name="check" size={1} /> : LETTERS[i]}
                    </Bead>
                    <span className="option__text selectable">
                      <span>{o.text}</span>
                      {answered && (o.correct || chosen) && <span className="option__why">{o.why}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="checks__keys">
            {q.kind === 'multi' && !answered && (
              <Press kind="hue" disabled={!picked.length} onClick={() => answer(picked)}>Check</Press>
            )}
            {answered && (
              <Press kind="hue" onClick={next}>{index + 1 < list.length ? 'Next question' : `See how ${plural(list.length, 'question')} went`}</Press>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
